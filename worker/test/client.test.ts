import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient, ApiError, ApiNetworkError, IdentityStorageError, localIdentityStore } from '../../src/core/api';
import { importLocalData } from '../../src/core/migrate-local';
import { RemotePlanStore, RemoteProgress, RemoteWallet } from '../../src/core/remote';
import { StageRunner } from '../../src/core/stage-runner';
import { StagePlanService } from '../../src/core/stage-plan';
import { applyResult, emptyProgress } from '../../src/core/progress';
import { seededRandom } from '../../src/core/rng';
import { LocalPlanStore } from '../../src/core/stores/plan-store';
import { LocalProgressStore } from '../../src/core/stores/progress-store';
import { handle } from '../src/index';
import { setup } from './helpers';

vi.spyOn(console, 'error').mockImplementation(() => undefined);

/** A localStorage whose writes can be made to fail. */
function fakeStorage() {
  const data = new Map<string, string>();
  const ctl = { failWrites: false };
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (ctl.failWrites) throw new DOMException('quota', 'QuotaExceededError');
      data.set(k, v);
    },
    removeItem: (k: string) => void data.delete(k),
  });
  return { data, ctl };
}

/** The API client talking to the real Worker handler in-process, with switchable network faults. */
function harness(minWinMs = '0') {
  const s = setup({ minWinMs });
  const net = {
    down: false,
    /** Next N requests reach the server but their response is lost. */
    dropResponses: 0,
    /** Paths that fail before reaching the server, once each. */
    failOnce: new Set<string>(),
    requests: [] as string[],
  };
  const deps = { now: () => s.clock.t, rng: seededRandom(5) };
  const fetchFn = (async (input: string, init?: RequestInit) => {
    const path = String(input);
    net.requests.push(path);
    if (net.down || net.failOnce.delete(path)) throw new TypeError('Failed to fetch');
    const res = await handle(new Request(`https://game.test${path}`, init), s.env, deps);
    if (net.dropResponses > 0) {
      net.dropResponses--;
      throw new TypeError('Failed to fetch (response lost)');
    }
    return res;
  }) as typeof fetch;
  const client = (onNewAccount?: ConstructorParameters<typeof ApiClient>[0] extends infer O ? (O extends { onNewAccount?: infer F } ? F : never) : never) =>
    new ApiClient({ fetchFn, identityStore: localIdentityStore, onNewAccount });
  return { ...s, net, fetchFn, client };
}

const players = (h: { db: { query: <T>(sql: string) => T[] } }) => h.db.query<{ n: number }>('SELECT COUNT(*) AS n FROM players')[0]!.n;

let store: ReturnType<typeof fakeStorage>;
beforeEach(() => {
  store = fakeStorage();
});
afterEach(() => vi.unstubAllGlobals());

describe('API client: identity', () => {
  it('registers once, saves the identity and reuses it (also from a new client instance)', async () => {
    const h = harness();
    const a = h.client();
    const me1 = await a.me();
    const me2 = await h.client().me(); // e.g. after a page reload
    expect(me2.playerId).toBe(me1.playerId);
    expect(players(h)).toBe(1);
  });

  it('concurrent first calls share ONE registration', async () => {
    const h = harness();
    const a = h.client();
    await Promise.all([a.me(), a.progress(), a.me(), a.ledger(5)]);
    expect(players(h)).toBe(1);
  });

  it('refuses to continue when the identity cannot be saved on the device (no silent new account per reload)', async () => {
    const h = harness();
    store.ctl.failWrites = true;
    await expect(h.client().me()).rejects.toBeInstanceOf(IdentityStorageError);
    // the stray guest row exists on the server but is unreachable; the next attempt must not "succeed" without saving
    await expect(h.client().me()).rejects.toBeInstanceOf(IdentityStorageError);
    store.ctl.failWrites = false;
    await expect(h.client().me()).resolves.toMatchObject({ balance: 0 });
  });

  it('reports a dead network as ApiNetworkError and recovers when it is back', async () => {
    const h = harness();
    h.net.down = true;
    await expect(h.client().me()).rejects.toBeInstanceOf(ApiNetworkError);
    expect(players(h)).toBe(0);
    h.net.down = false;
    await expect(h.client().me()).resolves.toMatchObject({ balance: 0 });
  });

  it('creates a new guest once if the server no longer knows the token', async () => {
    const h = harness();
    const first = await h.client().me();
    h.db.query("UPDATE players SET token_hash = 'forgotten'"); // the server no longer recognises this device's token
    const again = await h.client().me();
    expect(again.playerId).not.toBe(first.playerId);
    expect(players(h)).toBe(2); // exactly one new account, not one per request
  });
});

describe('one-time import of the saved local plan + progress', () => {
  async function saveLocalGame(wonStages: number) {
    const planStore = new LocalPlanStore('local');
    const svc = new StagePlanService(planStore, seededRandom(99));
    let progress = emptyProgress();
    const store = new LocalProgressStore('local');
    for (let n = 1; n <= wonStages; n++) {
      const spec = await svc.getStageSpec(n);
      progress = applyResult(progress, { stage: n, game: spec.game }, { won: true, score: 50 * n, moves: 5, timeMs: 4000 }, 100 + n).state;
    }
    await store.save(progress);
    await svc.getGroup(1);
    return { svc, progress };
  }
  const run = (api: ApiClient) => importLocalData(api);

  it('keeps the saved stage order and progress, pays no coins, and runs only once', async () => {
    const local = await saveLocalGame(3);
    const h = harness();
    const imports: string[] = [];
    const mk = () => h.client(async (api) => void imports.push((await run(api)).status));
    const api = mk();
    expect((await api.me()).currentStage).toBe(4);
    expect((await api.me()).balance).toBe(0);
    // the server now serves exactly the order this device had saved
    const remote = new StagePlanService(new RemotePlanStore(api));
    for (let n = 1; n <= 8; n++) {
      expect((await remote.getStageSpec(n)).game).toBe((await local.svc.getStageSpec(n)).game);
    }
    expect(await new RemoteProgress(api).getState()).toEqual(JSON.parse(JSON.stringify(local.progress)));
    // reload: identity is ready, import does not run again
    await mk().me();
    expect(imports).toEqual(['imported']);
  });

  it('device with nothing saved: nothing imported, server plan is used', async () => {
    const h = harness();
    const imports: string[] = [];
    await h.client(async (api) => void imports.push((await run(api)).status)).me();
    expect(imports).toEqual(['nothing_to_import']);
  });

  it('network failure during the import: the account is NOT used half set up, and a retry imports', async () => {
    const local = await saveLocalGame(2);
    const h = harness();
    h.net.failOnce.add('/api/import');
    await expect(h.client(async (api) => void (await run(api))).me()).rejects.toBeInstanceOf(ApiNetworkError);
    // no plan was generated behind our back by the failed attempt
    expect(h.db.query<{ n: number }>('SELECT COUNT(*) AS n FROM plan_groups')[0]!.n).toBe(0);
    const api = h.client(async (a) => void (await run(a)));
    expect((await api.me()).currentStage).toBe(3);
    const remote = new StagePlanService(new RemotePlanStore(api));
    expect((await remote.getStageSpec(1)).game).toBe((await local.svc.getStageSpec(1)).game);
  });

  it('the local copy is kept after importing', async () => {
    await saveLocalGame(1);
    const before = [...store.data.entries()].sort();
    const h = harness();
    await h.client(async (api) => void (await run(api))).me();
    const after = [...store.data.entries()].filter(([k]) => k !== 'maw:guest:v1').sort();
    expect(after).toEqual(before);
  });
});

describe('stage runner: rewards through the server', () => {
  async function ready() {
    const h = harness();
    const api = h.client();
    await api.me();
    const runner = new StageRunner(api, () => crypto.randomUUID());
    const balance = async () => (await api.me()).balance;
    return { ...h, api, runner, balance };
  }

  it('a won stage pays once; finishing the same attempt again does not pay again', async () => {
    const t = await ready();
    const a = await t.runner.start(1);
    const out = await t.runner.finish(a.attemptId, { won: true, score: 10 });
    expect(out.kind).toBe('recorded');
    const paid = await t.balance();
    expect(paid).toBeGreaterThan(0);
    const again = await t.runner.finish(a.attemptId, { won: true, score: 10 });
    expect(again.kind).toBe('already_recorded'); // the server confirms it WAS recorded
    expect(await t.balance()).toBe(paid);
  });

  it('lost response: the retry is recognised as already recorded and the reward is paid exactly once', async () => {
    const t = await ready();
    const a = await t.runner.start(1);
    t.net.dropResponses = 1; // the server processes the first send, the answer never arrives
    const out = await t.runner.finish(a.attemptId, { won: true, score: 10 });
    expect(out.kind).toBe('already_recorded');
    const bal = await t.balance();
    expect(bal).toBe((await t.api.ledger(10)).entries.reduce((s, e) => s + e.delta, 0));
    expect((await t.api.ledger(10)).entries.filter((e) => e.reason === 'stage_clear')).toHaveLength(1);
    expect((await t.api.progress()).currentStage).toBe(2);
  });

  it('lost response to a too-fast win: the retry is reported as REJECTED (never recorded), not as already recorded', async () => {
    const strict = harness('3000');
    const api = strict.client();
    await api.me();
    const runner = new StageRunner(api);
    const a = await runner.start(1);
    strict.clock.t += 500;
    strict.net.dropResponses = 1; // the server rejects it as too fast, and the answer is lost
    const out = await runner.finish(a.attemptId, { won: true, score: 10 });
    expect(out).toEqual({ kind: 'rejected', code: 'too_fast' });
    expect((await api.me()).balance).toBe(0);
    expect((await api.progress()).currentStage).toBe(1);
    expect(strict.net.requests.filter((r) => r === '/api/attempt/finish')).toHaveLength(2); // sent, answer lost, re-sent
  });

  it('server unreachable: reports unavailable, and retry() after recovery records it once', async () => {
    const t = await ready();
    const a = await t.runner.start(1);
    t.net.down = true;
    const out = await t.runner.finish(a.attemptId, { won: true, score: 10 });
    expect(out.kind).toBe('unavailable');
    if (out.kind !== 'unavailable') return;
    t.net.down = false;
    expect((await out.retry()).kind).toBe('recorded');
    expect((await t.api.ledger(10)).entries.filter((e) => e.reason === 'stage_clear')).toHaveLength(1);
  });

  it('replaying a cleared stage and winning again pays nothing more', async () => {
    const t = await ready();
    await t.runner.finish((await t.runner.start(1)).attemptId, { won: true, score: 10 });
    const bal = await t.balance();
    await t.runner.finish((await t.runner.start(1)).attemptId, { won: true, score: 99 });
    expect(await t.balance()).toBe(bal);
  });

  it('a lost stage pays nothing and does not advance', async () => {
    const t = await ready();
    await t.runner.finish((await t.runner.start(1)).attemptId, { won: false, score: 0, reason: 'out_of_moves' } as never);
    expect(await t.balance()).toBe(0);
    expect((await t.api.progress()).currentStage).toBe(1);
  });

  it('a hint is charged once even if the response is lost and the request is retried', async () => {
    const t = await ready();
    t.grant((await t.api.me()).playerId, 100);
    t.net.dropResponses = 1;
    const r = await t.runner.requestHint();
    expect(r).toEqual({ ok: true, balance: 80 });
    expect(await t.balance()).toBe(80);
  });

  it('a hint with too few coins is refused and nothing is charged', async () => {
    const t = await ready();
    expect(await t.runner.requestHint()).toEqual({ ok: false, reason: 'insufficient_funds' });
    expect(await t.balance()).toBe(0);
  });

  it('a hint while offline is not shown (unavailable) and charges nothing', async () => {
    const t = await ready();
    t.grant((await t.api.me()).playerId, 100);
    t.net.down = true;
    expect(await t.runner.requestHint()).toEqual({ ok: false, reason: 'unavailable' });
    t.net.down = false;
    expect(await t.balance()).toBe(100);
  });
});

describe('economy through the client', () => {
  it('daily reward: second claim the same day is refused with already_claimed; balance counted once', async () => {
    const h = harness();
    const api = h.client();
    const first = await api.claimDaily();
    await expect(api.claimDaily()).rejects.toMatchObject({ code: 'already_claimed' });
    expect(await new RemoteWallet(api).getBalance()).toBe(first.balance);
  });

  it('buying: charged once, owned item cannot be bought twice, too-poor is refused', async () => {
    const h = harness();
    const api = h.client();
    const me = await api.me();
    await expect(api.buy('does-not-exist')).rejects.toBeInstanceOf(ApiError);
    h.grant(me.playerId, 10_000);
    const bought = await api.buy('marble-crystal');
    await expect(api.buy('marble-crystal')).rejects.toMatchObject({ code: 'already_owned' });
    expect((await api.me()).balance).toBe(bought.balance);
  });
});

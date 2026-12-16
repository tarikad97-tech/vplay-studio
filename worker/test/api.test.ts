import { describe, expect, it, vi } from 'vitest';
import type {
  AttemptFinishResponse,
  AttemptStartResponse,
  BuyResponse,
  DailyClaimResponse,
  LedgerResponse,
  MeResponse,
  SpendResponse,
} from '../../src/core/api-types';
import { DAILY_REWARDS, GROUP_BONUS, HINT_COST, STAGE_REWARD } from '../../src/core/economy';
import { seededRandom } from '../../src/core/rng';
import { SHOP_CATALOG } from '../../src/core/shop-catalog';
import { handle } from '../src/index';
import { DAY, T0, setup } from './helpers';

// Simulated database outages are logged by the Worker on purpose; keep the test output readable.
vi.spyOn(console, 'error').mockImplementation(() => undefined);

describe('auth and routing', () => {
  it('creates a guest, stores only the token hash, and the token works', async () => {
    const s = setup();
    const g = await s.guest();
    const row = s.db.query<{ token_hash: string }>('SELECT token_hash FROM players WHERE id = ?', g.playerId)[0]!;
    expect(row.token_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(row.token_hash).not.toContain(g.token);
    const me = await s.call<MeResponse>('GET', '/api/me', undefined, g.token);
    expect(me.status).toBe(200);
    expect(me.body).toMatchObject({ playerId: g.playerId, balance: 0, currentStage: 1, owned: [] });
  });

  it('rejects missing, malformed and unknown tokens', async () => {
    const s = setup();
    expect((await s.call('GET', '/api/me')).status).toBe(401);
    expect((await s.call('GET', '/api/me', undefined, 'short')).status).toBe(401);
    expect((await s.call('GET', '/api/me', undefined, 'x'.repeat(43))).status).toBe(401);
    expect((await s.call('GET', '/api/me', undefined, 'x'.repeat(43))).body.error).toBe('unauthorized');
  });

  it('unknown routes are 404 and wrong methods are 405', async () => {
    const s = setup();
    const g = await s.guest();
    expect((await s.call('GET', '/api/nope', undefined, g.token)).status).toBe(404);
    expect((await s.call('GET', '/other')).status).toBe(404);
    expect((await s.call('GET', '/api/guest')).status).toBe(405);
    expect((await s.call('POST', '/api/me', {}, g.token)).status).toBe(405);
  });

  it('players are isolated from each other', async () => {
    const s = setup();
    const a = await s.guest();
    const b = await s.guest();
    await s.play(a.token, 1);
    expect(await s.balance(a.token)).toBe(STAGE_REWARD.easy);
    expect(await s.balance(b.token)).toBe(0);
    const startA = await s.call<AttemptStartResponse>('POST', '/api/attempt/start', { stage: 1 }, a.token);
    const steal = await s.call('POST', '/api/attempt/finish', { attemptId: startA.body.attemptId, result: { won: true, score: 1 } }, b.token);
    expect(steal.status).toBe(404);
  });
});

describe('stage plan on the server', () => {
  it('generates a valid group once and serves the same one afterwards', async () => {
    const s = setup();
    const g = await s.guest();
    const first = await s.call('GET', '/api/plan/0', undefined, g.token);
    expect(first.status).toBe(200);
    expect([...first.body.order].sort()).toEqual(['color', 'fruit', 'marble', 'screw']);
    expect(first.body.seeds).toHaveLength(4);
    const again = await s.call('GET', '/api/plan/0', undefined, g.token);
    expect(again.body).toEqual(first.body);
    expect(s.db.query('SELECT * FROM plan_groups')).toHaveLength(1);
  });

  it('a stored group never changes, even if the server RNG differs later', async () => {
    const s = setup({ seed: 5 });
    const g = await s.guest();
    const first = await s.call('GET', '/api/plan/0', undefined, g.token);
    const s2 = { ...s };
    s2.env.DB = s.env.DB; // same database, new Worker "instance" with a different random stream
    const res = await handle(new Request('https://game.test/api/plan/0', { headers: { authorization: `Bearer ${g.token}` } }), s.env, {
      now: () => T0,
      rng: seededRandom(999),
    });
    expect(await res.json()).toEqual(first.body);
  });

  it('only the current and next group are available', async () => {
    const s = setup();
    const g = await s.guest();
    expect((await s.call('GET', '/api/plan/1', undefined, g.token)).status).toBe(200);
    const far = await s.call('GET', '/api/plan/2', undefined, g.token);
    expect(far.status).toBe(403);
    expect(far.body.error).toBe('locked');
    expect((await s.call('GET', '/api/plan/abc', undefined, g.token)).status).toBe(404);
  });

  it('the next group never starts with the previous group’s last game', async () => {
    const s = setup();
    const g = await s.guest();
    const g0 = (await s.call('GET', '/api/plan/0', undefined, g.token)).body;
    const g1 = (await s.call('GET', '/api/plan/1', undefined, g.token)).body;
    expect(g1.order[0]).not.toBe(g0.order[3]);
  });
});

describe('attempts, progress and the one-time stage reward', () => {
  it('a win on stage 1 pays the easy reward once and unlocks stage 2', async () => {
    const s = setup();
    const g = await s.guest();
    const r = await s.play(g.token, 1);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ coinsEarned: STAGE_REWARD.easy, groupBonus: 0, balance: STAGE_REWARD.easy, currentStage: 2 });
    expect(r.body.outcome).toMatchObject({ firstClear: true, advanced: true, rewardKey: 'first_clear:1' });
    expect(s.ledgerCount(g.playerId, 'first_clear:1')).toBe(1);
  });

  it('locked stages cannot be started', async () => {
    const s = setup();
    const g = await s.guest();
    const r = await s.call('POST', '/api/attempt/start', { stage: 2 }, g.token);
    expect(r.status).toBe(403);
    expect(r.body.error).toBe('locked');
    expect((await s.call('POST', '/api/attempt/start', { stage: 0 }, g.token)).status).toBe(400);
    expect((await s.call('POST', '/api/attempt/start', { stage: 'one' }, g.token)).status).toBe(400);
  });

  it('a loss pays nothing and keeps the stage; the player can retry and then win', async () => {
    const s = setup();
    const g = await s.guest();
    const lost = await s.play(g.token, 1, false, 0);
    expect(lost.body).toMatchObject({ coinsEarned: 0, balance: 0, currentStage: 1 });
    const won = await s.play(g.token, 1);
    expect(won.body).toMatchObject({ coinsEarned: STAGE_REWARD.easy, currentStage: 2 });
    const progress = (await s.call('GET', '/api/progress', undefined, g.token)).body;
    expect(progress.records['1']).toMatchObject({ attempts: 2, wins: 1 });
    expect(progress.stats).toMatchObject({ attempts: 2, wins: 1, losses: 1 });
  });

  it('replaying a cleared stage gives no second reward but can improve the best score', async () => {
    const s = setup();
    const g = await s.guest();
    await s.play(g.token, 1, true, 100);
    const replay = await s.play(g.token, 1, true, 250);
    expect(replay.status).toBe(200);
    expect(replay.body).toMatchObject({ coinsEarned: 0, balance: STAGE_REWARD.easy, currentStage: 2 });
    expect(replay.body.outcome).toMatchObject({ firstClear: false, advanced: false, rewardKey: null, newBestScore: true });
    expect(s.ledgerCount(g.playerId, 'first_clear:1')).toBe(1);
  });

  it('submitting the same attempt twice is refused and pays nothing extra', async () => {
    const s = setup();
    const g = await s.guest();
    const start = await s.call<AttemptStartResponse>('POST', '/api/attempt/start', { stage: 1 }, g.token);
    const body = { attemptId: start.body.attemptId, result: { won: true, score: 10 } };
    expect((await s.call('POST', '/api/attempt/finish', body, g.token)).status).toBe(200);
    const second = await s.call('POST', '/api/attempt/finish', body, g.token);
    expect(second.status).toBe(409);
    expect(second.body.error).toBe('already_recorded');
    expect(await s.balance(g.token)).toBe(STAGE_REWARD.easy);
  });

  it('two simultaneous submissions of one attempt: exactly one is accepted', async () => {
    const s = setup();
    const g = await s.guest();
    const start = await s.call<AttemptStartResponse>('POST', '/api/attempt/start', { stage: 1 }, g.token);
    const body = { attemptId: start.body.attemptId, result: { won: true, score: 10 } };
    const rs = await Promise.all([1, 2, 3, 4, 5].map(() => s.call('POST', '/api/attempt/finish', body, g.token)));
    expect(rs.filter((r) => r.status === 200)).toHaveLength(1);
    expect(rs.filter((r) => r.status === 409)).toHaveLength(4);
    expect(await s.balance(g.token)).toBe(STAGE_REWARD.easy);
    expect(s.ledgerCount(g.playerId, 'first_clear:1')).toBe(1);
  });

  it('several attempts on the same stage finishing at once pay the reward only once', async () => {
    const s = setup();
    const g = await s.guest();
    const starts = await Promise.all(
      [1, 2, 3].map(() => s.call<AttemptStartResponse>('POST', '/api/attempt/start', { stage: 1 }, g.token)),
    );
    const rs = await Promise.all(
      starts.map((st) => s.call<AttemptFinishResponse>('POST', '/api/attempt/finish', { attemptId: st.body.attemptId, result: { won: true, score: 50 } }, g.token)),
    );
    expect(rs.every((r) => r.status === 200)).toBe(true);
    expect(rs.reduce((sum, r) => sum + r.body.coinsEarned, 0)).toBe(STAGE_REWARD.easy);
    expect(await s.balance(g.token)).toBe(STAGE_REWARD.easy);
    const progress = (await s.call('GET', '/api/progress', undefined, g.token)).body;
    expect(progress.currentStage).toBe(2);
    expect(progress.records['1']).toMatchObject({ attempts: 3, wins: 3 });
    expect(s.ledgerCount(g.playerId, 'first_clear:1')).toBe(1);
  });

  it('completing a group pays the group bonus exactly once', async () => {
    const s = setup();
    const g = await s.guest();
    for (const stage of [1, 2, 3]) await s.play(g.token, stage);
    const fourth = await s.play(g.token, 4);
    expect(fourth.body).toMatchObject({ coinsEarned: STAGE_REWARD.easy, groupBonus: GROUP_BONUS });
    expect(await s.balance(g.token)).toBe(4 * STAGE_REWARD.easy + GROUP_BONUS);
    const replay = await s.play(g.token, 4);
    expect(replay.body).toMatchObject({ coinsEarned: 0, groupBonus: 0 });
    expect(await s.balance(g.token)).toBe(4 * STAGE_REWARD.easy + GROUP_BONUS);
    expect(s.ledgerCount(g.playerId, 'group_clear:0')).toBe(1);
  });

  it('the plan keeps the same order after progress, and stage 5 follows the boundary rule', async () => {
    const s = setup();
    const g = await s.guest();
    const before = (await s.call('GET', '/api/plan/0', undefined, g.token)).body;
    for (const stage of [1, 2, 3, 4]) await s.play(g.token, stage);
    expect((await s.call('GET', '/api/plan/0', undefined, g.token)).body).toEqual(before);
    const start5 = await s.call<AttemptStartResponse>('POST', '/api/attempt/start', { stage: 5 }, g.token);
    expect(start5.body.game).not.toBe(before.order[3]);
  });

  it('a win faster than the minimum time is rejected and closes the attempt', async () => {
    const s = setup({ minWinMs: '3000' });
    const g = await s.guest();
    const start = await s.call<AttemptStartResponse>('POST', '/api/attempt/start', { stage: 1 }, g.token);
    s.clock.t += 1000;
    const body = { attemptId: start.body.attemptId, result: { won: true, score: 10 } };
    const r = await s.call('POST', '/api/attempt/finish', body, g.token);
    expect(r.status).toBe(422);
    expect(r.body.error).toBe('too_fast');
    expect(await s.balance(g.token)).toBe(0);
    // re-sending says the SAME thing (it was rejected, never recorded), so the client can tell it from a saved result
    const again = await s.call('POST', '/api/attempt/finish', body, g.token);
    expect(again.status).toBe(422);
    expect(again.body.error).toBe('too_fast');
    s.clock.t += 60_000;
    const later = await s.call('POST', '/api/attempt/finish', body, g.token); // waiting does not reopen it
    expect(later.body.error).toBe('too_fast');
    expect(s.db.query<{ outcome: string }>('SELECT outcome FROM attempts')[0]!.outcome).toBe('too_fast');
    expect((await s.call<MeResponse>('GET', '/api/me', undefined, g.token)).body.currentStage).toBe(1);
  });

  it('a win after enough time is accepted, and the server measures the time itself', async () => {
    const s = setup({ minWinMs: '3000' });
    const g = await s.guest();
    const start = await s.call<AttemptStartResponse>('POST', '/api/attempt/start', { stage: 1 }, g.token);
    s.clock.t += 5000;
    const r = await s.call('POST', '/api/attempt/finish', { attemptId: start.body.attemptId, result: { won: true, score: 10, timeMs: 1 } }, g.token);
    expect(r.status).toBe(200);
    const progress = (await s.call('GET', '/api/progress', undefined, g.token)).body;
    expect(progress.records['1'].bestTimeMs).toBe(5000);
  });

  it('a loss is accepted at any speed', async () => {
    const s = setup({ minWinMs: '3000' });
    const g = await s.guest();
    const r = await s.play(g.token, 1, false, 0);
    expect(r.status).toBe(200);
  });

  it('rejects malformed results and oversized bodies', async () => {
    const s = setup();
    const g = await s.guest();
    const start = await s.call<AttemptStartResponse>('POST', '/api/attempt/start', { stage: 1 }, g.token);
    const id = start.body.attemptId;
    const finish = (result: unknown) => s.call('POST', '/api/attempt/finish', { attemptId: id, result }, g.token);
    expect((await finish({ won: 'yes', score: 1 })).status).toBe(400);
    expect((await finish({ won: true, score: -5 })).status).toBe(400);
    expect((await finish({ won: true, score: 1.5 })).status).toBe(400);
    expect((await finish({ won: true, score: 1e12 })).status).toBe(400);
    expect((await finish({ won: false, score: 0, reason: 'cheated' })).status).toBe(400);
    expect((await finish('nope')).status).toBe(400);
    expect((await s.call('POST', '/api/attempt/finish', 'not json', g.token)).status).toBe(400);
    expect((await s.call('POST', '/api/attempt/finish', { attemptId: id, result: { won: true, score: 1 }, pad: 'x'.repeat(9000) }, g.token)).status).toBe(413);
    // none of the bad requests consumed the attempt
    expect((await finish({ won: true, score: 7 })).status).toBe(200);
  });

  it('unknown attempt ids are 404', async () => {
    const s = setup();
    const g = await s.guest();
    const r = await s.call('POST', '/api/attempt/finish', { attemptId: 'nope', result: { won: true, score: 1 } }, g.token);
    expect(r.status).toBe(404);
  });
});

describe('database failures', () => {
  it('a failure while recording a result changes nothing and the same attempt can be resent', async () => {
    const s = setup();
    const g = await s.guest();
    const start = await s.call<AttemptStartResponse>('POST', '/api/attempt/start', { stage: 1 }, g.token);
    const body = { attemptId: start.body.attemptId, result: { won: true, score: 10 } };

    s.db.failWhen(/UPDATE progress/);
    const failed = await s.call('POST', '/api/attempt/finish', body, g.token);
    expect(failed.status).toBe(500);
    expect(failed.body.error).toBe('internal');
    s.db.failWhen(null);

    // rolled back: no coins, no progress, attempt still open
    expect(await s.balance(g.token)).toBe(0);
    expect((await s.call<MeResponse>('GET', '/api/me', undefined, g.token)).body.currentStage).toBe(1);
    expect(s.db.query('SELECT finished_at FROM attempts')[0]).toEqual({ finished_at: null });

    const retry = await s.call('POST', '/api/attempt/finish', body, g.token);
    expect(retry.status).toBe(200);
    expect(retry.body.coinsEarned).toBe(STAGE_REWARD.easy);
    expect(await s.balance(g.token)).toBe(STAGE_REWARD.easy);
  });

  it('a failure while paying the reward rolls the progress back too (no progress without its reward)', async () => {
    const s = setup();
    const g = await s.guest();
    const start = await s.call<AttemptStartResponse>('POST', '/api/attempt/start', { stage: 1 }, g.token);
    s.db.failWhen(/INSERT OR IGNORE INTO ledger/);
    const failed = await s.call('POST', '/api/attempt/finish', { attemptId: start.body.attemptId, result: { won: true, score: 1 } }, g.token);
    expect(failed.status).toBe(500);
    s.db.failWhen(null);
    expect((await s.call<MeResponse>('GET', '/api/me', undefined, g.token)).body.currentStage).toBe(1);
    expect(s.db.query('SELECT * FROM ledger')).toHaveLength(0);
  });

  it('errors never leak internals to the client', async () => {
    const s = setup();
    const g = await s.guest();
    s.db.failWhen(/FROM ledger/);
    const r = await s.call('GET', '/api/me', undefined, g.token);
    expect(r.status).toBe(500);
    expect(JSON.stringify(r.body)).not.toMatch(/SELECT|sqlite|D1_ERROR/i);
  });
});

describe('spending coins (hints)', () => {
  it('refuses a hint with no coins and charges nothing', async () => {
    const s = setup();
    const g = await s.guest();
    const r = await s.call('POST', '/api/spend', { kind: 'hint', requestId: 'req-000001' }, g.token);
    expect(r.status).toBe(402);
    expect(r.body.error).toBe('insufficient_funds');
    expect(await s.balance(g.token)).toBe(0);
  });

  it('charges once; the same requestId is not charged again; a new one is', async () => {
    const s = setup();
    const g = await s.guest();
    s.grant(g.playerId, HINT_COST * 2);
    const first = await s.call<SpendResponse>('POST', '/api/spend', { kind: 'hint', requestId: 'req-000001' }, g.token);
    expect(first.body).toEqual({ ok: true, balance: HINT_COST, duplicate: false });
    const retry = await s.call<SpendResponse>('POST', '/api/spend', { kind: 'hint', requestId: 'req-000001' }, g.token);
    expect(retry.status).toBe(200);
    expect(retry.body).toEqual({ ok: true, balance: HINT_COST, duplicate: true });
    const second = await s.call<SpendResponse>('POST', '/api/spend', { kind: 'hint', requestId: 'req-000002' }, g.token);
    expect(second.body.balance).toBe(0);
    expect((await s.call('POST', '/api/spend', { kind: 'hint', requestId: 'req-000003' }, g.token)).status).toBe(402);
  });

  it('simultaneous spends can never take the balance below zero', async () => {
    const s = setup();
    const g = await s.guest();
    s.grant(g.playerId, HINT_COST); // enough for exactly one hint
    const rs = await Promise.all(
      Array.from({ length: 6 }, (_, i) => s.call('POST', '/api/spend', { kind: 'hint', requestId: `req-race-${i}` }, g.token)),
    );
    expect(rs.filter((r) => r.status === 200)).toHaveLength(1);
    expect(rs.filter((r) => r.status === 402)).toHaveLength(5);
    expect(await s.balance(g.token)).toBe(0);
  });

  it('rejects bad input', async () => {
    const s = setup();
    const g = await s.guest();
    s.grant(g.playerId, 100);
    expect((await s.call('POST', '/api/spend', { kind: 'gold', requestId: 'req-000001' }, g.token)).status).toBe(400);
    expect((await s.call('POST', '/api/spend', { kind: 'hint', requestId: 'x' }, g.token)).status).toBe(400);
    expect((await s.call('POST', '/api/spend', { kind: 'hint' }, g.token)).status).toBe(400);
    expect((await s.call('POST', '/api/spend', { kind: 'hint', requestId: 'bad id with spaces' }, g.token)).status).toBe(400);
    expect(await s.balance(g.token)).toBe(100);
  });
});

describe('shop purchases', () => {
  const item = SHOP_CATALOG[0]!;

  it('unknown items are 404, too little money is 402', async () => {
    const s = setup();
    const g = await s.guest();
    expect((await s.call('POST', '/api/shop/buy', { itemId: 'nope' }, g.token)).status).toBe(404);
    const r = await s.call('POST', '/api/shop/buy', { itemId: item.id }, g.token);
    expect(r.status).toBe(402);
    expect(s.db.query('SELECT * FROM purchases')).toHaveLength(0);
  });

  it('buys at the server price (a client-sent price is ignored) and cannot buy twice', async () => {
    const s = setup();
    const g = await s.guest();
    s.grant(g.playerId, item.price + 50);
    const r = await s.call<BuyResponse>('POST', '/api/shop/buy', { itemId: item.id, price: 1 }, g.token);
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ ok: true, balance: 50, owned: [item.id] });
    const again = await s.call('POST', '/api/shop/buy', { itemId: item.id }, g.token);
    expect(again.status).toBe(409);
    expect(again.body.error).toBe('already_owned');
    expect(await s.balance(g.token)).toBe(50);
    expect((await s.call<MeResponse>('GET', '/api/me', undefined, g.token)).body.owned).toEqual([item.id]);
  });

  it('simultaneous buys of the same item charge once', async () => {
    const s = setup();
    const g = await s.guest();
    s.grant(g.playerId, item.price * 3);
    const rs = await Promise.all([1, 2, 3, 4].map(() => s.call('POST', '/api/shop/buy', { itemId: item.id }, g.token)));
    expect(rs.filter((r) => r.status === 200)).toHaveLength(1);
    expect(rs.filter((r) => r.status === 409)).toHaveLength(3);
    expect(await s.balance(g.token)).toBe(item.price * 2);
  });

  it('a failure after charging rolls everything back', async () => {
    const s = setup();
    const g = await s.guest();
    s.grant(g.playerId, item.price);
    s.db.failWhen(/INSERT INTO purchases/);
    expect((await s.call('POST', '/api/shop/buy', { itemId: item.id }, g.token)).status).toBe(500);
    s.db.failWhen(null);
    expect(await s.balance(g.token)).toBe(item.price);
    expect(s.db.query('SELECT * FROM purchases')).toHaveLength(0);
  });
});

describe('daily reward', () => {
  it('can be claimed once per UTC day and the streak grows day by day', async () => {
    const s = setup();
    const g = await s.guest();
    expect((await s.call<MeResponse>('GET', '/api/me', undefined, g.token)).body.daily).toMatchObject({ canClaim: true, streak: 1 });
    const first = await s.call<DailyClaimResponse>('POST', '/api/daily/claim', undefined, g.token);
    expect(first.body).toMatchObject({ reward: DAILY_REWARDS[0], streak: 1, balance: DAILY_REWARDS[0] });
    const dup = await s.call('POST', '/api/daily/claim', undefined, g.token);
    expect(dup.status).toBe(409);
    expect(dup.body.error).toBe('already_claimed');
    expect((await s.call<MeResponse>('GET', '/api/me', undefined, g.token)).body.daily.canClaim).toBe(false);

    s.clock.t += DAY;
    const second = await s.call<DailyClaimResponse>('POST', '/api/daily/claim', undefined, g.token);
    expect(second.body).toMatchObject({ reward: DAILY_REWARDS[1], streak: 2 });
    expect(second.body.balance).toBe(DAILY_REWARDS[0]! + DAILY_REWARDS[1]!);
  });

  it('missing a day resets the streak', async () => {
    const s = setup();
    const g = await s.guest();
    await s.call('POST', '/api/daily/claim', undefined, g.token);
    s.clock.t += DAY;
    await s.call('POST', '/api/daily/claim', undefined, g.token);
    s.clock.t += 3 * DAY;
    const r = await s.call<DailyClaimResponse>('POST', '/api/daily/claim', undefined, g.token);
    expect(r.body).toMatchObject({ streak: 1, reward: DAILY_REWARDS[0] });
  });

  it('the day is decided by the server clock in UTC, at midnight', async () => {
    const s = setup();
    const g = await s.guest();
    s.clock.t = Date.UTC(2026, 11, 12, 23, 59, 59);
    await s.call('POST', '/api/daily/claim', undefined, g.token);
    s.clock.t = Date.UTC(2026, 11, 12, 23, 59, 59) + 500;
    expect((await s.call('POST', '/api/daily/claim', undefined, g.token)).status).toBe(409);
    s.clock.t = Date.UTC(2026, 11, 13, 0, 0, 1);
    expect((await s.call('POST', '/api/daily/claim', undefined, g.token)).status).toBe(200);
  });

  it('simultaneous claims pay once', async () => {
    const s = setup();
    const g = await s.guest();
    const rs = await Promise.all([1, 2, 3, 4, 5].map(() => s.call('POST', '/api/daily/claim', undefined, g.token)));
    expect(rs.filter((r) => r.status === 200)).toHaveLength(1);
    expect(await s.balance(g.token)).toBe(DAILY_REWARDS[0]);
    expect(s.db.query('SELECT * FROM ledger WHERE reason = ?', 'daily')).toHaveLength(1);
  });

  it('a failed claim leaves the streak and balance untouched', async () => {
    const s = setup();
    const g = await s.guest();
    s.db.failWhen(/UPDATE players SET daily_last_day/);
    expect((await s.call('POST', '/api/daily/claim', undefined, g.token)).status).toBe(500);
    s.db.failWhen(null);
    expect(await s.balance(g.token)).toBe(0);
    expect((await s.call('POST', '/api/daily/claim', undefined, g.token)).status).toBe(200);
  });
});

describe('ledger history', () => {
  it('lists transactions newest first with running balances', async () => {
    const s = setup();
    const g = await s.guest();
    await s.play(g.token, 1);
    s.clock.t += 1000;
    await s.call('POST', '/api/daily/claim', undefined, g.token);
    const r = await s.call<LedgerResponse>('GET', '/api/ledger', undefined, g.token);
    expect(r.body.entries.map((e) => e.reason)).toEqual(['daily', 'stage_clear']);
    expect(r.body.entries.map((e) => e.balanceAfter)).toEqual([STAGE_REWARD.easy + DAILY_REWARDS[0]!, STAGE_REWARD.easy]);
    expect((await s.call<LedgerResponse>('GET', '/api/ledger?limit=1', undefined, g.token)).body.entries).toHaveLength(1);
  });

  it('the balance always equals the sum of the ledger and balance_after matches', async () => {
    const s = setup();
    const g = await s.guest();
    for (const stage of [1, 2, 3, 4]) await s.play(g.token, stage);
    await s.call('POST', '/api/daily/claim', undefined, g.token);
    await s.call('POST', '/api/spend', { kind: 'hint', requestId: 'req-000001' }, g.token);
    const rows = s.db.query<{ delta: number; balance_after: number }>('SELECT delta, balance_after FROM ledger ORDER BY rowid');
    let running = 0;
    for (const row of rows) {
      running += row.delta;
      expect(row.balance_after).toBe(running);
    }
    expect(await s.balance(g.token)).toBe(running);
  });
});

/** Makes every finish batch collide with another writer: bumps the progress version just before the batch runs. */
function withVersionConflicts(s: ReturnType<typeof setup>, conflicts: number) {
  const real = s.env.DB;
  const state = { left: conflicts, batches: 0 };
  s.env.DB = new Proxy(real, {
    get(target, prop) {
      if (prop !== 'batch') return Reflect.get(target, prop).bind?.(target) ?? Reflect.get(target, prop);
      return (stmts: D1PreparedStatement[]) => {
        state.batches++;
        if (state.left > 0) {
          state.left--;
          s.db.query('UPDATE progress SET version = version + 1');
        }
        return target.batch(stmts);
      };
    },
  });
  return state;
}

describe('finishAttempt: version conflicts never lose or close the attempt', () => {
  const open = (s: ReturnType<typeof setup>) =>
    s.db.query<{ finished_at: number | null; outcome: string | null }>('SELECT finished_at, outcome FROM attempts')[0]!;

  it('repeated conflicts: 409 conflict, the attempt stays OPEN, nothing is written, and a resend then succeeds once', async () => {
    const s = setup();
    const g = await s.guest();
    const start = await s.call<AttemptStartResponse>('POST', '/api/attempt/start', { stage: 1 }, g.token);
    const versionBefore = s.db.query<{ version: number }>('SELECT version FROM progress')[0]!.version;
    const probe = withVersionConflicts(s, 99);
    const body = { attemptId: start.body.attemptId, result: { won: true, score: 10 } };

    const r = await s.call('POST', '/api/attempt/finish', body, g.token);
    expect(r.status).toBe(409);
    expect(r.body.error).toBe('conflict');
    expect(probe.batches).toBe(3); // MAX_FINISH_RETRIES
    expect(open(s)).toEqual({ finished_at: null, outcome: null }); // NOT closed without a recorded result
    expect(s.db.query<{ n: number }>('SELECT COUNT(*) AS n FROM ledger')[0]!.n).toBe(0);
    const state = JSON.parse(s.db.query<{ state_json: string }>('SELECT state_json FROM progress')[0]!.state_json);
    expect(state.currentStage).toBe(1);
    expect(state.stats.attempts).toBe(0);
    expect(s.db.query<{ version: number }>('SELECT version FROM progress')[0]!.version).toBe(versionBefore + 3); // only the interferer wrote

    probe.left = 0; // the other writer is gone: the SAME attempt can be sent again
    const ok = await s.call('POST', '/api/attempt/finish', body, g.token);
    expect(ok.status).toBe(200);
    expect(ok.body.coinsEarned).toBe(STAGE_REWARD.easy);
    expect(open(s).outcome).toBe('recorded');
    expect(await s.balance(g.token)).toBe(STAGE_REWARD.easy);
    expect((await s.call('POST', '/api/attempt/finish', body, g.token)).body.error).toBe('already_recorded');
    expect(await s.balance(g.token)).toBe(STAGE_REWARD.easy);
  });

  it('a conflict that clears within the retries is recorded once, with one reward', async () => {
    const s = setup();
    const g = await s.guest();
    const start = await s.call<AttemptStartResponse>('POST', '/api/attempt/start', { stage: 1 }, g.token);
    const probe = withVersionConflicts(s, 2);
    const r = await s.call('POST', '/api/attempt/finish', { attemptId: start.body.attemptId, result: { won: true, score: 10 } }, g.token);
    expect(r.status).toBe(200);
    expect(probe.batches).toBe(3);
    expect(open(s).outcome).toBe('recorded');
    expect(await s.balance(g.token)).toBe(STAGE_REWARD.easy);
    expect(s.db.query<{ n: number }>("SELECT COUNT(*) AS n FROM ledger WHERE reason = 'stage_clear'")[0]!.n).toBe(1);
  });

  it('a conflict while the same attempt is closed by another request pays nothing twice', async () => {
    const s = setup();
    const g = await s.guest();
    const start = await s.call<AttemptStartResponse>('POST', '/api/attempt/start', { stage: 1 }, g.token);
    const body = { attemptId: start.body.attemptId, result: { won: true, score: 10 } };
    const real = s.env.DB;
    let raced = false;
    s.env.DB = new Proxy(real, {
      get(target, prop) {
        if (prop !== 'batch') return Reflect.get(target, prop).bind?.(target) ?? Reflect.get(target, prop);
        return async (stmts: D1PreparedStatement[]) => {
          if (!raced) {
            raced = true;
            s.env.DB = real; // the rival request goes through the unwrapped database and wins
            await s.call('POST', '/api/attempt/finish', body, g.token);
          }
          return target.batch(stmts);
        };
      },
    });
    const r = await s.call('POST', '/api/attempt/finish', body, g.token);
    expect(r.status).toBe(409);
    expect(r.body.error).toBe('already_recorded');
    expect(await s.balance(g.token)).toBe(STAGE_REWARD.easy);
  });
});

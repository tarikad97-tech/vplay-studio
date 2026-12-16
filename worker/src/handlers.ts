import type {
  AttemptFinishResponse,
  AttemptStartResponse,
  BuyResponse,
  DailyClaimResponse,
  ImportResponse,
  LedgerEntry,
  LedgerResponse,
  MeResponse,
  SpendResponse,
} from '../../src/core/api-types';
import { GROUP_SIZE, levelForStage, tierForLevel, type ChallengeResult, type FailReason } from '../../src/core/challenge';
import {
  GROUP_BONUS,
  HINT_COST,
  dailyStatus,
  idemKey,
  stageReward,
  utcDay,
} from '../../src/core/economy';
import type { GameId } from '../../src/core/games';
import { ProgressError, applyResult, type ProgressState, type StageRecord } from '../../src/core/progress';
import { SHOP_CATALOG } from '../../src/core/shop-catalog';
import { StagePlanService, isValidPlan, type StageGroup } from '../../src/core/stage-plan';
import type { Deps, Env } from './env';
import { ApiError, isRecord } from './http';
import { D1PlanStore, getBalance, hasLedgerKey, ledgerInsert, loadProgress, progressUpdate } from './store';

const FAIL_REASONS: readonly FailReason[] = ['overflow', 'timeout', 'out_of_moves', 'wrong_pick', 'stuck'];
const MAX_SCORE = 1_000_000;
const MAX_IMPORT_GROUPS = 250;
const MAX_PLAN_GROUP_INDEX = 100_000;

/* ---------------------------------------------------------------------------------------------- validation */
function bad(message: string): never {
  throw new ApiError(400, 'bad_request', message);
}

function intIn(v: unknown, min: number, max: number, name: string): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) bad(`${name} must be an integer in ${min}..${max}`);
  return v;
}

function parseResult(v: unknown): ChallengeResult {
  if (!isRecord(v)) bad('result must be an object');
  if (typeof v.won !== 'boolean') bad('result.won must be a boolean');
  const result: ChallengeResult = { won: v.won, score: intIn(v.score, 0, MAX_SCORE, 'result.score') };
  if (v.moves !== undefined) result.moves = intIn(v.moves, 0, 1_000_000, 'result.moves');
  if (v.reason !== undefined) {
    if (typeof v.reason !== 'string' || !FAIL_REASONS.includes(v.reason as FailReason)) bad('result.reason is invalid');
    result.reason = v.reason as FailReason;
  }
  // result.timeMs from the client is ignored on purpose: the server measures the time itself.
  return result;
}

function parseRequestId(v: unknown): string {
  if (typeof v !== 'string' || !/^[A-Za-z0-9_-]{8,64}$/.test(v)) bad('requestId must be 8-64 chars of [A-Za-z0-9_-]');
  return v;
}

function minWinMs(env: Env): number {
  const n = Number.parseInt(env.MIN_WIN_MS ?? '', 10);
  return Number.isFinite(n) && n >= 0 ? n : 3000;
}

function planService(env: Env, deps: Deps, playerId: string): StagePlanService {
  return new StagePlanService(new D1PlanStore(env.DB, playerId, deps.now), deps.rng);
}

async function ownedItems(db: D1Database, playerId: string): Promise<string[]> {
  const r = await db.prepare('SELECT item_id FROM purchases WHERE player_id = ?1 ORDER BY item_id').bind(playerId).all<{ item_id: string }>();
  return r.results.map((x) => x.item_id);
}

async function dailyRow(db: D1Database, playerId: string): Promise<{ last: string | null; streak: number }> {
  const row = await db
    .prepare('SELECT daily_last_day, daily_streak FROM players WHERE id = ?1')
    .bind(playerId)
    .first<{ daily_last_day: string | null; daily_streak: number }>();
  return { last: row?.daily_last_day ?? null, streak: row?.daily_streak ?? 0 };
}

/* ---------------------------------------------------------------------------------------------- read endpoints */
export async function me(env: Env, deps: Deps, playerId: string): Promise<MeResponse> {
  const [{ state }, balance, daily, owned] = await Promise.all([
    loadProgress(env.DB, playerId),
    getBalance(env.DB, playerId),
    dailyRow(env.DB, playerId),
    ownedItems(env.DB, playerId),
  ]);
  return {
    playerId,
    balance,
    currentStage: state.currentStage,
    daily: dailyStatus(daily.last, daily.streak, utcDay(deps.now())),
    owned,
  };
}

export async function getProgress(env: Env, playerId: string): Promise<ProgressState> {
  return (await loadProgress(env.DB, playerId)).state;
}

/** The plan is generated on the server. A player can only see up to the group after their current one. */
export async function getPlanGroup(env: Env, deps: Deps, playerId: string, groupIndex: number): Promise<StageGroup> {
  if (!Number.isInteger(groupIndex) || groupIndex < 0 || groupIndex > MAX_PLAN_GROUP_INDEX) bad('Invalid group index');
  const { state } = await loadProgress(env.DB, playerId);
  const reachable = Math.floor((state.currentStage - 1) / GROUP_SIZE) + 1;
  if (groupIndex > reachable) throw new ApiError(403, 'locked', 'That part of the plan is not available yet');
  return planService(env, deps, playerId).getGroup(groupIndex);
}

export async function listLedger(env: Env, playerId: string, limitParam: string | null): Promise<LedgerResponse> {
  const limit = Math.min(100, Math.max(1, Number.parseInt(limitParam ?? '50', 10) || 50));
  const r = await env.DB
    .prepare('SELECT id, delta, reason, balance_after, created_at FROM ledger WHERE player_id = ?1 ORDER BY created_at DESC, rowid DESC LIMIT ?2')
    .bind(playerId, limit)
    .all<{ id: string; delta: number; reason: LedgerEntry['reason']; balance_after: number; created_at: number }>();
  return {
    entries: r.results.map((x) => ({ id: x.id, delta: x.delta, reason: x.reason, balanceAfter: x.balance_after, createdAt: x.created_at })),
  };
}

/* ---------------------------------------------------------------------------------------------- attempts */
export async function startAttempt(env: Env, deps: Deps, playerId: string, body: unknown): Promise<AttemptStartResponse> {
  if (!isRecord(body)) bad('Body must be an object');
  const stage = intIn(body.stage, 1, 10_000_000, 'stage');
  const { state } = await loadProgress(env.DB, playerId);
  if (stage > state.currentStage) throw new ApiError(403, 'locked', `Stage ${stage} is locked`);
  const spec = await planService(env, deps, playerId).getStageSpec(stage);
  const now = deps.now();
  const attemptId = crypto.randomUUID();
  await env.DB.batch([
    // housekeeping: abandoned attempts older than a day
    env.DB.prepare('DELETE FROM attempts WHERE player_id = ?1 AND finished_at IS NULL AND started_at < ?2').bind(playerId, now - 86_400_000),
    env.DB
      .prepare('INSERT INTO attempts (id, player_id, stage, game, started_at) VALUES (?1, ?2, ?3, ?4, ?5)')
      .bind(attemptId, playerId, stage, spec.game, now),
  ]);
  return { attemptId, stage, game: spec.game };
}

interface AttemptRow {
  id: string;
  stage: number;
  game: GameId;
  started_at: number;
  finished_at: number | null;
  outcome: 'recorded' | 'too_fast' | null;
}

/** A finish for an attempt that is already closed: say HOW it was closed, so a re-send after a lost response can be
 *  told apart — recorded (the earlier request worked) vs rejected as too fast (it never counted). */
function closedError(outcome: AttemptRow['outcome']): ApiError {
  return outcome === 'too_fast'
    ? new ApiError(422, 'too_fast', 'Result rejected: finished faster than possible')
    : new ApiError(409, 'already_recorded', 'This attempt was already recorded');
}

const MAX_FINISH_RETRIES = 3;

export async function finishAttempt(env: Env, deps: Deps, playerId: string, body: unknown): Promise<AttemptFinishResponse> {
  if (!isRecord(body)) bad('Body must be an object');
  const attemptId = typeof body.attemptId === 'string' && body.attemptId.length <= 64 ? body.attemptId : bad('attemptId is invalid');
  const parsed = parseResult(body.result);
  const now = deps.now();

  const attempt = await env.DB
    .prepare('SELECT id, stage, game, started_at, finished_at, outcome FROM attempts WHERE id = ?1 AND player_id = ?2')
    .bind(attemptId, playerId)
    .first<AttemptRow>();
  if (!attempt) throw new ApiError(404, 'not_found', 'Attempt not found');
  if (attempt.finished_at !== null) throw closedError(attempt.outcome);

  const elapsed = Math.max(0, now - attempt.started_at);
  const closeAttempt = (outcome: 'recorded' | 'too_fast'): D1PreparedStatement =>
    env.DB
      .prepare(`UPDATE attempts SET finished_at = ?1, outcome = ?3 WHERE id = ?2 AND finished_at IS NULL${outcome === 'recorded' ? ' AND changes() > 0' : ''}`)
      .bind(now, attempt.id, outcome);

  if (parsed.won && elapsed < minWinMs(env)) {
    // Close the attempt so the claim cannot be retried with other values to probe the limit.
    await closeAttempt('too_fast').run();
    throw new ApiError(422, 'too_fast', 'Result rejected: finished faster than possible');
  }
  const result: ChallengeResult = { ...parsed, timeMs: elapsed };

  // Saving progress, closing the attempt and paying the reward are ONE batch (a transaction), ordered so that
  // each step runs only if the one before it changed a row:
  //   1. progress UPDATE   — needs the expected `version` AND the attempt still open
  //   2. close the attempt — chained to 1, so an attempt is NEVER closed unless its result was recorded
  //   3. ledger inserts    — chained to 2 (and to each other), so coins are paid only with a recorded result
  // If progress changed in between (version conflict) nothing is written at all; the attempt stays open and
  // we re-read and retry. A database error rolls everything back, so the client can safely resend.
  for (let i = 0; i < MAX_FINISH_RETRIES; i++) {
    if (i > 0) {
      const again = await env.DB.prepare('SELECT finished_at, outcome FROM attempts WHERE id = ?1 AND player_id = ?2').bind(attempt.id, playerId).first<Pick<AttemptRow, 'finished_at' | 'outcome'>>();
      if (!again) throw new ApiError(404, 'not_found', 'Attempt not found');
      if (again.finished_at !== null) throw closedError(again.outcome);
    }
    const { state, version } = await loadProgress(env.DB, playerId);
    let applied;
    try {
      applied = applyResult(state, { stage: attempt.stage, game: attempt.game }, result, now);
    } catch (e) {
      if (e instanceof ProgressError) throw new ApiError(403, 'locked', e.message);
      throw e;
    }
    const { outcome } = applied;

    const tier = tierForLevel(levelForStage(attempt.stage));
    const reward = outcome.firstClear ? stageReward(tier) : 0;
    const groupIndex = Math.floor((attempt.stage - 1) / GROUP_SIZE);
    const bonus = outcome.groupCompleted ? GROUP_BONUS : 0;

    const statements: D1PreparedStatement[] = [progressUpdate(env.DB, playerId, applied.state, version, attempt.id), closeAttempt('recorded')];
    if (reward > 0) {
      statements.push(
        ledgerInsert(env.DB, { playerId, delta: reward, reason: 'stage_clear', idemKey: idemKey.stageClear(attempt.stage), now, afterWrite: true }),
      );
      if (bonus > 0) {
        statements.push(
          ledgerInsert(env.DB, { playerId, delta: bonus, reason: 'group_bonus', idemKey: idemKey.groupBonus(groupIndex), now, afterWrite: true }),
        );
      }
    }
    const results = await env.DB.batch(statements);
    if (results[0]!.meta.changes !== 1) continue; // version conflict (or attempt closed meanwhile): re-check and retry

    const earned = reward > 0 && results[2]?.meta.changes === 1 ? reward : 0;
    const bonusPaid = bonus > 0 && results[3]?.meta.changes === 1 ? bonus : 0;
    return {
      outcome,
      coinsEarned: earned,
      groupBonus: bonusPaid,
      balance: await getBalance(env.DB, playerId),
      currentStage: applied.state.currentStage,
    };
  }
  throw new ApiError(409, 'conflict', 'Could not record the result, please try again');
}

/* ---------------------------------------------------------------------------------------------- spend / buy / daily */
export async function spend(env: Env, deps: Deps, playerId: string, body: unknown): Promise<SpendResponse> {
  if (!isRecord(body)) bad('Body must be an object');
  if (body.kind !== 'hint') bad('Unknown spend kind');
  const key = `hint:${parseRequestId(body.requestId)}`;
  const res = await ledgerInsert(env.DB, { playerId, delta: -HINT_COST, reason: 'hint', idemKey: key, now: deps.now() }).run();
  if (res.meta.changes === 1) return { ok: true, balance: await getBalance(env.DB, playerId), duplicate: false };
  if (await hasLedgerKey(env.DB, playerId, key)) return { ok: true, balance: await getBalance(env.DB, playerId), duplicate: true };
  throw new ApiError(402, 'insufficient_funds', 'Not enough coins');
}

export async function buy(env: Env, deps: Deps, playerId: string, body: unknown): Promise<BuyResponse> {
  if (!isRecord(body)) bad('Body must be an object');
  const item = typeof body.itemId === 'string' ? SHOP_CATALOG.find((i) => i.id === body.itemId) : undefined;
  if (!item) throw new ApiError(404, 'not_found', 'Unknown item');
  if ((await ownedItems(env.DB, playerId)).includes(item.id)) throw new ApiError(409, 'already_owned', 'Item already owned');
  const now = deps.now();
  // Price comes from the server's catalogue; one transaction: charge + grant ownership.
  const results = await env.DB.batch([
    ledgerInsert(env.DB, { playerId, delta: -item.price, reason: 'purchase', idemKey: idemKey.purchase(item.id), now }),
    env.DB
      .prepare('INSERT INTO purchases (player_id, item_id, price, created_at) SELECT ?1, ?2, ?3, ?4 WHERE changes() > 0')
      .bind(playerId, item.id, item.price, now),
  ]);
  if (results[0]!.meta.changes !== 1) {
    if ((await ownedItems(env.DB, playerId)).includes(item.id)) throw new ApiError(409, 'already_owned', 'Item already owned');
    throw new ApiError(402, 'insufficient_funds', 'Not enough coins');
  }
  return { ok: true, balance: await getBalance(env.DB, playerId), owned: await ownedItems(env.DB, playerId) };
}

export async function claimDaily(env: Env, deps: Deps, playerId: string): Promise<DailyClaimResponse> {
  const now = deps.now();
  const today = utcDay(now);
  const row = await dailyRow(env.DB, playerId);
  const status = dailyStatus(row.last, row.streak, today);
  if (!status.canClaim) throw new ApiError(409, 'already_claimed', 'Daily reward already claimed today');
  const results = await env.DB.batch([
    ledgerInsert(env.DB, { playerId, delta: status.reward, reason: 'daily', idemKey: idemKey.daily(today), now }),
    env.DB
      .prepare('UPDATE players SET daily_last_day = ?1, daily_streak = ?2 WHERE id = ?3 AND changes() > 0')
      .bind(today, status.streak, playerId),
  ]);
  if (results[0]!.meta.changes !== 1) throw new ApiError(409, 'already_claimed', 'Daily reward already claimed today');
  return { ok: true, reward: status.reward, streak: status.streak, balance: await getBalance(env.DB, playerId) };
}

/* ---------------------------------------------------------------------------------------------- one-time import */
function validateImport(body: unknown): { plan: StageGroup[]; progress: ProgressState } {
  if (!isRecord(body) || !Array.isArray(body.plan) || !isRecord(body.progress)) bad('plan and progress are required');
  if (body.plan.length < 1 || body.plan.length > MAX_IMPORT_GROUPS) bad(`plan must have 1..${MAX_IMPORT_GROUPS} groups`);
  const plan = body.plan as StageGroup[];
  if (!plan.every((g) => isRecord(g) && Array.isArray(g.order) && Array.isArray(g.seeds))) bad('plan has invalid groups');
  if (!isValidPlan(plan)) bad('plan is not a valid stage plan');

  const p = body.progress as Record<string, unknown>;
  if (p.version !== 1) bad('progress.version must be 1');
  const currentStage = intIn(p.currentStage, 1, plan.length * GROUP_SIZE, 'progress.currentStage');
  const stats = p.stats;
  if (!isRecord(stats)) bad('progress.stats is required');
  const cleanStats = {
    attempts: intIn(stats.attempts, 0, 1e9, 'stats.attempts'),
    wins: intIn(stats.wins, 0, 1e9, 'stats.wins'),
    losses: intIn(stats.losses, 0, 1e9, 'stats.losses'),
  };
  if (!isRecord(p.records)) bad('progress.records is required');
  const records: Record<number, StageRecord> = {};
  for (const [key, raw] of Object.entries(p.records)) {
    const stage = intIn(Number(key), 1, currentStage, 'record stage');
    if (!isRecord(raw)) bad('record is invalid');
    const planned = plan[Math.floor((stage - 1) / GROUP_SIZE)]!.order[(stage - 1) % GROUP_SIZE]!;
    if (raw.stage !== stage || raw.game !== planned) bad(`record ${stage} does not match the plan`);
    const attempts = intIn(raw.attempts, 0, 1e9, 'record.attempts');
    const wins = intIn(raw.wins, 0, attempts, 'record.wins');
    const nullableInt = (v: unknown, name: string): number | null => (v === null ? null : intIn(v, 0, 1e12, name));
    records[stage] = {
      stage,
      game: planned,
      attempts,
      wins,
      bestScore: intIn(raw.bestScore, 0, MAX_SCORE, 'record.bestScore'),
      bestMoves: nullableInt(raw.bestMoves, 'record.bestMoves'),
      bestTimeMs: nullableInt(raw.bestTimeMs, 'record.bestTimeMs'),
      firstClearedAt: nullableInt(raw.firstClearedAt, 'record.firstClearedAt'),
    };
  }
  return { plan, progress: { version: 1, currentStage, records, stats: cleanStats } };
}

/** Copies the device's saved plan + progress into a brand-new server account, once. It never pays coins
 *  (rewards come only from results the server itself recorded) and it is refused if the account has any data. */
export async function importLocal(env: Env, deps: Deps, playerId: string, body: unknown): Promise<ImportResponse> {
  const { plan, progress } = validateImport(body);
  const { version } = await loadProgress(env.DB, playerId);
  const existing = await env.DB.prepare('SELECT COUNT(*) AS n FROM plan_groups WHERE player_id = ?1').bind(playerId).first<{ n: number }>();
  const attempts = await env.DB.prepare('SELECT COUNT(*) AS n FROM attempts WHERE player_id = ?1').bind(playerId).first<{ n: number }>();
  if (version !== 0 || (existing?.n ?? 0) > 0 || (attempts?.n ?? 0) > 0) {
    throw new ApiError(409, 'conflict', 'This account already has data; nothing was imported');
  }
  const now = deps.now();
  const results = await env.DB.batch([
    progressUpdate(env.DB, playerId, progress, 0),
    ...plan.map((g) =>
      env.DB
        .prepare('INSERT INTO plan_groups (player_id, group_index, order_json, seeds_json, created_at) SELECT ?1, ?2, ?3, ?4, ?5 WHERE changes() > 0')
        .bind(playerId, g.groupIndex, JSON.stringify(g.order), JSON.stringify(g.seeds), now),
    ),
  ]);
  if (results[0]!.meta.changes !== 1) throw new ApiError(409, 'conflict', 'This account already has data; nothing was imported');
  return { ok: true, groups: plan.length, currentStage: progress.currentStage };
}

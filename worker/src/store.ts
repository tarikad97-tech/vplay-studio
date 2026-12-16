import { emptyProgress, type ProgressState } from '../../src/core/progress';
import type { LedgerReason } from '../../src/core/economy';
import type { StageGroup, StagePlanStore } from '../../src/core/stage-plan';
import type { GameId } from '../../src/core/games';

/** ---- Ledger ---------------------------------------------------------------------------------------------
 *  The balance is SUM(delta). Every change is ONE conditional INSERT, so there is no read-then-write window:
 *  - `INSERT OR IGNORE` + UNIQUE(player_id, idem_key)  → a reward/charge with the same key happens at most once;
 *  - the WHERE guard refuses a charge that would take the balance below zero (and the table has a CHECK too);
 *  - `afterWrite: true` adds `changes() > 0`, chaining the insert to the statement just before it in a batch, so
 *    it only applies if that statement did (batches are transactions in D1). */
export interface LedgerInsert {
  playerId: string;
  delta: number;
  reason: LedgerReason;
  idemKey: string;
  now: number;
  afterWrite?: boolean;
}

export function ledgerInsert(db: D1Database, e: LedgerInsert): D1PreparedStatement {
  if (!Number.isInteger(e.delta) || e.delta === 0) throw new RangeError('delta must be a non-zero integer');
  const bal = '(SELECT COALESCE(SUM(delta), 0) FROM ledger WHERE player_id = ?2)';
  return db
    .prepare(
      `INSERT OR IGNORE INTO ledger (id, player_id, delta, reason, idem_key, balance_after, created_at)
       SELECT ?1, ?2, ?3, ?4, ?5, ${bal} + ?3, ?6
       WHERE (?3 > 0 OR ${bal} + ?3 >= 0)${e.afterWrite ? ' AND changes() > 0' : ''}`,
    )
    .bind(crypto.randomUUID(), e.playerId, e.delta, e.reason, e.idemKey, e.now);
}

export async function getBalance(db: D1Database, playerId: string): Promise<number> {
  const row = await db
    .prepare('SELECT COALESCE(SUM(delta), 0) AS balance FROM ledger WHERE player_id = ?1')
    .bind(playerId)
    .first<{ balance: number }>();
  return row?.balance ?? 0;
}

export async function hasLedgerKey(db: D1Database, playerId: string, idemKey: string): Promise<boolean> {
  const row = await db
    .prepare('SELECT 1 AS x FROM ledger WHERE player_id = ?1 AND idem_key = ?2')
    .bind(playerId, idemKey)
    .first();
  return row !== null;
}

/** ---- Progress ------------------------------------------------------------------------------------------- */
export interface VersionedProgress {
  state: ProgressState;
  version: number;
}

export async function loadProgress(db: D1Database, playerId: string): Promise<VersionedProgress> {
  const read = () =>
    db
      .prepare('SELECT state_json, version FROM progress WHERE player_id = ?1')
      .bind(playerId)
      .first<{ state_json: string; version: number }>();
  let row = await read();
  if (!row) {
    await db
      .prepare('INSERT OR IGNORE INTO progress (player_id, state_json, version) VALUES (?1, ?2, 0)')
      .bind(playerId, JSON.stringify(emptyProgress()))
      .run();
    row = await read();
  }
  if (!row) throw new Error('Progress row missing after insert');
  return { state: JSON.parse(row.state_json) as ProgressState, version: row.version };
}

/** Optimistic update: applies only if nobody changed the row since `expectedVersion` was read.
 *  The write is the FIRST statement of a finish batch: everything after it is chained to it with changes() > 0. */
export function progressUpdate(
  db: D1Database,
  playerId: string,
  state: ProgressState,
  expectedVersion: number,
  /** When given, the update also requires this attempt to still be open (not yet finished). */
  openAttemptId?: string,
): D1PreparedStatement {
  const guard = openAttemptId === undefined ? '' : ' AND EXISTS (SELECT 1 FROM attempts WHERE id = ?4 AND player_id = ?2 AND finished_at IS NULL)';
  const stmt = db.prepare(`UPDATE progress SET state_json = ?1, version = version + 1 WHERE player_id = ?2 AND version = ?3${guard}`);
  return openAttemptId === undefined
    ? stmt.bind(JSON.stringify(state), playerId, expectedVersion)
    : stmt.bind(JSON.stringify(state), playerId, expectedVersion, openAttemptId);
}

/** ---- Stage plan (server side of the StagePlanStore port) -------------------------------------------------- */
interface PlanRow {
  group_index: number;
  order_json: string;
  seeds_json: string;
}

function toGroup(r: PlanRow): StageGroup {
  return { groupIndex: r.group_index, order: JSON.parse(r.order_json) as GameId[], seeds: JSON.parse(r.seeds_json) as number[] };
}

/** INSERT OR IGNORE + read back: the first writer wins and a stored group is never overwritten. */
export class D1PlanStore implements StagePlanStore {
  constructor(
    private readonly db: D1Database,
    private readonly playerId: string,
    private readonly now: () => number,
  ) {}

  private async read(groupIndex: number): Promise<StageGroup | null> {
    const row = await this.db
      .prepare('SELECT group_index, order_json, seeds_json FROM plan_groups WHERE player_id = ?1 AND group_index = ?2')
      .bind(this.playerId, groupIndex)
      .first<PlanRow>();
    return row ? toGroup(row) : null;
  }

  get(groupIndex: number): Promise<StageGroup | null> {
    return this.read(groupIndex);
  }

  async putIfAbsent(group: StageGroup): Promise<StageGroup> {
    await this.db
      .prepare('INSERT OR IGNORE INTO plan_groups (player_id, group_index, order_json, seeds_json, created_at) VALUES (?1, ?2, ?3, ?4, ?5)')
      .bind(this.playerId, group.groupIndex, JSON.stringify(group.order), JSON.stringify(group.seeds), this.now())
      .run();
    const stored = await this.read(group.groupIndex);
    if (!stored) throw new Error('Plan group missing after insert');
    return stored;
  }
}

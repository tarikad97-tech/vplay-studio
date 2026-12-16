import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

// node:sqlite is loaded through require: Vite's resolver does not know this newer builtin.
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');

const MIGRATIONS = ['0001_init.sql', '0002_attempt_outcome.sql'].map((f) => fileURLToPath(new URL(`../migrations/${f}`, import.meta.url)));

type Params = (string | number | null)[];
interface Meta {
  changes: number;
}
interface Result<T = unknown> {
  success: true;
  results: T[];
  meta: Meta;
}

export interface TestDb {
  /** The object handed to the Worker as `env.DB`. */
  d1: D1Database;
  /** Raw SQL for assertions. */
  query<T = Record<string, unknown>>(sql: string, ...params: Params): T[];
  /** Makes any statement whose SQL matches throw (simulates a D1 outage). Return to normal with `failWhen(null)`. */
  failWhen(match: RegExp | null): void;
  /** Counts statements executed, by regex, since creation. */
  count(match: RegExp): number;
}

/** A D1 look-alike over real SQLite: same SQL dialect, `?1` params, `meta.changes`, and `batch()` as one
 *  transaction. The batch body has no `await`, so — as in D1 — nothing interleaves inside a batch. */
export function createTestDb(): TestDb {
  const db = new DatabaseSync(':memory:');
  for (const m of MIGRATIONS) db.exec(readFileSync(m, 'utf8'));
  let failure: RegExp | null = null;
  const executed: string[] = [];

  const guard = (sql: string): void => {
    executed.push(sql);
    if (failure && failure.test(sql)) throw new Error('D1_ERROR: simulated outage');
  };
  const isRead = (sql: string): boolean => /^\s*select/i.test(sql);

  class Statement {
    constructor(
      readonly sql: string,
      readonly params: Params = [],
    ) {}
    bind(...params: Params): Statement {
      return new Statement(this.sql, params);
    }
    execute(): Result {
      guard(this.sql);
      const st = db.prepare(this.sql);
      if (isRead(this.sql)) return { success: true, results: st.all(...this.params) as unknown[], meta: { changes: 0 } };
      const r = st.run(...this.params);
      return { success: true, results: [], meta: { changes: Number(r.changes) } };
    }
    async first<T>(): Promise<T | null> {
      guard(this.sql);
      return (db.prepare(this.sql).get(...this.params) as T | undefined) ?? null;
    }
    async all<T>(): Promise<Result<T>> {
      return this.execute() as Result<T>;
    }
    async run(): Promise<Result> {
      return this.execute();
    }
  }

  const d1 = {
    prepare: (sql: string) => new Statement(sql),
    async batch(statements: Statement[]): Promise<Result[]> {
      db.exec('BEGIN');
      try {
        const out = statements.map((s) => s.execute());
        db.exec('COMMIT');
        return out;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
  } as unknown as D1Database;

  return {
    d1,
    query: <T>(sql: string, ...params: Params) => db.prepare(sql).all(...params) as T[],
    failWhen: (m) => {
      failure = m;
    },
    count: (m) => executed.filter((s) => m.test(s)).length,
  };
}

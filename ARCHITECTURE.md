# Mini Arcade World — Architecture

## Stack (and why)
- **Vite + TypeScript (strict)** — fast builds, typed modules, tiny output.
- **PWA** via `vite-plugin-pwa` (installable, offline shell).
- **Phaser** (Screw Puzzle, Color Sort), **Three.js + Rapier/Matter** (Marble Race, Fruit Merge) — loaded lazily per game so the shell stays small.
- **Cloudflare Workers + D1 (+R2)** — server-authoritative coins, progress, accounts (phase 3: built — see "Server, D1 and Coins" below).
- No UI framework: scenes are plain TS modules (`h()` helper) to keep mobile performance high.

## Layout (current, after phase 3)
```
src/
  main.ts            boot: loading screen, routes, router start
  core/              logic with no DOM (except dom/router/i18n helpers)
    router.ts          hash router with scene lifecycle
    i18n.ts            ar/en dictionaries, RTL/LTR switch
    storage.ts         localStorage wrapper (set = best effort, setStrict = throws)
    dom.ts             h() element helper
    games.ts           GameId, GAME_IDS, GAMES (name/desc/phase/accent per challenge)
    challenge.ts       StageSpec, ChallengeResult, level/tier (DOM-free so the Worker can import it)
    rng.ts             random sources + shuffle
    stage-plan.ts      Random Shuffle, StagePlanService, StagePlanStore port
    progress.ts        applyResult (pure), ProgressService, ProgressStore port
    marble-session.ts  Marble Race pick → reveal → settle state machine
    home-model.ts      pure view-model for the home screen
    screen-data.ts     loadProgressAndBalance / readBalanceSafely
    wallet.ts          WalletReader port (+ unavailableWallet for local mode)
    economy.ts         coin amounts, daily-streak rules, idempotency keys (shared with the Worker, DOM-free)
    api-types.ts       wire types of the HTTP API (shared with the Worker)
    api.ts             ApiClient: guest identity, auth, timeouts, ApiError / ApiNetworkError / IdentityStorageError
    remote.ts          RemotePlanStore, RemoteProgress, RemoteWallet (server-backed adapters of the same ports)
    stage-runner.ts    StageRunner: start attempt, send result once (safe retries), hints; builds ChallengeContext
    migrate-local.ts   one-time import of the device's saved plan + progress into a new server account
    challenge-module.ts ChallengeModule / ChallengeHandle / ChallengeContext (DOM-bound half of the contract)
    profile.ts         local display name
    shop-catalog.ts    provisional shop items and prices
    app.ts             composition root: remote (server) by default, `VITE_STORAGE_MODE=local` = phase-2 behaviour
    stores/            plan-store.ts, progress-store.ts (memory + localStorage adapters)
  i18n/              ar.ts / en.ts (typed keys)
  scenes/            home, profile, shop, stage, not-found
  ui/                icons.ts (SVG), components.ts (3D buttons, coin chip, header, avatar), sheet.ts, loading.ts
  styles/            tokens.css (design tokens), base.css, components.css
  games/             one folder per challenge (added in phases 4–7)
worker/              Cloudflare Worker + D1 (phase 3)
  wrangler.toml      binding DB, vars (MIN_WIN_MS), migrations_dir
  migrations/        0001_init.sql, 0002_attempt_outcome.sql
  src/               index.ts (router), handlers.ts, store.ts (ledger/progress/plan SQL), auth.ts, http.ts, env.ts
  test/              D1 shim over node:sqlite + API, import, client and SQL-behaviour tests
public/              icons, logo, backgrounds
```
Tests sit beside the code (`*.test.ts`, run with `npm test`).

### Screens (hash routes)
| Route | Scene | Notes |
|---|---|---|
| `/` | `home` | stage number, tier, next challenge, group stepper, PLAY/CONTINUE, daily reward sheet (real claim), shop, profile |
| `/stage/:n` | `stage` | checks the stage is unlocked (else back to `/`), shows the challenge; challenge modules mount here in phases 4–7 (placeholder until then) |
| `/profile` | `profile` | name (local), stats from progress, wins per challenge, best results, recent coin activity (server ledger) |
| `/shop` | `shop` | category tabs, provisional items/prices; **Buy** charges through the server, owned items show "Owned" (local mode: "coming soon") |

Error handling on screens: a server/connection failure shows "could not reach the server" with retry; a local storage failure keeps its own message. A failure to read the coin balance only turns it into "—" and never blocks a screen. A failure to load progress or the stage plan is **not** hidden: the screen shows an error message with a retry button.

## Rules
- Each game = a `ChallengeModule` (`core/challenge.ts`): it receives a `StageSpec` and reports a `ChallengeResult`. No code is duplicated between games.
- Coins are **server-owned**: the client only requests actions; the Worker validates, writes a ledger row in D1, de-duplicates rewards by idempotency key.
- Marble Race outcome is computed by physics with a server-issued seed, never from the player's pick.
- Virtual coins only — no real money.

## Single-game stage system (phase 1.5)
One game, endless stages; each stage is one challenge (Screw / Color Sort / Fruit Merge / Marble Race).

- **Plan:** stage `n` → group `floor((n-1)/4)`, slot `(n-1)%4`. Each group is a random permutation of the four games; its first game never equals the last game of the previous group, so no game repeats in consecutive stages. 18 of 24 permutations are valid and are drawn uniformly (rejection sampling).
- **Immutability:** the generated order (and a seed per stage) is stored, not recomputed. `StagePlanStore.putIfAbsent` never overwrites. `StagePlanService.prefetch` can pre-generate the next group; the current screens only generate what they display.
- **Difficulty:** `level = group + 1`, tiers 1–10 easy, 11–30 medium, 31–60 hard, 61+ pro. Each game derives its own parameters from `level` and `seed`.
- **Progress:** `applyResult` is a pure function. Win on the current stage advances; loss allows retry; replays update bests only. Only the first win yields a `rewardKey` (`first_clear:<stage>`) and group completion is flagged for the group bonus. Coin amounts belong to phase 3.
- **Marble Race:** `MarbleRaceSession` enforces one pick of five, commit before reveal, fresh seed per attempt, immutable result.
- **Storage ports:** `StagePlanStore` and `ProgressStore`. Today: memory (tests) and localStorage (guest). Phase 3: a Cloudflare D1 adapter implements the same interfaces and the Guest ID replaces the `namespace`; no logic changes.

### Storage guarantees and limits (localStorage adapters)
- **Saved means saved (plan):** `LocalPlanStore.putIfAbsent` resolves only after the write succeeded and was read back. If the browser refuses the write (quota, private mode) or it did not persist, it rejects with `PlanStorageError`; the service then serves no stage from that group, and nothing is cached, so a retry generates and saves cleanly. Already saved groups are never affected.
- **Saved means saved (progress):** `LocalProgressStore.save` uses `storage.setStrict` and rejects with `ProgressStorageError` if the write is refused. `ProgressService` then keeps its previous state and does not record the result, so the player is never told progress was saved when it was not. (It does not read back after writing, unlike the plan store.)
- **Within one tab:** plan writes are atomic (read-check-write runs without an `await`), so concurrent calls converge on the first write.
- **Across tabs/windows: no atomic guarantee.** localStorage has no compare-and-set or cross-tab lock. Two tabs creating the same new group simultaneously can each write their own order; the last write wins and the losing tab may already have shown stages from its discarded group. It heals on the next load. A hard guarantee comes only from the server (D1 primary key on player+group, `INSERT OR IGNORE`, phase 3).
- **Progress across tabs:** `LocalProgressStore.save` overwrites a whole snapshot, so with several tabs open the last save wins and may drop progress made in another tab. Authoritative progress and coins move to the server in phase 3.


## Server, D1 and Coins (phase 3)

### What the server owns
Stage plan (generated with `crypto` randomness, saved once, never regenerated), progress, the Coins ledger, purchases, daily reward and attempts. The client only *asks*; it can never say "give me N coins". Amounts come from `economy.ts` and the server's own shop catalogue.

### Identity
`POST /api/guest` returns a random 256-bit token once; only its SHA-256 hash is stored. Requests send `Authorization: Bearer <token>`. The client keeps `{playerId, token, ready}` in localStorage (`maw:guest:v1`, written with `setStrict`; if the write fails the client reports `IdentityStorageError` instead of silently creating a new account on every reload). Linking the guest to a permanent account is later work (phase 8) and will attach to `players.id`.

### API
| Method + path | Purpose | Notable errors |
|---|---|---|
| POST `/api/guest` | create guest, returns `{playerId, token}` | — |
| GET `/api/me` | balance, current stage, daily status, owned items | 401 |
| GET `/api/progress` | `ProgressState` | 401 |
| GET `/api/plan/:g` | one stage group; created on first read; only up to the group after the current one | 403 `locked` |
| POST `/api/attempt/start` `{stage}` | opens an attempt (stage must be unlocked) | 403 `locked` |
| POST `/api/attempt/finish` `{attemptId, result}` | records the result, advances, pays rewards — one transaction | 409 `already_recorded`, 422 `too_fast`, 409 `conflict` |
| POST `/api/spend` `{kind:'hint', requestId}` | charges `HINT_COST` once per `requestId` | 402 `insufficient_funds` |
| POST `/api/shop/buy` `{itemId}` | price from the server catalogue; charge + ownership in one transaction | 402, 409 `already_owned`, 404 |
| POST `/api/daily/claim` | daily reward (UTC day, server clock), streak | 409 `already_claimed` |
| GET `/api/ledger?limit=` | recent coin activity | — |
| POST `/api/import` | one-time import of the device's plan + progress into a fresh account; pays **no** coins | 409 if the account already has data, 400 if invalid |

### D1 schema (`worker/migrations/0001_init.sql`)
- `players(id PK, token_hash UNIQUE, daily_last_day, daily_streak, created_at)`
- `plan_groups(player_id, group_index, order_json, seeds_json, created_at, PK(player_id, group_index))` — immutable, `INSERT OR IGNORE`
- `progress(player_id PK, state_json, version)` — optimistic concurrency on `version`
- `attempts(id PK, player_id, stage, game, started_at, finished_at, outcome)` — `outcome` (migration 0002) is NULL while open, `'recorded'` when the result was saved, `'too_fast'` when a win was rejected
- `ledger(id PK, player_id, delta ≠ 0, reason, idem_key, balance_after ≥ 0, created_at, UNIQUE(player_id, idem_key))` — append-only; balance = `SUM(delta)`
- `purchases(player_id, item_id, price, created_at, PK(player_id, item_id))`

### How "at most once" and "never negative" are enforced
- Every coin change is ONE conditional `INSERT OR IGNORE … SELECT … WHERE <guard>` into `ledger`. `UNIQUE(player_id, idem_key)` stops duplicates; the overdraft guard is in the WHERE clause and backed by `CHECK(balance_after >= 0)`.
- Idempotency keys: `first_clear:<stage>`, `group_clear:<groupIndex>`, `daily:<YYYY-MM-DD>`, `buy:<itemId>`, `hint:<requestId>`.
- `finishAttempt` is ONE D1 batch (a transaction) of chained statements: (1) progress `UPDATE … WHERE version = ? AND <attempt still open>`; (2) close the attempt (`outcome = 'recorded'`) `AND changes() > 0`; (3) ledger inserts chained to (2). So an attempt is **never closed unless its result was recorded**. On a version conflict nothing is written and the attempt stays open; the server re-reads and retries up to 3 times, then answers 409 `conflict` and the very same attempt can be sent again. A database error rolls everything back, with the same effect.
- Re-sending a finish for a closed attempt returns how it ended: 409 `already_recorded` (an earlier send was saved) or 422 `too_fast` (it was rejected and never counted). The client uses these codes, not the mere fact that the attempt is closed, to decide what happened.
- Replaying a cleared stage updates bests/stats only; the reward key already exists, so no second reward.
- Client side: a lost response is handled by resending the same attempt id / hint request id; the server answers `already_recorded` / `too_fast` or the duplicate marker, never a second payment. `StageRunner.finish` returns `recorded`, `already_recorded` (server-confirmed), `rejected` (e.g. `too_fast`) or `unavailable` (with `retry()`).

### Migration from the local (phase 2) storage
On the first registration the client sends the saved plan + progress to `/api/import` **before** the account is used. The server validates everything (plan structure, no duplicate game in a group, first/last rule across groups, progress consistent with the plan) and refuses if the account already has data. Network failure → setup is retried before any other request, so the server never generates a competing plan. The local copy is **not deleted**. No coins are paid for stages cleared before the server existed (open decision below).

### Running it
`npm run db:migrate` → `npm run api` (Worker on :8787, D1 persisted in `.wrangler/state`) → `npm run dev` (Vite proxies `/api`). `worker/.dev.vars` sets `MIN_WIN_MS=0`; production default is 3000. `VITE_STORAGE_MODE=local` runs the app without a server (coins show "—", Buy/Claim show "coming soon"). Production `database_id` in `wrangler.toml` is a placeholder until deployment (phase 10).

### Honest limits
- **Results are not fully verifiable.** The server measures elapsed time itself and rejects wins faster than `MIN_WIN_MS`, but it cannot replay a puzzle or the physics of Marble/Fruit. A modified client could still claim a win after a plausible delay. Real verification (replaying moves or seeds) is per-game work in phases 4–7.
- Imported progress is trusted structurally (validated, but not provable) and earns no coins.
- If the server forgets a token (e.g. a wiped dev database) the client registers a new guest once; the old account's progress is then unreachable.
- No rate limit on guest creation yet (Cloudflare rules, phase 10).
- A win rejected as `too_fast` closes its attempt (the player starts a new one). Open attempts older than one day are deleted at the next `attempt/start`.
- The localStorage tab-concurrency limits above still apply to the identity and to local mode.

### Economy values (provisional)
Stage reward by tier: easy 10 · medium 15 · hard 25 · pro 40. Group bonus 30. Hint 20. Daily 10/15/20/25/30/40/60 (cycling, resets after a missed day). Tiers by level (group+1): 1–10 easy, 11–30 medium, 31–60 hard, 61+ pro.

import type { ChallengeResult } from './challenge';
import type { GameId } from './games';
import type { ProgressState, ResultOutcome } from './progress';
import type { StageGroup } from './stage-plan';
import type { DailyStatus, LedgerReason } from './economy';

/** Wire types shared by the Worker and the browser client. */

export interface GuestResponse {
  playerId: string;
  /** Secret. Shown once; the server stores only its SHA-256 hash. */
  token: string;
}

export interface MeResponse {
  playerId: string;
  balance: number;
  currentStage: number;
  daily: DailyStatus;
  owned: string[];
}

export type ProgressResponse = ProgressState;
export type PlanResponse = StageGroup;

export interface AttemptStartRequest {
  stage: number;
}
export interface AttemptStartResponse {
  attemptId: string;
  stage: number;
  game: GameId;
}

export interface AttemptFinishRequest {
  attemptId: string;
  result: ChallengeResult;
}
export interface AttemptFinishResponse {
  outcome: ResultOutcome;
  /** Coins granted by this result (0 on a loss or a replay). */
  coinsEarned: number;
  groupBonus: number;
  balance: number;
  currentStage: number;
}

export interface SpendRequest {
  kind: 'hint';
  /** Client-generated unique id (UUID). A retry with the same id is applied once. */
  requestId: string;
}
export interface SpendResponse {
  ok: true;
  balance: number;
  /** True when this requestId had already been applied (the retry did not charge again). */
  duplicate: boolean;
}

export interface BuyRequest {
  itemId: string;
}
export interface BuyResponse {
  ok: true;
  balance: number;
  owned: string[];
}

export interface DailyClaimResponse {
  ok: true;
  reward: number;
  streak: number;
  balance: number;
}

export interface LedgerEntry {
  id: string;
  delta: number;
  reason: LedgerReason;
  balanceAfter: number;
  createdAt: number;
}
export interface LedgerResponse {
  entries: LedgerEntry[];
}

/** One-time import of what the guest already had on this device, so saved stage order and progress are kept. */
export interface ImportRequest {
  plan: StageGroup[];
  progress: ProgressState;
}
export interface ImportResponse {
  ok: true;
  groups: number;
  currentStage: number;
}

export type ApiErrorCode =
  | 'unauthorized'
  | 'bad_request'
  | 'not_found'
  | 'locked'
  | 'insufficient_funds'
  | 'already_owned'
  | 'already_claimed'
  | 'already_recorded'
  | 'too_fast'
  | 'conflict'
  | 'internal';

export interface ApiErrorBody {
  error: ApiErrorCode;
  message: string;
}

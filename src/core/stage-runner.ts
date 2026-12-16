import { ApiError, ApiNetworkError, type ApiClient } from './api';
import type { AttemptFinishResponse, AttemptStartResponse } from './api-types';
import type { ChallengeContext } from './challenge-module';
import type { ChallengeResult } from './challenge';

export type FinishOutcome =
  /** The server recorded the result (and paid the reward, if any). */
  | { kind: 'recorded'; response: AttemptFinishResponse }
  /** The server confirms an earlier send of this attempt WAS recorded (its answer was lost). Reload progress/balance. */
  | { kind: 'already_recorded' }
  /** The server refused the result (e.g. too fast). Nothing changed. */
  | { kind: 'rejected'; code: string }
  /** Could not reach the server. Nothing is known to have changed; `retry()` resends the same attempt safely. */
  | { kind: 'unavailable'; retry: () => Promise<FinishOutcome> };

export type HintOutcome = { ok: true; balance: number } | { ok: false; reason: 'insufficient_funds' | 'unavailable' };

type RunnerApi = Pick<ApiClient, 'startAttempt' | 'finishAttempt' | 'spendHint'>;

const NETWORK_RETRIES = 2;

/** Connects a stage to the server: open an attempt, report the result once, buy hints. Every challenge module
 *  gets the same behaviour from here, so the coin rules exist in exactly one place. */
export class StageRunner {
  constructor(
    private readonly api: RunnerApi,
    private readonly newId: () => string = () => crypto.randomUUID(),
  ) {}

  start(stage: number): Promise<AttemptStartResponse> {
    return this.api.startAttempt(stage);
  }

  /** Sends the result. Network failures are retried with the same attempt id: the server closes an attempt only
   *  together with recording its result, so a resend can never be counted twice. */
  async finish(attemptId: string, result: ChallengeResult): Promise<FinishOutcome> {
    for (let i = 0; i <= NETWORK_RETRIES; i++) {
      try {
        const response = await this.api.finishAttempt(attemptId, result);
        return { kind: 'recorded', response };
      } catch (e) {
        if (e instanceof ApiNetworkError) {
          continue;
        }
        if (e instanceof ApiError) {
          // The SERVER says how the attempt ended: 'already_recorded' = an earlier send was saved (its answer was
          // lost); 'too_fast' = it was rejected and never counted. A closed attempt alone proves neither.
          if (e.code === 'already_recorded') return { kind: 'already_recorded' };
          return { kind: 'rejected', code: e.code };
        }
        throw e;
      }
    }
    return { kind: 'unavailable', retry: () => this.finish(attemptId, result) };
  }

  /** A hint is shown only after the server charged for it. The same request id is reused on network retries, so
   *  a lost response never charges twice. */
  async requestHint(): Promise<HintOutcome> {
    const requestId = this.newId();
    for (let i = 0; i <= NETWORK_RETRIES; i++) {
      try {
        const r = await this.api.spendHint(requestId);
        return { ok: true, balance: r.balance };
      } catch (e) {
        if (e instanceof ApiNetworkError) continue;
        if (e instanceof ApiError && e.code === 'insufficient_funds') return { ok: false, reason: 'insufficient_funds' };
        return { ok: false, reason: 'unavailable' };
      }
    }
    return { ok: false, reason: 'unavailable' };
  }

  context(): ChallengeContext {
    return { requestHint: () => this.requestHint() };
  }
}

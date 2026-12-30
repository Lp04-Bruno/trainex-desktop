import type { FailureReason } from '../../shared/api'

const MINUTE = 60_000

/**
 * When to refresh again after a sync, in ms since 1970. Problems that pass by themselves are tried
 * again soon. A rejected password is not: repeated attempts could lock the account.
 */
export function nextRefreshAt(finishedAt: number, failure: FailureReason | null): number {
  switch (failure) {
    case 'login':
      return Infinity
    case 'network':
    case 'unavailable':
      return finishedAt + 15 * MINUTE
    default:
      return finishedAt + 120 * MINUTE
  }
}

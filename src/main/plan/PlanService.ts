import { createHash } from 'crypto'
import { EventEmitter } from 'events'
import type { Failure, FailureReason, SignIn, SyncLogin, SyncProblem } from '../../shared/api'
import type { TrainexEvent } from '../../shared/plan/trainexEvent'
import type { AccountService } from '../settings/AccountService'
import type { SettingsService } from '../settings/SettingsService'
import { encrypt } from '../settings/SettingsStore'
import type { SyncLog } from '../SyncLog'
import { parseIcsToEvents } from './parseIcs'
import type { PlanStore } from './PlanStore'
import type { TrainexAnswer, TrainexClient } from './TrainexClient'

type SyncSource = 'manual' | 'saved' | 'auto'
export type SyncResult = { ok: true } | Failure

type PlanEvents = {
  refreshing: [running: boolean]
  status: [text: string]
  refreshed: []
  problem: [problem: SyncProblem | null]
  news: [events: TrainexEvent[]]
}

const CHECK_EVERY_MS = 60 * 1000
const PAUSE_MS = 2 * 60 * 1000
const REJECTED: SyncProblem = {
  reason: 'login',
  error: 'TraiNex hat das gespeicherte Passwort abgelehnt.'
}

const sha256 = (text: string): string => createHash('sha256').update(text, 'utf-8').digest('hex')

export class PlanService extends EventEmitter<PlanEvents> {
  private currentProblem: SyncProblem | null
  private syncs = 0
  private resets = 0
  private refreshAt = 0
  private lastRefresh = -Infinity

  constructor(
    private readonly store: PlanStore,
    private readonly client: TrainexClient,
    private readonly account: AccountService,
    private readonly settings: SettingsService,
    private readonly log: SyncLog
  ) {
    super()
    this.currentProblem = account.isRejected ? REJECTED : null
    account.on('forgotten', () => this.setProblem(null))
  }

  get problem(): SyncProblem | null {
    return this.currentProblem
  }

  get isSyncing(): boolean {
    return this.syncs > 0
  }

  /** How long, in ms, the user still has to wait before asking TraiNex again. */
  get pauseLeft(): number {
    return Math.max(0, this.lastRefresh + PAUSE_MS - Date.now())
  }

  startRefreshing(): void {
    const savedAt = Math.min(this.store.savedAt ?? 0, Date.now())
    this.refreshAt = nextRefreshAt(savedAt, null)
    setInterval(() => void this.refreshIfDue(), CHECK_EVERY_MS)
    void this.refreshIfDue()
  }

  async refreshIfDue(): Promise<void> {
    if (this.isSyncing || Date.now() < this.refreshAt) return
    if (!this.account.hasLogin || this.account.isRejected) return

    const login = await this.account.savedLogin().catch(() => null)
    if (login) await this.sync(login, 'auto')
  }

  async signIn({ stay, ...login }: SignIn): Promise<SyncResult> {
    const encryptedPassword = await encrypt(login.password).catch(() => undefined)
    if (stay && !encryptedPassword) {
      return { ok: false, error: 'Das Passwort kann auf diesem PC nicht verschlüsselt werden.' }
    }
    const outcome = await this.sync(login, 'manual', stay ? encryptedPassword : undefined)
    if (outcome.ok && encryptedPassword) {
      this.account.accept({ username: login.username, encryptedPassword })
    }
    return outcome
  }

  async refresh(): Promise<SyncResult> {
    const { pauseLeft } = this
    if (pauseLeft > 0) return { ok: false, tooSoon: true, error: tooSoon(pauseLeft) }

    let login: SyncLogin | null
    try {
      login = await this.account.savedLogin()
    } catch {
      return { ok: false, error: 'Das gespeicherte Passwort konnte nicht entschlüsselt werden.' }
    }
    if (!login) return { ok: false, error: 'Es sind keine Zugangsdaten gespeichert.' }

    const startedAt = Date.now()
    const result = await this.sync(login, 'saved')
    if (result.ok) this.lastRefresh = startedAt
    return result
  }

  delete(): void {
    this.store.delete()
    this.log.delete()
  }

  /** Also drops what a running sync is still going to bring. */
  reset(): void {
    this.resets++
    this.refreshAt = 0
    this.lastRefresh = -Infinity
    this.setProblem(null)
    this.delete()
  }

  private setProblem(problem: SyncProblem | null): void {
    this.currentProblem = problem
    this.emit('problem', problem)
  }

  private async sync(
    login: SyncLogin,
    source: SyncSource,
    encryptedPassword?: string
  ): Promise<SyncResult> {
    if (this.syncs++ === 0) this.emit('refreshing', true)
    try {
      return await this.loadAndStore(login, source, encryptedPassword)
    } finally {
      if (--this.syncs === 0) this.emit('refreshing', false)
    }
  }

  private async loadAndStore(
    login: SyncLogin,
    source: SyncSource,
    encryptedPassword?: string
  ): Promise<SyncResult> {
    const { account, log, resets } = this
    const isAuto = source === 'auto'
    log.tidy()
    log.write('sync:start', { source })
    this.emit(
      'status',
      isAuto ? 'Stundenplan wird automatisch aktualisiert…' : 'Stundenplan wird aktualisiert…'
    )

    const answer = read(await this.client.loadPlan(login, (text) => this.emit('status', text)))

    if (resets !== this.resets) {
      this.delete()
      return { ok: false, error: 'Abgebrochen, weil alle Daten gelöscht wurden.' }
    }

    if (!answer.ok) {
      const { error, reason, hint } = answer
      log.write('sync:fail', { error, reason, hint })
      if (source !== 'manual') {
        account.setRejected(reason === 'login')
        this.setProblem({ reason, error })
        this.refreshAt = nextRefreshAt(Date.now(), reason)
      }
      return answer
    }

    if (source === 'manual') account.remember(login.username, encryptedPassword)
    else account.setRejected(false)
    if (!account.isRejected) this.setProblem(null)
    this.refreshAt = nextRefreshAt(Date.now(), null)

    const { icsText, events } = answer
    if (this.settings.current.troubleshooting) {
      log.keepPlan(icsText)
      log.write('sync:wrote-debug-ics')
    }

    const { changed, earlier, news } = this.store.write(icsText, events, sha256(login.username))
    log.write('sync:ok', {
      decodedChars: icsText.length,
      changed: changed.length,
      news: news.length,
      earlier: earlier.length
    })
    this.emit(
      'status',
      isAuto ? 'Stundenplan automatisch aktualisiert.' : 'Stundenplan aktualisiert.'
    )
    this.emit('refreshed')
    if (news.length > 0) this.emit('news', news)
    return { ok: true }
  }
}

function tooSoon(pauseLeft: number): string {
  const wait = pauseLeft <= 60_000 ? 'eine Minute' : 'zwei Minuten'
  return `Der Stundenplan wurde gerade erst aktualisiert. Bitte warte noch ${wait}.`
}

type ReadAnswer =
  { ok: true; icsText: string; events: TrainexEvent[] } | Extract<TrainexAnswer, { ok: false }>

function read(answer: TrainexAnswer): ReadAnswer {
  if (!answer.ok) return answer
  try {
    return { ...answer, events: parseIcsToEvents(answer.icsText) }
  } catch {
    return {
      ok: false,
      error: 'Der neue Stundenplan konnte nicht gelesen werden.',
      reason: 'unexpected'
    }
  }
}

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

import { createHash } from 'crypto'
import { EventEmitter } from 'events'
import type {
  SignIn,
  SyncLogin,
  SyncOutcome,
  SyncProblem,
  SyncResultEvent,
  SyncSource
} from '../../shared/api'
import type { TrainexEvent } from '../../shared/plan/trainexEvent'
import type { AccountService } from '../settings/AccountService'
import { encrypt } from '../settings/encryption'
import type { SettingsService } from '../settings/SettingsService'
import type { SyncLog } from '../SyncLog'
import { nextRefreshAt } from './autoRefresh'
import type { PlanStore } from './PlanStore'
import type { TrainexClient } from './TrainexClient'

type PlanEvents = {
  refreshing: [running: boolean]
  status: [text: string]
  result: [result: SyncResultEvent]
  problem: [problem: SyncProblem | null]
  news: [events: TrainexEvent[]]
}

const CHECK_EVERY_MS = 60 * 1000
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

  startRefreshing(): void {
    const savedAt = Math.min(this.store.savedAt ?? 0, Date.now())
    this.refreshAt = nextRefreshAt(savedAt, null)
    setInterval(() => void this.refreshIfDue(), CHECK_EVERY_MS)
    void this.refreshIfDue()
  }

  async refreshIfDue(): Promise<void> {
    if (this.isSyncing || Date.now() < this.refreshAt) return
    if (!this.account.hasLogin || this.account.isRejected) return

    this.emit('refreshing', true)
    try {
      const login = await this.account.savedLogin().catch(() => null)
      if (login) await this.sync(login, 'auto')
    } finally {
      this.emit('refreshing', false)
    }
  }

  async signIn({ stay, ...login }: SignIn): Promise<SyncOutcome> {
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

  async refresh(): Promise<SyncOutcome> {
    try {
      const login = await this.account.savedLogin()
      if (login) return this.sync(login, 'saved')
      return { ok: false, error: 'Es sind keine Zugangsdaten gespeichert.' }
    } catch {
      return { ok: false, error: 'Das gespeicherte Passwort konnte nicht entschlüsselt werden.' }
    }
  }

  delete(): void {
    this.store.delete()
    this.log.delete()
  }

  /** Also drops what a running sync is still going to bring. */
  reset(): void {
    this.resets++
    this.refreshAt = 0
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
  ): Promise<SyncOutcome> {
    this.syncs++
    try {
      return await this.loadAndStore(login, source, encryptedPassword)
    } finally {
      this.syncs--
    }
  }

  private async loadAndStore(
    login: SyncLogin,
    source: SyncSource,
    encryptedPassword?: string
  ): Promise<SyncOutcome> {
    const { account, log, resets } = this
    const isAuto = source === 'auto'
    log.tidy()
    log.write('sync:start', { source })
    this.emit(
      'status',
      isAuto ? 'Stundenplan wird automatisch aktualisiert…' : 'Stundenplan wird aktualisiert…'
    )

    const answer = await this.client.loadPlan(login, (text) => this.emit('status', text))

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
      this.emit('result', { ...answer, source })
      return answer
    }

    if (source === 'manual') account.remember(login.username, encryptedPassword)
    else account.setRejected(false)
    if (!account.isRejected) this.setProblem(null)
    this.refreshAt = nextRefreshAt(Date.now(), null)

    const { icsText } = answer
    if (this.settings.current.troubleshooting) {
      log.keepPlan(icsText)
      log.write('sync:wrote-debug-ics')
    }

    const { changed, earlier, news } = this.store.write(icsText, sha256(login.username))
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
    const schedule = { icsText, changed, earlier }
    this.emit('result', { ok: true, source, ...schedule })
    if (news.length > 0) this.emit('news', news)
    return { ok: true, ...schedule }
  }
}

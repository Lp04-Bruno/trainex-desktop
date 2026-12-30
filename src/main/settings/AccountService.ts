import { EventEmitter } from 'events'
import type { SyncLogin } from '../../shared/api'
import { decrypt } from './encryption'
import type { SettingsService } from './SettingsService'

type EncryptedLogin = { username: string; encryptedPassword: string }

export class AccountService extends EventEmitter<{ rejected: []; forgotten: [] }> {
  private accepted: EncryptedLogin | null = null

  constructor(private readonly settings: SettingsService) {
    super()
  }

  get hasPassword(): boolean {
    return Boolean(this.settings.current.encryptedPasswordBase64)
  }

  get isRejected(): boolean {
    return Boolean(this.settings.current.loginRejected)
  }

  get hasLogin(): boolean {
    return this.hasPassword && Boolean(this.settings.current.username)
  }

  /** Fails if the password was encrypted on another PC or for another user. */
  async savedLogin(): Promise<SyncLogin | null> {
    const { username, encryptedPasswordBase64 } = this.settings.current
    if (!username || !encryptedPasswordBase64) return null
    return { username, password: await decrypt(encryptedPasswordBase64) }
  }

  /** Kept until the app ends, in case the user wants to stay signed in later. */
  accept(login: EncryptedLogin): void {
    this.accepted = login
  }

  remember(username: string, encryptedPassword?: string): void {
    if (encryptedPassword) {
      this.settings.change({
        username,
        encryptedPasswordBase64: encryptedPassword,
        loginRejected: false
      })
    } else if (!this.hasPassword) {
      this.settings.change({ username })
    }
  }

  setRejected(rejected: boolean): void {
    if (this.isRejected === rejected) return
    this.settings.change({ loginRejected: rejected })
    if (rejected) this.emit('rejected')
  }

  staySignedIn(stay: boolean): void {
    if (!stay) this.forgetPassword()
    else if (this.accepted) this.remember(this.accepted.username, this.accepted.encryptedPassword)
  }

  signOut(): void {
    this.accepted = null
    this.forgetPassword()
  }

  private forgetPassword(): void {
    this.settings.change({
      encryptedPasswordBase64: undefined,
      loginRejected: false,
      keepRunning: false
    })
    this.emit('forgotten')
  }
}

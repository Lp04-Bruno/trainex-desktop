import fs from 'fs'
import { join } from 'path'

export type SyncLogFn = (message: string, data?: Record<string, unknown>) => void

const SESSION_PARAM_RE =
  /(TokCF\w*|IDphp\w*|CFID|CFTOKEN|jsessionid|(?:(?<![a-z0-9_])|(?<=%3F|%26))sec\w*)(=|%3D)[^&\s"'<>\\#]*/gi

export function redactSessionTokens(text: string): string {
  return text.replace(SESSION_PARAM_RE, '$1$2***')
}

const MAX_LOG_BYTES = 1_000_000

export class SyncLog {
  readonly path: string
  private readonly planPath: string

  constructor(private readonly dir: string) {
    this.path = join(dir, 'trainex-sync.log')
    this.planPath = join(dir, 'last-sync.ics')
  }

  readonly write: SyncLogFn = (message, data) => {
    const stamp = new Date().toISOString()
    const payload = data ? ` ${JSON.stringify(data)}` : ''
    fs.mkdirSync(this.dir, { recursive: true })
    fs.appendFileSync(this.path, redactSessionTokens(`${stamp} ${message}${payload}\n`), 'utf-8')
  }

  tidy(): void {
    if (!fs.existsSync(this.path)) return
    const text = fs.readFileSync(this.path, 'utf-8')
    const kept =
      text.length > MAX_LOG_BYTES
        ? text.slice(text.indexOf('\n', text.length - MAX_LOG_BYTES / 2) + 1)
        : text
    const masked = redactSessionTokens(kept)
    if (masked !== text) fs.writeFileSync(this.path, masked, 'utf-8')
  }

  keepPlan(icsText: string): void {
    fs.mkdirSync(this.dir, { recursive: true })
    fs.writeFileSync(this.planPath, icsText, 'utf-8')
  }

  deletePlan(): void {
    fs.rmSync(this.planPath, { force: true })
  }

  delete(): void {
    this.deletePlan()
    fs.rmSync(this.path, { force: true })
  }
}

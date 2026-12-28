import fs from 'fs'
import path from 'path'

export type SyncLogFn = (message: string, data?: Record<string, unknown>) => void

const SESSION_PARAM_RE =
  /(TokCF\w*|IDphp\w*|CFID|CFTOKEN|jsessionid|(?:(?<![a-z0-9_])|(?<=%3F|%26))sec\w*)(=|%3D)[^&\s"'<>\\#]*/gi

/** Masks the values of TraiNex session parameters so that logs can be shared safely. */
export function redactSessionTokens(text: string): string {
  return text.replace(SESSION_PARAM_RE, '$1$2***')
}

const MAX_LOG_BYTES = 1_000_000

/** Drops the older half of a log that got too long, and masks tokens that old versions wrote. */
function tidyLog(logPath: string): void {
  if (!fs.existsSync(logPath)) return
  const text = fs.readFileSync(logPath, 'utf-8')
  const kept =
    text.length > MAX_LOG_BYTES
      ? text.slice(text.indexOf('\n', text.length - MAX_LOG_BYTES / 2) + 1)
      : text
  const masked = redactSessionTokens(kept)
  if (masked !== text) fs.writeFileSync(logPath, masked, 'utf-8')
}

export function createSyncLogger(userDataDir: string): { log: SyncLogFn; logPath: string } {
  const logDir = path.join(userDataDir, 'logs')
  const logPath = path.join(logDir, 'trainex-sync.log')

  fs.mkdirSync(logDir, { recursive: true })
  tidyLog(logPath)

  const log: SyncLogFn = (message, data) => {
    const stamp = new Date().toISOString()
    const payload = data ? ` ${JSON.stringify(data)}` : ''
    fs.appendFileSync(logPath, redactSessionTokens(`${stamp} ${message}${payload}\n`), 'utf-8')
  }

  return { log, logPath }
}

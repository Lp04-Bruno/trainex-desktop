import { BrowserWindow, session, type WebContents } from 'electron'
import { decodeIcsText } from './icsEncoding'
import { redactSessionTokens, type SyncLogFn } from './syncLogger'
import type { Failure, FailureReason } from '../shared/api'

type TrainexSyncArgs = {
  username: string
  password: string
  month: number
  year: number
  log: SyncLogFn
  status: (text: string) => void
  baseUrl?: string
}

type TrainexSyncResult = { ok: true; icsText: string } | (Failure & { reason: FailureReason })

/** A failure whose message is meant for the user. */
class SyncError extends Error {
  constructor(
    readonly reason: FailureReason,
    message: string
  ) {
    super(message)
  }
}

const TRAINEX_URL = 'https://trex.phwt.de/phwt-trainex/'
// Kept in memory only (no "persist:"), separate from the window that shows the app
const PARTITION = 'trainex-sync'
const STEP_TIMEOUT_MS = 30_000
// Our scripts run apart from those of the page, which cannot see or change them
const SCRIPT_WORLD = 1001

let lastSync: Promise<unknown> = Promise.resolve()

/** Logs in to TraiNex in a hidden window and returns the calendar of one month. */
export function syncTrainexIcs(args: TrainexSyncArgs): Promise<TrainexSyncResult> {
  // One after the other, since they share the session
  const sync = lastSync.then(() => runSync(args))
  lastSync = sync
  return sync
}

async function runSync(args: TrainexSyncArgs): Promise<TrainexSyncResult> {
  const { log, status } = args
  const baseUrl = args.baseUrl ?? TRAINEX_URL
  const page = openHiddenPage(new URL(baseUrl).origin)

  try {
    status('Anmeldung bei TraiNex…')
    await page.open(baseUrl)
    log('sync:login-page', { status: page.httpStatus() })
    if (!(await page.run<boolean>(HAS_LOGIN_FORM))) {
      throw new SyncError(
        'unexpected',
        'Die Anmeldeseite von TraiNex sieht anders aus als erwartet.'
      )
    }
    await login(page, args.username, args.password)
    log('sync:login-ok', { url: page.url() })

    status('Stundenplan wird geladen…')
    const icsText = await loadCalendar(page, baseUrl, args)
    return { ok: true, icsText }
  } catch (e) {
    if (e instanceof SyncError) return { ok: false, error: e.message, reason: e.reason }
    const hint = redactSessionTokens(e instanceof Error ? e.message : String(e))
    return {
      ok: false,
      error: 'Sync fehlgeschlagen (unerwarteter Fehler).',
      reason: 'unexpected',
      hint
    }
  } finally {
    await page.close()
  }
}

const HAS_LOGIN_FORM = `Boolean(document.querySelector('input[type="password"]'))`

async function login(page: HiddenPage, username: string, password: string): Promise<void> {
  const answered = page.nextNavigation()
  answered.catch(() => {}) // awaited below, unless the form is missing
  const sent = await page.run<boolean>(`(() => {
    const passwordInput = document.querySelector('input[type="password"]')
    const form = passwordInput?.form
    const userInput = form?.querySelector('input[name="Login"], input[type="text"]')
    const button = form?.querySelector('input[type="submit"], button[type="submit"], button:not([type])')
    if (!userInput || !button) return false
    userInput.value = ${JSON.stringify(username)}
    passwordInput.value = ${JSON.stringify(password)}
    // After this script has returned, since the next page ends it
    setTimeout(() => button.click())
    return true
  })()`)
  if (!sent)
    throw new SyncError('unexpected', 'Die Anmeldeseite von TraiNex sieht anders aus als erwartet.')
  await answered
  page.assertAvailable()

  // TraiNex shows the form again after a wrong password. A form that is about to be replaced by the
  // next page does not count, so it has to stay for a moment.
  let formSince: number | null = null
  await page.waitUntil(async () => {
    if (!(await page.run<boolean>(HAS_LOGIN_FORM))) return true
    formSince ??= Date.now()
    if (Date.now() - formSince > 1000) {
      throw new SyncError('login', 'Login fehlgeschlagen. Bitte Zugangsdaten prüfen.')
    }
    return false
  })
}

async function loadCalendar(
  page: HiddenPage,
  baseUrl: string,
  { month, year, log }: TrainexSyncArgs
): Promise<string> {
  const folder = new URL('cfm/einsatzplan/', baseUrl)
  const withMonth = (address: string, from: URL | string): string => {
    const url = new URL(address, from)
    const params = { ics: '1', utag: '', umonat: String(month), ujahr: String(year) }
    for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value)
    return url.toString()
  }
  const tryAddress = async (url: string): Promise<string | null> => {
    const answer = await page.download(url)
    const text = decodeIcsText(answer.body)
    const isCalendar = /BEGIN:VCALENDAR/i.test(text)
    // Never the text itself, pages contain names and dates
    log(isCalendar ? 'sync:fetch-ok' : 'sync:fetch-not-ics', {
      url,
      status: answer.status,
      bytes: answer.body.length,
      contentType: answer.contentType,
      loginForm: /type=["']?password/i.test(text)
    })
    return isCalendar ? text : null
  }

  const direct = withMonth('einsatzplan_listenansicht_iCal.cfm', folder)
  const atOnce = await tryAddress(direct)
  if (atOnce) return atOnce

  // Some sessions may only get the calendar after its page was opened, or need the link from there
  await page.open(new URL('einsatzplan_listenansicht_kt.cfm', folder).toString())
  log('sync:list-page', { status: page.httpStatus() })
  const afterVisit = await tryAddress(direct)
  if (afterVisit) return afterVisit

  const link = await page.run<string | null>(
    `document.documentElement.innerHTML.match(/einsatzplan_listenansicht_iCal\\.cfm\\?[^'"\\s<>]*/i)?.[0] ?? null`
  )
  log('sync:list-page-link', { found: Boolean(link) })
  const fromLink = link && (await tryAddress(withMonth(link.replaceAll('&amp;', '&'), folder)))
  if (fromLink) return fromLink

  throw new SyncError('unexpected', 'TraiNex hat keinen Kalender geliefert.')
}

type Download = { status: number; contentType: string | null; body: Buffer }

type HiddenPage = {
  open: (url: string) => Promise<void>
  url: () => string
  httpStatus: () => number
  assertAvailable: () => void
  /** Runs a script in the page, again if the page changes meanwhile. */
  run: <T>(script: string) => Promise<T>
  nextNavigation: () => Promise<void>
  waitUntil: (check: () => Promise<boolean>) => Promise<void>
  download: (url: string) => Promise<Download>
  close: () => Promise<void>
}

function openHiddenPage(origin: string): HiddenPage {
  const ownSession = session.fromPartition(PARTITION)
  ownSession.setPermissionRequestHandler((_contents, _permission, answer) => answer(false))

  const window = new BrowserWindow({
    show: false,
    webPreferences: { session: ownSession, disableDialogs: true, backgroundThrottling: false }
  })
  const contents = window.webContents
  contents.setAudioMuted(true)
  stayOnOrigin(contents, origin)

  let httpStatus = 0
  contents.on('did-navigate', (_event, _url, status) => {
    httpStatus = status
  })

  const assertAvailable = (): void => {
    if (httpStatus >= 500) {
      throw new SyncError(
        'unavailable',
        'TraiNex ist gerade nicht verfügbar, vermutlich wegen Wartung. Bitte später erneut versuchen.'
      )
    }
  }

  const run = async <T>(script: string): Promise<T> => {
    for (let attempt = 1; ; attempt++) {
      try {
        const result: unknown = await withTimeout(
          contents.executeJavaScriptInIsolatedWorld(SCRIPT_WORLD, [{ code: script }])
        )
        return result as T
      } catch (e) {
        if (e instanceof SyncError || contents.isDestroyed() || attempt === 3) throw e
        await sleep(300)
      }
    }
  }

  return {
    url: () => contents.getURL(),
    httpStatus: () => httpStatus,
    assertAvailable,
    run,
    open: async (url) => {
      try {
        await withTimeout(contents.loadURL(url))
      } catch (e) {
        if (e instanceof SyncError) throw e
        const code = (e as { code?: string }).code ?? ''
        // The page sent the window on before it was complete
        if (code !== 'ERR_ABORTED') {
          throw new SyncError(
            'network',
            `TraiNex ist nicht erreichbar. Bitte die Internetverbindung prüfen. (${code})`
          )
        }
      }
      assertAvailable()
    },
    nextNavigation: () =>
      withTimeout(new Promise<void>((resolve) => contents.once('did-navigate', () => resolve()))),
    waitUntil: async (check) => {
      const end = Date.now() + STEP_TIMEOUT_MS
      while (!(await check())) {
        if (Date.now() > end) throw timeoutError()
        await sleep(100)
      }
    },
    download: async (url) => {
      const answer = await run<{ status: number; contentType: string | null; body: string }>(
        `(async () => {
          const response = await fetch(${JSON.stringify(url)}, { credentials: 'include' })
          const bytes = new Uint8Array(await response.arrayBuffer())
          let text = ''
          for (let i = 0; i < bytes.length; i += 32768) {
            text += String.fromCharCode(...bytes.subarray(i, i + 32768))
          }
          const contentType = response.headers.get('content-type')
          return { status: response.status, contentType, body: btoa(text) }
        })()`
      )
      return { ...answer, body: Buffer.from(answer.body, 'base64') }
    },
    close: async () => {
      if (!window.isDestroyed()) window.destroy()
      // The next sync starts logged out
      await ownSession.clearStorageData().catch(() => {})
    }
  }
}

function stayOnOrigin(contents: WebContents, origin: string): void {
  contents.setWindowOpenHandler(() => ({ action: 'deny' }))
  const check = (event: {
    url: string
    isMainFrame: boolean
    preventDefault: () => void
  }): void => {
    if (event.isMainFrame && new URL(event.url).origin !== origin) event.preventDefault()
  }
  contents.on('will-navigate', check)
  contents.on('will-redirect', check)
  contents.session.removeAllListeners('will-download')
  contents.session.on('will-download', (event) => event.preventDefault())
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

const timeoutError = (): SyncError =>
  new SyncError('unavailable', 'TraiNex antwortet zu langsam. Bitte später erneut versuchen.')

async function withTimeout<T>(work: Promise<T>): Promise<T> {
  let timer: NodeJS.Timeout | undefined
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(timeoutError()), STEP_TIMEOUT_MS)
  })
  try {
    return await Promise.race([work, timeout])
  } finally {
    clearTimeout(timer)
  }
}

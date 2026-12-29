import { app } from 'electron'
import { autoUpdater } from 'electron-updater'
import type { UpdateState } from '../shared/api'
import type { SyncLogFn } from './syncLogger'

// Counts only while the app goes on in the notification area
const CHECK_EVERY_MS = 12 * 60 * 60 * 1000

let state: UpdateState = { installed: app.getVersion(), phase: 'unknown' }
let tell: (state: UpdateState) => void = () => {}
let log: SyncLogFn = () => {}

export const updateState = (): UpdateState => state

function setState(next: Omit<UpdateState, 'installed'>): void {
  state = { installed: state.installed, ...next }
  tell(state)
}

/** Looks for a newer version now and then. Loading and installing it is up to the user. */
export function watchUpdates(onChange: (state: UpdateState) => void, logger: SyncLogFn): void {
  tell = onChange
  log = logger
  autoUpdater.logger = null
  autoUpdater.autoDownload = false
  // It would otherwise send a number that stays the same for this PC
  autoUpdater.requestHeaders = { 'x-user-staging-id': 'none' }
  autoUpdater.on('download-progress', ({ percent }) => {
    if (state.phase === 'loading') setState({ ...state, percent: Math.floor(percent) })
  })
  // Every failure also ends the call it belongs to, but without a listener it would be thrown again
  autoUpdater.on('error', () => {})

  void checkForUpdate(false)
  setInterval(() => void checkForUpdate(false), CHECK_EVERY_MS)
}

const isTaken = (): boolean => state.phase === 'loading' || state.phase === 'ready'

/** byUser: only then it matters that there is nothing new or that it failed */
export async function checkForUpdate(byUser: boolean): Promise<void> {
  if (isTaken()) return
  if (byUser) setState({ phase: 'checking' })
  try {
    const found = await autoUpdater.checkForUpdates()
    if (isTaken()) return
    if (found?.isUpdateAvailable) {
      setState({ phase: 'available', newer: found.updateInfo.version })
    } else if (byUser) {
      setState({ phase: 'latest' })
    }
  } catch (e) {
    logFailure('check', e)
    if (byUser && !isTaken()) setState({ phase: 'failed' })
  }
}

/** Is installed when the app ends, or at once with installUpdate. */
export async function loadUpdate(): Promise<void> {
  const { newer } = state
  if (!newer || isTaken()) return
  setState({ phase: 'loading', newer, percent: 0 })
  try {
    await autoUpdater.downloadUpdate()
    setState({ phase: 'ready', newer })
  } catch (e) {
    logFailure('load', e)
    setState({ phase: 'failed', newer })
  }
}

/** Ends the app, installs the new version without any questions and starts it. */
export function installUpdate(): void {
  if (state.phase === 'ready') autoUpdater.quitAndInstall(true, true)
}

/** The code only: the messages are long and can name folders of the user. */
function logFailure(step: 'check' | 'load', e: unknown): void {
  const { code, name } = e as { code?: string; name?: string }
  log('update:fail', { step, error: code ?? name })
}

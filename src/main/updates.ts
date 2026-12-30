import { app } from 'electron'
import type { AppUpdater } from 'electron-updater'
import type { UpdateState } from '../shared/api'
import { findOldVersion, removeOldVersion } from './oldVersion'
import type { SyncLogFn } from './syncLogger'

const CHECK_EVERY_MS = 12 * 60 * 60 * 1000

let state: UpdateState = { installed: app.getVersion(), phase: 'unknown' }
let tell: (state: UpdateState) => void = () => {}
let log: SyncLogFn = () => {}

let updater: Promise<AppUpdater> | null = null

export const updateState = (): UpdateState => state

function setState(next: Omit<UpdateState, 'installed' | 'old'>): void {
  state = { installed: state.installed, old: state.old, ...next }
  tell(state)
}

export function watchUpdates(onChange: (state: UpdateState) => void, logger: SyncLogFn): void {
  tell = onChange
  log = logger
  void checkForOld()
  void checkForUpdate(false)
  setInterval(() => void checkForUpdate(false), CHECK_EVERY_MS)
}

// Loaded late, because it takes longer than the rest of the main process together
function getUpdater(): Promise<AppUpdater> {
  updater ??= import('electron-updater').then(({ default: { autoUpdater } }) => {
    autoUpdater.logger = null
    autoUpdater.autoDownload = false
    // It would otherwise send a number that stays the same for this PC
    autoUpdater.requestHeaders = { 'x-user-staging-id': 'none' }
    autoUpdater.on('download-progress', ({ percent }) => {
      if (state.phase === 'loading') setState({ ...state, percent: Math.floor(percent) })
    })
    // Every failure also ends the call it belongs to, but without a listener it would be thrown again
    autoUpdater.on('error', () => {})
    return autoUpdater
  })
  return updater
}

async function checkForOld(): Promise<void> {
  const old = await findOldVersion()
  if (old?.version === state.old) return
  state = { ...state, old: old?.version }
  tell(state)
}

export async function removeOld(): Promise<void> {
  const old = await findOldVersion()
  if (old) await removeOldVersion(old).catch((e) => logFailure('remove-old', e))
  await checkForOld()
}

const isTaken = (): boolean => state.phase === 'loading' || state.phase === 'ready'

export async function checkForUpdate(byUser: boolean): Promise<void> {
  if (isTaken()) return
  if (byUser) setState({ phase: 'checking' })
  try {
    const found = await (await getUpdater()).checkForUpdates()
    if (isTaken()) return
    if (found?.isUpdateAvailable) {
      setState({ phase: 'available', newer: found.updateInfo.version })
    } else {
      setState({ phase: 'latest' })
    }
  } catch (e) {
    logFailure('check', e)
    if (byUser && !isTaken()) setState({ phase: 'failed' })
  }
}

export async function loadUpdate(): Promise<void> {
  const { newer } = state
  if (!newer || isTaken()) return
  setState({ phase: 'loading', newer, percent: 0 })
  try {
    await (await getUpdater()).downloadUpdate()
    setState({ phase: 'ready', newer })
  } catch (e) {
    logFailure('load', e)
    setState({ phase: 'failed', newer })
  }
}

export async function installUpdate(): Promise<void> {
  if (state.phase === 'ready') (await getUpdater()).quitAndInstall(true, true)
}

/** The code only: the messages are long and can name folders of the user. */
function logFailure(step: 'check' | 'load' | 'remove-old', e: unknown): void {
  const { code, name } = e as { code?: string; name?: string }
  log('update:fail', { step, error: code ?? name })
}

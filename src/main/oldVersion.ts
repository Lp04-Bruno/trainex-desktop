import { execFile, spawn } from 'child_process'
import { dirname, join } from 'path'
import { setTimeout as sleep } from 'timers/promises'
import { promisify } from 'util'
import { app, shell } from 'electron'

export type OldVersion = { version: string; uninstaller: string; scope: string }

const UNINSTALL_KEY =
  'Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\993ff691-c6a1-5082-904a-024e13d839be'
const REG = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'reg.exe')

async function readInstallation(root: 'HKLM' | 'HKCU'): Promise<OldVersion | null> {
  const { stdout } = await promisify(execFile)(
    REG,
    ['query', `${root}\\${UNINSTALL_KEY}`, '/reg:64'],
    { windowsHide: true }
  ).catch(() => ({ stdout: '' }))
  const version = stdout.match(/^\s*DisplayVersion\s+REG_SZ\s+(\S+)/m)?.[1]
  const [, uninstaller, scope] =
    stdout.match(/^\s*UninstallString\s+REG_SZ\s+"([^"]+)" (\/allusers|\/currentuser)/m) ?? []
  return version && uninstaller ? { version, uninstaller, scope } : null
}

export async function findOldVersion(): Promise<OldVersion | null> {
  if (!app.isPackaged) return null
  const ownDir = dirname(process.execPath).toLowerCase()
  const found = await Promise.all([readInstallation('HKLM'), readInstallation('HKCU')])
  return (
    found.find(
      (other) =>
        other?.version.startsWith('0.') && dirname(other.uninstaller).toLowerCase() !== ownDir
    ) ?? null
  )
}

export async function removeOldVersion({ uninstaller, scope }: OldVersion): Promise<void> {
  const started = await new Promise<boolean>((resolve) => {
    const child = spawn(uninstaller, [scope, '/S'], { detached: true, stdio: 'ignore' })
    child.once('spawn', () => resolve(true))
    child.once('error', () => resolve(false))
    child.unref()
  })
  if (!started) return shell.openExternal('ms-settings:appsfeatures')
  for (let i = 0; i < 30 && (await findOldVersion()); i++) await sleep(1000)
}

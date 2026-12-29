import { execFile } from 'child_process'
import { copyFile, mkdtemp, rm } from 'fs/promises'
import { basename, dirname, join } from 'path'
import { promisify } from 'util'
import { app } from 'electron'

export type OldVersion = { version: string; uninstaller: string; scope: string }

const UNINSTALL_KEY =
  'Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\993ff691-c6a1-5082-904a-024e13d839be'
const SYSTEM = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32')
const REG = join(SYSTEM, 'reg.exe')
const POWERSHELL = join(SYSTEM, 'WindowsPowerShell', 'v1.0', 'powershell.exe')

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

const REMOVE = `
$ErrorActionPreference = 'Stop'
Get-Process TraiNexDesktop -ErrorAction Ignore | Where-Object { $_.Path -and (Split-Path $_.Path) -eq $env:OLD_DIR } | Stop-Process -Force
$how = @{ FilePath = $env:OLD_UNINSTALLER; ArgumentList = "$env:OLD_SCOPE /S _?=$env:OLD_DIR"; Wait = $true }
if ($env:OLD_SCOPE -eq '/allusers') { $how.Verb = 'RunAs' }
Start-Process @how
`

/**
 * The uninstaller of 0.1.x ends every program with the name of the app, so this one too, unless it has
 * that name itself. Run silently, it also does not ask for the rights it needs to remove the app for all
 * users.
 */
export async function removeOldVersion({ uninstaller, scope }: OldVersion): Promise<void> {
  const dir = await mkdtemp(join(app.getPath('temp'), 'trainex-old-'))
  const copy = join(dir, basename(process.execPath))
  try {
    await copyFile(uninstaller, copy)
    await promisify(execFile)(POWERSHELL, ['-NoProfile', '-NonInteractive', '-Command', REMOVE], {
      windowsHide: true,
      env: {
        ...process.env,
        OLD_DIR: dirname(uninstaller),
        OLD_UNINSTALLER: copy,
        OLD_SCOPE: scope
      }
    })
  } finally {
    await rm(dir, { recursive: true, force: true, maxRetries: 5 }).catch(() => {})
  }
}

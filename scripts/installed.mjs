import assert from 'assert/strict'
import { execFileSync } from 'child_process'
import fs from 'fs'
import path from 'path'
import { setTimeout as sleep } from 'timers/promises'

assert(process.env.CI, 'Only for GitHub: it replaces the installed app')

process.on('uncaughtException', (error) => {
  console.log(`::error::${String(error.stack).replaceAll('\n', '%0A')}`)
  process.exit(1)
})

export const powershell = (command) =>
  execFileSync('powershell', ['-NoProfile', '-Command', command], { encoding: 'utf8' }).trim()

export function findExe(root) {
  if (!fs.existsSync(root)) return undefined
  return fs
    .readdirSync(root, { recursive: true })
    .map((file) => path.join(root, file))
    .find((file) => path.basename(file) === 'TraiNexDesktop.exe')
}

export const programs = path.join(process.env.LOCALAPPDATA, 'Programs')

export const versionOf = (exe) => powershell(`(Get-Item '${exe}').VersionInfo.FileVersion`)

const LINKS = ['Desktop', 'Programs'].map(
  (folder) =>
    `(New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('${folder}') + '\\TraiNex Desktop.lnk')`
)

export function checkShortcuts(exe) {
  const icon = path.join(path.dirname(exe), 'resources/app.asar.unpacked/resources/icon.ico')
  assert(fs.existsSync(icon), `${icon} is missing`)
  for (const link of LINKS) assert.equal(powershell(`${link}.IconLocation`), `${icon},0`)
}

export function useOldShortcuts(exe) {
  for (const link of LINKS) {
    powershell(`$link = ${link}; $link.IconLocation = '${exe},0'; $link.Save()`)
  }
}

export async function until(what, check) {
  const end = Date.now() + 120_000
  while (!(await check())) {
    assert(Date.now() < end, `Waited in vain: ${what}`)
    await sleep(2000)
  }
  console.log(what)
}

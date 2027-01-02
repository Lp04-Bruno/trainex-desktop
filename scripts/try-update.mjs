import assert from 'assert/strict'
import { spawnSync } from 'child_process'
import {
  checkShortcuts,
  findExe,
  powershell,
  programs,
  until,
  updateToNewer,
  useOldShortcuts
} from './installed.mjs'

const exe = findExe(programs)
assert(exe, 'The app is not installed')
checkShortcuts(exe)
useOldShortcuts(exe)

const env = { ...process.env, ELECTRON_RUN_AS_NODE: '1' }
const { status } = spawnSync(exe, ['-e', 'process.exit(42)'], { env, timeout: 10_000 })
assert.notEqual(status, 42, 'The app runs foreign code as Node')
await until(
  'The app has ended',
  () => powershell('@(Get-Process TraiNexDesktop -ErrorAction Ignore).Count') === '0'
)

await updateToNewer(exe, {
  look: async (page) => {
    const licenses = await page.evaluate('window.api.getLicenses()')
    assert(licenses.length > 10, 'The licenses are missing')
  },
  waitsForWindow: true
})
checkShortcuts(exe)

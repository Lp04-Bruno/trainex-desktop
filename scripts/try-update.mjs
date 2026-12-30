import assert from 'assert/strict'
import { checkShortcuts, findExe, programs, updateToNewer, useOldShortcuts } from './installed.mjs'

const exe = findExe(programs)
assert(exe, 'The app is not installed')
checkShortcuts(exe)
useOldShortcuts(exe)

await updateToNewer(exe, async (page) => {
  const licenses = await page.evaluate('window.api.getLicenses()')
  assert(licenses.length > 10, 'The licenses are missing')
})
checkShortcuts(exe)

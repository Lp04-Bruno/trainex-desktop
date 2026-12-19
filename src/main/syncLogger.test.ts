import fs from 'fs'
import os from 'os'
import path from 'path'
import { expect, it, onTestFinished } from 'vitest'
import { createSyncLogger } from './syncLogger'

it('never writes session tokens to the log, but keeps what helps with troubleshooting', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trainex-log-'))
  onTestFinished(() => fs.rmSync(dir, { recursive: true, force: true }))

  const url = 'https://example.test/ical.cfm?TokCF19=SECRET&IDphp17=SECRET&sec18m=SECRET&umonat=12'
  const { log, logPath } = createSyncLogger(dir)
  log('sync:fetch-not-ics', {
    url,
    finalUrl: encodeURIComponent(url),
    previewText: `<a href="${url.replace(/&/g, '&amp;')}">`,
    status: 200
  })

  const line = fs.readFileSync(logPath, 'utf-8')
  expect(line).not.toContain('SECRET')
  expect(JSON.parse(line.slice(line.indexOf('{')))).toMatchObject({
    url: 'https://example.test/ical.cfm?TokCF19=***&IDphp17=***&sec18m=***&umonat=12',
    status: 200
  })
})

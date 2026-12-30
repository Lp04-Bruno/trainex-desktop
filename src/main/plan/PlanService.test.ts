import fs from 'fs'
import os from 'os'
import path from 'path'
import { expect, it, onTestFinished, vi } from 'vitest'
import { AccountService } from '../settings/AccountService'
import { SettingsService } from '../settings/SettingsService'
import { SettingsStore } from '../settings/SettingsStore'
import { SyncLog } from '../SyncLog'
import { PlanService } from './PlanService'
import { PlanStore } from './PlanStore'
import type { TrainexAnswer, TrainexClient } from './TrainexClient'

vi.mock('electron', () => ({
  safeStorage: { encryptStringAsync: async (text: string) => Buffer.from(text) }
}))

it('keeps nothing of a plan that arrives after all data was deleted', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trainex-plan-'))
  onTestFinished(() => fs.rmSync(dir, { recursive: true, force: true }))

  const answer = Promise.withResolvers<TrainexAnswer>()
  const loadPlan = vi.fn(() => answer.promise)
  const settings = new SettingsService(new SettingsStore(dir, '1.0.0'))
  const account = new AccountService(settings)
  const plan = new PlanService(
    new PlanStore(dir),
    { loadPlan } as unknown as TrainexClient,
    account,
    settings,
    new SyncLog(dir)
  )

  const outcome = plan.signIn({ username: 'test', password: 'geheim', stay: true })
  await vi.waitFor(() => expect(loadPlan).toHaveBeenCalled())
  settings.reset()
  plan.reset()
  answer.resolve({ ok: true, icsText: 'BEGIN:VCALENDAR' })

  expect(await outcome).toMatchObject({ ok: false })
  expect(account.hasLogin).toBe(false)
  expect(fs.readdirSync(dir)).toEqual([])
})

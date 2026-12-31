import fs from 'fs'
import os from 'os'
import path from 'path'
import { expect, it, onTestFinished, vi } from 'vitest'
import { AccountService } from '../settings/AccountService'
import { SettingsService } from '../settings/SettingsService'
import { SettingsStore } from '../settings/SettingsStore'
import { SyncLog } from '../SyncLog'
import { nextRefreshAt, PlanService } from './PlanService'
import { PlanStore } from './PlanStore'
import type { TrainexAnswer, TrainexClient } from './TrainexClient'

vi.mock('electron', () => ({
  safeStorage: {
    encryptStringAsync: async (text: string) => Buffer.from(text),
    decryptStringAsync: async (saved: Buffer) => ({ result: saved.toString() })
  }
}))

const LOGIN = { username: 'test', password: 'geheim', stay: true }

type Setup = {
  dir: string
  settings: SettingsService
  account: AccountService
  plan: PlanService
}

function setUp(loadPlan: () => Promise<TrainexAnswer>): Setup {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trainex-plan-'))
  onTestFinished(() => fs.rmSync(dir, { recursive: true, force: true }))

  const settings = new SettingsService(new SettingsStore(dir, '1.0.0'))
  const account = new AccountService(settings)
  const plan = new PlanService(
    new PlanStore(dir),
    { loadPlan } as unknown as TrainexClient,
    account,
    settings,
    new SyncLog(dir)
  )
  return { dir, settings, account, plan }
}

it('keeps nothing of a plan that arrives after all data was deleted', async () => {
  const answer = Promise.withResolvers<TrainexAnswer>()
  const loadPlan = vi.fn(() => answer.promise)
  const { dir, settings, account, plan } = setUp(loadPlan)

  const outcome = plan.signIn(LOGIN)
  await vi.waitFor(() => expect(loadPlan).toHaveBeenCalled())
  settings.reset()
  plan.reset()
  answer.resolve({ ok: true, icsText: 'BEGIN:VCALENDAR' })

  expect(await outcome).toMatchObject({ ok: false })
  expect(account.hasLogin).toBe(false)
  expect(fs.readdirSync(dir)).toEqual([])
})

it('keeps the saved plan if the new one cannot be read', async () => {
  const lesson = ['SUMMARY:Recht', 'DTSTART:20270112T081500', 'DTEND:20270112T094500']
  const good = ['BEGIN:VCALENDAR', 'BEGIN:VEVENT', ...lesson, 'END:VEVENT', 'END:VCALENDAR']
  const answers = [good, good.slice(0, -2)]
  const { dir, plan } = setUp(async () => ({ ok: true, icsText: answers.shift()!.join('\n') }))

  expect(await plan.signIn(LOGIN)).toEqual({ ok: true })
  expect(await plan.refresh()).toMatchObject({ ok: false, reason: 'unexpected' })
  expect(new PlanStore(dir).read()?.delivered).toMatchObject([{ summary: 'Recht' }])
})

it('asks TraiNex again only two minutes after the last refresh that worked', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  onTestFinished(() => void vi.useRealTimers())
  const loadPlan = vi.fn<() => Promise<TrainexAnswer>>()
  loadPlan.mockResolvedValue({ ok: true, icsText: 'BEGIN:VCALENDAR\nEND:VCALENDAR' })
  const { plan } = setUp(loadPlan)
  await plan.signIn(LOGIN)

  loadPlan.mockResolvedValueOnce({ ok: false, error: 'Wartung', reason: 'unavailable' })
  expect(await plan.refresh()).toMatchObject({ error: 'Wartung' })
  expect(await plan.refresh()).toEqual({ ok: true })

  vi.advanceTimersByTime(119_000)
  expect(await plan.refresh()).toMatchObject({ ok: false, tooSoon: true })
  vi.advanceTimersByTime(1_000)
  expect(await plan.refresh()).toEqual({ ok: true })
  expect(loadPlan).toHaveBeenCalledTimes(4)
})

it.each([
  ['a success', null, 120],
  ['a lost connection', 'network', 15],
  ['maintenance', 'unavailable', 15],
  ['a page nobody expected', 'unexpected', 120],
  ['a refused password', 'login', Infinity]
] as const)('waits after %s', (_name, failure, minutes) => {
  expect(nextRefreshAt(1_000, failure)).toBe(1_000 + minutes * 60_000)
})

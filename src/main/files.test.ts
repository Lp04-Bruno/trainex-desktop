import fs from 'fs'
import os from 'os'
import path from 'path'
import { expect, it, onTestFinished, vi } from 'vitest'
import { CalendarStore } from './plan/CalendarStore'

function tempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trainex-files-'))
  onTestFinished(() => fs.rmSync(dir, { recursive: true, force: true }))
  return dir
}
const names = (dir: string): string[] =>
  new CalendarStore(dir).read().map((calendar) => calendar.name)

it('keeps what was saved before when saving breaks off half way', () => {
  const dir = tempDir()
  new CalendarStore(dir).add('Sport', 'BEGIN:VCALENDAR')

  const write = fs.writeFileSync
  const breaksOff = vi.spyOn(fs, 'writeFileSync').mockImplementationOnce((file, content) => {
    write(file, String(content).slice(0, 40))
    throw new Error('power cut')
  })
  onTestFinished(() => breaksOff.mockRestore())

  expect(() => new CalendarStore(dir).add('Arbeit', 'BEGIN:VCALENDAR')).toThrow('power cut')
  expect(names(dir)).toEqual(['Sport'])

  new CalendarStore(dir).add('Arbeit', 'BEGIN:VCALENDAR')
  expect(names(dir)).toEqual(['Sport', 'Arbeit'])
})

it('sets a broken file aside instead of overwriting it, until all data is deleted', () => {
  const dir = tempDir()
  const broken = '[{"id":"1","name":"Sport","ics'
  fs.writeFileSync(path.join(dir, 'calendars.json'), broken)

  expect(names(dir)).toEqual([])
  new CalendarStore(dir).add('Arbeit', 'BEGIN:VCALENDAR')
  expect(names(dir)).toEqual(['Arbeit'])
  expect(fs.readFileSync(path.join(dir, 'calendars.json.broken'), 'utf-8')).toBe(broken)

  new CalendarStore(dir).delete()
  expect(fs.readdirSync(dir)).toEqual([])
})

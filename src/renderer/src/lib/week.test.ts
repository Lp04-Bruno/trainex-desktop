import { expect, it } from 'vitest'
import type { Lesson } from '../../../shared/plan/lessons'
import { groupByDay } from './schedule'
import { axisOf, blocksOf, weekOf } from './week'

function lesson(from: string, to: string): Lesson {
  const [start, end] = [new Date(from).toISOString(), new Date(to).toISOString()]
  return { id: from, start, end, parts: [{ id: from, summary: '', start, end }] } as Lesson
}
const monday = (from: string, to: string): Lesson =>
  lesson(`2027-01-11T${from}`, `2027-01-11T${to}`)

it.each([
  ['a Monday', '2027-01-11'],
  ['the Sunday after it', '2027-01-17']
])('shows the weekend only where it has lessons, seen from %s', (_, dayKey) => {
  const days = groupByDay([
    monday('08:15', '09:45'),
    lesson('2027-01-16T10:00', '2027-01-16T11:30'),
    lesson('2027-01-18T08:15', '2027-01-18T09:45')
  ])
  const week = weekOf(days, dayKey)
  expect(week.map((day) => day.key.slice(-2))).toEqual(['11', '12', '13', '14', '15', '16'])
  expect(week.map((day) => day.lessons.length)).toEqual([1, 0, 0, 0, 0, 1])
})

it('puts parallel lessons into lanes and keeps the rest at full width', () => {
  const blocks = blocksOf([
    monday('08:15', '09:45'),
    monday('10:00', '13:00'),
    monday('10:00', '11:00'),
    monday('11:00', '12:00'),
    monday('13:00', '14:00')
  ])
  expect(blocks.map(({ lane, lanes }) => [lane, lanes])).toEqual([
    [0, 1],
    [0, 2],
    [1, 2],
    [1, 2],
    [0, 1]
  ])
})

it('leaves entries that fill the day off the time axis', () => {
  const blocks = blocksOf([monday('08:15', '09:45'), monday('09:00', '19:00')])
  expect(blocks).toHaveLength(1)
  expect(axisOf(blocks)).toEqual({ from: 8 * 60, to: 10 * 60 })
})

import { expect, it } from 'vitest'
import { placeOnScreen } from './windowPlace'

const laptop = { x: 0, y: 0, width: 1536, height: 824 }
const monitor = { x: 1536, y: 0, width: 2560, height: 1400 }

it.each([
  ['on the second screen', { x: 1700, y: 100, width: 1800, height: 1000 }, [laptop, monitor], true],
  ['on a screen that is gone', { x: 1700, y: 100, width: 900, height: 600 }, [laptop], false],
  [
    'larger than the screen that is left',
    { x: 0, y: 0, width: 1800, height: 700 },
    [laptop],
    false
  ],
  ['partly beyond the edge', { x: -500, y: 100, width: 900, height: 600 }, [laptop], true],
  ['with the title bar out of reach', { x: 100, y: -300, width: 900, height: 600 }, [laptop], false]
])('opens again %s only if it can be used there', (_, place, screens, usable) => {
  expect(placeOnScreen(place, screens)).toEqual(usable ? place : undefined)
})

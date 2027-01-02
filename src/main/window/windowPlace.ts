import type { Rectangle } from 'electron'
import { z } from 'zod'

export const windowPlaceSchema = z.object({
  x: z.int(),
  y: z.int(),
  width: z.int(),
  height: z.int(),
  maximized: z.boolean()
})
export type WindowPlace = z.infer<typeof windowPlaceSchema>

const FRAME = 8
const GRIP = 100

export function placeOnScreen(
  { x, y, width, height }: Rectangle,
  screens: Rectangle[]
): Rectangle | undefined {
  const fits = screens.some((screen) => {
    const shown = Math.min(x + width, screen.x + screen.width) - Math.max(x, screen.x)
    return (
      shown >= GRIP &&
      y >= screen.y - FRAME &&
      y <= screen.y + screen.height - GRIP &&
      width <= screen.width + 2 * FRAME &&
      height <= screen.height + 2 * FRAME
    )
  })
  return fits ? { x, y, width, height } : undefined
}

const GAP = 12

/** As close to the icon as the screen allows, whichever edge the taskbar is at. */
export function placeBeside(
  icon: Rectangle,
  { width, height }: { width: number; height: number },
  area: Rectangle
): Rectangle {
  const fit = (middle: number, size: number, from: number, space: number): number =>
    Math.round(Math.max(from + GAP, Math.min(middle - size / 2, from + space - size - GAP)))
  const used = Math.min(height, area.height - 2 * GAP)
  return {
    x: fit(icon.x + icon.width / 2, width, area.x, area.width),
    y: fit(icon.y + icon.height / 2, used, area.y, area.height),
    width,
    height: used
  }
}

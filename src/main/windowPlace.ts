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

/** Windows puts the invisible frame of a window a few pixels beyond the screen. */
const FRAME = 8
/** So much of the title bar must be on a screen to get hold of it */
const GRIP = 100

/** Where the window was, or nothing if the screen it was on is gone or has become too small. */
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

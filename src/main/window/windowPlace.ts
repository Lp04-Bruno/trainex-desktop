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

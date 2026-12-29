import { Menu, Tray, type MenuItemConstructorOptions } from 'electron'

let tray: Tray | null = null

/** Without the icon nobody could get back to a hidden window. */
export const hasTray = (): boolean => tray !== null

/** menu: asked for on every click, so that it is always up to date */
export function showTray(
  iconPath: string,
  onOpen: () => void,
  menu: () => MenuItemConstructorOptions[]
): void {
  if (tray) return
  const added = new Tray(iconPath)
  added.setToolTip('TraiNex Desktop')
  added.on('click', onOpen)
  added.on('right-click', () => added.popUpContextMenu(Menu.buildFromTemplate(menu())))
  tray = added
}

export function removeTray(): void {
  tray?.destroy()
  tray = null
}

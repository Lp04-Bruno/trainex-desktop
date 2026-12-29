import { Menu, Tray, type MenuItemConstructorOptions } from 'electron'

let tray: Tray | null = null

export const hasTray = (): boolean => tray !== null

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

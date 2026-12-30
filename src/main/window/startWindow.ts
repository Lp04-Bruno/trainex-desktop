import { BaseWindow, ImageView, nativeImage, type Rectangle } from 'electron'

const WIDTH = 320
const HEIGHT = 220

// A picture without a page: a second page would slow down the one with the plan
export function openStartWindow(imagePath: string, over?: Rectangle): BaseWindow {
  const window = new BaseWindow({
    width: WIDTH,
    height: HEIGHT,
    ...(over && {
      x: Math.round(over.x + (over.width - WIDTH) / 2),
      y: Math.round(over.y + (over.height - HEIGHT) / 2)
    }),
    show: false,
    frame: false,
    resizable: false,
    title: '',
    focusable: false,
    alwaysOnTop: true,
    backgroundColor: '#316fab'
  })
  const picture = new ImageView()
  picture.setImage(nativeImage.createFromPath(imagePath))
  picture.setBounds({ x: 0, y: 0, width: WIDTH, height: HEIGHT })
  window.contentView.addChildView(picture)
  window.showInactive()
  return window
}

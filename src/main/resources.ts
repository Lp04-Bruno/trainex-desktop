import { app } from 'electron'
import fs from 'fs'
import { join } from 'path'

export function resource(file: string): string | undefined {
  return [
    join(process.resourcesPath, 'app.asar.unpacked', 'resources', file),
    join(app.getAppPath(), 'resources', file),
    join(process.cwd(), 'resources', file)
  ].find((path) => fs.existsSync(path))
}

export const appIcon = (): string | undefined => resource('icon.ico')

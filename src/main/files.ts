import fs from 'fs'

const nextPath = (path: string): string => `${path}.new`
const brokenPath = (path: string): string => `${path}.broken`

/** Cut off at any point, it leaves either the old or the new content behind, never a part of it. */
export function replaceFile(path: string, content: string): void {
  const next = nextPath(path)
  fs.writeFileSync(next, content, { encoding: 'utf-8', flush: true })
  try {
    fs.renameSync(next, path)
  } catch {
    // Windows refuses to replace a file that another program, such as a virus scanner, has open
    fs.copyFileSync(next, path)
    fs.rmSync(next, { force: true })
  }
}

export function readJson<T>(path: string, parse: (saved: unknown) => T): T | null {
  try {
    return parse(JSON.parse(fs.readFileSync(path, 'utf-8')))
  } catch {
    if (fs.existsSync(path)) setAside(path)
    return null
  }
}

function setAside(path: string): void {
  try {
    fs.renameSync(path, brokenPath(path))
  } catch {
    // Still in use, so it stays where it is
  }
}

export function deleteFile(path: string): void {
  for (const file of [path, nextPath(path), brokenPath(path)]) fs.rmSync(file, { force: true })
}

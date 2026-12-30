import fs from 'fs'
import path from 'path'
import type { Plugin } from 'vite'
import type { License } from '../src/shared/api'

type Package = {
  name: string
  version: string
  license: string
  author: string
  url: string
  dir: string
}

const packages = new Map<string, Package>()

function readPackage(dir: string): Package & { dependencies?: Record<string, string> } {
  const json = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf-8'))
  const repository = json.repository?.url ?? json.repository ?? json.homepage ?? ''
  const url = String(repository)
    .replace(/^git\+|\.git$/g, '')
    .replace(
      /^git@github\.com:|^(?:git|ssh|https):(?:\/\/)?(?:git@)?github\.com\//,
      'https://github.com/'
    )
    .replace(/^(?:github:)?([\w-]+\/[\w.-]+)$/, 'https://github.com/$1')
  return { ...json, author: json.author?.name ?? json.author ?? '', url, dir }
}

function addPackageOf(file: string, from = ''): void {
  const dir = file.match(/^\0?(.*node_modules[\\/](?:@[^\\/]+[\\/])?[^\\/?]+)/)?.[1]
  if (!dir) return
  const found = readPackage(path.resolve(from, dir))
  packages.set(`${found.name}@${found.version}`, found)
}

function addDependencies(dir: string): void {
  for (const name of Object.keys(readPackage(dir).dependencies ?? {})) {
    let from = dir
    while (!fs.existsSync(path.join(from, 'node_modules', name))) {
      if (from === path.dirname(from)) throw new Error(`${name} is not installed`)
      from = path.dirname(from)
    }
    const found = path.join(from, 'node_modules', name)
    addPackageOf(found)
    addDependencies(found)
  }
}

function licenseText({ dir, license, author }: Package): string {
  const file = fs.readdirSync(dir).find((entry) => /^(licen[sc]e|copying)/i.test(entry))
  if (file) return readText(path.join(dir, file))
  return `By ${author} under the ${license} license, without a text of its own`
}

const readText = (file: string): string =>
  fs.readFileSync(file, 'utf-8').replace(/\r\n/g, '\n').trim()

function describe(found: Package): License {
  const { name, version, license, url } = found
  return { name, version, license, url, text: licenseText(found) }
}

function writeLicenses(root: string): void {
  const own = describe(readPackage(root))
  const list: License[] = [
    { ...own, name: 'TraiNex Desktop', license: 'All Rights Reserved' },
    { ...describe(readPackage(path.join(root, 'node_modules', 'electron'))), name: 'Electron' },
    {
      name: 'Chromium',
      version: '',
      license: 'BSD-3-Clause und weitere',
      url: 'https://source.chromium.org',
      text: 'Die Lizenzen von Chromium stehen in der Datei LICENSES.chromium.html im Programmordner.'
    },
    ...[...packages.values()].sort((a, b) => a.name.localeCompare(b.name)).map(describe)
  ]
  fs.writeFileSync(path.join(root, 'out', 'licenses.json'), JSON.stringify(list))
}

export function licenses(): Plugin {
  const root = process.cwd()
  let from = root
  return {
    name: 'licenses',
    apply: 'build',
    configResolved(config) {
      from = config.root
    },
    generateBundle(_options, bundle) {
      for (const item of Object.values(bundle)) {
        const files = item.type === 'chunk' ? Object.keys(item.modules) : item.originalFileNames
        files.forEach((file) => addPackageOf(file, from))
      }
    },
    closeBundle() {
      addDependencies(root)
      writeLicenses(root)
    }
  }
}

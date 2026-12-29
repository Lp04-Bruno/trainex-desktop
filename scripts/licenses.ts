import fs from 'fs'
import path from 'path'
import type { Plugin } from 'vite'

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
  if (file) return fs.readFileSync(path.join(dir, file), 'utf-8').replace(/\r\n/g, '\n').trim()
  return `By ${author} under the ${license} license, without a text of its own`
}

function writeLicenses(root: string): void {
  const byText = new Map<string, Package[]>()
  for (const found of [...packages.values()].sort((a, b) => a.name.localeCompare(b.name))) {
    const text = licenseText(found)
    byText.set(text, [...(byText.get(text) ?? []), found])
  }
  const parts = [...byText].map(([text, users]) => {
    const names = users.map((p) => `${p.name} ${p.version} (${p.license}) ${p.url}`.trim())
    return `${names.join('\n')}\n\n${text}`
  })
  const line = `\n\n${'='.repeat(80)}\n\n`
  const own = fs.readFileSync(path.join(root, 'LICENSE'), 'utf-8').replace(/\r\n/g, '\n').trim()
  const intro =
    'TraiNex Desktop contains the following software of others, unchanged. Its source code is\n' +
    'available at the addresses given. The licenses of Electron and Chromium are in the files\n' +
    'LICENSE.electron.txt and LICENSES.chromium.html in the folder of the app.'
  fs.writeFileSync(path.join(root, 'out', 'licenses.txt'), [own, intro, ...parts].join(line) + '\n')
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

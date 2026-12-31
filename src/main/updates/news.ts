import type { News } from '../../shared/api'

const compare = (a: string, b: string): number => a.localeCompare(b, undefined, { numeric: true })

/** What the changelog says about every version after `from`, up to and including `to`. */
export function newsBetween(changelog: string, from: string, to: string): News[] {
  const sections = changelog.replace(/\r/g, '').split(/^## /m).slice(1)
  return sections.flatMap((section) => {
    const [, version, day] = section.match(/^\[(\d[^\]]*)\] - (\S+)/) ?? []
    if (!version || compare(version, from) <= 0 || compare(version, to) > 0) return []
    const [head, ...groups] = section.split(/^### /m)
    return {
      version,
      day,
      intro: head.slice(head.indexOf('\n')).trim(),
      groups: groups.map((group) => ({
        title: group.slice(0, group.indexOf('\n')),
        items: [...group.matchAll(/^- (.+)$/gm)].map(([, item]) => item)
      }))
    }
  })
}

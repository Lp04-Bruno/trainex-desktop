// Saves how the pages of TraiNex are built, without what they say, to build the stand-in after them.
/* eslint-disable @typescript-eslint/no-require-imports, @typescript-eslint/explicit-function-return-type */
const fs = require('fs')
const path = require('path')
const { app, session } = require('electron')

/** Records what the hidden window for TraiNex receives. */
function recordPages(dir) {
  fs.mkdirSync(dir, { recursive: true })
  let count = 0

  app.on('web-contents-created', (_event, contents) => {
    if (contents.session !== session.fromPartition('trainex-sync')) return
    const answers = new Map()
    contents.debugger.attach('1.3')
    contents.debugger.on('message', async (_event, method, { requestId, type, response }) => {
      if (method === 'Network.responseReceived' && ['Document', 'Fetch', 'XHR'].includes(type)) {
        answers.set(requestId, response)
      }
      if (method !== 'Network.loadingFinished' || !answers.has(requestId)) return
      const { url, status } = answers.get(requestId)
      const number = String(++count).padStart(2, '0')
      const name = path.posix.basename(new URL(url).pathname).replace(/[^\w.]/g, '') || 'start'
      let page
      try {
        const answer = await contents.debugger.sendCommand('Network.getResponseBody', { requestId })
        page = skeleton(
          answer.base64Encoded ? Buffer.from(answer.body, 'base64').toString('latin1') : answer.body
        )
      } catch {
        page = '(nicht mehr lesbar)'
      }
      const head = `<!-- ${status} ${cleanUrl(url)} -->\n`
      fs.writeFileSync(path.join(dir, `${number}-${name}.txt`), head + page + '\n', 'utf-8')
    })
    contents.debugger.sendCommand('Network.enable').catch(console.error)
  })
}

// Only what is listed here is kept
const ATTRIBUTES = ['type', 'name', 'id', 'method', 'http-equiv', 'rows', 'cols']
const ADDRESSES = ['href', 'src', 'action']
const CALENDAR_LINES =
  'VERSION PRODID METHOD UID DTSTAMP DTSTART DTEND SUMMARY LOCATION DESCRIPTION CATEGORIES STATUS RRULE'.split(
    ' '
  )

/** The tags of a page with "Text" for every text. A calendar is reduced to its kinds of lines. */
function skeleton(html) {
  if (/BEGIN:VCALENDAR/i.test(html)) {
    const kinds = CALENDAR_LINES.filter((kind) => new RegExp(`^${kind}[;:]`, 'm').test(html))
    return ['(Kalender)', ...kinds].join('\n')
  }
  const parts = html
    .replace(/<!--[\s\S]*?(-->|$)/g, '')
    .replace(/<style\b[\s\S]*?(<\/style\s*>|$)/gi, '')
    .replace(
      /(<script\b(?:"[^"]*"|'[^']*'|[^'">])*>)([\s\S]*?)(<\/script\s*>|$)/gi,
      (_all, tag, code) => {
        return `${tag}\uE000${redirects(code)}\uE000</script>`
      }
    )
    .match(/\uE000[^\uE000]*\uE000|<\/?[a-z](?:"[^"]*"|'[^']*'|[^'">])*>|[^<\uE000]+|</gi)
  return (parts ?? [])
    .map((part) => {
      if (part.startsWith('\uE000')) return part.slice(1, -1)
      if (/^<\/?[a-z]/i.test(part)) return cleanTag(part)
      return part.trim() ? 'Text' : ''
    })
    .filter(Boolean)
    .join('\n')
}

/** Of a script only where it sends the window. */
function redirects(code) {
  const found = code.matchAll(/location(?:\.href)?\s*(?:=|\.replace\(|\.assign\()\s*(["'])(.*?)\1/g)
  return [...found].map(([, , url]) => `location = '${cleanUrl(url)}'`).join('\n')
}

function cleanTag(tag) {
  const [, name] = /^<(\/?[a-z][\w-]*)/i.exec(tag)
  if (name.startsWith('/')) return `<${name.toLowerCase()}>`
  const kept = []
  for (const match of tag
    .slice(name.length + 1)
    .matchAll(/([a-z][\w-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi)) {
    const attribute = match[1].toLowerCase()
    const value = match[2] ?? match[3] ?? match[4]
    if (ATTRIBUTES.includes(attribute)) kept.push(`${attribute}="${cleanWord(value)}"`)
    if (ADDRESSES.includes(attribute)) kept.push(`${attribute}="${cleanUrl(value)}"`)
    if (attribute === 'content' && /url=/i.test(value)) {
      kept.push(`content="0;url=${cleanUrl(value.replace(/^.*?url=/i, ''))}"`)
    }
  }
  return `<${[name.toLowerCase(), ...kept].join(' ')}>`
}

/** Names of fields, but nothing that could be a number or name of a person. */
const cleanWord = (word) => (/^[a-z_-]{1,24}\d?$/i.test(word) ? word : 'x')

/** The address of a page on TraiNex with the names of its parameters, but without their values. */
function cleanUrl(address) {
  if (/^\s*(javascript|mailto|data|tel):/i.test(address)) return `${address.trim().split(':')[0]}:`
  let url
  try {
    url = new URL(address.replaceAll('&amp;', '&'), 'https://trex.phwt.de/phwt-trainex/')
  } catch {
    return 'x'
  }
  if (url.hostname !== 'trex.phwt.de') return 'https://extern'
  // Files may carry the name of a person, pages of the program do not
  if (!/(\.cfm|\/)$/i.test(url.pathname))
    return `datei${path.posix.extname(url.pathname).slice(0, 5)}`
  const names = [...url.searchParams.keys()].map((name) => `${cleanWord(name)}=x`)
  const relative = address.replace(/^https?:\/\/[^/]+/i, '').split(/[?#]/)[0]
  return relative.replace(/\d+/g, '0') + (names.length ? `?${names.join('&')}` : '')
}

module.exports = { recordPages, skeleton }

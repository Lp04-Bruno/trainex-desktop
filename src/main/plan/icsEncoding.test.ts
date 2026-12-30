import { expect, it } from 'vitest'
import { decodeIcsText } from './icsEncoding'

const text = 'SUMMARY:Prüfung Größe – Müller'
const marked = '\uFEFF' + text

it.each([
  ['UTF-8', Buffer.from(text)],
  ['UTF-8 with a mark', Buffer.from(marked)],
  ['Windows-1252', Buffer.from(text.replace('–', '\x96'), 'latin1')],
  ['UTF-16 LE', Buffer.from(marked, 'utf16le')],
  ['UTF-16 BE', Buffer.from(marked, 'utf16le').swap16()]
])('keeps umlauts from %s files', (_name, bytes) => {
  expect(decodeIcsText(bytes)).toBe(text)
})

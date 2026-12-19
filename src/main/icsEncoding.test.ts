import iconv from 'iconv-lite'
import { expect, it } from 'vitest'
import { decodeIcsText } from './icsEncoding'

const text = 'SUMMARY:Prüfung Größe – Müller'

// The encoding is guessed from the bytes, a wrong guess breaks every umlaut in the schedule.
it.each([
  ['UTF-8', iconv.encode(text, 'utf8')],
  ['Windows-1252', iconv.encode(text, 'win1252')],
  ['UTF-16 LE', iconv.encode(text, 'utf16le', { addBOM: true })],
  ['UTF-16 BE', iconv.encode(text, 'utf16be', { addBOM: true })]
])('keeps umlauts from %s files', (_name, bytes) => {
  expect(decodeIcsText(bytes)).toBe(text)
})

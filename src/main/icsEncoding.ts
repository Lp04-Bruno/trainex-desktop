import iconv from 'iconv-lite'

export function decodeIcsText(buffer: Buffer): string {
  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    return iconv.decode(buffer, 'utf16le')
  }
  if (buffer.length >= 2 && buffer[0] === 0xfe && buffer[1] === 0xff) {
    return iconv.decode(buffer, 'utf16be')
  }

  if (buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
    return buffer.toString('utf-8')
  }

  const asUtf8 = buffer.toString('utf-8')
  const utf8ReplacementCount = (asUtf8.match(/\uFFFD/g) ?? []).length
  if (utf8ReplacementCount > 0) {
    return iconv.decode(buffer, 'win1252')
  }

  const mojibakeCount = (asUtf8.match(/[ÃÂ]/g) ?? []).length
  if (mojibakeCount > 0) {
    const asWin1252 = iconv.decode(buffer, 'win1252')
    const winMojibakeCount = (asWin1252.match(/[ÃÂ]/g) ?? []).length
    return winMojibakeCount < mojibakeCount ? asWin1252 : asUtf8
  }

  return asUtf8
}

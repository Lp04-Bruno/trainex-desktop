import { safeStorage } from 'electron'

export async function canEncrypt(): Promise<boolean> {
  try {
    return await safeStorage.isAsyncEncryptionAvailable()
  } catch {
    return false
  }
}

export async function encrypt(text: string): Promise<string> {
  return (await safeStorage.encryptStringAsync(text)).toString('base64')
}

export async function decrypt(base64: string): Promise<string> {
  return (await safeStorage.decryptStringAsync(Buffer.from(base64, 'base64'))).result
}

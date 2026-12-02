import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'

/** The app secret (NUXT_SECRET_KEY). Saving or reading tokens without it is refused. */
export function appSecret() {
  const key = String(useRuntimeConfig().secretKey ?? '')
  if (key.length < 32)
    throw createError({ statusCode: 503, statusMessage: 'Set NUXT_SECRET_KEY in .env (32 or more characters) and restart the dev server.' })
  return key
}

const cipherKey = () => createHash('sha256').update(`tokens:${appSecret()}`).digest()

/** AES-256-GCM, stored as v1.<iv>.<tag>.<data> in base64url. */
export function encryptSecret(plain: string) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', cipherKey(), iv)
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  return ['v1', iv, cipher.getAuthTag(), data].map(p => (typeof p === 'string' ? p : p.toString('base64url'))).join('.')
}

export function decryptSecret(sealed: string) {
  const [v, iv, tag, data] = sealed.split('.')
  if (v !== 'v1' || !iv || !tag || !data) throw new Error('Saved token is in an unknown format. Reconnect the account.')
  const decipher = createDecipheriv('aes-256-gcm', cipherKey(), Buffer.from(iv, 'base64url'))
  decipher.setAuthTag(Buffer.from(tag, 'base64url'))
  try {
    return Buffer.concat([decipher.update(Buffer.from(data, 'base64url')), decipher.final()]).toString('utf8')
  }
  catch {
    throw new Error('Saved token can\'t be read, probably because NUXT_SECRET_KEY changed. Reconnect the account.')
  }
}

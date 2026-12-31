export const LISTENER_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const keys = new Map<string, Promise<CryptoKey>>()

const importKey = (secret: string) => {
  let key = keys.get(secret)
  if (!key) {
    key = crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
    keys.set(secret, key)
  }
  return key
}

/**
 * HMAC-SHA256 of the random id the browser keeps in localStorage. Only this
 * hash is stored, so the database alone cannot be linked back to a browser.
 */
export const hashListener = async (secret: string, listenerId: string): Promise<string> => {
  const signature = await crypto.subtle.sign('HMAC', await importKey(secret), new TextEncoder().encode(listenerId.toLowerCase()))
  return [...new Uint8Array(signature)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

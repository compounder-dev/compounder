import { createHash, timingSafeEqual, createHmac } from 'node:crypto'
const cookie = '__Host-compounder'
export const digest = (raw: string) => createHash('sha256').update(raw).digest('hex')
export const friendKey = (key: string, seat: number) =>
  createHmac('sha256', key)
    .update('compounder:invite:' + seat)
    .digest('base64url')
export const matches = (key: string, hashes: string[]) =>
  /^[a-zA-Z0-9_-]{43}$/.test(key)
    ? hashes.findIndex((x) => timingSafeEqual(Buffer.from(x, 'hex'), Buffer.from(digest(key), 'hex')))
    : -1
export const cookieValue = (key: string) =>
  cookie + '=' + key + '; Path=/; Max-Age=15552000; HttpOnly; Secure; SameSite=Lax'
export const accessKey = (values: string[] = []): string =>
  values
    .flatMap((x) => x.split(';'))
    .map((x) => x.trim())
    .find((x) => x.startsWith(cookie + '='))
    ?.slice(cookie.length + 1) || ''

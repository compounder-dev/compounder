import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { read, write, mutate } from './db'

// An account is a mobile number and a four-digit PIN. Nothing is sent to the
// number, so nothing proves who owns it. The PIN is all that guards an account,
// which is why wrong ones are counted and a run of them locks the number.
export const FREE_TRIES = 5
export const LOCK_MS = 15 * 60000
type Stored = {
  id: string
  name: string
  host: boolean
  salt: string
  pin: string
  tries: number
  until: number
}
export type Profile = { id: string; name: string; host: boolean; emailHash: string; epoch: number }
export type Refusal = { status: number; message: string; stage?: string }

// A plus, the country code and the number: 8 to 15 digits, however it was spaced.
export function phoneOf(raw: unknown) {
  if (typeof raw !== 'string' || raw.length > 40) return ''
  const digits = raw.replace(/[\s().-]/g, '')
  return /^\+[1-9]\d{7,14}$/.test(digits) ? digits : ''
}
// Four digits, and not one of the few anyone would try first.
export function pinFault(pin: unknown) {
  if (typeof pin !== 'string' || !/^\d{4}$/.test(pin)) return 'A PIN is 4 digits.'
  const steps = [1, 2, 3].map((i) => pin.charCodeAt(i) - pin.charCodeAt(i - 1))
  return [0, 1, -1].some((step) => steps.every((s) => s === step))
    ? 'Too easy to guess. Pick another PIN.'
    : ''
}
export function accounts(secret: string) {
  const mark = (phone: string) => createHmac('sha256', secret).update(phone).digest('hex')
  const key = (phone: string) => 'phone:' + mark(phone)
  // The server's secret goes into the hash, so the table alone cannot be searched for a PIN.
  const seal = (pin: string, salt: string) =>
    scryptSync(createHmac('sha256', secret).update(pin).digest(), Buffer.from(salt, 'hex'), 32).toString(
      'hex',
    )
  const profile = (phone: string, a: Stored): Profile => ({
    id: a.id,
    name: a.name,
    host: a.host,
    emailHash: mark(phone),
    epoch: 0,
  })
  const exists = async (phone: string) => !!(await read(key(phone)))
  async function create(phone: string, pin: string, name: string, host: boolean): Promise<Profile | null> {
    const salt = randomBytes(16).toString('hex')
    const made: Stored = {
      id: 'm_' + randomBytes(15).toString('base64url'),
      name,
      host,
      salt,
      pin: seal(pin, salt),
      tries: 0,
      until: 0,
    }
    try {
      await write(key(phone), 0, made)
    } catch (e: any) {
      // Someone took the number while this request was on its way.
      if (e.name === 'ConditionalCheckFailedException') return null
      throw e
    }
    return profile(phone, made)
  }
  // The member behind a number and its PIN, or the reason there is none.
  async function check(phone: string, pin: string): Promise<Profile | Refusal> {
    const id = key(phone)
    const saved = await read(id)
    if (!saved)
      return {
        status: 400,
        message: 'No account with that number. Check it, or open your invite link to join.',
      }
    // A try is counted before it is checked, so tries made at once cannot slip past the lock.
    const wait = (until: number) => {
      const minutes = Math.max(1, Math.ceil((until - Date.now()) / 60000))
      return {
        status: 429,
        message:
          'Too many wrong PINs. Try again in ' + (minutes === 1 ? 'a minute.' : minutes + ' minutes.'),
      }
    }
    const counted = await mutate<Stored, { locked: number; tries: number }>(
      id,
      () => saved.val,
      (a) => {
        if (a.until > Date.now()) return { locked: a.until, tries: a.tries }
        a.tries++
        if (a.tries >= FREE_TRIES) a.until = Date.now() + LOCK_MS
        return { locked: 0, tries: a.tries }
      },
    )
    if (counted.locked) return wait(counted.locked)
    const a: Stored = saved.val
    const right =
      typeof pin === 'string' &&
      /^\d{4}$/.test(pin) &&
      timingSafeEqual(Buffer.from(seal(pin, a.salt), 'hex'), Buffer.from(a.pin, 'hex'))
    if (!right) {
      if (counted.tries >= FREE_TRIES) return wait(Date.now() + LOCK_MS)
      const left = FREE_TRIES - counted.tries
      return { status: 400, message: 'Wrong PIN. ' + (left === 1 ? '1 try left.' : left + ' tries left.') }
    }
    await mutate<Stored, void>(
      id,
      () => saved.val,
      (a) => {
        a.tries = 0
        a.until = 0
      },
    )
    return profile(phone, a)
  }
  return { exists, create, check }
}

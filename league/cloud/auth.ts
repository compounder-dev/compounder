import {
  CognitoIdentityProviderClient,
  SignUpCommand,
  ConfirmSignUpCommand,
  ResendConfirmationCodeCommand,
  InitiateAuthCommand,
  GetUserCommand,
  ForgotPasswordCommand,
  ConfirmForgotPasswordCommand,
} from '@aws-sdk/client-cognito-identity-provider'
import { createHmac, randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { digest, cookieValue, matches } from './access'
import { newClub, register, type Club } from './club'
import { read, mutate, write } from './db'
import { accounts, phoneOf, pinFault, type Profile } from './phone'
export const namespace = 'club-v2'
const auth = new CognitoIdentityProviderClient({})
const ClientId = process.env.AUTH_CLIENT!,
  secret = process.env.AUTH_SECRET!
const invitations = JSON.parse(readFileSync('keys.json', 'utf8'))
const timeout = 30 * 86400
const proof = (email: string) =>
  createHmac('sha256', secret)
    .update(email + ClientId)
    .digest('base64')
const hashEmail = (email: string) => createHmac('sha256', secret).update(email).digest('hex')
const sessionKey = (token: string) => 'session:' + digest(token)
const numbers = accounts(secret)
export async function authenticate(token: string) {
  if (!/^[\w-]{43}$/.test(token)) return null
  const session = (await read(sessionKey(token)))?.val
  if (!session) return null
  const club: Club = (await read(namespace))?.val
  const seat = club?.members.findIndex((m) => m.id === session.id && m.epoch === session.epoch)
  if (seat === undefined || seat < 0) return null
  return { seat, club }
}
async function withinBudget(who: string, limit: number, window: number) {
  const id = 'limit:' + digest(who) + ':' + Math.floor(Date.now() / (window * 1000))
  return mutate(
    id,
    () => ({ n: 0 }),
    (s) => (s.n >= limit ? false : ++s.n <= limit),
    window * 2,
  )
}
type Output = { status: number; message: string; stage?: string; cookie?: string }
export const leaveCookie = () => cookieValue('').replace(/Max-Age=\d+/, 'Max-Age=0')
export async function leave(token: string) {
  const id = sessionKey(token),
    s = await read(id)
  if (s) await write(id, s.rev, { invalid: true }, 1)
}
// Seats the member in the league and starts their session.
async function open(member: Profile): Promise<Output> {
  const identity = await mutate(namespace, newClub, (club) => {
    const i = register(club, member)
    return { id: club.members[i].id, epoch: club.members[i].epoch }
  })
  const sid = randomBytes(32).toString('base64url')
  await write(sessionKey(sid), 0, identity, timeout)
  return {
    status: 200,
    stage: 'play',
    message: 'Signed in.',
    cookie: cookieValue(sid).replace(/Max-Age=\d+/, 'Max-Age=' + timeout),
  }
}
// Join with a name, a mobile number and a PIN, or come back with the number and
// the PIN. No email and no code: the account is ready in one request.
async function byPhone(x: any, ip: string): Promise<Output> {
  const invalid = (message: string, stage?: string) => ({ status: 400, message, stage })
  const phone = phoneOf(x.phone)
  const pin = typeof x.pin === 'string' ? x.pin : ''
  if (!phone) return invalid('Check your mobile number, with its country code.')
  if (!(await withinBudget('auth:' + ip, 36, 120)))
    return { status: 429, message: 'Give it a minute, then try again.' }
  try {
    if (x.action === 'join' && !(await numbers.exists(phone))) {
      const invite = typeof x.invite === 'string' ? matches(x.invite, invitations) : -1
      if (invite < 0) return invalid('Open the private signup link from the league host.')
      const name = typeof x.name === 'string' ? x.name.trim() : ''
      if (!name || name.length > 18 || /[\u0000-\u001f@]/.test(name))
        return invalid('Choose a short public name for the league.')
      const fault = pinFault(pin)
      if (fault) return invalid(fault)
      const room: Club = (await read(namespace))?.val || newClub()
      if (invite === 0 && room.members.some((m) => m.host))
        return invalid('The host has an account. Sign in instead.', 'signin')
      if (invite !== 0 && room.members.filter((m) => !m.host).length >= 25)
        return invalid('The 25 friend places are full.')
      const made = await numbers.create(phone, pin, name, invite === 0)
      if (made) return await open(made)
    }
    // A number that already has an account signs in, even from the invite link.
    const member = await numbers.check(phone, pin)
    if ('status' in member)
      return x.action === 'join'
        ? {
            status: 400,
            stage: 'signin',
            message: 'That number already has an account. Sign in with its PIN.',
          }
        : member
    return await open(member)
  } catch (e: any) {
    if (
      e.name === 'Error' &&
      ['The host already has an account.', 'All 25 friend places are taken.'].includes(e.message)
    )
      return invalid(e.message)
    console.error('Phone account request failed', e.name)
    return { status: 503, message: 'Account service is taking a break. Retry in a moment.' }
  }
}
export async function account(x: any, ip: string): Promise<Output> {
  const action = x?.action
  if (action === 'join' || action === 'enter') return byPhone(x, ip)
  const email = typeof x.email === 'string' ? x.email.trim().toLowerCase() : ''
  const password = typeof x.password === 'string' ? x.password : ''
  const code = typeof x.code === 'string' ? x.code.trim() : ''
  const invalid = (message: string, stage?: string) => ({ status: 400, message, stage })
  const ok = (stage: string, message: string) => ({ status: 200, stage, message })
  if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 200 || password.length > 200)
    return invalid('Check your email and password.')
  if (!(await withinBudget('auth:' + ip, 36, 120)))
    return { status: 429, message: 'Give it a minute, then try again.' }
  if (['signup', 'reset', 'signin'].includes(action) && (password.length < 12 || /\s/.test(password)))
    return invalid('Use at least 12 characters without spaces.')
  if (['reset', 'verify'].includes(action) && !/^\d{6}$/.test(code))
    return invalid('Enter the six digits from your email.')
  const params = { ClientId, Username: email, SecretHash: proof(email) }
  const cooldown = () => withinBudget('email:' + email, 4, 1800)
  try {
    if (action === 'signup') {
      const invite = typeof x.invite === 'string' ? matches(x.invite, invitations) : -1
      if (invite < 0) return invalid('Open the private signup link from the league host.')
      const name = typeof x.name === 'string' ? x.name.trim() : ''
      if (!name || name.length > 18 || /[\u0000-\u001f@]/.test(name))
        return invalid('Choose a short public name for the league.')
      const room: Club = (await read(namespace))?.val || newClub()
      if (invite === 0 && room.members.some((m) => m.host))
        return invalid('The host has an account. Sign in instead.', 'signin')
      if (invite !== 0 && room.members.filter((m) => !m.host).length >= 25)
        return invalid('The 25 friend places are full.')
      if (!(await cooldown())) return invalid('Too many email requests. Try again later.')
      await auth.send(
        new SignUpCommand({
          ...params,
          Password: password,
          UserAttributes: [
            { Name: 'email', Value: email },
            { Name: 'nickname', Value: name },
            { Name: 'custom:access', Value: invite === 0 ? 'host' : 'friend' },
          ],
        }),
      )
      return ok('verify', 'Enter the confirmation code we emailed you.')
    }
    if (action === 'resend') {
      if (!(await cooldown())) return invalid('Too many email requests. Please wait before resending.')
      await auth.send(new ResendConfirmationCodeCommand(params))
      return ok('verify', 'A new code is on the way.')
    }
    if (action === 'verify') {
      await auth.send(new ConfirmSignUpCommand({ ...params, ConfirmationCode: code }))
      return ok('signin', 'Your email is verified. Sign in to play.')
    }
    if (action === 'forgot') {
      if (!(await cooldown())) return invalid('Too many email requests. Please wait before resending.')
      await auth.send(new ForgotPasswordCommand(params))
      return ok('reset', 'If that account exists, you’ll receive a reset code.')
    }
    if (action === 'reset') {
      await auth.send(
        new ConfirmForgotPasswordCommand({ ...params, Password: password, ConfirmationCode: code }),
      )
      await mutate(namespace, newClub, (club) => {
        const p = club.members.find((m) => m.emailHash === hashEmail(email))
        if (p) p.epoch++
      })
      return ok('signin', 'New password saved. Sign in to continue.')
    }
    if (action !== 'signin') return invalid('Choose sign in or create account.')
    const response = await auth.send(
      new InitiateAuthCommand({
        ClientId,
        AuthFlow: 'USER_PASSWORD_AUTH',
        AuthParameters: { USERNAME: email, PASSWORD: password, SECRET_HASH: params.SecretHash },
      }),
    )
    const token = response.AuthenticationResult?.AccessToken
    if (!token) return invalid('Couldn’t complete sign-in.')
    const user = await auth.send(new GetUserCommand({ AccessToken: token }))
    const attr = Object.fromEntries((user.UserAttributes || []).map((v) => [v.Name!, v.Value || '']))
    if (
      !user.Username ||
      !attr.email ||
      attr.email_verified !== 'true' ||
      !['host', 'friend'].includes(attr['custom:access'])
    )
      return invalid('Verify your league email before playing.')
    const member = {
      id: user.Username,
      name: attr.nickname || 'Player',
      host: attr['custom:access'] === 'host',
      epoch: 0,
      emailHash: hashEmail(attr.email.toLowerCase()),
    }
    return await open(member)
  } catch (e: any) {
    if (e.name === 'UsernameExistsException')
      return invalid('Account already created. Sign in or reset your password.', 'signin')
    if (e.name === 'UserNotConfirmedException')
      return invalid('Enter the verification code from your email.', 'verify')
    if (['CodeMismatchException', 'ExpiredCodeException'].includes(e.name))
      return invalid('That code is incorrect or expired.')
    if (e.name === 'InvalidPasswordException') return invalid('Use at least 12 characters without spaces.')
    if (['NotAuthorizedException', 'UserNotFoundException'].includes(e.name))
      return invalid('Check your email and password.')
    if (
      ['TooManyRequestsException', 'LimitExceededException', 'TooManyFailedAttemptsException'].includes(
        e.name,
      )
    )
      return invalid('Please wait before trying again.')
    if (
      e.name === 'Error' &&
      ['The host already has an account.', 'All 25 friend places are taken.'].includes(e.message)
    )
      return invalid(e.message)
    console.error('Account request failed', e.name)
    return { status: 503, message: 'Account service is taking a break. Retry in a moment.' }
  }
}

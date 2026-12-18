import { review, grant, redeem, walletPolicy } from './trade'
import { read, write, mutate } from './db'
import { authenticate, account, leave, leaveCookie, namespace } from './auth'
import { readFileSync } from 'node:fs'
import { gzipSync, gunzipSync } from 'node:zlib'
import { newClub, apply, refresh, visible, type Club } from './club'
import { accessKey, cookieValue, friendKey, matches } from './access'
import { latest } from '../api/market.mjs'
import { estimate, stillValid, MarketFailure } from './quote'
import { company, listed } from '../api/earnings.mjs'
import { earnings } from '../src/operator'
import { tape, type History } from '../src/game'

const build = process.env.BUILD || 'local'
const signupInvite = readFileSync('invite.txt', 'utf8')
const common = {
  'cache-control': 'private, no-store',
  'referrer-policy': 'no-referrer',
  'x-frame-options': 'DENY',
  'x-robots-tag': 'noindex, nofollow, noarchive',
  'x-content-type-options': 'nosniff',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  'content-security-policy':
    "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'; object-src 'none'",
}
const publicFiles: Record<string, string> = {
  '/icon.svg': 'image/svg+xml',
  '/icon.png': 'image/png',
  '/app.webmanifest': 'application/manifest+json',
  '/join.js': 'text/javascript; charset=utf-8',
  '/bricolage-grotesque.woff2': 'font/woff2',
  '/archivo.woff2': 'font/woff2',
  '/compounder.webp': 'image/webp',
  '/robots.txt': 'text/plain; charset=utf-8',
}
const privateFiles: Record<string, string> = {
  '/app.js': 'text/javascript; charset=utf-8',
  '/app.css': 'text/css; charset=utf-8',
}
function json(obj: any, statusCode = 200, cookies?: string[]) {
  const body = JSON.stringify(obj),
    base = { statusCode, cookies, headers: { ...common, 'content-type': 'application/json' } }
  if (body.length < 3000) return { ...base, body }
  return {
    ...base,
    headers: { ...base.headers, 'content-encoding': 'gzip' },
    isBase64Encoded: true,
    body: gzipSync(body).toString('base64'),
  }
}
function file(path: string, mime: string, cache = false) {
  const data = readFileSync('public' + path + '.gz')
  return {
    statusCode: 200,
    headers: {
      ...common,
      'content-type': mime,
      'content-encoding': 'gzip',
      'cache-control': cache ? 'private,max-age=31536000,immutable' : 'private,no-store',
    },
    isBase64Encoded: true,
    body: data.toString('base64'),
  }
}
const FRESH = 1200000
let last: { stamp: number; data: History; failed?: boolean } | undefined
async function market() {
  if (last && Date.now() - last.stamp < FRESH) return last
  const prior = await read('prices')
  if (prior && Date.now() - prior.val.stamp < FRESH) return (last = prior.val)
  let stamp = Date.now(),
    data: History,
    failed = false
  try {
    data = await latest()
    if (prior && prior.val.data.through > data.through) throw Error('Prices rolled back')
  } catch (e: any) {
    console.warn('Price fetch failed', String(e.name).slice(0, 25), String(e.message).slice(0, 45))
    failed = true
    data = prior?.val.data || {
      through: tape.through,
      days: tape.days.slice(-91),
      series: Object.fromEntries(Object.entries(tape.series).map(([id, rows]) => [id, rows.slice(-91)])),
    }
    stamp -= FRESH - 180000
  }
  last = { stamp, data, failed }
  try {
    await write('prices', prior?.rev || 0, last)
  } catch (e: any) {
    if (e.name !== 'ConditionalCheckFailedException') throw e
  }
  return last
}
async function earningsPage(id: string) {
  if (!listed.includes(id)) return json({ message: 'No comparable statement.' }, 404)
  const key = 'reports:' + id,
    stored = await read(key)
  const prior = stored?.val?.report ?? earnings[id]
  if (stored && Date.now() < stored.val.stamp + stored.val.life) return json({ report: prior })
  let report = prior,
    life = 6 * 3600000
  try {
    const updated = await company(id)
    if (!prior || updated.rows[0].date.slice(0, 7) > prior.rows[0].date.slice(0, 7)) report = updated
  } catch {
    life = 15 * 60000
  }
  try {
    await write(key, stored?.rev || 0, { stamp: Date.now(), life, report }, 60 * 86400)
  } catch (e: any) {
    if (e.name !== 'ConditionalCheckFailedException') console.warn('Statement cache unavailable')
  }
  return json({ report: report || null })
}
export async function handleClub(seat: number, body: any) {
  const quote =
    body?.action === 'daily' || body?.action === 'refresh' || body?.action === 'lock'
      ? await market()
      : (last ?? (await read('prices'))?.val)
  const h = quote?.data
  if (body?.action === 'daily' && quote?.failed)
    return json({ message: 'Waiting for fresh market data. Your call is still open.' }, 409)
  try {
    const result = await mutate(namespace, newClub, (club) => {
      if (h) refresh(club, h)
      let created: string | undefined
      if (body && body.action !== 'refresh') created = apply(club, seat, body, h)
      return { ...visible(club, seat), created }
    })
    return json(result)
  } catch (e: any) {
    if (e.name !== 'Error') throw e
    return json({ message: e.message || 'Check your move and try again.' }, 409)
  }
}
// IAM-only direct invocation. API Gateway always supplies requestContext.
// Fixed, read-only provider probes. No login, ticket, order or user data.
async function checkProviders() {
  const [prices, statement, swap] = await Promise.allSettled([
    latest().then((h) => h.through),
    company('AMD').then((r) => r.rows[0].date),
    estimate({ symbol: 'NVDA', side: 'buy', amount: '250' }).then((r) => ({
      quoted: true,
      allowed: stillValid(r),
    })),
  ])
  const state = (r: PromiseSettledResult<unknown>) =>
    r.status === 'fulfilled'
      ? r.value
      : {
          unavailable: true,
          reason: r.reason instanceof MarketFailure ? r.reason.message : 'Data unavailable',
        }
  return { build, prices: state(prices), statement: state(statement), swap: state(swap) }
}
export async function handler(event: any) {
  try {
    if (event?.source === 'compounder.market-health' && !event.requestContext && !event.rawPath)
      return await checkProviders()
    const path = event.rawPath,
      method = event.requestContext.http.method
    const h = event.headers || {}
    const secret = accessKey(event.cookies)
    const domain = 'https://' + event.requestContext.domainName
    const wallet = domain === process.env.TRADE_ORIGIN
    if (!wallet && domain !== process.env.MAIN_ORIGIN) return json({ message: 'Private app only.' }, 404)
    const isGet = method === 'GET' || method === 'HEAD'
    if (isGet && path === '/health') return json({ ok: true, build, region: process.env.AWS_REGION })

    if (!wallet && isGet && Object.hasOwn(publicFiles, path))
      return file(
        path,
        publicFiles[path],
        (path.startsWith('/icon') || path.endsWith('.woff2') || path.endsWith('.webp')) &&
          !!event.queryStringParameters?.v,
      )
    if (
      !isGet &&
      (method !== 'POST' ||
        (h.origin && h.origin !== 'https://' + event.requestContext.domainName) ||
        !/^application\/json(?:;|$)/i.test(h['content-type'] || '') ||
        event.isBase64Encoded ||
        event.body?.length > 4096)
    )
      return json({ message: 'Invalid request.' }, 400)
    let x: any
    if (!isGet) {
      try {
        x = JSON.parse(event.body)
      } catch {
        return json({ message: 'Invalid input.' }, 400)
      }
      if (!x || Array.isArray(x) || typeof x !== 'object') return json({ message: 'Check the data.' }, 400)
    }
    if (wallet) {
      if (isGet && ['/', '/wallet.js', '/wallet.css', '/icon.svg'].includes(path)) {
        const data = file(
          path === '/' ? '/wallet.html' : path,
          path === '/'
            ? 'text/html; charset=utf-8'
            : path.endsWith('.js')
              ? 'text/javascript; charset=utf-8'
              : path.endsWith('.css')
                ? 'text/css; charset=utf-8'
                : 'image/svg+xml',
        )
        data.headers['content-security-policy'] = walletPolicy
        return data
      }
      if (path === '/api/open' && method === 'POST' && h.origin === domain) return await redeem(x, json)
      return json({ message: 'Wallet review only.' }, 404)
    }
    if (path === '/api/auth' && method === 'POST') {
      const { cookie, status, ...result } = await account(x, event.requestContext.http.sourceIp)
      return json(result, status, cookie ? [cookie] : undefined)
    }
    const auth = await authenticate(secret)
    if (isGet && path === '/')
      return file(!auth ? '/enter.html' : '/index.html', 'text/html; charset=utf-8')
    if (!auth) return json({ message: 'Sign in to open your league.' }, 401)
    const { seat, club } = auth
    if (path === '/api/quote' && method === 'POST' && h.origin === domain)
      return await review(x, secret, json)
    if (path === '/api/ticket' && method === 'POST' && h.origin === domain)
      return await grant(x, secret, json)
    if (path === '/api/leave' && method === 'POST') {
      await leave(secret)
      return json({ ok: true }, 200, [leaveCookie()])
    }
    if (isGet && Object.hasOwn(privateFiles, path))
      return file(path, privateFiles[path], event.queryStringParameters?.v === build)
    if (path === '/api/invites' && method === 'POST' && club.members[seat].host) {
      return json({ link: domain + '/#join=' + signupInvite })
    }
    if (isGet && path === '/api/earnings') return await earningsPage(event.queryStringParameters?.symbol)
    if (isGet && (path === '/api/market' || path === '/v1/league/prices')) {
      const cached = await market()
      return json({ ...cached.data, delayed: !!cached.failed })
    }
    if (path === '/v1/league') return await handleClub(seat, x)
    return json({ message: 'Not found.' }, 404)
  } catch (e: any) {
    console.error('League error', String(e.name || 'unknown').slice(0, 55))
    return json({ message: 'The league is temporarily unavailable. Try again.' }, 503)
  }
}

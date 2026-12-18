import { randomBytes } from 'node:crypto'
import { write, read } from './db'
import { digest } from './access'
import { estimate, stillValid, MarketFailure, issuerCheck } from './quote'
import { type Estimate, inputs } from '../src/assets'
const random = () => randomBytes(32).toString('base64url')
const safe = (code: any) => typeof code === 'string' && /^[\w-]{43}$/.test(code)
const preview = (code: string) => 'preview:' + digest(code)
const launch = (code: string) => 'launch:' + digest(code)
type Json = (val: object, status?: number) => any
export async function review(x: any, session: string, json: Json) {
  try {
    const quote = await estimate(x)
    if (!stillValid(quote)) return json({ quote })
    const proof = random()
    await write(preview(proof), 0, { quote, owner: digest(session) }, 42)
    return json({ quote, proof, expiresIn: Math.max(0, quote.at + 40_000 - Date.now()) })
  } catch (e) {
    console.warn(
      'Quote check failed',
      e instanceof MarketFailure ? e.message : e instanceof Error ? e.name : 'unavailable',
    )
    return json(
      {
        message:
          e instanceof MarketFailure
            ? e.message
            : 'A live issuer or liquidity check failed. Please try again.',
      },
      422,
    )
  }
}
export async function grant(x: any, session: string, json: Json) {
  if (!safe(x?.proof) || x.eligible !== true)
    return json({ message: 'Review eligibility and get a fresh quote.' }, 400)
  const row = await read(preview(x.proof))
  const quote: Estimate = row?.val.quote
  if (!row || row.val.owner !== digest(session) || !stillValid(quote))
    return json({ message: 'That estimate has expired. Refresh the quote.' }, 409)
  try {
    await issuerCheck(quote.symbol)
    if (!stillValid(quote)) throw new Error()
    // Retire this preview before granting the separate, short-lived display link.
    await write(preview(x.proof), row.rev, { expired: true }, 2)
  } catch {
    return json({ message: 'Refresh the market check before opening your wallet.' }, 409)
  }
  const code = random()
  await write(
    launch(code),
    0,
    { symbol: quote.symbol, side: quote.side, amount: quote.amount, at: Date.now() },
    180,
  )
  return json({ url: process.env.TRADE_ORIGIN + '/#' + code })
}
export async function redeem(body: any, json: Json) {
  const state = safe(body?.code) ? (await read(launch(body.code)))?.val : null
  if (!state || Date.now() - state.at >= 180000)
    return json({ message: 'That review link has expired. Open a new quote in My funds.' }, 410)
  const { asset, inputMint, outputMint, base } = inputs(state.symbol, state.side, state.amount)
  return json({
    symbol: state.symbol,
    amount: state.amount,
    side: state.side,
    asset,
    inputMint,
    outputMint,
    base,
  })
}
export const walletPolicy = [
  "default-src 'none'",
  "script-src 'self' https://plugin.jup.ag/plugin-1.0.18.js https://plugin.jup.ag/plugin-1.0.18-app.js",
  "style-src 'self' 'unsafe-inline' https://plugin.jup.ag https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com https://plugin.jup.ag",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://fonts.googleapis.com https://*.jup.ag wss://*.jup.ag https://api.mainnet-beta.solana.com wss://api.mainnet-beta.solana.com",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ')

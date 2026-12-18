const path = require('node:path'),
  fs = require('node:fs'),
  os = require('node:os'),
  crypto = require('node:crypto')
const esbuild = require('esbuild'),
  { gzipSync, gunzipSync } = require('node:zlib')
const assert = require('node:assert/strict')
const main = 'https://league.example.invalid',
  trade = 'https://swap.example.invalid'
// This module only builds a local test double into an ephemeral directory.
// No credentials, network listener or production storage are used.
// With `accounts`, sign-in is the real one over the same in-memory table: the
// invite keys are made up here and the email provider is absent.
async function sandbox({ liveQuotes = false, visitor = false, accounts = false } = {}) {
  const here = process.cwd(),
    temp = fs.mkdtempSync(path.join(os.tmpdir(), 'league-check-'))
  const files = new Map()
  const page = fs.readFileSync('Compounder.html', 'utf8')
  const write = (p, v) => {
    files.set('public/' + p + '.gz', gzipSync(v))
  }
  const { surfaces } = await import('../cloud/surfaces.mjs')
  const shared = surfaces(main)
  write('app.css', shared.hostedStyles(page.match(/<style>([\s\S]+)<\/style>/)[1]))
  write('app.js', page.match(/<script>([\s\S]+)<\/script>/)[1])
  write(
    'index.html',
    page
      .replace(/<style>[\s\S]+<\/style>/, '<link rel="stylesheet" href="/app.css">')
      .replace(/<script>[\s\S]+<\/script>/, '<script src="/app.js"></script>')
      .replace(
        '<head>',
        '<head><meta name="rooms" content="1"><meta name="wallet-review" content="' + trade + '">',
      ),
  )
  for (const [name, value] of shared.files) write(name, value)
  files.set('invite.txt', 'demo')
  const invites = ['h', 'f'].map((c) => c.repeat(43))
  files.set(
    'keys.json',
    JSON.stringify(invites.map((k) => crypto.createHash('sha256').update(k).digest('hex'))),
  )
  const resolve = (fn) => path.resolve(here, fn)
  const { outputFiles } = await esbuild.build({
    entryPoints: ['cloud/handler.ts'],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
    target: 'node22',
    plugins: [
      {
        name: 'example-only',
        setup(build) {
          build.onResolve({ filter: /^\.\/(db|auth)$/ }, ({ path }) =>
            accounts && path === './auth' ? undefined : { path: path.slice(2), namespace: 'example-only' },
          )
          build.onResolve({ filter: /^@aws-sdk\/client-cognito-identity-provider$/ }, () => ({
            path: 'no-email',
            namespace: 'no-email',
          }))
          build.onLoad({ filter: /.*/, namespace: 'no-email' }, () => ({
            contents:
              "const refuse=()=>{throw Object.assign(Error('No email accounts here'),{name:'NotAuthorizedException'})};" +
              'export class CognitoIdentityProviderClient{async send(){refuse()}};' +
              'export class SignUpCommand{};export class ConfirmSignUpCommand{};export class ResendConfirmationCodeCommand{};' +
              'export class InitiateAuthCommand{};export class GetUserCommand{};export class ForgotPasswordCommand{};export class ConfirmForgotPasswordCommand{}',
          }))
          build.onLoad({ filter: /.*/, namespace: 'example-only' }, ({ path: k }) => {
            const contents =
              k === 'db'
                ? `
 const items=new Map()
 export async function read(id){
  return structuredClone(items.get(id)||null)
 }
 export async function write(id,rev,val,ttl=0){
  if((items.get(id)?.rev||0)!==rev)throw Object.assign(Error('Changed'),${accounts ? "{name:'ConditionalCheckFailedException'}" : '{}'})
  items.set(id,{rev:rev+1,val:structuredClone(val)})
 }
 export async function mutate(id,create,fn){
  const saved=await read(id),v=saved?.val??create(),r=fn(v)
  await write(id,saved?.rev||0,v)
  return r
 }`
                : `
 import {register,newClub} from './club'
 import {mutate,read} from './db'
 export const namespace='test'
 export async function authenticate(){
  if(${visitor ? 'true' : 'false'})return null
  const club=await mutate(namespace,newClub,c=>{
   register(c,{id:'abc',name:'Alex',host:true,emailHash:'test',epoch:0})
   return c
  })
  return {seat:0,club}
 }
 export const account=()=>({status:401}),leave=()=>{},leaveCookie=()=>''`
            return { contents, resolveDir: resolve('cloud'), loader: 'ts' }
          })
          build.onResolve({ filter: /^node:fs$/ }, () => ({ path: 'memory', namespace: 'mock-files' }))
          build.onLoad({ filter: /.*/, namespace: 'mock-files' }, () => ({
            contents: 'exports.readFileSync=(name)=>global.__phoneFiles.get(name)',
          }))
          build.onResolve({ filter: /\/earnings.mjs$/ }, () => ({
            path: 'earnings',
            namespace: 'mock-earnings',
          }))
          build.onLoad({ filter: /.*/, namespace: 'mock-earnings' }, () => ({
            contents:
              "import data from './data/reports.json';export const company=async (id)=>data[id],listed=Object.keys(data)",
            resolveDir: here,
            loader: 'js',
          }))
          if (!liveQuotes) {
            build.onResolve({ filter: /^\.\/quote$/ }, () => ({ path: 'quotes', namespace: 'mock-quotes' }))
            build.onLoad({ filter: /.*/, namespace: 'mock-quotes' }, () => ({
              contents:
                "export class MarketFailure extends Error{};export const estimate=async()=>{throw new MarketFailure('Market offline.')}, issuerCheck=async()=>false,stillValid=()=>false",
            }))
          }
          build.onResolve({ filter: /\/market.mjs$/ }, () => ({ path: 'prices', namespace: 'mock-market' }))
          build.onLoad({ filter: /.*/, namespace: 'mock-market' }, () => ({
            contents: "import data from './data/prices.json';export const latest=async()=>data",
            resolveDir: here,
            loader: 'js',
          }))
        },
      },
    ],
  })
  const name = path.join(temp, 'app.cjs')
  fs.writeFileSync(name, outputFiles[0].contents)
  global.__phoneFiles = files
  process.env.MAIN_ORIGIN = main
  process.env.TRADE_ORIGIN = trade
  process.env.AUTH_CLIENT = 'local-client'
  process.env.AUTH_SECRET = 'local-secret-for-tests-only'
  const { handler } = require(name)
  fs.rmSync(temp, { recursive: true, force: true })
  async function run(domain, method, pathname, body, token = 'x'.repeat(43), ip = '203.0.113.1') {
    if (![main, trade].includes(domain)) throw Error('Local test domains only')
    const url = new URL(pathname, domain)
    const r = await handler({
      rawPath: url.pathname,
      queryStringParameters: Object.fromEntries(url.searchParams),
      headers: { origin: domain, 'content-type': 'application/json' },
      body,
      cookies: ['__Host-compounder=' + token],
      requestContext: { domainName: new URL(domain).hostname, http: { method, sourceIp: ip } },
    })
    const headers = { ...r.headers }
    const bytes = r.isBase64Encoded ? gunzipSync(Buffer.from(r.body, 'base64')) : Buffer.from(r.body)
    delete headers['content-encoding']
    return { status: r.statusCode, headers, body: bytes, cookies: r.cookies || [] }
  }
  async function route(context) {
    await context.route(/^https:\/\/(league|swap)\.example\.invalid\//, async (req) => {
      const a = req.request(),
        url = new URL(a.url())
      const result = await run(url.origin, a.method(), url.pathname + url.search, a.postData())
      await req.fulfill(result)
    })
  }
  return { run, route, main, trade, invites }
}
module.exports = sandbox

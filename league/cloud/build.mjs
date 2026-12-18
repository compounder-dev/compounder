import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync, chmodSync } from 'node:fs'
import { resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import { randomBytes, createHmac, createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { build } from 'esbuild'
import { surfaces } from './surfaces.mjs'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const out = resolve('cache/aws/zip')
const read = (path) => readFileSync(path, 'utf8')
const hash = (raw) => createHash('sha256').update(raw).digest('hex')
const stack = JSON.parse(read('cache/aws/stack.json'))
const host = stack.find((v) => v.OutputKey === 'Url').OutputValue
if (!/^https:\/\/[a-z0-9]+\.execute-api\.af-south-1\.amazonaws\.com$/.test(host))
  throw Error('Expected a Cape Town API')
const trading = stack.find((v) => v.OutputKey === 'Trading').OutputValue
if (!/^https:\/\/[a-z0-9]+\.execute-api\.af-south-1\.amazonaws\.com$/.test(trading) || trading === host)
  throw Error('Wallet origin must be separate.')
const keysDir = resolve(process.env.KEEP_PRIVATE || 'cache/private')
mkdirSync(keysDir, { recursive: true, mode: 0o700 })
const privateKey = keysDir + '/host.key'
if (!existsSync(privateKey)) {
  if (!process.argv.includes('--setup'))
    throw Error('Use the original host file, or --setup once for a new league.')
  writeFileSync(privateKey, randomBytes(32).toString('base64url'), { flag: 'wx', mode: 0o600 })
}
const secret = read(privateKey).trim()
if (!/^[a-zA-Z0-9_-]{43}$/.test(secret)) throw Error('Host file does not match this app.')
const keys = [
  secret,
  ...[1].map((i) =>
    createHmac('sha256', secret)
      .update('compounder:invite:' + i)
      .digest('base64url'),
  ),
]
const links = keys.map(
  (k, i) =>
    '## ' +
    ['Create your host account', 'Share this signup link with your 25 friends'][i] +
    '\n\n[' +
    ['Register my account', 'Join the league'][i] +
    '](' +
    host +
    '/#join=' +
    k +
    ')\n\n' +
    host +
    '/#join=' +
    k +
    '\n',
)
const privateLinks = keysDir + '/Compounder-Access.md'
writeFileSync(
  privateLinks,
  '# Compounder · Private invitations\n\nKeep the first signup link private. Use it once to register the host account. Share only the second link with friends. Each person picks a display name, enters their mobile number and chooses a 4-digit PIN. Nothing is sent to the number and there is no code to wait for. Everyone signs in with their number and PIN at ' +
    host +
    '. The host can also copy the friend invite in League.\n\n' +
    links.join('\n'),
  { mode: 0o600 },
)
chmodSync(privateLinks, 0o600)
const shareFile = keysDir + '/Share-with-friends.md'
writeFileSync(
  shareFile,
  '# Join our Compounder league\n\n[Create your account](' +
    host +
    '/#join=' +
    keys[1] +
    ')\n\n' +
    host +
    '/#join=' +
    keys[1] +
    '\n\nPick a display name, enter your mobile number and choose a 4-digit PIN. You’re in.\n',
  { mode: 0o600 },
)
chmodSync(shareFile, 0o600)
rmSync(out, { recursive: true, force: true })
mkdirSync(out + '/public', { recursive: true })
writeFileSync(out + '/keys.json', JSON.stringify(keys.map(hash)))
writeFileSync(out + '/invite.txt', keys[1])
const site = (path, data) => writeFileSync(out + '/public/' + path + '.gz', gzipSync(data, { level: 9 }))
const app = read('Compounder.html'),
  js = app.match(/<script>([\s\S]+)<\/script>/)[1],
  css = app.match(/<style>([\s\S]+)<\/style>/)[1]
const shared = surfaces(host)
const release = hash(
  app +
    shared.hash +
    read('cloud/surfaces.mjs') +
    [
      'handler.ts',
      'auth.ts',
      'phone.ts',
      'join.js',
      'enter.html',
      'access.ts',
      'club.ts',
      'quote.ts',
      'trade.ts',
      'wallet.html',
      'wallet.js',
      'wallet.css',
    ]
      .map((n) => read('cloud/' + n))
      .join(''),
).slice(0, 16)
const page = app
  .replace(/<script>[\s\S]+<\/script>/, '<script src="/app.js?v=' + release + '"></script>')
  .replace(/<style>[\s\S]+<\/style>/, '<link rel="stylesheet" href="/app.css?v=' + release + '">')
  .replace(
    '<head>',
    '<head><meta name="robots" content="noindex,nofollow,noarchive"><meta name="standalone-venue" content="aws"><meta name="wallet-review" content="' +
      trading +
      '"><meta name="rooms" content="1"><link rel="manifest" href="/app.webmanifest"><link rel="icon" href="/icon.svg"><link rel="apple-touch-icon" href="/icon.png"><meta name="apple-mobile-web-app-capable" content="yes">',
  )
site('index.html', shared.brandIcons(page))
site('app.js', js)
site('app.css', shared.hostedStyles(css))
site('robots.txt', 'User-agent: *\nDisallow: /\n')
for (const [file, data] of shared.files) site(file, data)
await build({
  entryPoints: ['cloud/handler.ts'],
  target: 'node22',
  minify: true,
  bundle: true,
  outfile: out + '/index.cjs',
  platform: 'node',
  format: 'cjs',
  legalComments: 'inline',
})
execFileSync('zip', ['-X', '-q', '-r', '../app.zip', 'index.cjs', 'keys.json', 'invite.txt', 'public'], {
  cwd: out,
})
const codeHash = hash(readFileSync('cache/aws/app.zip'))
writeFileSync('cache/aws/release.json', JSON.stringify({ host, release, codeHash }))
console.log('Release ' + release + ' · ' + host)

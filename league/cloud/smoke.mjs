import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const { host, release } = JSON.parse(readFileSync('cache/aws/release.json', 'utf8'))
const overview = await fetch(host)
const entry = await overview.text()
assert.ok(overview.ok && entry.includes('Welcome back.') && entry.includes('How to play'))
assert.ok(entry.includes('class="prism"') && !entry.includes('ENTRY_STYLES'))
const expected = {
  'compounder.webp': 'image/webp',
  'archivo.woff2': 'font/woff2',
  'bricolage-grotesque.woff2': 'font/woff2',
  'icon.svg': 'image/svg+xml',
  'icon.png': 'image/png',
}
const sources = [...entry.matchAll(/href="(\/[^"]+\?v=[a-f0-9]+)"/g)].map((v) => v[1])
await Promise.all(
  Object.entries(expected).map(async ([name, mime]) => {
    const path = sources.find((value) => value.startsWith('/' + name + '?v='))
    assert.ok(path, name + ' missing from login')
    const response = await fetch(host + path)
    assert.equal(response.status, 200)
    assert.ok(response.headers.get('content-type').startsWith(mime))
    assert.match(response.headers.get('cache-control'), /immutable/)
    const folder = name.startsWith('icon.') ? 'deploy/' : 'assets/'
    assert.ok(
      readFileSync(folder + name).equals(Buffer.from(await response.arrayBuffer())),
      name + ' differs from build',
    )
  }),
)
assert.equal((await fetch(host + '/app.js')).status, 401)
assert.equal((await fetch(host + '/app.css')).status, 401)
assert.equal(await (await fetch(host + '/join.js')).text(), readFileSync('cloud/join.js', 'utf8'))
console.log('Verified login, versioned graphics and local fonts.')
const health = await (await fetch(host + '/health')).json()
assert.equal(health.region, 'af-south-1')
assert.equal(health.build, release)
assert.equal((await fetch(host + '/v1/league')).status, 401)
const bogus = await fetch(host + '/api/auth', {
  method: 'POST',
  headers: { Origin: host, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    action: 'signup',
    invite: 'bogus',
    name: 'Test',
    email: 'ignored@example.invalid',
    password: 'invalid-test-password',
  }),
})
assert.equal(bogus.status, 400)
// Joining by mobile number needs the host's link too. These made-up details open nothing.
const stranger = await fetch(host + '/api/auth', {
  method: 'POST',
  headers: { Origin: host, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    action: 'join',
    invite: 'bogus',
    name: 'Test',
    phone: '+27820000000',
    pin: '2580',
  }),
})
assert.equal(stranger.status, 400)
assert.equal((await stranger.json()).message, 'Open the private signup link from the league host.')
assert.ok(entry.includes('/join.js'))
const wallet = JSON.parse(readFileSync('cache/aws/stack.json', 'utf8')).find(
  (x) => x.OutputKey === 'Trading',
).OutputValue
assert.notEqual(host, wallet)
const swap = await fetch(wallet)
assert((await swap.text()).includes('Checking your route'))
assert(swap.headers.get('content-security-policy')?.includes('plugin-1.0.18-app.js'))
assert.equal((await fetch(wallet + '/v1/league')).status, 404)
assert.equal((await fetch(wallet + '/app.js')).status, 404)
assert.equal((await fetch(host + '/wallet.js')).status, 401)
console.log('Verified separate wallet shell and league origin.')
console.log(
  'Verified application, invite gate, anonymous access restrictions and region',
  health.region,
  host,
)

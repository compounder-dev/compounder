const assert = require('node:assert/strict')
const sandbox = require('./sandbox.cjs')

// Joining and coming back with a mobile number and a PIN, through the real
// request handler and the real account code, over an in-memory table. Nothing
// here reaches a network, an email provider or the live league.
async function main() {
  const league = await sandbox({ accounts: true })
  const [hostInvite, friendInvite] = league.invites
  let caller = 0
  // Each call comes from its own address unless it names one, so the limit on one address is tested on purpose.
  const ask = async (body, token, ip) => {
    const r = await league.run(
      league.main,
      'POST',
      '/api/auth',
      JSON.stringify(body),
      token,
      ip || '198.51.100.' + (++caller % 250),
    )
    const cookie = r.cookies.find((c) => c.startsWith('__Host-compounder='))
    return { status: r.status, ...JSON.parse(r.body), token: cookie?.split(';')[0].split('=')[1], cookie }
  }
  const get = (path, token) => league.run(league.main, 'GET', path, undefined, token)
  const page = async (token) => (await get('/', token)).body.toString()
  // The league as one member sees it, with their own name picked out.
  const me = async (token) => {
    const seen = JSON.parse(
      (await league.run(league.main, 'POST', '/v1/league', '{"action":"refresh"}', token)).body,
    )
    return { ...seen, me: seen.names?.[seen.base] }
  }
  const join = (phone, pin, name, invite = friendInvite) =>
    ask({ action: 'join', invite, name, phone, pin })
  const enter = (phone, pin, ip) => ask({ action: 'enter', phone, pin }, undefined, ip)

  // A visitor sees the sign-in page and nothing of the league.
  assert.match(await page(''), /Welcome back\./)
  assert.equal((await get('/app.js', '')).status, 401)

  // What cannot open an account: no invite, a number with no country code, a PIN anyone would guess.
  assert.equal(
    (await join('+27821234567', '2580', 'Thandi', 'x'.repeat(43))).message,
    'Open the private signup link from the league host.',
  )
  assert.equal(
    (await join('0821234567', '2580', 'Thandi')).message,
    'Check your mobile number, with its country code.',
  )
  for (const easy of ['1234', '0000', '4321', '7777'])
    assert.equal(
      (await join('+27821234567', easy, 'Thandi')).message,
      'Too easy to guess. Pick another PIN.',
    )
  assert.equal((await join('+27821234567', '25801', 'Thandi')).message, 'A PIN is 4 digits.')
  assert.equal(
    (await join('+27821234567', '2580', '')).message,
    'Choose a short public name for the league.',
  )
  assert.equal(
    (await enter('+27821234567', '2580')).message,
    'No account with that number. Check it, or open your invite link to join.',
  )

  // One request opens the account, seats the member and signs them in.
  const thandi = await join('+27 82 123 4567', '2580', 'Thandi')
  assert.equal(thandi.status, 200)
  assert.equal(thandi.stage, 'play')
  assert.match(thandi.cookie, /HttpOnly; Secure; SameSite=Lax/)
  assert.match(await page(thandi.token), /<div id="?root|app\.js/)
  assert.equal((await get('/app.js', thandi.token)).status, 200)
  assert.equal((await me(thandi.token)).me, 'Thandi')

  // Opening the invite again with the same number and PIN is just signing in. A different PIN is not.
  const again = await join('+27821234567', '2580', 'Someone else')
  assert.equal(again.stage, 'play')
  assert.equal((await me(again.token)).me, 'Thandi')
  const taken = await join('+27821234567', '9041', 'Impostor')
  assert.deepEqual([taken.status, taken.stage], [400, 'signin'])
  assert.equal(taken.message, 'That number already has an account. Sign in with its PIN.')
  // The try above counted. The right PIN clears the count.
  assert.equal((await enter('+27821234567', '2580')).stage, 'play')

  // Five wrong PINs in a row lock the number, even against the right PIN, until the lock runs out.
  for (const left of ['4 tries left.', '3 tries left.', '2 tries left.', '1 try left.'])
    assert.equal((await enter('+27821234567', '9041')).message, 'Wrong PIN. ' + left)
  const fifth = await enter('+27821234567', '9041')
  assert.deepEqual([fifth.status, fifth.message], [429, 'Too many wrong PINs. Try again in 15 minutes.'])
  const locked = await enter('+27821234567', '2580')
  assert.equal(locked.status, 429)
  assert.equal(locked.token, undefined)
  // Someone already signed in keeps playing, and another number is not held up.
  assert.equal((await me(thandi.token)).me, 'Thandi')
  const sipho = await join('+264811234567', '1357', 'Sipho')
  assert.equal(sipho.stage, 'play')
  const clock = Date.now
  Date.now = () => clock() + 16 * 60000
  try {
    // After the lock a wrong PIN locks at once, and the right one signs in and starts the count over.
    assert.equal((await enter('+27821234567', '9041')).status, 429)
    Date.now = () => clock() + 32 * 60000
    assert.equal((await enter('+27821234567', '2580')).stage, 'play')
    assert.equal((await enter('+27821234567', '9041')).message, 'Wrong PIN. 4 tries left.')
    assert.equal((await enter('+27821234567', '2580')).stage, 'play')
  } finally {
    Date.now = clock
  }

  // One address cannot keep guessing across numbers.
  let refused = 0
  for (let i = 0; i < 40; i++)
    if ((await enter('+2783000' + String(1000 + i), '2580', '203.0.113.77')).status === 429) refused++
  assert.equal(refused, 4)

  // The host's link makes the one host. Friends fill 25 places and no more.
  const host = await join('+27825550001', '8246', 'Marc', hostInvite)
  assert.equal(host.stage, 'play')
  assert.equal((await me(host.token)).owner, true)
  assert.equal((await me(thandi.token)).owner, false)
  const second = await join('+27825550002', '8246', 'Other', hostInvite)
  assert.deepEqual([second.status, second.stage], [400, 'signin'])
  for (let i = 0; i < 22; i++)
    assert.equal((await join('+2782666' + String(1000 + i), '2580', 'Friend ' + i)).stage, 'play')
  // Two friends with one name are told apart.
  assert.equal((await join('+27828880000', '2580', 'Friend 0')).stage, 'play')
  const names = (await me(host.token)).names
  assert.equal(names.length, 26)
  assert.equal(new Set(names).size, 26)
  assert.equal((await join('+27827770000', '2580', 'Late')).message, 'The 25 friend places are full.')

  // Signing out ends that session only.
  await league.run(league.main, 'POST', '/api/leave', '{}', sipho.token)
  assert.match(await page(sipho.token), /Welcome back\./)
  assert.equal((await me(host.token)).me, 'Marc')

  // An emailed account still goes to the email provider, which is absent here.
  const emailed = await ask({
    action: 'signin',
    email: 'alex@example.invalid',
    password: 'mock-passphrase-only',
  })
  assert.deepEqual([emailed.status, emailed.message], [400, 'Check your email and password.'])
  console.log(
    'Mobile accounts: join in one request, PIN lock, address limit, host and 25 places, sign out, email kept.',
  )
}
main().catch((e) => {
  console.error(e.stack.slice(0, 1200))
  process.exitCode = 1
})

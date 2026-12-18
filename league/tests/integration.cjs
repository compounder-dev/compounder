const launch = require('./browser.cjs')
const assert = require('node:assert/strict')
const fs = require('node:fs')
if (!fs.existsSync('cache/aws/tmp-profile.json'))
  throw new Error(
    'Requires disposable test profiles in a separate test stack. Use npm run integration for the isolated league.',
  )
const { host } = require('../cache/aws/release.json')
const profiles = require('../cache/aws/tmp-profile.json')
assert.equal(profiles.length, 3)
assert.ok(
  profiles.every((p) => p.email.endsWith('@example.invalid')),
  'Only temporary test profiles can run these checks',
)
async function json(i, payload, path = '/v1/league') {
  const r = await fetch(host + path, {
    headers: { cookie: profiles[i].cookie, origin: host, 'content-type': 'application/json' },
    method: payload ? 'POST' : 'GET',
    body: payload ? JSON.stringify(payload) : undefined,
  })
  const val = await r.json()
  if (!r.ok) throw Error('League returned ' + r.status + ': ' + val.message)
  return val
}
async function check() {
  const b = await launch(),
    errors = []
  try {
    const pages = await Promise.all(
      profiles.map(async ({ cookie }, i) => {
        const [name, value] = cookie.split('=')
        const context = await b.newContext({
          viewport: { width: [390, 350, 430][i], height: 844 },
          hasTouch: true,
          isMobile: true,
          deviceScaleFactor: 1,
          reducedMotion: 'reduce',
        })
        await context.addCookies([
          { name, value, url: host, secure: true, httpOnly: true, sameSite: 'Lax' },
        ])
        const p = await context.newPage()
        p.on('response', (r) => {
          if (r.status() >= 400) console.log(i, r.status(), new URL(r.url()).pathname)
        })
        p.on('pageerror', (e) => errors.push(e.message.slice(0, 100)))
        p.setDefaultTimeout(10000)
        await p.goto(host)
        await p.getByText('Deal of the day').waitFor()
        return p
      }),
    )
    const [p, t, d] = pages
    const press = (p, name) => p.getByRole('button', { name, exact: true }).first().click()
    const wait = (p, sel) => p.locator(sel).first().waitFor({ state: 'visible' })
    const save = (p, name) => p.screenshot({ path: 'cache/aws/test-' + name + '.png' })
    const a = await json(0)
    assert.equal(a.names.length, 3)
    assert(a.owner)
    assert(!(await json(1)).owner)
    console.log('All three synthetic phones signed in and loaded their own account.')
    if (!a.offers?.length) {
      await press(p, 'Reveal the deal')
      await wait(p, '.revealedPrice')
      assert.equal((await json(1)).dealPrices.length, 0)
      await press(t, 'Reveal the deal')
      await wait(t, '.revealedPrice')
      assert.equal((await json(1)).dealPrices.length, 2)
      await t.getByRole('slider').fill('55')
      await save(t, 'forecast')
    }
    console.log('Deal reveal and blind pricing worked.')
    await press(p, 'Daily Five')
    for (let i = 0; i < 10; i++) {
      if (await p.locator('.runFinished').count()) break
      if (await p.locator('.playCard').count()) {
        await p.locator('.playCard').first().click()
        await wait(p, '.runAction')
      }
      const steal = p.locator('.runAction .limeBtn')
      if (await steal.count()) {
        await steal.click()
        await p.getByText('Steal used').waitFor()
      }
      if (await p.locator('.runAction .primary').count()) {
        const last = (await p.locator('.runAction .primary').innerText()).includes('See result')
        await p.locator('.runAction .primary').click()
        await wait(p, last ? '.runFinished' : '.playCard')
      }
    }
    await wait(p, '.runFinished')
    assert.equal((await json(1)).runScores.length, 1)
    await save(p, 'result')
    await press(p, 'Deal five more')
    await wait(p, '.playCard')
    assert.equal((await json(0)).runs.past.length, 1)
    console.log('Five rounds, single steal, score and extra deal worked.')
    await press(p, 'One Move')
    await wait(p, '.liveMove')
    if (!a.daily?.moves.length) {
      await p.locator('input[aria-label="Reason for your move"]').fill('I prefer the memory exposure.')
      await p.locator('.runAction button').last().click()
      await wait(p, '.liveMove .tile')
      const q = await json(1)
      assert.ok(q.peers[0].played && !q.peers[0].last)
      assert(!JSON.stringify(q).includes('I prefer the memory exposure.'))
    }
    await save(p, 'move')
    console.log('One Move saved and the other side could not see the call.')
    await press(p, 'League')
    const existing = (await json(0)).games.find((g) => g.mode === 'blind')
    if (!existing?.funds[0].locked) {
      if (!existing) {
        await press(p, 'Challenge friends')
        await press(p, 'Tumi')
        await press(p, 'Drew')
        await press(p, 'Start match')
      } else await p.locator('.choiceRow').filter({ hasText: 'Blind picks' }).first().click()
      await wait(p, '.market')
      for (const id of ['ANTH', 'TSLA', 'AMD', 'NVDA', 'RKLB'])
        await p.locator('[data-id="' + id + '"]').click()
      await press(p, 'Lock my five')
      await p.getByText('Waiting for the room').waitFor()
      const other = await json(1)
      assert.equal(other.games[0].funds[0].ids.length, 0)
      assert(other.games[0].funds[0].locked)
    }
    for (let i of [1, 2]) {
      const q = pages[i]
      const visible = await json(i)
      const match = visible.games.find((m) => m.mode === 'blind')
      if (match.funds[match.base].locked) continue
      await q.reload()
      await wait(q, '.todayTabs')
      await press(q, 'League')
      await q.locator('.choiceRow').filter({ hasText: 'Blind picks' }).first().click()
      await wait(q, '.market')
      for (const id of i === 1
        ? ['NVDA', 'PLTR', 'AVGO', 'AMD', 'ELVN']
        : ['TSLA', 'RKLB', 'MSFT', 'OPEN', 'ANTH'])
        await q.locator('[data-id="' + id + '"]').click()
      await press(q, 'Lock my five')
      await wait(q, i === 1 ? 'h1:has-text("Waiting for the room")' : '.raceView')
    }
    const all = await json(0)
    assert(all.games.find((g) => g.mode === 'blind').funds.every((f) => f.ids.length === 5))
    console.log('Three-player shared draft revealed only when all were locked.')
    await d.reload()
    await wait(d, '.todayTabs')
    await press(d, 'League')
    await save(d, 'lobby')
    assert.deepEqual(errors, [])
    console.log('Shared game UI passed without page exceptions.')
  } finally {
    await b.close()
  }
}
check().catch((e) => {
  console.error(e.name, e.message.replace(/[#=][\w-]{32,}/g, '[private]').slice(0, 380))
  process.exitCode = 1
})

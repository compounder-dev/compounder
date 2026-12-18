const assert = require('node:assert/strict')
const launch = require('./browser.cjs')
const sandbox = require('./sandbox.cjs')

// All account requests stay in the browser fixture. This suite cannot create
// an account, send mail, or open a wallet.
const sizes = [
  [320, 568],
  [390, 844],
  [768, 1024],
  [910, 680],
  [1280, 720],
  [1440, 900],
]
const email = 'alex@example.invalid'
const pass = 'mock-passphrase-only'
const code = '123456'
const invitation = 'a'.repeat(43)
const click = (page, name) => page.getByRole('button', { name, exact: true }).click()

async function within(browser, mock, width, height, exercise) {
  const context = await browser.newContext({
    viewport: { width, height },
    isMobile: width < 768,
    hasTouch: width < 768,
    reducedMotion: 'reduce',
    deviceScaleFactor: 1,
    timezoneId: 'Africa/Johannesburg',
  })
  await context.route(/^https?:\/\//, (r) => r.abort())
  await mock.route(context)
  const p = await context.newPage()
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 120)))
  p.setDefaultTimeout(5500)
  try {
    await exercise(p, mock, width, height)
    assert.deepEqual(errors, [])
  } catch (err) {
    console.error('Surface check failed', width, height, errors)
    throw err
  } finally {
    await context.close()
  }
}
async function fits(p, what) {
  await p.evaluate(() => document.fonts.ready)
  const overflow = await p.evaluate(() => {
    const all = document.querySelectorAll('html,body,#scroll,main>.panel,.appBar,.rail,.control,.sheetHead')
    return Array.from(all)
      .filter((x) => x.clientWidth && x.scrollWidth > x.clientWidth + 1)
      .map((x) => [x.id || x.className || x.tagName, x.scrollWidth - x.clientWidth])
  })
  assert.deepEqual(overflow, [], what + ' should fit')
}

async function entry(p, { main }, width, height) {
  const calls = []
  let verified = false
  await p.route(main + '/api/auth', async (route) => {
    const data = route.request().postDataJSON()
    calls.push(data)
    const { action } = data
    if (action === 'signin' && !verified)
      return route.fulfill({ status: 400, json: { message: 'Check your email and password.' } })
    const next = {
      signup: 'verify',
      verify: 'signin',
      resend: 'verify',
      forgot: 'reset',
      reset: 'signin',
      signin: 'play',
    }[action]
    if (action === 'verify') verified = true
    return route.fulfill({ json: { message: action + ' complete', stage: next } })
  })
  await p.goto(main)
  const field = (name) => p.locator('[name="' + name + '"]')
  const state = async (key) => {
    await p.locator('body[data-page="' + key + '"] form .commit').waitFor()
    await fits(p, key)
  }
  await state('signin')
  assert.equal(await p.locator('.prism img').evaluate((el) => el.naturalWidth), 1240)
  assert.ok(
    await p.evaluate(
      () => document.fonts.check('500 16px Archivo') && document.fonts.check('720 24px Bricolage'),
    ),
  )
  assert.equal(await p.locator('.tagline').isVisible(), width >= 864)
  assert.equal(
    await p.locator('form .commit').evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight + 1),
    true,
    'Sign in below fold at ' + width,
  )
  assert.equal(await field('password').getAttribute('autocomplete'), 'current-password')
  if (width === 1280) {
    await p.emulateMedia({ contrast: 'more' })
    assert.equal(await p.locator('.spectrum').isVisible(), false)
    await p.emulateMedia({ contrast: 'no-preference' })
    assert.equal(await p.locator('.spectrum').isVisible(), true)
  }
  await click(p, 'How to play')
  await p.getByRole('dialog').waitFor()
  await p.keyboard.press('Escape')
  await p.getByRole('dialog').waitFor({ state: 'hidden' })
  await field('email').fill(email)
  await field('password').fill(pass)
  await click(p, 'Show password')
  assert.equal(await field('password').getAttribute('type'), 'text')
  await click(p, 'Hide password')
  assert.equal(await field('password').getAttribute('type'), 'password')
  await field('password').press('Enter')
  await p.getByText('Check your email and password.', { exact: true }).waitFor()
  assert.equal(
    await p.locator('#err').evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight + 1),
    true,
  )
  assert.equal(await p.locator('form .commit').isEnabled(), true)
  await click(p, 'Forgot password?')
  await state('forgot')
  assert.equal(await field('email').inputValue(), email)
  await click(p, 'Send reset code')
  await state('reset')
  assert.equal(await field('code').getAttribute('autocomplete'), 'one-time-code')
  assert.equal(await field('password').getAttribute('autocomplete'), 'new-password')
  await field('code').fill(code)
  await field('password').fill(pass)
  await click(p, 'Save password')
  await state('signin')
  assert.equal(await field('password').inputValue(), '')
  await click(p, 'Create account')
  await state('signup')
  assert.ok(await field('invite').isVisible())
  if (width <= 390) {
    await p.goto(main + '/?play=run#join=' + invitation)
    await state('signup')
    assert.equal(new URL(p.url()).hash, '')
    assert.equal(await field('invite').count(), 0)
  } else {
    await field('invite').fill(main + '/#join=' + invitation)
  }
  await field('email').fill(email)
  await field('name').fill('Alex')
  await field('password').fill(pass)
  await click(p, 'Create account')
  await state('verify')
  assert.equal(calls.at(-1).invite, invitation)
  await click(p, 'Resend code')
  await p.getByText('resend complete', { exact: true }).waitFor()
  await field('code').fill(code)
  const nextPage = p.waitForEvent('framenavigated', (frame) => frame === p.mainFrame())
  await click(p, 'Verify email')
  await nextPage
  await p.waitForURL(main + '/?play=' + (width <= 390 ? 'run' : '1'))
  assert.deepEqual(
    calls.map((x) => x.action),
    ['signin', 'forgot', 'reset', 'signup', 'resend', 'verify', 'signin'],
  )
  assert.ok(calls.every((x) => x.email === email && (x.action === 'signup' || !('invite' in x))))
}

async function drag(p, rail, from, to, cancel = false) {
  const a = await rail.getByRole('button', { name: from, exact: true }).boundingBox()
  const b = await rail.getByRole('button', { name: to, exact: true }).boundingBox()
  await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await p.mouse.down()
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 9 })
  assert.equal(await rail.getAttribute('data-sliding'), 'true')
  if (cancel) await p.mouse.move(b.x + b.width / 2, b.y - 100, { steps: 4 })
  await p.mouse.up()
  assert.equal(await rail.getAttribute('data-sliding'), null)
}
// Chromium's touch dispatcher can suppress a click directly after a swipe.
// Check that a fast switch still registers and a normal second tap still works.
async function touchSwitch(p, tabs) {
  const session = await p.context().newCDPSession(p)
  try {
    const a = await tabs.locator('.current').boundingBox()
    const b = await tabs.locator('[data-tab="scout"]').boundingBox()
    for (let i = 0; i <= 9; i++) {
      await session.send('Input.dispatchTouchEvent', {
        type: i ? 'touchMove' : 'touchStart',
        touchPoints: [{ x: a.x + a.width / 2 + ((b.x - a.x) * i) / 9, y: a.y + a.height / 2 }],
      })
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await tabs.locator('.current[data-tab="scout"]').waitFor()
    await tabs.locator('[data-tab="funds"]').tap()
    await p.locator('.walletRow').waitFor()
    await tabs.locator('[data-tab="today"]').tap()
    await p.locator('.todayTabs').waitFor()
  } finally {
    await session.detach()
  }
}

async function game(p, { main }, width) {
  await p.goto(main)
  const daily = p.locator('.todayTabs'),
    tabs = p.locator('nav.tabs')
  await p.getByLabel('My maximum valuation').waitFor()
  await fits(p, 'Today')
  assert.equal(await p.locator('.desktopBrand').isVisible(), width >= 910)
  assert.equal(await p.locator('.spectrum,.bill .fibre').count(), 0)
  assert.equal(
    await p
      .locator('.rail')
      .first()
      .evaluate((el) => getComputedStyle(el, '::before').transitionDuration),
    '0s',
  )
  await drag(p, daily, 'Price it', 'Run it')
  await p.locator('.todayTabs [aria-pressed=true][aria-label="Run it"]').waitFor()
  await daily.locator('.current').focus()
  await p.keyboard.press(width >= 910 ? 'ArrowDown' : 'ArrowRight')
  assert.equal(await p.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Daily Five')
  await p.keyboard.press('Enter')
  await p.locator('.playCard').first().waitFor()
  await fits(p, 'Daily Five')
  await drag(p, tabs, 'Today', 'Draft')
  await p.locator('#scroll.hasMarket .marketRow').first().waitFor()
  await fits(p, 'Draft')
  await drag(p, tabs, 'Draft', 'Scout', true)
  assert.equal(await tabs.locator('[aria-current="page"]').getAttribute('aria-label'), 'Draft')
  await tabs.locator('.current').press('End')
  await p.keyboard.press('Enter')
  await p.locator('.walletRow').click()
  await p.locator('.trading .choiceRow').first().click()
  await fits(p, 'Wallet')
  assert.ok(await p.getByRole('button', { name: 'Get live quote' }).isVisible())
  await p.keyboard.press('Escape')
  await p.getByRole('dialog').waitFor({ state: 'hidden' })
  await click(p, 'Scout')
  await fits(p, 'Scout')
  await click(p, 'League')
  await fits(p, 'League')
  if (width === 390) {
    await p.emulateMedia({ contrast: 'more' })
    assert.equal(
      await tabs.evaluate(
        (el) => getComputedStyle(el).backdropFilter || getComputedStyle(el).webkitBackdropFilter,
      ),
      'none',
    )
    await p.emulateMedia({ contrast: 'no-preference' })
    if (p.context().browser().browserType().name() === 'chromium') await touchSwitch(p, tabs)
    else {
      await tabs.locator('[data-tab="funds"]').tap()
      await p.locator('.walletRow').waitFor()
    }
  }
}

async function main() {
  const browser = await launch()
  try {
    const visitor = await sandbox({ visitor: true })
    assert.equal((await visitor.run(visitor.main, 'GET', '/app.js')).status, 401)
    assert.equal((await visitor.run(visitor.main, 'GET', '/app.css')).status, 401)
    for (const [width, height] of sizes) await within(browser, visitor, width, height, entry)
    const member = await sandbox()
    for (const [width, height] of sizes) await within(browser, member, width, height, game)
    console.log(
      (process.env.BROWSER || 'chromium') +
        ' entry, recovery, invite, navigation, wallet and responsive layouts passed at ' +
        sizes.map(([x]) => x).join(', ') +
        'px.',
    )
  } finally {
    await browser.close()
  }
}
main().catch((e) => {
  console.error(e.stack.slice(0, 840))
  process.exitCode = 1
})

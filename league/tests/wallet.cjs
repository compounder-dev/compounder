const assert = require('node:assert/strict')
const launch = require('./browser.cjs')
const sandbox = require('./sandbox.cjs')
async function run() {
  const { route, run, main, trade } = await sandbox({ liveQuotes: true })
  const b = await launch()
  try {
    const context = await b.newContext({
      isMobile: true,
      hasTouch: true,
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
    })
    await route(context)
    const p = await context.newPage(),
      errors = [],
      blocked = []
    p.setDefaultTimeout(17000)
    p.on('pageerror', (err) => {
      errors.push(err.message.slice(0, 200))
      console.log('Error in wallet', err.message.slice(0, 220))
    })
    p.on('console', (m) => {
      if (m.type() === 'error' || m.type() === 'warning' || m.text().startsWith('Form'))
        console.log(m.type(), m.text().slice(0, 220))
    })
    p.on('requestfailed', (r) =>
      console.log('failed', new URL(r.url()).hostname, r.failure()?.errorText?.slice(0, 90)),
    )
    p.on('console', (m) => {
      if (m.type() === 'error' && m.text().match(/violates|refused|integrity|Content Security/i))
        blocked.push(m.text().slice(0, 145))
    })
    let requests = []
    p.on('response', (r) => {
      const u = new URL(r.url())
      if (u.origin === trade || u.origin === main) {
        if (r.status() >= 400) console.log('Status', r.status(), u.pathname)
        requests.push(u.pathname)
      }
    })
    await p.goto(main)
    const hit = (name) => p.getByRole('button', { name, exact: true }).first().click()
    await hit('My funds')
    await p.locator('.walletRow').click()
    await p.locator('.trading .choiceRow').first().click()
    await p.screenshot({ path: 'cache/trade-detail.png' })
    const sell = process.argv.includes('--sell')
    if (sell) {
      await hit('Sell NVDAx')
      await p.getByLabel('Pay in NVDAx').fill('1')
    }
    await hit('Get live quote')
    await p.locator('.tradeQuote,dialog .error').first().waitFor({ state: 'visible' })
    if (!(await p.locator('.tradeQuote').count()))
      throw Error(await p.locator('dialog .error').first().innerText())
    await p.getByRole('checkbox').check()
    await p.screenshot({ path: 'cache/trade-quote.png' })
    await hit('Review in Jupiter')
    await p.waitForURL((url) => url.origin === trade)
    await p.waitForTimeout(2300)
    console.log(
      'state',
      await p.evaluate(() => [
        document.querySelector('#exchange')?.outerHTML.slice(0, 165),
        document.querySelector('#notice')?.textContent,
        !!window.Jupiter,
        !!window.JupiterRenderer,
      ]),
    )
    await p.locator('#exchange input').first().waitFor({ state: 'visible' })
    await p.waitForFunction(
      () =>
        [
          ...document.querySelector('#jupiter-plugin-instance > div').shadowRoot.querySelectorAll('input'),
        ].filter((e) => Number(e.value.replaceAll(',', '')) > 0).length >= 2,
      null,
      { timeout: 17000 },
    )
    const text = await p.locator('#portal-container').textContent()
    assert.ok(text.includes('USDC') && text.includes('NVDAx'))
    const amounts = await p.locator('#exchange input').evaluateAll((rows) => rows.map((i) => i.value))
    assert.equal(Number(amounts[0]), sell ? 1 : 250)
    assert(!new URL(p.url()).hash)
    assert(requests.includes('/api/open'))
    assert.equal((await run(trade, 'GET', '/v1/league')).status, 404)
    assert.equal((await run(trade, 'GET', '/app.js')).status, 404)
    await p.screenshot({ path: 'cache/real-swap.png', fullPage: true })
    console.log(
      'Jupiter live wallet review loaded with',
      amounts,
      'No wallet connected. Errors',
      errors,
      'Blocked',
      blocked.slice(0, 3),
    )
    assert.deepEqual(errors, [])
  } catch (e) {
    const p = b.contexts()[0]?.pages()[0]
    if (p) {
      await p.screenshot({ path: 'cache/failed-swap.png', fullPage: true })
      console.log((await p.locator('body').innerText()).slice(0, 350))
    }
    throw e
  } finally {
    await b.close()
  }
}
run().catch((e) => {
  console.error(e.name, e.message.slice(0, 400))
  process.exitCode = 1
})

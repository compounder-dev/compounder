const path = require('node:path')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
const launch = require('./browser.cjs')
const sandbox = require('./sandbox.cjs')

async function exercise(browser, hosted, width) {
  const context = await browser.newContext({
    viewport: { width, height: width > 360 ? 844 : 740 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
    deviceScaleFactor: 1,
    timezoneId: 'Africa/Johannesburg',
  })
  const mock = hosted ? await sandbox() : null
  await context.route(/^https?:\/\//, (r) => r.abort())
  if (mock) await mock.route(context)
  const page = await context.newPage()
  page.setDefaultTimeout(6500)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 120)))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + new URL(r.url()).pathname)
  })
  const hit = async (name) => page.getByRole('button', { name, exact: true }).first().click()
  const fits = async (label) => {
    const extra = await page.evaluate(() =>
      Math.max(
        ...['html', 'body', '#scroll'].map((q) => {
          const el = document.querySelector(q)
          return el.scrollWidth - el.clientWidth
        }),
      ),
    )
    assert(extra <= 1, label + ' has ' + extra + ' px of horizontal overflow')
  }
  try {
    const url = mock ? mock.main : pathToFileURL(path.resolve('Compounder.html')).href
    await page.goto(url)
    await page.getByLabel('My maximum valuation').press('ArrowRight')
    await fits('Price it')
    await hit('Reveal the deal')
    await page.locator('.revealedPrice').waitFor()
    const growth = page.getByLabel('Annual sales growth')
    if (await growth.count()) {
      const before = await page.locator('.growth p').innerText()
      await growth.press('ArrowLeft')
      assert.notEqual(await page.locator('.growth p').innerText(), before)
    }
    await fits('Price it result')
    await hit('Price another startup')
    await page.getByLabel('My maximum valuation').waitFor()
    await hit('Run it')
    await fits('Run it')
    await hit('Pass')
    await page.getByText('Offer 02 / 03').waitFor()
    await page.reload()
    await hit('Run it')
    await page.getByText('Offer 02 / 03').waitFor()
    await hit('Take offer')
    await page.getByText('You took offer 2').waitFor()
    const profit = page.locator('.pairMetrics')
    const before = await profit.innerText()
    await page.getByLabel('Extra volume', { exact: true }).press('ArrowRight')
    assert.notEqual(await profit.innerText(), before)
    await fits('Run it result')
    await hit('Daily Five')
    let flipped = false
    for (let i = 0; i < 5; i++) {
      await page.locator('.playCard').first().waitFor()
      assert.equal(await page.locator('.playCard').count(), 2)
      await fits('Pick ' + i)
      await page
        .locator('.playCard')
        .nth(i % 2)
        .click()
      await page.locator('.fastForward .runAction .primary').waitFor()
      if (!flipped && (await page.locator('.fastForward .limeBtn').count())) {
        await page.locator('.fastForward .limeBtn').click()
        await page.getByText('Steal used', { exact: true }).waitFor()
        flipped = true
      }
      await fits('Reveal ' + i)
      await page.locator('.fastForward .runAction .primary').click()
    }
    await page.locator('.runFinished .coach').waitFor()
    await page.locator('.coach summary').click()
    assert.match(await page.locator('.coach').innerText(), /RecursiveDB/)
    await fits('Review')
    const repeat = page.locator('.coach button')
    if (await repeat.count()) {
      const title = (await repeat.textContent()).trim().match(/^Try (.+) on different dates/)[1]
      await repeat.click()
      await page.getByRole('button', { name: 'Back ' + title, exact: true }).waitFor()
    } else await hit('Deal five more')
    await page.locator('.playCard').first().waitFor()
    await page
      .getByText(/Extra game/)
      .first()
      .waitFor()
    await hit('One Move')
    await page.getByLabel('Reason for your move').fill('I want to keep the current mix.')
    await fits('One Move')
    const keep = page.locator('.liveMove .runAction .softBtn')
    if (await keep.isEnabled()) {
      await keep.click()
      await page.getByText(/Your call is in. Waiting/).waitFor()
    }
    await hit('Daily Five')
    await page.locator('.runFinished .coach').waitFor()
    await hit('Price it')
    await page.locator('.revealedPrice').waitFor()
    assert.deepEqual(errors, [])
    console.log(
      (process.env.BROWSER || 'chromium') +
        ' ' +
        width +
        'px ' +
        (hosted ? 'isolated league' : 'offline') +
        ' passed.',
    )
  } catch (error) {
    console.error('Phone test at ' + width + 'px', hosted ? 'isolated league' : 'offline', errors)
    await page
      .screenshot({ path: 'cache/failed-' + (process.env.BROWSER || 'chromium') + '-' + width + '.png' })
      .catch(() => {})
    throw error
  } finally {
    await context.close()
  }
}
async function main() {
  const browser = await launch()
  try {
    if (!process.argv.includes('--sandbox')) await exercise(browser, false, 360)
    await exercise(browser, true, 390)
  } finally {
    await browser.close()
  }
}
main().catch((e) => {
  console.error(e.message.slice(0, 600))
  process.exitCode = 1
})

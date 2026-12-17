import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  channel: process.env.ACADEMY_BROWSER_CHANNEL,
  headless: true,
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 940 } })
  await page.clock.setFixedTime(new Date('2026-12-17T10:00:00Z'))
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const url = process.env.ACADEMY_CHECK_URL || 'http://127.0.0.1:5173'
  await page.goto(url)
  await page.getByRole('heading', { name: 'Your learning desk' }).waitFor()
  await page.evaluate(() => document.fonts.ready)
  await page.getByRole('link', { name: 'Explore course hub' }).click()
  await page.getByRole('button', { name: 'Lessons', exact: true }).click()
  assert.equal(await page.locator('.resource-card').count(), 1)
  await page
    .getByRole('link', { name: 'From task to AI brief', exact: true })
    .click()
  const player = page.locator('video')
  await player.waitFor()
  await page.waitForFunction(
    () => document.querySelector('video')?.readyState >= 2,
  )
  assert.ok((await player.evaluate((v) => v.duration)) > 35)
  await player.evaluate((v) => v.play())
  await page.waitForFunction(
    () => document.querySelector('video')?.currentTime > 0.15,
  )
  await page.getByRole('button', { name: 'Mark complete' }).click()
  await page.getByRole('button', { name: 'Completed', exact: true }).waitFor()
  await page.getByRole('button', { name: 'Save resource', exact: true }).click()
  await page.getByRole('button', { name: 'Saved', exact: true }).waitFor()
  await page.getByRole('link', { name: 'Saved resources', exact: true }).click()
  assert.ok(
    await page
      .getByRole('heading', { name: 'From task to AI brief' })
      .isVisible(),
  )
  await page.reload()
  await page.getByRole('heading', { name: 'From task to AI brief' }).waitFor()
  await page.getByRole('button', { name: 'Search academy' }).click()
  await page
    .getByRole('textbox', { name: 'Search the Academy' })
    .fill('builder')
  await page.locator('dialog').getByRole('link').click()
  await page.getByLabel('Your prompt').fill('Write a weekly client update.')
  await page.getByRole('button', { name: 'Save prompt', exact: true }).click()
  await page.getByText('Prompt saved', { exact: true }).waitFor()
  await page.reload()
  await page.getByLabel('Your prompt').waitFor()
  assert.equal(
    await page.getByLabel('Your prompt').inputValue(),
    'Write a weekly client update.',
  )
  await page
    .getByRole('link', { name: 'Monthly challenge', exact: true })
    .click()
  await page.getByText('1 of 3 complete').waitFor()
  await page.getByRole('link', { name: 'Live sessions', exact: true }).click()
  const dl = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Add to calendar' }).first().click()
  assert.ok((await dl).suggestedFilename().endsWith('.ics'))
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(url)
  await page.getByRole('heading', { name: 'Your learning desk' }).waitFor()
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  )
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.getByRole('link', { name: 'Course hub', exact: true }).click()
  await page.getByRole('heading', { name: 'Course hub', exact: true }).waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'Desktop and mobile member journeys passed, including video playback, bookmarks, persistence, search, challenge progress, calendar downloads and navigation.',
  )
} finally {
  await browser.close()
}

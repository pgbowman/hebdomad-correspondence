// Makes public/og.png, the picture shown when a link is shared.
// Usage: node scripts/serve.mjs 4179 & tsx scripts/og.ts http://127.0.0.1:4179
import { chromium } from 'playwright'
const base = process.argv[2] ?? 'http://127.0.0.1:4179'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })
await page.goto(base + '/')
await page.waitForSelector('.banner')
await page.evaluate(() => document.fonts.ready)
await page.addStyleTag({ content: '.top .round { visibility: hidden } .banner .row { display: none } .banner { min-height: 30rem !important }' })
await page.screenshot({ path: 'public/og.png' })
await browser.close()

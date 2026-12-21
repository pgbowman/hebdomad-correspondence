// The first exchange and the generations, in real browsers, against the
// production build served as plain static files.
// Usage: node scripts/serve.mjs 4179 & tsx scripts/e2e.ts http://127.0.0.1:4179 [--shots]
import { chromium, webkit, type Browser, type Page } from 'playwright'
import { DISTINCTION, ESSAY, OBJECTION, QUESTION, REPLY } from '../fixtures/demo.ts'

const origin = process.argv[2] ?? 'http://127.0.0.1:4179'
const shots = process.argv.includes('--shots')
const check = (ok: unknown, what: string) => {
  if (!ok) throw new Error('FAILED: ' + what)
  console.log('  ok  ' + what)
}
const desktop = { width: 1280, height: 900 }
const ipad = { width: 820, height: 1180 }
const asHtml = (text: string) => text.split(/\n\s*\n/).map((p) => `<p>${p}</p>`).join('')

async function fresh(browser: Browser, viewport = desktop, stray: string[] = []) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2 })
  await context.addInitScript(() => { try { localStorage.setItem('heb.sound', 'off') } catch { /* fine */ } })
  const page = await context.newPage()
  page.on('request', (r) => { if (!r.url().startsWith(origin) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) stray.push(r.url()) })
  page.on('pageerror', (e) => stray.push('page error: ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error') stray.push('console: ' + m.text()) })
  return page
}
const link = (page: Page) => page.locator('textarea.linkbox[readonly]').last().inputValue()
const shot = async (page: Page, name: string, fullPage = false) => {
  if (!shots) return
  // In a full-page picture the fixed action bar would land mid-page, so it is placed at the end for the shot.
  const tag = fullPage ? await page.addStyleTag({ content: '.dock{position:static!important}.page{padding-bottom:0!important}' }) : null
  await page.screenshot({ path: `screenshots/${name}.png`, fullPage })
  await tag?.evaluate((el) => (el as Element).remove())
}
const setEditor = (page: Page, scope: string, html: string) =>
  page.locator(`${scope} lexxy-editor`).evaluate((el, h) => { (el as HTMLElement & { value: string }).value = h }, html)
const typeInto = async (page: Page, scope: string, text: string) => {
  const box = page.locator(`${scope} lexxy-editor [contenteditable="true"]`)
  await box.click()
  await page.keyboard.insertText(text)
}
const count = (page: Page, test: string) => page.locator(`[data-test="${test}"]`).innerText()

// form '' means the writer does not choose a kind, which is the default.
async function respond(page: Page, button: string, form: string, name: string, newTag = '') {
  await page.getByRole('button', { name: button, exact: true }).click()
  if (form || newTag) await page.locator('.sheet summary').click()
  if (form) await page.getByRole('radio', { name: form }).click()
  if (newTag) {
    await page.getByLabel('New tag').fill(newTag)
    await page.getByRole('button', { name: 'Add tag' }).click()
  }
  await page.getByPlaceholder('Your name or pseudonym').fill(name)
}

async function fillPeriod(page: Page, title: string, essayHtml: string, name: string, question?: string) {
  if (question) await page.locator('#q').fill(question)
  await page.locator('#t').fill(title)
  await setEditor(page, '#essay', essayHtml)
  await page.locator('#n').fill(name)
}

async function run(name: string, browser: Browser) {
  console.log(`\n${name} ${browser.version()}`)
  const stray: string[] = []

  // --- the first exchange ---
  const host = await fresh(browser, desktop, stray)
  await host.goto(origin + '/')
  await host.waitForSelector('.tile')
  await host.waitForTimeout(700)
  await shot(host, '01-home', true)
  await host.goto(origin + '/create/')
  await typeInto(host, '#essay', 'Typed straight into the essay box.')
  await host.waitForFunction(() => document.querySelector('[data-test="essay-count"]')?.textContent?.includes('6 of 360'))
  check(true, 'the essay box takes typing directly')
  await host.getByRole('button', { name: 'Trouble typing? Use a plain text box' }).click()
  check((await host.locator('#essay textarea').inputValue()) === 'Typed straight into the essay box.', 'the plain text box takes over with what was written')
  await host.locator('#essay textarea').fill('First paragraph, with **bold** kept.\n\nSecond paragraph.')
  await host.waitForFunction(() => document.querySelector('[data-test="essay-count"]')?.textContent?.includes('7 of 360 words · 2 paragraphs'))
  check(true, 'the plain text box counts words and paragraphs')
  await host.getByRole('button', { name: 'Use the formatting editor' }).click()
  await host.waitForSelector('#essay lexxy-editor [contenteditable="true"]')
  await host.waitForFunction(() => (document.querySelector('#essay lexxy-editor [contenteditable]') as HTMLElement)?.innerText.includes('Second paragraph.'))
  check(true, 'switching back keeps the text')
  await fillPeriod(host, 'Where standards come from', asHtml(ESSAY), 'Demonstration', QUESTION)
  await host.waitForFunction(() => document.querySelector('[data-test="essay-count"]')?.textContent?.includes('322 of 360'))
  check((await count(host, 'essay-count')).includes('322 of 360 words · 6 paragraphs'), 'essay written in the Lexxy editor counts 322 of 360 words, 6 paragraphs')
  await shot(host, '02-create', true)
  await setEditor(host, '#essay', asHtml(ESSAY + ' ' + Array(40).fill('extra').join(' ')))
  await host.waitForFunction(() => document.querySelector('[data-test="essay-count"]')?.textContent?.includes('over'))
  check(await host.getByRole('button', { name: 'Make the invitation link' }).isDisabled(), 'an over-limit essay cannot be finished')
  await setEditor(host, '#essay', asHtml(ESSAY))
  await host.waitForFunction(() => !document.querySelector('[data-test="essay-count"]')?.textContent?.includes('over'))
  await host.getByRole('button', { name: 'Make the invitation link' }).click()
  const invitation = await link(host)
  check(/\/h\/#H1\./.test(invitation), `invitation link made (${invitation.length} characters)`)

  const one = await fresh(browser, ipad, stray)
  await one.goto(invitation)
  check((await one.locator('.para').count()) === 6, 'reader 1, empty storage: essay opens with 6 paragraphs')
  await respond(one, 'Respond to paragraph 3', 'Distinction', 'Ines Varga', 'learned vs justified')
  await typeInto(one, '.sheet', DISTINCTION)
  await one.waitForFunction(() => document.querySelector('[data-test="draft-count"]')?.textContent?.includes('99 of 360'))
  check(true, 'typing in the editor counts 99 of 360 words')
  await shot(one, '05-compose-ipad')
  await one.getByRole('button', { name: 'Finish' }).click()
  const link1 = await link(one)
  check((await one.locator('.sheet').innerText()).includes('Nothing has been posted'), 'says nothing has been posted')

  const two = await fresh(browser, ipad, stray)
  await two.goto(invitation)
  await respond(two, 'Respond to paragraph 5', '', 'Tobias Lindqvist')
  await typeInto(two, '.sheet', OBJECTION)
  await two.waitForFunction(() => document.querySelector('[data-test="draft-count"]')?.textContent?.includes('93 of 360'))
  check((await two.locator('.sheet [role="radio"][aria-checked="true"]').count()) === 0, 'a response needs no kind: none is chosen and it can be finished')
  await two.getByRole('button', { name: 'Finish' }).click()
  const link2 = await link(two)
  check(link1 !== link2 && link1.length > invitation.length, `two independent response links (${link1.length} and ${link2.length} characters)`)

  // The friendlier way: open one reply, then add the other from inside the page.
  const easy = await fresh(browser, ipad, stray)
  await easy.goto(link1)
  await easy.waitForSelector('.letter')
  await easy.getByRole('button', { name: 'Add replies' }).click()
  await easy.locator('#add-links').fill(`Here is mine: ${link2}`)
  check((await easy.locator('.incoming li').innerText()).includes('A response from Tobias Lindqvist'), 'adding in place: the pasted link is named as a response from Tobias')
  await easy.getByRole('button', { name: 'Add to this page' }).click()
  check((await easy.locator('.own .letter').count()) === 2 && (await count(easy, 'notice')) === 'Added one response.', 'it joins the page without leaving it')
  await easy.goto(link1)
  await easy.reload()
  await easy.waitForSelector('[data-test="memory"]')
  check((await count(easy, 'memory')).includes('One more response'), 'reopening the first link: the device offers the response it saw before')
  await easy.getByRole('button', { name: 'Show it here too' }).click()
  check((await easy.locator('.own .letter').count()) === 2, 'one tap shows it again')

  const three = await fresh(browser, desktop, stray)
  await three.goto(origin + '/combine/')
  await three.locator('#links').fill(`Ines sent this: ${link1}\nand Tobias this one:\n${link2}\n\nAlso a broken one: ${link1.slice(0, 300)}`)
  check((await three.locator('.found li').count()) === 3, 'three links picked out of a pasted message')
  check((await three.locator('.found li.bad').innerText()).includes('This link is incomplete'), 'the cut-off link is named, not dropped silently')
  check((await count(three, 'combined')).includes('One essay and 2 responses'), 'together: one essay and 2 responses')
  check((await three.locator('.found li').nth(1).innerText()).includes('A response from Tobias Lindqvist'), 'each link is described by what it adds, in plain words')
  await shot(three, '09-combine', true)
  await three.getByRole('link', { name: 'Read them together' }).first().click()
  await three.waitForSelector('.letter')
  check((await three.locator('.own .letter').count()) === 2, 'combined copy shows both responses')
  check((await three.locator('#p-2 .chip').count()) === 1 && (await three.locator('#p-4 .chip').count()) === 1, 'each is marked on its own paragraph (3 and 5)')
  await three.locator('.own .letter').nth(0).getByRole('button', { name: 'Reply' }).click()
  await three.locator('.own .letter').nth(1).getByRole('button', { name: 'Also answer this' }).click()
  const [head, ...tail] = REPLY.split('. ')
  await setEditor(three, '.sheet', `<p><strong>${head}.</strong> ${tail.join('. ')}</p>`)
  await three.getByPlaceholder('Your name or pseudonym').fill('Amara Dey')
  await three.locator('.sheet summary').click()
  check((await three.locator('.sheet .tagrow button.tag').allInnerTexts()).join() === 'learned vs justified', "the group's own tag, made by Ines, is offered to the next writer")
  await three.locator('.sheet .tagrow button.tag').click()
  await three.waitForFunction(() => document.querySelector('[data-test="draft-count"]')?.textContent?.includes('143 of 360'))
  check((await three.locator('.sheet .context .reto').count()) === 2, 'the reply addresses both')
  await three.getByRole('button', { name: 'Finish' }).click()
  const link3 = await link(three)

  const four = await fresh(browser, desktop, stray)
  await four.goto(link3)
  await four.waitForSelector('.letter')
  check((await four.locator('.para').count()) === 6 && (await four.locator('.own .letter').count()) === 3, `reader 4, empty storage: one essay, three responses (${link3.length} characters)`)
  const last = four.locator('.own .letter').nth(2)
  check((await last.locator('.reto').count()) === 2 && (await last.innerText()).includes('Amara Dey'), 'the reply names both of its targets')
  check((await last.locator('.body strong').count()) === 1, 'bold text survives the trip, with no HTML in the link')
  check((await last.locator('[data-test="where"]').innerText()) === 'Hebdomad I · Day 1', 'dated Hebdomad I · Day 1')
  check((await four.locator('.own .letter .badge').count()) === 1, 'only the response that chose a kind shows one')
  await four.locator('[data-test="group-tags"] button.tag').click()
  check((await four.locator('.own .letter').count()) === 2, 'tapping the tag shows the two responses that carry it')
  await four.locator('[data-test="group-tags"] button.tag').click()
  await four.reload()
  await four.waitForSelector('.letter')
  check((await four.locator('.own .letter').count()) === 3, 'reloading the page keeps the whole exchange')

  // --- generations ---
  await four.getByRole('link', { name: 'Next Hebdomad' }).click()
  await four.waitForSelector('.choice')
  check((await count(four, 'result')).includes('Continue: this will be Hebdomad II'), 'next: continuing from I will be Hebdomad II')
  await four.locator('.choice').nth(0).click()
  await four.locator('.choice').nth(1).click()
  check((await count(four, 'picked')) === '2 of 3 carried', 'two of three responses chosen to carry forward')
  await fillPeriod(four, 'What a tradition must be able to say', '<p>Two responses to the first essay asked for the same thing: a test a tradition could fail.</p><p>This week narrows the question. What would a tradition have to be able to say, in terms a rival accepts, before its standards count as more than preference?</p>', 'Amara Dey')
  await four.waitForFunction(() => document.querySelector('[data-test="essay-count"]')?.textContent?.includes('2 paragraphs'))
  await shot(four, '06-next-hebdomad', true)
  await four.getByRole('button', { name: 'Open Hebdomad II' }).click()
  const linkII = await link(four)
  check(/#H1\.|#R1\./.test(linkII), `Hebdomad II opened (${linkII.length} characters)`)

  const five = await fresh(browser, desktop, stray)
  await five.goto(linkII)
  await five.waitForSelector('.hero')
  check((await five.locator('.hero .eyebrow').innerText()).toUpperCase().includes('HEBDOMAD II'), 'reader 5, empty storage: opens as Hebdomad II')
  check((await count(five, 'kin')).includes('Split from') && (await five.getByRole('button', { name: '← Hebdomad I' }).count()) === 1, 'it links back to the Hebdomad it split from')
  check((await five.locator('[aria-label="Carried forward"] .letter').count()) === 2, 'the two chosen responses were carried forward; the third was left behind')
  check((await five.locator('[aria-label="Carried forward"] .letter').first().innerText()).includes('Carried forward from Hebdomad I · Day 1'), 'carried responses keep their original Hebdomad and day')
  check((await five.locator('.node').count()) === 2, 'generation map shows I and II')
  await shot(five, '07-hebdomad-two')
  await respond(five, 'Respond to the whole piece', '', 'Ines Varga')
  await typeInto(five, '.sheet', 'Who decides whether a rival has accepted the terms?')
  await five.waitForFunction(() => document.querySelector('[data-test="draft-count"]')?.textContent?.includes('9 of 360'))
  await five.getByRole('button', { name: 'Finish' }).click()
  const linkIIa = await link(five)
  await five.getByRole('button', { name: 'Close' }).click()
  check((await five.locator('.own [data-test="where"]').innerText()) === 'Hebdomad II · Day 1', 'a new remark is dated in Hebdomad II')
  check((await five.locator('.own .letter .reto').innerText()).includes('In reply to the whole piece') && (await five.locator('[data-test="whole"] .chip').count()) === 1, 'a response can address the whole piece, and is marked at the foot of the essay')
  await five.getByRole('button', { name: '← Hebdomad I' }).click()
  check((await five.locator('.para').count()) === 6 && (await five.locator('.hero .eyebrow').innerText()).replace(/\s+/g, ' ').toUpperCase().includes('HEBDOMAD I ·'), 'stepping back shows the first essay')

  const six = await fresh(browser, desktop, stray)
  await six.goto(link3.replace('/h/#', '/next/#'))
  await six.waitForSelector('.choice')
  await fillPeriod(six, 'Fairness before marking', '<p>A different road from the same start: what should an examiner say out loud before the marking begins?</p>', 'Tobias Lindqvist')
  await six.waitForFunction(() => document.querySelector('[data-test="essay-count"]')?.textContent?.includes('1 paragraph'))
  await six.getByRole('button', { name: 'Open Hebdomad II' }).click()
  const linkIIb = await link(six)

  const seven = await fresh(browser, desktop, stray)
  await seven.goto(origin + '/combine/')
  await seven.locator('#links').fill(linkIIa + '\n' + linkIIb)
  check((await count(seven, 'combined')).includes('3 Hebdomads'), 'combining two branches: three Hebdomads, no new generation')
  await seven.getByRole('link', { name: 'Read them together' }).first().click()
  await seven.waitForSelector('.node')
  check((await seven.locator('.node').count()) === 3, 'generation map shows I and both branches of II')
  await seven.getByRole('link', { name: 'Next Hebdomad' }).click()
  await seven.waitForSelector('.parent')
  for (const p of await seven.locator('.parent').all()) {
    const isSecond = (await p.locator('.numeral').innerText()) === 'II'
    if (isSecond !== ((await p.getAttribute('aria-pressed')) === 'true')) await p.click()
  }
  check((await count(seven, 'result')).includes('Convene: this will be Hebdomad III'), 'convening from both branches will be Hebdomad III')
  await seven.getByRole('button', { name: 'All', exact: true }).click()
  await fillPeriod(seven, 'Both roads', '<p>The two branches meet here. One asked what a tradition must be able to say. The other asked what an examiner should say first.</p>', 'Demonstration')
  await seven.waitForFunction(() => document.querySelector('[data-test="essay-count"]')?.textContent?.includes('1 paragraph'))
  await seven.getByRole('button', { name: 'Open Hebdomad III' }).click()
  const linkIII = await link(seven)

  const eight = await fresh(browser, desktop, stray)
  await eight.goto(linkIII)
  await eight.waitForSelector('.hero')
  check((await eight.locator('.hero .eyebrow').innerText()).toUpperCase().includes('HEBDOMAD III'), `reader 8, empty storage: opens as Hebdomad III (${linkIII.length} characters)`)
  check((await count(eight, 'kin')).includes('Convened from') && (await eight.locator('[data-test="kin"] button').count()) === 2, 'it links back to both branches')
  check((await eight.locator('.node').count()) === 4, 'generation map shows I, two IIs and III')
  const carried = await eight.locator('[aria-label="Carried forward"] [data-test="where"]').allInnerTexts()
  check(carried.some((t) => t.startsWith('Hebdomad I · Day 1')) && carried.some((t) => t.startsWith('Hebdomad II') && t.endsWith('Day 1')), 'carried remarks keep their own generation: I and II, inside III')
  await shot(eight, '08-hebdomad-three')

  const nine = await fresh(browser, desktop, stray)
  await nine.goto(link3.slice(0, link3.length - 40))
  check((await nine.locator('main').innerText()).includes('This link is incomplete'), 'a cut-off link gets the plain message')
  check(stray.length === 0, `no request left the site and no page errors${stray.length ? ': ' + [...new Set(stray)].join(' | ') : ''}`)

  if (shots) {
    const demo = await fresh(browser, desktop, stray)
    await demo.goto(origin + '/')
    await demo.locator('.tile.demo').click()
    await demo.waitForSelector('.letter')
    await shot(demo, '03-reading-room')
    await demo.evaluate(() => document.querySelector('#p-1')?.scrollIntoView())
    await shot(demo, '04-essay-and-letters')
    await demo.evaluate(() => document.querySelector('.own')?.scrollIntoView())
    await shot(demo, '11-correspondence')
    const phone = await fresh(browser, { width: 390, height: 844 }, stray)
    await phone.goto(linkIII)
    await phone.waitForSelector('.hero')
    await shot(phone, '10-phone')
    await phone.goto(origin + '/')
    await phone.waitForSelector('.tile')
    await phone.waitForTimeout(600)
    await shot(phone, '12-home-phone', true)
  }
  await browser.close()
}

await run('Chromium', await chromium.launch())
await run('WebKit', await webkit.launch())
console.log('\nAll checks passed in both browsers.')

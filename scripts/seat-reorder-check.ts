import assert from 'node:assert/strict'
import { once } from 'node:events'
import fs from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium, type Locator, type Page } from 'playwright'
import { serve, urlFor } from '../examples/vanilla/server.ts'

const out = 'output/playwright/seat-reorder/'
fs.mkdirSync(out, { recursive: true })

const app = serve('apps/gallery/dist', 0)
const lib = serve('packages/ui/dist', 0)
await Promise.all([once(app, 'listening'), once(lib, 'listening')])
const appOrigin = urlFor(app)
const libOrigin = urlFor(lib)

const browser = await chromium.launch()
const errors: string[] = []

function watch(page: Page, allowedOrigin?: string) {
  page.setDefaultTimeout(9000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('request', (r) => {
    if (allowedOrigin && /^https?:/.test(r.url()) && !r.url().startsWith(allowedOrigin + '/')) {
      errors.push('External request: ' + r.url())
    }
  })
}

async function box(loc: Locator) {
  const r = await loc.boundingBox()
  assert(r, 'Expected boundingBox')
  return r
}

async function pageTitles(page: Page) {
  return page.locator('.ap-list .ap-open > span').allTextContents()
}

async function renamePage(page: Page, from: string, to: string) {
  await page.getByLabel('打开页面 ' + from, { exact: true }).dblclick()
  const input = page.locator('.ap-list').getByLabel('页面名称', { exact: true })
  await input.fill(to)
  await input.press('Enter')
  await page.getByLabel('打开页面 ' + to, { exact: true }).waitFor()
}

async function testPageReorder() {
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    reducedMotion: 'no-preference',
  })
  const page = await ctx.newPage()
  watch(page, appOrigin)
  try {
    const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
    await page.goto(appOrigin + '/#studio')
    await page.locator('.ap-list').waitFor()

    // Prepare pages A, B, C
    await renamePage(page, '双卡片首页', 'A')
    await click('添加页面')
    await click('空白页')
    await renamePage(page, '页面 2', 'B')
    await click('添加页面')
    await click('空白页')
    await renamePage(page, '页面 3', 'C')
    assert.deepEqual(await pageTitles(page), ['A', 'B', 'C'])

    const list = page.locator('.ap-list')
    const rows = list.locator(':scope > .ap-line')
    const slot0 = await box(rows.nth(0))
    const slot1 = await box(rows.nth(1))
    const slot2 = await box(rows.nth(2))

    // 1. ABC -> drag A down to B -> mid-drag lift, neighbor B yields up, downward hint aligns with slot 1 -> release => BAC
    await page.mouse.move(slot0.x + slot0.width * 0.4, slot0.y + slot0.height / 2)
    await page.mouse.down()
    await page.mouse.move(slot1.x + slot1.width * 0.4, slot1.y + slot1.height / 2, { steps: 10 })

    assert.equal(await list.getAttribute('data-dragging'), 'dragging')
    assert.equal(await list.getAttribute('data-drop-index'), '1')
    assert.equal(await list.getAttribute('data-drop-position'), 'after')
    assert.equal(await rows.nth(0).getAttribute('data-drag-state'), 'dragging')
    assert.equal(await rows.nth(1).getAttribute('data-shift'), 'up')
    assert.equal(await rows.nth(2).getAttribute('data-shift'), null)

    const dropSlot = list.locator('.ap-drop-slot')
    const dropBox = await box(dropSlot)
    assert(
      Math.abs(dropBox.y - slot1.y) <= 2,
      `Downward drop slot should align with target slot 1 (${slot1.y}), got ${dropBox.y}`,
    )
    await page.waitForTimeout(210)
    const shiftedB = await box(rows.nth(1))
    assert(
      Math.abs(shiftedB.y - slot0.y) <= 3,
      `Neighbor B should yield upward to slot 0 (${slot0.y}), got ${shiftedB.y}`,
    )
    await page.locator('.ap-pages').screenshot({ path: out + 'pages-drag-down.png' })

    await page.mouse.up()
    await list.locator('[data-drag-state]').first().waitFor({ state: 'detached' })
    assert.deepEqual(await pageTitles(page), ['B', 'A', 'C'])

    // 2. Reverse: BAC -> drag A (index 1) up to B (index 0) -> ABC
    const bacSlot0 = await box(rows.nth(0))
    const bacSlot1 = await box(rows.nth(1))
    await page.mouse.move(bacSlot1.x + bacSlot1.width * 0.4, bacSlot1.y + bacSlot1.height / 2)
    await page.mouse.down()
    await page.mouse.move(bacSlot0.x + bacSlot0.width * 0.4, bacSlot0.y + bacSlot0.height / 2, { steps: 10 })
    assert.equal(await list.getAttribute('data-drop-index'), '0')
    assert.equal(await list.getAttribute('data-drop-position'), 'before')
    assert.equal(await rows.nth(0).getAttribute('data-shift'), 'down')
    await page.mouse.up()
    await list.locator('[data-drag-state]').first().waitFor({ state: 'detached' })
    assert.deepEqual(await pageTitles(page), ['A', 'B', 'C'])

    // 3. Boundaries: drag A above top -> stays ABC; drag C below bottom -> stays ABC
    await page.mouse.move(slot0.x + slot0.width * 0.4, slot0.y + slot0.height / 2)
    await page.mouse.down()
    await page.mouse.move(slot0.x + slot0.width * 0.4, slot0.y - 40, { steps: 6 })
    assert.equal(await list.getAttribute('data-drop-index'), '0')
    await page.mouse.up()
    await list.locator('[data-drag-state]').first().waitFor({ state: 'detached' })
    assert.deepEqual(await pageTitles(page), ['A', 'B', 'C'])

    await page.mouse.move(slot2.x + slot2.width * 0.4, slot2.y + slot2.height / 2)
    await page.mouse.down()
    await page.mouse.move(slot2.x + slot2.width * 0.4, slot2.y + 60, { steps: 6 })
    assert.equal(await list.getAttribute('data-drop-index'), '2')
    await page.mouse.up()
    await list.locator('[data-drag-state]').first().waitFor({ state: 'detached' })
    assert.deepEqual(await pageTitles(page), ['A', 'B', 'C'])

    // 4. Full span drag: A (0) -> past C (2) => BCA, then Undo => ABC, Redo => BCA, Undo => ABC
    await page.mouse.move(slot0.x + slot0.width * 0.4, slot0.y + slot0.height / 2)
    await page.mouse.down()
    await page.mouse.move(slot2.x + slot2.width * 0.4, slot2.y + slot2.height / 2, { steps: 10 })
    assert.equal(await list.getAttribute('data-drop-index'), '2')
    assert.equal(await rows.nth(1).getAttribute('data-shift'), 'up')
    assert.equal(await rows.nth(2).getAttribute('data-shift'), 'up')
    await page.mouse.up()
    await list.locator('[data-drag-state]').first().waitFor({ state: 'detached' })
    assert.deepEqual(await pageTitles(page), ['B', 'C', 'A'])

    await page.keyboard.press('Control+z')
    assert.deepEqual(await pageTitles(page), ['A', 'B', 'C'])
    await page.keyboard.press('Control+Shift+z')
    assert.deepEqual(await pageTitles(page), ['B', 'C', 'A'])
    await page.keyboard.press('Control+z')
    assert.deepEqual(await pageTitles(page), ['A', 'B', 'C'])

    // 5. Cancel via Escape restores neighbors & order without mutating undo history
    await page.mouse.move(slot0.x + slot0.width * 0.4, slot0.y + slot0.height / 2)
    await page.mouse.down()
    await page.mouse.move(slot1.x + slot1.width * 0.4, slot1.y + slot1.height / 2, { steps: 8 })
    assert.equal(await list.getAttribute('data-drop-index'), '1')
    assert.equal(await rows.nth(1).getAttribute('data-shift'), 'up')
    await page.keyboard.press('Escape')
    await page.mouse.up()
    await list.locator('[data-drag-state]').first().waitFor({ state: 'detached' })
    assert.deepEqual(await pageTitles(page), ['A', 'B', 'C'])

    // An immediate undo must see the dropped order before snap animation ends.
    for (const cancel of ['blur', 'pointercancel', 'contextmenu', 'drop']) {
      await page.mouse.move(slot0.x + 42, slot0.y + 14)
      await page.mouse.down()
      await page.mouse.move(slot1.x + 42, slot1.y + 9, { steps: 6 })
      assert.equal(await list.getAttribute('data-drop-index'), '1')
      if (cancel === 'pointercancel') await rows.first().dispatchEvent(cancel, { pointerId: 1 })
      else if (cancel !== 'drop') await rows.first().dispatchEvent(cancel)
      await page.mouse.up()
      if (cancel === 'drop') {
        assert.deepEqual(await pageTitles(page), ['B', 'A', 'C'])
        await page.keyboard.press('Control+z')
      }
      await list.locator('[data-drag-state]').first().waitFor({ state: 'detached' })
      assert.deepEqual(await pageTitles(page), ['A', 'B', 'C'])
    }

    // 6. Reduced motion: immediate zero-duration transition & synchronous drop commit
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.mouse.move(slot0.x + slot0.width * 0.4, slot0.y + slot0.height / 2)
    await page.mouse.down()
    await page.mouse.move(slot1.x + slot1.width * 0.4, slot1.y + slot1.height / 2, { steps: 8 })
    const dur = await rows.nth(1).evaluate((el) => getComputedStyle(el).transitionDuration)
    assert.equal(dur, '0s')
    await page.mouse.up()
    assert.deepEqual(await pageTitles(page), ['B', 'A', 'C'])

    await page.keyboard.press('Control+z')
    assert.deepEqual(await pageTitles(page), ['A', 'B', 'C'])

    console.log('PASS page drag reorder: lift, neighbor yield, downward alignment, ABC->BAC & reverse, boundaries, cancel, undo/redo, reduced motion')
  } finally {
    await ctx.close()
  }
}

async function assertSeatInteractions(scope: Locator, page: Page, capturePrefix?: string) {
  const root = scope.locator('.lui-seat').first()
  await root.waitFor()
  assert.equal(await root.locator('.lui-seat-cell').count(), 48)
  assert.deepEqual(
    await root.locator('.lui-seat-row-label').allTextContents(),
    ['F', 'E', 'D', 'C', 'B', 'A'],
  )
  assert.deepEqual(
    await root.locator('.lui-seat-col-label').allTextContents(),
    ['11', '12', '13', '14', '15', '16', '17', '18'],
  )

  // Verify DOM contract: selectable seats have data-seat-hint + aria-label, NO native title; disabled seats have no data-seat-hint
  const contract = await root.evaluate((el) => {
    const cells = Array.from(el.querySelectorAll<HTMLButtonElement>('.lui-seat-cell'))
    const enabled = cells.filter((c) => !c.disabled)
    const disabled = cells.filter((c) => c.disabled)
    const price = el.querySelector<HTMLElement>('[data-seat-price]')!
    return {
      enabledCount: enabled.length,
      disabledCount: disabled.length,
      allEnabledHaveHint: enabled.every((c) => Boolean(c.dataset.seatHint)),
      allEnabledHaveAria: enabled.every((c) => Boolean(c.getAttribute('aria-label'))),
      noneHaveTitle: cells.every((c) => !c.hasAttribute('title')),
      disabledHaveNoHint: disabled.every((c) => !c.hasAttribute('data-seat-hint')),
      priceChildNodes: price.childNodes.length,
      priceNodeType: price.firstChild?.nodeType,
    }
  })
  assert.equal(contract.enabledCount + contract.disabledCount, 48)
  assert.equal(contract.disabledCount, 21)
  assert.equal(contract.allEnabledHaveHint, true)
  assert.equal(contract.allEnabledHaveAria, true)
  assert.equal(contract.noneHaveTitle, true)
  assert.equal(contract.disabledHaveNoHint, true)
  assert.equal(contract.priceChildNodes, 1)
  assert.equal(contract.priceNodeType, 3)

  // Initial selection: 15A ¥60
  const selectedVal = root.locator('[data-seat-selected]')
  const priceVal = root.locator('[data-seat-price]')
  const seat15A = root.locator('[data-seat-id="15A"]')
  const seat13B = root.locator('[data-seat-id="13B"]')
  const seat13C = root.locator('[data-seat-id="13C"]')
  const seat12F = root.locator('[data-seat-id="12F"]')
  const confirmBtn = root.locator('.lui-seat-confirm')

  assert.equal(await selectedVal.textContent(), '15A')
  assert.equal(await priceVal.textContent(), '¥60')
  assert.equal(await priceVal.getAttribute('data-seat-price'), '60')
  assert.equal(await seat15A.getAttribute('data-seat-state'), 'selected')
  assert.equal(await seat13B.getAttribute('data-seat-hint'), '13B 中间 免费')
  assert.equal(await seat12F.isDisabled(), true)

  // Hover 13B: preview only, does NOT change selection (15A ¥60)
  await seat13B.hover()
  const tip = page.getByRole('tooltip')
  await tip.waitFor()
  assert.equal(await tip.textContent(), '13B 中间 免费')
  assert.equal(await seat13B.evaluate(el => getComputedStyle(el,'::after').content), 'none')
  assert.equal(await root.locator('.lui-view').getAttribute('data-seat-tooltip-bound'), 'true')
  assert.equal(await seat15A.getAttribute('aria-pressed'), 'true')
  assert.equal(await seat13B.getAttribute('aria-pressed'), 'false')
  await tip.evaluate(el => Promise.all(el.getAnimations().map(a=>a.finished)))
  assert.equal(await root.locator('.lui-view').getAttribute('data-seat-preview'), '13B')
  assert.equal(await selectedVal.textContent(), '15A')
  assert.equal(await priceVal.textContent(), '¥60')
  if (capturePrefix) {
    await root.screenshot({ path: out + capturePrefix + '-hover-13b.png' })
  }

  // Disabled seat click does nothing
  await seat12F.hover()
  await tip.waitFor({state:'hidden'})
  await page.mouse.down()
  await page.mouse.up()
  assert.equal(await selectedVal.textContent(), '15A')
  assert.equal(await priceVal.textContent(), '¥60')

  // Inspect a real frame before the animated price returns to a single text node.
  const freeze = await page.addStyleTag({content:'.lui-seat-price *{animation-play-state:paused!important}'})
  await seat13B.click()
  assert.equal(await seat13B.getAttribute('data-seat-state'), 'selected')
  assert.equal(await seat15A.getAttribute('data-seat-state'), 'available')
  assert.equal(await selectedVal.textContent(), '13B')
  assert.equal(await priceVal.textContent(), '¥0')
  assert.equal(await priceVal.getAttribute('data-seat-price'), '0')
  assert.equal(await seat13B.locator('svg').count(), 1)
  assert.equal(await seat15A.locator('svg').count(), 0)
  assert.equal(await seat13B.getAttribute('aria-pressed'), 'true')
  const frame = await priceVal.evaluate(el=>{
    for(const a of el.getAnimations({subtree:true}))a.currentTime=42
    const strip=el.querySelector('.lui-strip')!
    const r=strip.getBoundingClientRect(),clip=strip.parentElement!.getBoundingClientRect()
    return {dy:r.top-clip.top,h:r.height,w:clip.width,old:strip.querySelector<HTMLElement>('.lui-out')!.dataset.old}
  })
  assert.equal(frame.old,'6')
  assert(frame.w>0 && frame.dy<0 && frame.dy>-frame.h)
  if(capturePrefix)await root.screenshot({path:out+capturePrefix+'-rolling.png'})
  await freeze.evaluate(el=>el.parentNode?.removeChild(el))
  await priceVal.locator('.lui-digit').first().waitFor({state:'detached'})
  assert.equal(await priceVal.evaluate((el) => el.childNodes.length), 1)
  assert.equal(await priceVal.innerText(), '¥0')

  // Keyboard arrow moves focus to 13C without changing selection; Enter confirms 13C / ¥30
  await seat13B.focus()
  await page.keyboard.press('ArrowUp')
  assert.equal(await root.locator('.lui-view').getAttribute('data-seat-preview'), '13C')
  assert.equal(await selectedVal.textContent(), '13B')
  assert.equal(await priceVal.textContent(), '¥0')
  await page.keyboard.press('Enter')
  assert.equal(await selectedVal.textContent(), '13C')
  assert.equal(await priceVal.textContent(), '¥30')
  assert.equal(await seat13C.getAttribute('data-seat-state'), 'selected')

  // ArrowDown back to 13B, Space confirms 13B / ¥0
  await page.keyboard.press('ArrowDown')
  assert.equal(await selectedVal.textContent(), '13C')
  await page.keyboard.press('Space')
  assert.equal(await selectedVal.textContent(), '13B')
  assert.equal(await priceVal.textContent(), '¥0')

  // Confirm button feedback
  await confirmBtn.click()
  assert.equal(await confirmBtn.getAttribute('data-confirmed'), 'true')
  assert.match(await confirmBtn.innerText(), /已选 13B/)
  assert.match(await root.locator('.lui-seat-feedback').innerText(), /已确认座位 13B/)
  if (capturePrefix) {
    await root.screenshot({ path: out + capturePrefix + '-confirmed.png' })
  }

  // Selecting another seat resets confirm button back to 就坐这里
  await seat15A.click()
  assert.equal(await selectedVal.textContent(), '15A')
  assert.equal(await priceVal.textContent(), '¥60')
  assert.equal(await confirmBtn.getAttribute('data-confirmed'), 'false')
  assert.equal(await confirmBtn.innerText(), '就坐这里')
  await page.emulateMedia({reducedMotion:'reduce'})
  await seat15A.focus()
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowLeft') // skip occupied 14B
  assert.equal(await tip.textContent(), '13B 中间 免费')
  assert.equal(await tip.evaluate(el=>el.getAnimations().length), 0)
  assert.equal(await selectedVal.textContent(), '15A')
  assert.equal(await priceVal.textContent(), '¥60')
  await page.keyboard.press('Enter')
  assert.equal(await priceVal.textContent(), '¥0')
  assert.equal(await priceVal.locator('.lui-digit').count(),0)
  await page.keyboard.press('Escape')
  await tip.waitFor({state:'hidden'})
  assert(await root.isVisible())
}

async function testSeatStudioFlow() {
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    acceptDownloads: true,
    reducedMotion: 'no-preference',
  })
  const page = await ctx.newPage()
  watch(page, appOrigin)
  try {
    const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
    await page.goto(appOrigin + '/#studio')
    await click('新建空白画板')
    await page.locator('.st-paper .ls-layer').first().waitFor({ state: 'detached' })

    // Drag SeatPicker from component library onto canvas (sketch mode default)
    const tile = page.locator('.st-item[data-item="SeatPicker"]')
    const paper = page.locator('.st-paper')
    const pBox = await box(paper)
    await tile.scrollIntoViewIfNeeded()
    await tile.hover()
    await page.mouse.down()
    await page.mouse.move(pBox.x + pBox.width * 0.5, pBox.y + pBox.height * 0.5, { steps: 10 })
    await page.locator('.st-drop').waitFor()
    await page.mouse.up()
    await page.locator('.st-drop').waitFor({ state: 'detached' })

    await page.locator('.st-paper .ls-sk-seat').waitFor()
    await page.locator('.st-paper [data-kind="SeatPicker"]').screenshot({ path: out + 'seat-sketch.png' })

    // Switch to refined view
    await click('精修')
    await page.locator('.st-paper .lui-seat').waitFor()
    await page.locator('.st-paper .lui-seat').screenshot({ path: out + 'seat-refined.png' })

    // Verify AI export rules (compact + detailed)
    await click('导出')
    const compactPrompt = await page.locator('.st-prompt').inputValue()
    assert.match(compactPrompt, /SeatPicker/)
    assert.match(compactPrompt, /data-seat-hint/)
    assert.match(compactPrompt, /data-seat-price/)
    assert.match(compactPrompt, /15A/)
    await click('详细参数')
    const detailedPrompt = await page.locator('.st-prompt').inputValue()
    assert.match(detailedPrompt, /组件库源码版的 SeatPicker/)
    for(const text of [compactPrompt,detailedPrompt]){
      assert.match(text,/0\.2\.0 发行包不含 SeatPicker/)
      assert.match(text,/pnpm use-ui-source/)
      assert.doesNotMatch(text,/组件库（?v0\.2\.0/)
    }
    assert.match(detailedPrompt, /6 排 F–A × 11–18 列中间走道/)
    assert.match(detailedPrompt, /就坐这里/)

    // Download JSON & Offline Dynamic HTML
    if (await page.locator('.st-bundle [aria-expanded=false]').count()) {
      await page.locator('.st-bundle [aria-expanded=false]').click()
    }
    const [jsonDl] = await Promise.all([page.waitForEvent('download'), click('下载设计文件')])
    await jsonDl.saveAs(out + 'seat-design.json')
    const [htmlDl] = await Promise.all([page.waitForEvent('download'), click('下载动态 HTML')])
    await htmlDl.saveAs(out + 'seat-preview.html')
    await click('关闭')

    // Preview interactions
    await click('预览')
    await assertSeatInteractions(page.locator('.lv-viewer'), page, 'seat-preview')
    await click('退出预览')

    // Save & reload persistence
    await page.locator('.st-save[data-state=已保存]').waitFor()
    await page.reload()
    await page.locator('.st-paper .lui-seat').waitFor()

    // Dark mode check
    await page.locator('.st-paper [data-kind="SeatPicker"]').click()
    await click('属性')
    await page.locator('.st-inspector').getByLabel('明暗模式', { exact: true }).selectOption('dark')
    await page.locator('.st-paper .lui-seat[data-mode="dark"]').waitFor()
    await page.locator('.st-paper .lui-seat').screenshot({ path: out + 'seat-dark.png' })

    // Reopen exported JSON file
    await click('设计文件')
    await page.locator('.st-start input[type=file]').setInputFiles(out + 'seat-design.json')
    await page.locator('.st-dialog').waitFor({ state: 'detached' })
    await page.locator('.st-paper .lui-seat[data-mode="light"]').waitFor()

    // Offline HTML verification
    const offCtx = await browser.newContext({ offline: true, viewport: { width: 1200, height: 820 } })
    const offPage = await offCtx.newPage()
    watch(offPage)
    const reqs: string[] = []
    offPage.on('request', (r) => {
      if (!r.url().startsWith('data:')) reqs.push(r.url())
    })
    try {
      const fileUrl = pathToFileURL(out + 'seat-preview.html').href
      await offPage.goto(fileUrl)
      await assertSeatInteractions(offPage.locator('.lv-viewer'), offPage)
      assert.deepEqual(reqs, [fileUrl])
    } finally {
      await offCtx.close()
    }

    console.log('PASS SeatPicker Studio flow: drag preset, sketch/refined/dark, preview, save/reopen, AI export, offline HTML')
  } finally {
    await ctx.close()
  }
}

async function testIntegrationHookContract() {
  const ctx = await browser.newContext({ viewport: { width: 640, height: 520 } })
  const page = await ctx.newPage()
  watch(page, libOrigin)
  try {
    await page.goto(libOrigin + '/catalog.json')
    await page.setContent('<link rel="stylesheet" href="/styles.css"><main id="host" style="max-width:460px;margin:24px auto"></main>')
    const result = await page.evaluate(async () => {
      const vanilla = (await import('/' + 'vanilla/index.js')) as typeof import('@long/ui/vanilla')
      const core = (await import('/' + 'core/index.js')) as typeof import('../packages/ui/core/index.js')
      const state: {
        boundLayer: HTMLElement | null
        priceAtBind: string
        hintsAtBind: number
        disposed: number
      } = {
        boundLayer: null,
        priceAtBind: '',
        hintsAtBind: 0,
        disposed: 0,
      }
      core.registerSeatPickerEffects({
        bindFeedback(layer: HTMLElement) {
          state.boundLayer = layer
          state.priceAtBind = layer.querySelector('[data-seat-price]')?.textContent ?? ''
          state.hintsAtBind = layer.querySelectorAll('[data-seat-hint]').length
          return () => {
            state.disposed++
          }
        },
      })
      const el = vanilla.createSeatPicker({ defaultSeat: '15A' })
      document.getElementById('host')!.append(el)
      const tooltipBound = state.boundLayer?.dataset.seatTooltipBound
      const priceNodeBefore = state.boundLayer?.querySelector('[data-seat-price]')
      ;(el.querySelector('[data-seat-id="13B"]') as HTMLButtonElement).click()
      const priceNodeAfter = state.boundLayer?.querySelector('[data-seat-price]')
      const priceAfter = priceNodeAfter?.textContent
      el.destroy()
      const cleaned = !state.boundLayer?.hasAttribute('data-seat-tooltip-bound')
      core.registerSeatPickerEffects(null)
      const seats = core.defaultSeatMap().filter(s=>s.id==='15A'||s.id==='13B')
      const live = vanilla.createSeatPicker({seats})
      document.getElementById('host')!.append(live)
      const layer = live.querySelector<HTMLElement>('.lui-view')!
      live.update({seats:seats.filter(s=>s.id==='15A')})
      const missingDisabled = live.querySelector<HTMLButtonElement>('[data-seat-id="13B"]')!.disabled
      live.update({seats})
      const cell = live.querySelector<HTMLButtonElement>('[data-seat-id="13B"]')!
      cell.focus()
      cell.click()
      const liveTip = document.querySelector('[role=tooltip]')?.textContent
      const livePrice = live.querySelector('[data-seat-price]')?.textContent
      live.destroy()
      const disposedDefault = !layer.hasAttribute('data-seat-tooltip-bound') && !document.querySelector('[role=tooltip]')
      return {
        missingDisabled,liveTip,livePrice,disposedDefault,
        bound: Boolean(state.boundLayer),
        priceAtBind: state.priceAtBind,
        hintsAtBind: state.hintsAtBind,
        tooltipBound,
        samePriceNode: priceNodeBefore === priceNodeAfter,
        priceAfter,
        disposed: state.disposed,
        cleaned,
      }
    })
    assert.equal(result.bound, true)
    assert.equal(result.priceAtBind, '¥60')
    assert(result.hintsAtBind >= 20)
    assert.equal(result.tooltipBound, 'true')
    assert.equal(result.samePriceNode, true)
    assert.equal(result.priceAfter, '¥0')
    assert.equal(result.disposed, 1)
    assert(result.cleaned)
    assert(result.missingDisabled && result.disposedDefault)
    assert.equal(result.liveTip,'13B 中间 免费')
    assert.equal(result.livePrice,'¥0')
    console.log('PASS SeatPicker integration hook contract: bindFeedback(layer) post-mount, stable price node, dispose on destroy')
  } finally {
    await ctx.close()
  }
}

try {
  await testPageReorder()
  await testSeatStudioFlow()
  await testIntegrationHookContract()
  assert.deepEqual(errors, [])
} catch (error) {
  console.error('Errors:', errors)
  throw error
} finally {
  await browser.close()
  app.close()
  lib.close()
}

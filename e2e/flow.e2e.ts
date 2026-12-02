import { expect, test, type Page } from '@playwright/test'

// Mirror of the room's test hook (src/worlds/room/index.ts, only present with ?test).
type Rect = { left: number; top: number; width: number; height: number }
type Hooks = {
  hit(): void
  geometry(): { s: number; img: Rect }
  lastFrame(): Rect | null
  blocks(): { sx: number; sy: number; minX: number; maxX: number; minY: number; maxY: number }[]
}
const room = <T>(page: Page, fn: (h: Hooks) => T) =>
  page.evaluate(`(${fn.toString()})(window.__room)`) as Promise<T>

const PHOTO_LEFT = { m: -0.2091, b: 1693.9 }, PHOTO_RIGHT = { m: 0.2325, b: 953.2 }

function collectErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  return errors
}

async function breakOpen(page: Page) {
  for (let i = 0; i < 3; i++) {
    await room(page, h => h.hit())
    await page.waitForTimeout(600)
  }
  await page.waitForFunction(() => location.hash === '#/headsup', null, { timeout: 40_000 })
}

test('world 1 opens and the hint shows', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/?test#/')
  await expect(page.getByText("one of them isn't empty. push them into each other.")).toBeVisible()
  await expect(page.locator('.room .box')).toHaveCount(4)
  await page.waitForTimeout(500)
  expect(errors).toEqual([])
})

test('floor markers sit on the floor', async ({ page }) => {
  await page.goto('/?test&debug=floor#/')
  await page.waitForTimeout(300)
  const g = await room(page, h => h.geometry())
  const vp = page.viewportSize()!
  const dots = await page.locator('.marker[data-edge="red"]').evaluateAll(els => els.map(e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] }))
  let checked = 0
  for (const [x, y] of dots) {
    if (x < 0 || y < 0 || x > vp.width || y > vp.height) continue
    const u = (x - g.img.left) / g.s, v = (y - g.img.top) / g.s
    const off = Math.min(Math.abs(v - (PHOTO_LEFT.m * u + PHOTO_LEFT.b)), Math.abs(v - (PHOTO_RIGHT.m * u + PHOTO_RIGHT.b)))
    expect(off * g.s).toBeLessThan(2)
    checked++
  }
  expect(checked).toBeGreaterThan(5)
})

test('breaking the block hands over to HeadsUp', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/?test#/')
  await page.waitForTimeout(500)
  await breakOpen(page)
  const frame = await room(page, h => h.lastFrame())
  const video = await page.locator('video').evaluate(v => { const r = v.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height } })
  expect(frame).not.toBeNull()
  for (const k of ['left', 'top', 'width', 'height'] as const) expect(Math.abs(frame![k] - video[k])).toBeLessThan(3)
  await expect(page.locator('.room')).toHaveCount(0)
  await page.waitForTimeout(700)
  expect(await page.locator('video').evaluate(v => (v as HTMLVideoElement).currentTime)).toBeGreaterThan(0)
  expect(errors).toEqual([])
})

test('process and back', async ({ page }) => {
  await page.goto('/#/headsup')
  await page.getByRole('link', { name: 'Process' }).click()
  await expect(page).toHaveURL(/#\/headsup\/process$/)
  await expect(page.getByRole('heading', { name: 'Process' })).toBeVisible()
  await expect(page.getByText('Figure 4. The first three isolates for HeadsUp.')).toBeAttached()
  await page.getByRole('link', { name: 'Back' }).click()
  await expect(page).toHaveURL(/#\/headsup$/)
  await expect(page.locator('.work')).not.toHaveClass(/intro/)
  await expect(page.getByRole('slider')).toBeVisible()
})

test('direct address', async ({ page }) => {
  await page.goto('/#/headsup')
  await expect(page.locator('video')).toBeVisible()
  await expect(page.locator('.room')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'HeadsUp' })).toBeVisible()
})

test('no next link yet', async ({ page }) => {
  await page.goto('/#/headsup')
  await expect(page.getByRole('link', { name: 'Next' })).toHaveCount(0)
})

test('resize mid-play', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/?test#/')
  await page.waitForTimeout(1000)
  for (const size of [{ width: 844, height: 390 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(size)
    await page.waitForTimeout(400)
    for (const b of await room(page, h => h.blocks())) {
      expect(b.sx).toBeGreaterThanOrEqual(b.minX - 1)
      expect(b.sx).toBeLessThanOrEqual(b.maxX + 1)
      expect(b.sy).toBeGreaterThanOrEqual(b.minY - 1)
      expect(b.sy).toBeLessThanOrEqual(b.maxY + 1)
    }
  }
  await breakOpen(page)
  expect(errors).toEqual([])
})

test('blocks flee a finger', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch only')
  await page.goto('/?test#/')
  await page.waitForTimeout(800)
  const before = (await room(page, h => h.blocks()))[0]
  const cdp = await page.context().newCDPSession(page)
  const at = (x: number, y: number) => [{ x, y }]
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(before.sx - 60, before.sy) })
  for (let i = 1; i <= 10; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(before.sx - 60 + i * 3, before.sy) })
    await page.waitForTimeout(30)
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  const after = (await room(page, h => h.blocks()))[0]
  expect(Math.hypot(after.sx - before.sx, after.sy - before.sy)).toBeGreaterThan(10)
})

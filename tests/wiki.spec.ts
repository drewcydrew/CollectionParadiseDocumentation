import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import content from '../public/documentation-content.json' with { type: 'json' }
import { articlePath, parseWiki } from '../src/wiki'

const cultivate = '/docs/cultivation/cultivate-screen'
const harvest = '/docs/harvesting/harvest-screen'

const supportApi = 'https://collection-paradise-dev-server.onrender.com/api/support-tickets/anonymous'

test('/homenew shows the full home page, unlinked and noindex', async ({ page }) => {
  await page.goto('/homenew')
  await expect(page.locator('.home-hero-card')).toBeVisible()
  await expect(page.locator('.home-feature-row')).toHaveCount(4)
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow')
  await expect(page.locator('a[href="/homenew"]')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
  await page.setViewportSize({ width: 390, height: 800 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
  await page.goto('/')
  await expect(page.locator('.hm-intro')).toBeVisible()
  await expect(page.locator('meta[name="robots"][data-alt-home]')).toHaveCount(0)
})

test.beforeEach(async ({ page }) => {
  await page.route('**/api/support-tickets**', route => route.abort())
  await page.route(/^https:\/\/([\w.-]+\.)?(google-analytics\.com|googletagmanager\.com|analytics\.google\.com|doubleclick\.net)\//, route => route.abort())
})

async function analyticsViews(page: Page) {
  return page.evaluate(() => {
    const layer = Reflect.get(window, 'dataLayer') as ArrayLike<unknown>[] | undefined
    return (layer ?? []).map(command => Array.from(command))
      .filter(command => command[0] === 'event' && command[1] === 'page_view')
      .map(command => command[2] as {
        page_location: string; page_title: string; page_referrer: string; send_to: string
        content_group: string; documentation_section: string; documentation_article: string
      })
  })
}

test('Data Portal article offers the example data workbook download at the end of its second paragraph', async ({ page }) => {
  const entry = parseWiki(content).entries.find(entry => entry.article.id === 'data-portal-and-tenancy-setup')!
  await page.goto(articlePath(entry))
  await expect(page.locator('#article-title')).toHaveText('Data Portal and Tenancy Setup')

  const paragraph = page.locator('.article-body > p').nth(1)
  const downloadLink = paragraph.getByRole('link', { name: 'Download example data' })
  await expect(downloadLink).toHaveAttribute('href', '/DataSetupExample.xlsx')
  await expect(downloadLink).toHaveAttribute('download', 'DataSetupExample.xlsx')
  await expect(downloadLink).toHaveCSS('display', 'inline-flex')
  await expect(paragraph).toHaveText(/This can be accessed using your Collection Paradise login details\. Download example data$/)

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    downloadLink.click(),
  ])
  expect(download.suggestedFilename()).toBe('DataSetupExample.xlsx')
})

for (const path of ['/', '/support']) {
  test(`analytics counts ${path} once despite delayed documentation`, async ({ page }) => {
    let release!: () => void
    const gate = new Promise<void>(resolve => { release = resolve })
    await page.route('**/documentation-content.json', async route => {
      await gate
      await route.fulfill({ json: content })
    })
    let scripts = 0
    await page.route('https://www.googletagmanager.com/gtag/js?*', route => {
      scripts++
      return route.fulfill({ contentType: 'application/javascript', body: '' })
    })
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    await expect.poll(() => analyticsViews(page)).toHaveLength(1)
    const response = page.waitForResponse('**/documentation-content.json')
    release()
    await response
    await page.locator(path === '/' ? '#nav-home' : '#nav-support').click()
    expect(await analyticsViews(page)).toHaveLength(1)
    expect((await analyticsViews(page))[0]).toMatchObject({
      content_group: path === '/' ? 'main' : 'support',
      documentation_section: '',
      documentation_article: '',
    })
    await expect.poll(() => scripts).toBe(1)
    expect(await page.evaluate(() => (Reflect.get(window, 'dataLayer') as ArrayLike<unknown>[])
      .map(command => Array.from(command)).filter(command => command[0] === 'config'))).toEqual([
      ['config', 'G-B3P5739VNV', expect.objectContaining({ send_page_view: false })],
    ])
  })
}

test('analytics tracks SPA transitions, revisits and final article titles', async ({ page }) => {
  await page.goto('/')
  await page.locator('#nav-docs').click()
  await expect(page.locator('.article')).toBeVisible()
  await page.locator('#nav-support').click()
  await page.locator('#nav-support').click()
  await page.goBack()
  await expect(page.locator('.article')).toBeVisible()
  await page.goForward()
  await expect(page.locator('.support-page')).toBeVisible()
  await expect.poll(() => analyticsViews(page)).toHaveLength(5)
  const views = await analyticsViews(page)
  const first = parseWiki(content).entries[0]
  const origin = new URL(page.url()).origin
  expect(views.map(view => view.page_location)).toEqual([
    `${origin}/`, `${origin}${articlePath(first)}`, `${origin}/support`, `${origin}${articlePath(first)}`, `${origin}/support`,
  ])
  expect(views[1].page_title).toBe(`${first.article.title} | Collection Paradise`)
  expect(views[2].page_referrer).toBe(views[1].page_location)
  expect(views.every(view => view.send_to === 'G-B3P5739VNV')).toBe(true)
  expect(views.map(view => view.content_group)).toEqual(['main', 'documentation', 'support', 'documentation', 'support'])
  for (const index of [1, 3]) {
    expect(views[index]).toMatchObject({
      documentation_section: first.section.title,
      documentation_article: first.article.title,
    })
  }
  expect(views[4]).toMatchObject({ documentation_section: '', documentation_article: '' })
})

test('analytics identifies documentation sections on direct, section and missing routes', async ({ page }) => {
  const wiki = parseWiki(content)
  const cultivation = wiki.entries.find(entry => articlePath(entry) === cultivate)!
  const harvesting = wiki.entries.find(entry => articlePath(entry) === harvest)!
  await page.goto(cultivate)
  await expect.poll(() => analyticsViews(page)).toHaveLength(1)
  expect((await analyticsViews(page))[0]).toMatchObject({
    content_group: 'documentation',
    documentation_section: cultivation.section.title,
    documentation_article: cultivation.article.title,
  })
  await page.locator(`#navigation a[href="${harvest}"]`).click()
  await expect.poll(() => analyticsViews(page)).toHaveLength(2)
  expect((await analyticsViews(page))[1]).toMatchObject({
    content_group: 'documentation',
    documentation_section: harvesting.section.title,
    documentation_article: harvesting.article.title,
  })
  await page.goto('/docs/harvesting')
  await expect(page.locator('h1')).toHaveText(harvesting.section.title)
  await expect.poll(() => analyticsViews(page)).toHaveLength(1)
  expect((await analyticsViews(page))[0]).toMatchObject({
    page_location: `${new URL(page.url()).origin}/docs/harvesting`,
    content_group: 'documentation', documentation_section: '', documentation_article: '',
  })
  await page.goto('/docs/missing')
  await expect.poll(() => analyticsViews(page)).toHaveLength(1)
  expect((await analyticsViews(page))[0]).toMatchObject({
    content_group: 'documentation', documentation_section: '', documentation_article: '',
  })
})

test('analytics ignores heading jumps but tracks legacy hash-selected articles', async ({ page }) => {
  await page.goto(`${cultivate}?private=secret`)
  await expect(page.locator('.article')).toBeVisible()
  await expect.poll(() => analyticsViews(page)).toHaveLength(1)
  await page.locator('.heading-anchor').first().click({ force: true })
  expect(await analyticsViews(page)).toHaveLength(1)
  expect((await analyticsViews(page))[0].page_location).toBe(`${new URL(page.url()).origin}${cultivate}`)
  await page.goto('/docs#cultivate-screen')
  await expect(page.locator('.article')).toBeVisible()
  await page.evaluate(() => { location.hash = 'harvest-screen' })
  await expect(page.locator('#article-title')).toHaveText('Harvest Screen')
  await expect.poll(() => analyticsViews(page)).toHaveLength(2)
  expect((await analyticsViews(page))[1].page_location).toBe(`${new URL(page.url()).origin}${harvest}`)
  const entry = parseWiki(content).entries.find(entry => articlePath(entry) === harvest)!
  expect((await analyticsViews(page))[1]).toMatchObject({
    content_group: 'documentation', documentation_section: entry.section.title, documentation_article: entry.article.title,
  })
})

test('analytics does not count loading or successful retry as extra views', async ({ page }) => {
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  let requests = 0
  await page.route('**/documentation-content.json', async route => {
    requests++
    if (requests === 1) {
      await gate
      return route.fulfill({ status: 503 })
    }
    return route.fulfill({ json: content })
  })
  await page.goto('/docs', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('#article-title')).toHaveText('Documentation')
  expect(await analyticsViews(page)).toHaveLength(0)
  release()
  await expect(page.locator('#article-title')).toHaveText('Unable to load documentation')
  await expect.poll(() => analyticsViews(page)).toHaveLength(1)
  expect((await analyticsViews(page))[0].page_title).toBe('Unable to load documentation | Collection Paradise')
  expect((await analyticsViews(page))[0]).toMatchObject({
    content_group: 'documentation', documentation_section: '', documentation_article: '',
  })
  await page.getByRole('button', { name: 'Retry loading' }).click()
  await expect(page.locator('.docs-index')).toBeVisible()
  expect(await analyticsViews(page)).toHaveLength(1)
})

test('analytics excludes searches and support values and blocked tags do not break support', async ({ page }) => {
  await page.goto(cultivate)
  await expect(page.locator('.article')).toBeVisible()
  await page.getByLabel('Search documentation', { exact: true }).fill('private-search-value')
  await page.locator('#nav-support').click()
  await fillSupport(page, 'private-person@example.org')
  await page.route(supportApi, route => route.fulfill({ status: 202, json: { success: true, deliveryStatus: 'accepted' } }))
  await page.getByRole('button', { name: 'Send message' }).click()
  await expect(page.locator('.support-status')).toContainText('accepted for processing')
  expect(await analyticsViews(page)).toHaveLength(2)
  const commands = await page.evaluate(() => (Reflect.get(window, 'dataLayer') as ArrayLike<unknown>[]).map(command => Array.from(command)))
  expect(JSON.stringify(commands)).not.toMatch(/private-search-value|private-person|Test request|Test message/)
  expect(commands.filter(command => command[0] === 'event').every(command => command[1] === 'page_view')).toBe(true)
})

async function fillSupport(page: Page, contactEmail = '') {
  await page.getByLabel('Subject', { exact: true }).fill('  Test request  ')
  await page.getByLabel('Contact email (optional)', { exact: true }).fill(contactEmail)
  await page.getByLabel('Message', { exact: true }).fill('  Test message  ')
}

for (const [mode, contactEmail] of [
  ['blank', ''], ['whitespace', '   '], ['trimmed', '  support-test@example.org  '],
  ['maximum-length', `${'a'.repeat(245)}@test.com`],
] as const) {
  test(`support sends the exact optional-contact payload for ${mode} email`, async ({ page }) => {
    let body: unknown
    await page.route(supportApi, route => {
      body = route.request().postDataJSON()
      expect(route.request().headers().cookie).toBeUndefined()
      return route.fulfill({ status: 202, json: { success: true, deliveryStatus: 'accepted' } })
    })
    await page.goto('/support')
    await fillSupport(page, contactEmail)
    await page.getByRole('button', { name: 'Send message' }).click()
    await expect(page.locator('.support-status')).toContainText('accepted for processing')
    const email = contactEmail.trim()
    expect(body).toEqual({ subject: 'Test request', description: 'Test message', includeContactDetails: Boolean(email), ...(email ? { email } : {}) })
    await expect(page.getByLabel('Contact email (optional)', { exact: true })).toHaveValue('')
    await expect(page.getByLabel('Subject', { exact: true })).toHaveValue('')
    await expect(page.getByLabel('Message', { exact: true })).toHaveValue('')
  })
}

test('support rejects invalid emails before posting and clears errors after correction', async ({ page }, testInfo) => {
  let requests = 0
  await page.route(supportApi, route => {
    requests++
    return route.fulfill({ status: 202, json: { success: true, deliveryStatus: 'accepted' } })
  })
  await page.goto('/support')
  await fillSupport(page)
  const email = page.getByLabel('Contact email (optional)', { exact: true })
  await expect(email).toHaveAttribute('maxlength', '254')
  await expect(email).toHaveAttribute('inputmode', 'email')
  await expect(email).toHaveAttribute('aria-describedby', 'support-email-hint support-email-error')
  await expect(page.locator('#support-email-hint')).toBeVisible()
  for (const value of ['missing-at', 'test@localhost', 'test@@example.org', 'test name@example.org', `${'a'.repeat(246)}@test.com`]) {
    await email.evaluate((input, value) => { (input as HTMLInputElement).value = value }, value)
    await email.dispatchEvent('input')
    await page.getByRole('button', { name: 'Send message' }).click()
    await expect(email).toBeFocused()
    await expect(email).toHaveAttribute('aria-invalid', 'true')
    await expect(page.locator('#support-email-error')).toContainText('valid address of at most 254')
    await expect(page.locator('#support-email-hint')).toBeVisible()
    expect(requests).toBe(0)
  }
  await page.screenshot({ path: testInfo.outputPath('support-invalid-email.png'), fullPage: true })
  await email.fill('corrected@example.org')
  await expect(email).not.toHaveAttribute('aria-invalid')
  await expect(page.locator('#support-email-error')).toBeEmpty()
  await page.getByRole('button', { name: 'Send message' }).click()
  await expect(page.locator('.support-status')).toContainText('accepted for processing')
  expect(requests).toBe(1)
})

test('support posts anonymous JSON once and reports workflow acceptance', async ({ page }, testInfo) => {
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  let requests = 0
  let authenticatedRequests = 0
  await page.route('https://collection-paradise-dev-server.onrender.com/api/support-tickets', route => {
    authenticatedRequests++
    return route.fulfill({ status: 401, json: { success: false, error: 'Authentication required.' } })
  })
  await page.addInitScript(() => {
    const original = window.fetch
    window.fetch = (input, init) => {
      if (String(input).includes('/api/support-tickets')) {
        Object.defineProperty(window, 'supportCredentials', { value: init?.credentials, configurable: true })
      }
      return original(input, init)
    }
  })
  await page.route(supportApi, async route => {
    requests++
    expect(route.request().url()).toBe(supportApi)
    expect(route.request().method()).toBe('POST')
    expect(route.request().postDataJSON()).toEqual({ subject: 'Test request', description: 'Test message', includeContactDetails: false })
    expect(route.request().headers()['content-type']).toBe('application/json')
    expect(route.request().headers().cookie).toBeUndefined()
    await gate
    await route.fulfill({ status: 202, json: { success: true, deliveryStatus: 'accepted' } })
  })
  await page.goto('/support')
  await fillSupport(page)
  const [request] = await Promise.all([
    page.waitForRequest(request => request.url().includes('/api/support-tickets')),
    page.getByRole('button', { name: 'Send message' }).click(),
  ])
  expect(request.url()).toBe(supportApi)
  await expect(page.getByRole('button', { name: 'Sending...' })).toBeDisabled()
  await expect(page.locator('.support-form')).toHaveAttribute('aria-busy', 'true')
  expect(await page.evaluate(() => Reflect.get(window, 'supportCredentials'))).toBe('omit')
  await page.screenshot({ path: testInfo.outputPath('support-pending.png'), fullPage: true })
  release()
  await expect(page.locator('.support-status')).toHaveText('Your message has been accepted for processing.')
  await expect(page.getByLabel('Message', { exact: true })).toHaveValue('')
  await expect(page.getByRole('button', { name: 'Send message' })).toBeDisabled()
  expect(requests).toBe(1)
  expect(authenticatedRequests).toBe(0)
  await page.screenshot({ path: testInfo.outputPath('support-accepted.png'), fullPage: true })
})

test('support validates required trimmed fields and input limits', async ({ page }) => {
  let requests = 0
  await page.route(supportApi, route => { requests++; return route.abort() })
  await page.goto('/support')
  await fillSupport(page)
  await page.getByLabel('Subject', { exact: true }).fill('   ')
  await page.getByRole('button', { name: 'Send message' }).click()
  await expect(page.getByLabel('Subject', { exact: true })).toBeFocused()
  await expect(page.locator('#support-subject-error')).toContainText('1-160')
  await page.getByLabel('Subject', { exact: true }).fill('Valid')
  await page.getByLabel('Message', { exact: true }).fill('   ')
  await page.getByRole('button', { name: 'Send message' }).click()
  await expect(page.getByLabel('Message', { exact: true })).toBeFocused()
  await expect(page.getByLabel('Subject', { exact: true })).toHaveAttribute('maxlength', '160')
  await expect(page.getByLabel('Message', { exact: true })).toHaveAttribute('maxlength', '3000')
  expect(requests).toBe(0)
})

for (const code of [400, 401, 403, 413, 415, 500, 502, 503]) {
  test(`support preserves drafts and safely displays HTTP ${code} errors`, async ({ page }) => {
    await page.route(supportApi, route => route.fulfill({ status: code, json: { success: false, error: '<img src=x onerror=alert(1)> Submission failed.', deliveryStatus: 'not-attempted' } }))
    await page.goto('/support')
    await fillSupport(page, 'support-test@example.org')
    await page.getByRole('button', { name: 'Send message' }).click()
    await expect(page.locator('.support-status')).toContainText('<img src=x')
    await expect(page.locator('.support-status img')).toHaveCount(0)
    await expect(page.getByLabel('Message', { exact: true })).toHaveValue('  Test message  ')
    await expect(page.getByLabel('Contact email (optional)', { exact: true })).toHaveValue('support-test@example.org')
    await expect(page.getByRole('button', { name: 'Send message' })).toBeEnabled()
  })
}

for (const failure of ['unknown', 'network', 'html', 'invalid-success']) {
  test(`support warns about duplicates after ${failure} without retrying`, async ({ page }) => {
    let requests = 0
    await page.route(supportApi, route => {
      requests++
      if (failure === 'network') return route.abort()
      if (failure === 'html') return route.fulfill({ status: 502, contentType: 'text/html', body: '<html>Unavailable</html>' })
      return route.fulfill({ status: failure === 'unknown' ? 504 : 202, json: failure === 'unknown' ? { success: false, deliveryStatus: 'unknown' } : { success: true } })
    })
    await page.goto('/support')
    await fillSupport(page, 'support-test@example.org')
    await page.getByRole('button', { name: 'Send message' }).click()
    await expect(page.locator('.support-status')).toContainText('could create a duplicate')
    await expect(page.getByLabel('Message', { exact: true })).toHaveValue('  Test message  ')
    await expect(page.getByLabel('Contact email (optional)', { exact: true })).toHaveValue('support-test@example.org')
    await expect(page.getByRole('button', { name: 'Send message' })).toBeDisabled()
    expect(requests).toBe(1)
  })
}

for (const source of ['body', 'header']) {
  test(`support respects ${source} retry-after cooldown`, async ({ page }) => {
    await page.clock.install()
    await page.route(supportApi, route => route.fulfill({ status: 429, headers: { 'Retry-After': '2', 'Access-Control-Expose-Headers': 'Retry-After' }, json: { success: false, ...(source === 'body' ? { retryAfter: 2 } : {}) } }))
    await page.goto('/support')
    await fillSupport(page, 'support-test@example.org')
    await page.getByRole('button', { name: 'Send message' }).click()
    await expect(page.locator('.support-status')).toContainText('Please wait')
    await expect(page.getByRole('button', { name: 'Send message' })).toBeDisabled()
    await page.clock.fastForward(3000)
    await expect(page.getByRole('button', { name: 'Send message' })).toBeEnabled()
    await expect(page.getByLabel('Message', { exact: true })).toHaveValue('  Test message  ')
    await expect(page.getByLabel('Contact email (optional)', { exact: true })).toHaveValue('support-test@example.org')
  })
}

for (const outcome of ['loaded', 'failed']) {
  test(`support keeps its draft when documentation ${outcome}`, async ({ page }) => {
    let release!: () => void
    const gate = new Promise<void>(resolve => { release = resolve })
    await page.route('**/documentation-content.json', async route => {
      await gate
      await route.fulfill(outcome === 'loaded' ? { json: content } : { status: 503 })
    })
    await page.goto('/support/', { waitUntil: 'domcontentloaded' })
    await fillSupport(page, 'support-test@example.org')
    const response = page.waitForResponse('**/documentation-content.json')
    release()
    await response
    await page.locator('#nav-support').click()
    await expect(page.getByLabel('Message', { exact: true })).toHaveValue('  Test message  ')
    await expect(page.getByLabel('Contact email (optional)', { exact: true })).toHaveValue('support-test@example.org')
    await expect(page.locator('#nav-support')).toHaveAttribute('aria-current', 'page')
    await expect(page.locator('#nav-docs')).not.toHaveAttribute('aria-current', 'page')
    await page.locator('#nav-docs').click()
    await expect(page.locator('h1')).toHaveText(outcome === 'loaded' ? 'Collection Paradise' : 'Unable to load documentation')
  })
}

test('support preserves pending and accepted states through documentation loading', async ({ page }) => {
  let releaseDocs!: () => void
  let releaseTicket!: () => void
  const docsGate = new Promise<void>(resolve => { releaseDocs = resolve })
  const ticketGate = new Promise<void>(resolve => { releaseTicket = resolve })
  await page.route('**/documentation-content.json', async route => {
    await docsGate
    await route.fulfill({ json: content })
  })
  await page.route(supportApi, async route => {
    await ticketGate
    await route.fulfill({ status: 202, json: { success: true, deliveryStatus: 'accepted' } })
  })
  await page.goto('/support', { waitUntil: 'domcontentloaded' })
  await fillSupport(page, 'support-test@example.org')
  await page.getByRole('button', { name: 'Send message' }).click()
  const response = page.waitForResponse('**/documentation-content.json')
  releaseDocs()
  await response
  await page.locator('#nav-support').click()
  await expect(page.getByRole('button', { name: 'Sending...' })).toBeDisabled()
  await expect(page.getByLabel('Message', { exact: true })).toHaveValue('  Test message  ')
  await expect(page.getByLabel('Contact email (optional)', { exact: true })).toHaveAttribute('readonly', '')
  await expect(page.getByLabel('Contact email (optional)', { exact: true })).toHaveValue('support-test@example.org')
  releaseTicket()
  await expect(page.locator('.support-status')).toContainText('accepted for processing')
  await expect(page.getByLabel('Contact email (optional)', { exact: true })).toHaveValue('')
  await page.locator('#nav-support').click()
  await expect(page.locator('.support-status')).toContainText('accepted for processing')
})

test('support client timeout preserves the draft and warns about delivery', async ({ page }) => {
  await page.clock.install()
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  await page.route(supportApi, async route => {
    await gate
    await route.abort().catch(() => undefined)
  })
  await page.goto('/support')
  await fillSupport(page, 'support-test@example.org')
  await page.getByRole('button', { name: 'Send message' }).click()
  await page.clock.fastForward(45001)
  await expect(page.locator('.support-status')).toContainText('could create a duplicate')
  await expect(page.getByLabel('Message', { exact: true })).toHaveValue('  Test message  ')
  await expect(page.getByLabel('Contact email (optional)', { exact: true })).toHaveValue('support-test@example.org')
  release()
})

test('support navigation works on mobile, desktop, history and refresh', async ({ page }, testInfo) => {
  await page.goto('/support/')
  await page.reload()
  await expect(page).toHaveTitle('Support | Collection Paradise')
  await expect(page.locator('#sidebar')).toBeHidden()
  await page.locator('#nav-docs').click()
  await expect(page.locator('h1')).toHaveText('Collection Paradise')
  await page.goBack()
  await expect(page.locator('h1')).toHaveText('Support')
  await expect(page.locator('.article-summary')).toContainText('If a Microsoft Teams team has been set up for your tenancy')
  await expect(page.getByRole('form', { name: 'Send a message' })).toBeVisible()
  await expect(page.locator('.support-form-lead')).toContainText('do not need to sign in or provide any personally identifiable information')
  const email = page.getByLabel('Contact email (optional)', { exact: true })
  await expect(email).not.toHaveAttribute('required')
  await expect(email).toHaveAccessibleDescription(/Only add an email address if you would like us to get back to you/)
  await email.focus()
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('Message', { exact: true })).toBeFocused()
  for (const theme of ['light', 'dark']) {
    await page.setViewportSize({ width: 1440, height: 900 })
    if (theme === 'dark') await page.getByRole('button', { name: 'Switch to dark mode' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    for (const width of [320, 375, 768, 769, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await expect(page.locator('#nav-support')).toBeVisible()
      await expect(page.locator('#support-email-hint')).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      const geometry = await page.locator('.site-header').evaluate(header => {
        const nav = header.querySelector('.header-nav')!.getBoundingClientRect()
        const brand = header.querySelector('.brand')!.getBoundingClientRect()
        return { navTop: nav.top, navLeft: nav.left, brandBottom: brand.bottom, brandRight: brand.right, height: header.getBoundingClientRect().height }
      })
      expect(geometry.navLeft).toBeGreaterThanOrEqual(geometry.brandRight)
      const layout = await page.locator('.support-page').evaluate(section => {
        const hint = section.querySelector('#support-email-hint')!.getBoundingClientRect()
        const input = section.querySelector('#support-email')!.getBoundingClientRect()
        const message = section.querySelector('label[for="support-description"]')!.getBoundingClientRect()
        const fits = Array.from(section.querySelectorAll<HTMLElement>('p, input, textarea, button')).every(node => node.scrollWidth <= node.clientWidth)
        return { fits, inputBottom: input.bottom, hintTop: hint.top, hintBottom: hint.bottom, messageTop: message.top }
      })
      expect(layout.fits).toBe(true)
      expect(layout.hintTop).toBeGreaterThanOrEqual(layout.inputBottom)
      expect(layout.messageTop).toBeGreaterThanOrEqual(layout.hintBottom)
      await page.screenshot({ path: testInfo.outputPath(`support-${theme}-${width}.png`), fullPage: true })
    }
  }
  await page.setViewportSize({ width: 375, height: 812 })
  await page.locator('#nav-home').click()
  await expect(page.locator('#nav-support')).toBeVisible()
  await page.locator('#nav-docs').click()
  await page.getByRole('button', { name: 'Open contents' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
})

async function checkLocalImages(page: Page) {
  const images = page.locator('img[src*="/docs-images/"]')
  await expect.poll(async () => images.evaluateAll(images => images.every(image => (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0))).toBe(true)
  await images.evaluateAll(images => Promise.all(images.map(image => (image as HTMLImageElement).decode())))
  await expect(page.locator('.media-unavailable')).toHaveCount(0)
}

for (const align of ['left', 'right']) {
  for (const level of [4, 5, 6]) {
    test(`minor headings h${level} flow beside ${align} images`, async ({ page }) => {
      const image = { type: 'image', src: '/docs-images/social-tile-screen.png', alt: 'Layout example', caption: 'Example caption', layout: 'aside', align, width: '40%' }
      await page.route('**/documentation-content.json', route => route.fulfill({ json: {
        sections: [{ id: 'layout', title: 'Layout', articles: [{ id: 'headings', title: 'Headings', content: [
          image,
          { type: 'heading', level, text: 'Minor heading' },
          { type: 'paragraph', text: 'Text following the minor heading.' },
          { type: 'heading', level: 2, text: 'Major heading two' },
          image,
          { type: 'heading', level: 3, text: 'Major heading three' },
        ] }] }],
      } }))
      await page.goto('/docs/layout/headings')
      await expect(page.locator('.article-body img')).toHaveCount(2)
      await page.addStyleTag({ content: '.article-body img { height: 500px; object-fit: contain; }' })
      await page.locator('.article-body img').evaluateAll(async images => {
        for (const image of images) (image as HTMLImageElement).loading = 'eager'
        await Promise.all(images.map(image => (image as HTMLImageElement).decode()))
      })
      await page.evaluate(() => document.fonts.ready)
      for (const width of [1440, 769, 768, 390]) {
        await page.setViewportSize({ width, height: 1000 })
        const geometry = await page.locator('#minor-heading').evaluate(heading => {
          const range = document.createRange()
          range.selectNodeContents(heading.firstChild!)
          const text = range.getBoundingClientRect()
          const icon = heading.querySelector('a')!.getBoundingClientRect()
          const figures = document.querySelectorAll('.article-body figure')
          const figure = figures[0].getBoundingClientRect()
          return {
            text: { top: text.top, bottom: text.bottom, left: text.left, right: text.right },
            icon: { left: icon.left, right: icon.right },
            figure: { top: figure.top, bottom: figure.bottom, left: figure.left, right: figure.right },
            majorTwo: document.querySelector('#major-heading-two')!.getBoundingClientRect().top,
            majorThree: document.querySelector('#major-heading-three')!.getBoundingClientRect().top,
            secondFigureBottom: figures[1].getBoundingClientRect().bottom,
          }
        })
        if (width > 768) {
          expect(geometry.text.top).toBeGreaterThanOrEqual(geometry.figure.top)
          expect(geometry.text.bottom).toBeLessThan(geometry.figure.bottom)
          for (const rectangle of [geometry.text, geometry.icon]) {
            if (align === 'right') expect(rectangle.right).toBeLessThanOrEqual(geometry.figure.left)
            else expect(rectangle.left).toBeGreaterThanOrEqual(geometry.figure.right)
          }
        } else {
          expect(geometry.text.top).toBeGreaterThanOrEqual(geometry.figure.bottom)
        }
        expect(geometry.majorTwo).toBeGreaterThanOrEqual(geometry.figure.bottom)
        expect(geometry.majorThree).toBeGreaterThanOrEqual(geometry.secondFigureBottom)
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      }
      await page.setViewportSize({ width: 1440, height: 1000 })
      await expect(page.locator('.on-this-page a')).toHaveText(['Major heading two', 'Major heading three'])
      await page.locator('.on-this-page a').last().click()
      await expect(page.locator('#major-heading-three')).toBeInViewport()
      await page.locator('#minor-heading').hover()
      await page.locator('#minor-heading .heading-anchor').click()
      await expect(page).toHaveURL(/#minor-heading$/)
      await expect(page.locator('#minor-heading')).toBeInViewport()
    })
  }
}

test('omits on-this-page navigation for minor-only headings', async ({ page }) => {
  await page.route('**/documentation-content.json', route => route.fulfill({ json: {
    sections: [{ id: 'layout', title: 'Layout', articles: [{ id: 'minor-only', title: 'Minor only', content:
      [4, 5, 6].map(level => ({ type: 'heading', level, text: `Minor ${level}` })),
    }] }],
  } }))
  await page.goto('/docs/layout/minor-only#minor-5')
  await expect(page.locator('h1')).toHaveText('Minor only')
  await expect(page.getByRole('navigation', { name: 'On this page' })).toHaveCount(0)
  await expect(page.locator('.article-body h4, .article-body h5, .article-body h6')).toHaveCount(3)
  await expect(page.locator('#minor-5')).toBeInViewport()
})

async function mockHomeVideo(page: Page) {
  await page.route('https://player.vimeo.com/video/**', route => route.fulfill({
    contentType: 'text/html',
    body: '<html><body style="margin:0;display:grid;place-items:center;height:100vh;background:#f6f8f7;color:#303936;font:16px Georgia">Introduction video (test preview)</body></html>',
  }))
}

test('basic home introduces the app and navigates to documentation', async ({ page }) => {
  await mockHomeVideo(page)
  const errors: string[] = []
  const authRequests: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('request', request => { if (request.url().includes('/api/auth')) authRequests.push(request.url()) })
  await page.goto('/')
  await expect(page.locator('h1')).toHaveText('Smarter collection decisions, powered by evidence.')
  await expect(page.locator('.home-hero-card')).toBeVisible()
  await expect(page.locator('.home-announcement')).toHaveCount(0)
  await expect(page.locator('.hero-text-link')).toHaveCount(0)
  await expect(page.locator('.home-coming-soon, .metric-card, .partner-card, .home-feature-row')).toHaveCount(0)
  await expect(page.locator('iframe')).toHaveCount(0)
  await expect(page.locator('.hm-toc-link')).toHaveCount(8)
  await expect(page.locator('.hm-feature-row')).toHaveCount(8)
  await expect(page.getByRole('link', { name: 'Request a demo', exact: true }).first()).toHaveAttribute('href', '/demo')
  // The section links scroll the page without leaving it
  await page.getByRole('link', { name: 'Targets', exact: true }).click()
  await expect(page.locator('#targets')).toBeInViewport()
  await expect(page).toHaveURL(/\/$/)
  // The demo opens in a pop-up at the chapter asked for, and closing it returns focus
  const watch = page.getByRole('button', { name: 'Watch this part: Targets, from 3:37' })
  await watch.click()
  const dialog = page.getByRole('dialog', { name: 'Collection Paradise demo' })
  await expect(dialog).toBeVisible()
  await expect(dialog.locator('iframe')).toHaveAttribute('src', 'https://player.vimeo.com/video/1255642951?h=a6fe6c057d&autopause=0')
  await expect(dialog.locator('.hm-chapter')).toHaveCount(8)
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(watch).toBeFocused()
  for (const [name, path] of [['Learn about Cultivate', cultivate], ['Learn about Harvest', harvest], ['Learn about Shelf', '/docs/cultivation/physical-displays'], ['Learn about Export', '/docs/harvesting/exporting']]) {
    await expect(page.getByRole('link', { name, exact: true })).toHaveAttribute('href', path)
  }
  await expect(page.locator('#sidebar')).toBeHidden()
  await expect(page.locator('#nav-home')).toHaveClass(/active/)
  await page.getByRole('link', { name: 'Explore the documentation' }).click()
  await expect(page).toHaveURL(/\/docs$/)
  await expect(page.locator('#sidebar')).toBeVisible()
  await expect(page.locator('#nav-docs')).toHaveClass(/active/)
  await expect(page.locator('h1')).toHaveText('Documentation')
  await page.locator('#nav-home').click()
  await expect(page.locator('#article-title')).toBeFocused()
  await page.goBack()
  await expect(page).toHaveURL(/\/docs$/)
  await page.goForward()
  await expect(page.locator('.hm-intro')).toBeVisible()
  await page.reload()
  await expect(page.locator('h1')).toHaveText('Smarter collection decisions, powered by evidence.')
  expect(errors).toEqual([])
  expect(authRequests).toEqual([])
})

test('mobile header keeps the logo, navigation and buttons on one row', async ({ page }) => {
  for (const path of ['/', '/docs', '/demo', '/book-clubs']) {
    await page.goto(path)
    await page.evaluate(() => document.fonts.ready)
    for (const width of [320, 350, 351, 375, 390, 420, 421, 498, 540, 541, 720, 721, 768]) {
      await page.setViewportSize({ width, height: 800 })
      const { height, boxes } = await page.locator('.site-header').evaluate(header => ({
        height: header.getBoundingClientRect().height,
        boxes: Array.from(header.querySelectorAll('.brand, .header-nav-link, .header-actions button, .header-actions a'))
          .map(node => node.getBoundingClientRect()).filter(box => box.width > 0)
          .map(box => ({ left: box.left, right: box.right, middle: (box.top + box.bottom) / 2 }))
          .sort((a, b) => a.left - b.left),
      }))
      expect(height, `${path} at ${width}px`).toBeLessThanOrEqual(62)
      for (const [index, box] of boxes.entries()) {
        expect(Math.abs(box.middle - boxes[0].middle), `${path} at ${width}px`).toBeLessThan(2)
        if (index) expect(box.left, `${path} at ${width}px`).toBeGreaterThanOrEqual(boxes[index - 1].right)
      }
    }
  }
})

test('Open app stays visible and in bounds on mobile routes', async ({ page }) => {
  for (const path of ['/', '/docs', '/demo', '/book-clubs']) {
    await page.goto(path)
    for (const width of [320, 375, 768]) {
      await page.setViewportSize({ width, height: 800 })
      const button = page.getByRole('link', { name: 'Open app' })
      await expect(button).toBeVisible()
      expect(await button.evaluate(element => {
        const bounds = element.getBoundingClientRect()
        return bounds.left > innerWidth / 2 && bounds.right <= innerWidth
      })).toBe(true)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    }
  }
})

test('home loops load as they scroll into view, play only on screen and can be paused', async ({ page }) => {
  await mockHomeVideo(page)
  const loaded = new Set<string>()
  page.on('request', request => { const name = /home-media\/(\w+)\.mp4/.exec(request.url())?.[1]; if (name) loaded.add(name) })
  await page.goto('/')
  await page.waitForLoadState('networkidle')
  expect([...loaded]).toEqual([])
  const row = page.locator('.hm-feature-row').first()
  const playing = () => row.locator('video').evaluate(video => !(video as HTMLVideoElement).paused)
  await row.locator('.hm-device').scrollIntoViewIfNeeded()
  await expect.poll(playing).toBe(true)
  expect(loaded.has('acquisitions')).toBe(false)
  await row.getByRole('button', { name: 'Pause video' }).click()
  await expect.poll(playing).toBe(false)
  await row.getByRole('button', { name: 'Play video' }).click()
  await expect.poll(playing).toBe(true)
  await page.evaluate(() => window.scrollTo(0, 0))
  await expect.poll(playing).toBe(false)
  await expect(row.getByRole('button', { name: 'Pause video' })).toHaveCount(1)
})

test('home loops stay still for people who prefer reduced motion', async ({ page }) => {
  await mockHomeVideo(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const row = page.locator('.hm-feature-row').first()
  await row.locator('.hm-device').scrollIntoViewIfNeeded()
  await expect.poll(() => row.locator('img').evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  await expect(row.getByRole('button', { name: 'Play video' })).toBeVisible()
  expect(await row.locator('video').evaluate(video => (video as HTMLVideoElement).paused)).toBe(true)
})

test('basic home media and content fit mobile and desktop in both themes', async ({ page }, testInfo) => {
  await mockHomeVideo(page)
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
  for (const theme of ['light', 'dark']) {
    await page.setViewportSize({ width: 1440, height: 900 })
    if (theme === 'dark') await page.getByRole('button', { name: 'Switch to dark mode' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    for (const width of [320, 375, 768, 769, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await page.evaluate(() => window.scrollTo(0, 0))
      await expect(page.locator('.home-hero-card')).toBeInViewport()
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      const geometry = await page.locator('.home-page').evaluate(home => {
        const fits = Array.from(home.querySelectorAll<HTMLElement>('p, h1, h2, h3, a, button')).every(node => node.closest('dialog') || node.scrollWidth <= node.clientWidth + 1)
        const loops = Array.from(home.querySelectorAll('.hm-device .bc-video'), node => { const box = node.getBoundingClientRect(); return box.width / box.height })
        return { fits, loops }
      })
      expect(geometry.fits, `${theme} at ${width}px`).toBe(true)
      for (const ratio of geometry.loops) expect([4 / 3, 16 / 10].some(shape => Math.abs(ratio - shape) < 0.02)).toBe(true)
      await page.screenshot({ path: testInfo.outputPath(`home-${theme}-${width}.png`), fullPage: true })
      // The pop-up player stays 16:9 and on screen
      await page.locator('.home-hero-card button.hero-btn').click()
      const screen = await page.locator('.hm-player-screen').boundingBox()
      expect(screen!.width / screen!.height).toBeCloseTo(16 / 9, 1)
      expect(screen!.x).toBeGreaterThanOrEqual(0)
      expect(screen!.x + screen!.width).toBeLessThanOrEqual(width)
      await page.getByRole('button', { name: 'Close video' }).click()
    }
  }
})

test('basic home remains informative when documentation fails to load', async ({ page }) => {
  await mockHomeVideo(page)
  await page.route('**/documentation-content.json', route => route.fulfill({ status: 503 }))
  const response = page.waitForResponse('**/documentation-content.json')
  await page.goto('/')
  await response
  await expect(page.locator('h1')).toHaveText('Smarter collection decisions, powered by evidence.')
  await expect(page.locator('.hm-feature-row')).toHaveCount(8)
  await page.getByRole('link', { name: 'Explore the documentation' }).click()
  await expect(page.locator('h1')).toHaveText('Unable to load documentation')
  await page.locator('#nav-home').click()
  await expect(page.locator('#article-title')).toBeFocused()
  await expect(page.locator('.hm-intro')).toBeVisible()
})

test('navigates every article without auth requests or runtime errors', async ({ page }) => {
  const errors: string[] = []
  const authRequests: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('request', request => { if (request.url().includes('/api/auth')) authRequests.push(request.url()) })
  await page.goto('/docs', { waitUntil: 'domcontentloaded' })
  const totalArticles = content.sections.reduce((count, s) => count + (s.articles?.length ?? 0), 0)
  await expect(page.locator('.article-link')).toHaveCount(totalArticles)
  await expect(page.locator('h1')).toHaveText('Documentation')
  for (const section of content.sections) {
    for (const article of section.articles) {
      await page.locator(`.article-link[href="/docs/${section.id}/${article.id}"]`).click()
      await expect(page.locator('h1')).toHaveText(article.title)
      await expect(page).toHaveTitle(`${article.title} | Collection Paradise`)
      await expect(page.locator('.article-link[aria-current="page"]')).toHaveText(article.title)
    }
  }
  await expect(page.locator('.page-next')).toHaveAttribute('aria-disabled', 'true')
  expect(errors).toEqual([])
  expect(authRequests).toEqual([])
})

test('supports direct routes, refresh, history, section boundaries and inline links', async ({ page }) => {
  await page.goto(cultivate)
  await expect(page.locator('h1')).toHaveText('Cultivate Screen')
  await page.reload()
  await expect(page.locator('h1')).toHaveText('Cultivate Screen')
  await page.locator('.page-previous').click()
  await expect(page.locator('h1')).toHaveText('Data Portal and Tenancy Setup')
  await page.locator('.page-next').click()
  await page.locator('.article-body a', { hasText: 'Harvest screen' }).click()
  await expect(page).toHaveURL(new RegExp(`${harvest}$`))
  await page.goBack()
  await expect(page.locator('h1')).toHaveText('Cultivate Screen')
  await page.goForward()
  await expect(page.locator('h1')).toHaveText('Harvest Screen')
  const popupPromise = page.context().waitForEvent('page')
  await page.locator('.article-link', { hasText: 'Analysis Screen' }).click({ modifiers: ['ControlOrMeta'] })
  const popup = await popupPromise
  await expect(popup.locator('h1')).toHaveText('Analysis Screen')
  await popup.close()
})

test('searches list content and does not remount selected media', async ({ page }) => {
  await page.goto(harvest)
  const video = await page.locator('video').elementHandle()
  const search = page.getByRole('searchbox')
  await search.fill('LMS data export')
  await expect(page.locator('.article-link')).toHaveCount(1)
  await expect(page.locator('.article-link')).toContainText('Data Handling and Security')
  await expect(page.locator('h1')).toHaveText('Harvest Screen')
  expect(await video!.evaluate(video => video.isConnected)).toBe(true)
  await search.fill('zzzz-no-matches')
  await expect(page.getByText('No matching articles.')).toBeVisible()
  expect(await video!.evaluate(video => video.isConnected)).toBe(true)
  await page.locator('.page-next').click()
  await expect(page.locator('h1')).toHaveText('Social Tile Screen')
  await page.getByRole('button', { name: 'Clear search' }).click()
  const totalArticles = content.sections.reduce((count, s) => count + (s.articles?.length ?? 0), 0)
  await expect(page.locator('.article-link')).toHaveCount(totalArticles)
})

test('loads local images and video and positions deep heading links', async ({ page }, testInfo) => {
  await page.goto(`${harvest}#settings`)
  await checkLocalImages(page)
  const video = page.locator('video')
  await expect.poll(() => video.evaluate(video => (video as HTMLVideoElement).readyState)).toBeGreaterThanOrEqual(2)
  await expect(video).toHaveAttribute('controls', '')
  const initialTime = await video.evaluate(video => (video as HTMLVideoElement).currentTime)
  await expect.poll(() => video.evaluate(video => (video as HTMLVideoElement).currentTime)).toBeGreaterThan(initialTime)
  await expect.poll(() => page.locator('#settings').evaluate(node => node.getBoundingClientRect().top)).toBeGreaterThanOrEqual(82)
  await expect(page.locator('#settings')).toBeInViewport()
  await page.goto(cultivate)
  await checkLocalImages(page)
  await page.screenshot({ path: testInfo.outputPath('wiki-desktop.png'), fullPage: true, animations: 'disabled' })
  await page.locator('.on-this-page a').filter({ hasText: 'Results panel' }).click()
  await expect(page).toHaveURL(/#results-panel$/)
  await expect(page.locator('#results-panel')).toBeInViewport()
  await page.goto('/docs#tenancy-selection')
  await expect(page.locator('h1')).toHaveText('Account Creation and Tenancy Selection')
})

test('persists theme and desktop collapse, including storage changes', async ({ page }, testInfo) => {
  await page.goto(cultivate)
  await page.getByRole('button', { name: 'Switch to dark mode' }).click()
  await page.getByRole('button', { name: 'Collapse navigation' }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('#sidebar')).toBeHidden()
  await page.getByRole('button', { name: 'Expand navigation' }).click()
  await checkLocalImages(page)
  await page.screenshot({ path: testInfo.outputPath('wiki-dark.png'), fullPage: true, animations: 'disabled' })
  await page.evaluate(() => {
    localStorage.setItem('collection-paradise-theme', 'light')
    dispatchEvent(new StorageEvent('storage', { key: 'collection-paradise-theme', newValue: 'light' }))
  })
  await expect(page.getByRole('button', { name: 'Switch to dark mode' })).toBeVisible()
})

test('mobile drawer contains focus, closes accessibly and ignores desktop collapse', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.addInitScript(() => localStorage.setItem('collection-paradise-docs-sidebar-collapsed', 'true'))
  await page.goto(cultivate)
  await checkLocalImages(page)
  await page.screenshot({ path: testInfo.outputPath('wiki-mobile.png'), fullPage: true, animations: 'disabled' })
  await page.getByRole('button', { name: 'Open contents' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page.getByRole('searchbox')).toBeFocused()
  expect(await page.locator('main').evaluate(node => node.inert)).toBe(true)
  await page.locator('.article-link').last().focus()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Close contents' })).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(page.locator('.article-link').last()).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Open contents' })).toBeFocused()
  await page.getByRole('button', { name: 'Open contents' }).click()
  await page.screenshot({ path: testInfo.outputPath('wiki-mobile-contents.png') })
  await page.locator('.article-link').filter({ hasText: 'Harvest Screen' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('h1')).toHaveText('Harvest Screen')
  await expect(page.locator('h1')).toBeFocused()
  await page.getByRole('button', { name: 'Open contents' }).click()
  await page.locator('#backdrop').click({ position: { x: 370, y: 400 } })
  await expect(page.getByRole('dialog')).toHaveCount(0)
  for (const width of [320, 375, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
})

test('handles missing routes, missing media, unavailable and invalid content, and retry', async ({ page }) => {
  await page.goto('/docs/cultivation/does-not-exist')
  await expect(page.locator('h1')).toHaveText('Article not found')
  await page.getByRole('link', { name: 'Return to documentation' }).click()
  await expect(page.locator('h1')).toHaveText('Documentation')
  await page.route('**/docs-images/**', route => route.fulfill({ status: 404 }))
  await page.goto(cultivate)
  await expect(page.locator('.media-unavailable').first()).toBeVisible()
  await expect(page.locator('h1')).toHaveText('Cultivate Screen')
  await page.route('**/documentation-content.json', route => route.fulfill({ status: 503 }))
  await page.reload()
  await expect(page.locator('h1')).toHaveText('Unable to load documentation')
  await page.unroute('**/documentation-content.json')
  await page.getByRole('button', { name: 'Retry loading' }).click()
  await expect(page.locator('h1')).toHaveText('Cultivate Screen')
  await page.route('**/documentation-content.json', route => route.fulfill({ json: { sections: [{}] } }))
  await page.reload()
  await expect(page.locator('h1')).toHaveText('Unable to load documentation')
  await page.unroute('**/documentation-content.json')
  await page.route('**/documentation-content.json', route => route.fulfill({ json: { sections: [] } }))
  await page.reload()
  await expect(page.locator('h1')).toHaveText('No documentation yet')
})

test('works without storage and respects reduced-motion video preference', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' })
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Blocked', 'SecurityError') } })
  })
  await page.goto(harvest)
  await expect(page.locator('h1')).toHaveText('Harvest Screen')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('video')).not.toHaveAttribute('autoplay', '')
  await page.getByRole('button', { name: 'Switch to light mode' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
})
test.describe('pre-rendered pages without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('serve real content, titles, descriptions and canonical links', async ({ page }) => {
    const entry = parseWiki(content).entries.find(entry => articlePath(entry) === cultivate)!
    for (const [path, heading] of [['/', 'Smarter collection decisions, powered by evidence.'], ['/docs', 'Documentation'], [cultivate, entry.article.title]]) {
      const response = await page.goto(path)
      expect(response?.status(), path).toBe(200)
      await expect(page.locator('h1')).toHaveText(heading)
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://collectionparadise.com.au${path}`)
      await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1)
    }
    await expect(page).toHaveTitle(`${entry.article.title} | Collection Paradise`)
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /\S/)
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', `${entry.article.title} | Collection Paradise`)
    await expect(page.locator('.breadcrumb a')).toHaveText(['Documentation', entry.section.title])
    await expect(page.locator('#navigation .article-link[aria-current="page"]')).toHaveText(entry.article.title)
    await expect(page.locator('#nav-docs')).toHaveClass(/active/)
    await expect(page.getByRole('link', { name: 'Open app' })).toHaveAttribute('href', 'https://collectionparadise.app/')
    await expect(page.locator('.page-footer')).toContainText('Convivial Technologies')
    const sitemap = await page.request.get('/sitemap.xml')
    expect(sitemap.headers()['content-type']).toMatch(/xml/)
    expect(await sitemap.text()).toContain(`<loc>https://collectionparadise.com.au${cultivate}</loc>`)
    expect(await (await page.request.get('/robots.txt')).text()).toContain('Sitemap: https://collectionparadise.com.au/sitemap.xml')
  })
})

test('keeps pre-rendered documentation on screen while content loads', async ({ page }) => {
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  await page.route('**/documentation-content.json', async route => {
    await gate
    return route.fulfill({ json: content })
  })
  await page.goto(cultivate, { waitUntil: 'domcontentloaded' })
  await expect(page.locator('h1')).toHaveText('Cultivate Screen')
  await expect(page.locator('.article-link').first()).toBeVisible()
  await expect(page.getByText('Loading documentation')).toHaveCount(0)
  release()
  await expect(page.locator('#search-status')).toHaveText(/articles/)
  await expect(page.locator('h1')).toHaveText('Cultivate Screen')
})

test('docs landing, section pages and breadcrumbs navigate in place and update metadata', async ({ page }) => {
  const wiki = parseWiki(content)
  const entry = wiki.entries.find(entry => articlePath(entry) === cultivate)!
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/docs')
  await expect(page.locator('h1')).toHaveText('Documentation')
  await expect(page.locator('.docs-section')).toHaveCount(wiki.sections.filter(section => section.articles.length).length)
  await expect(page.locator('.docs-article-card')).toHaveCount(wiki.entries.length)
  await page.locator('.docs-section-title a', { hasText: entry.section.title }).click()
  await expect(page).toHaveURL(new RegExp(`/docs/${entry.section.slug}$`))
  await expect(page.locator('h1')).toHaveText(entry.section.title)
  await expect(page).toHaveTitle(`${entry.section.title} | Collection Paradise Documentation`)
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://collectionparadise.com.au/docs/${entry.section.slug}`)
  await page.locator('.docs-article-card', { hasText: entry.article.title }).click()
  await expect(page.locator('h1')).toHaveText(entry.article.title)
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://collectionparadise.com.au${cultivate}`)
  await expect(page.locator('meta[name="description"]')).toHaveCount(1)
  await page.locator('.breadcrumb a', { hasText: 'Documentation' }).click()
  await expect(page.locator('h1')).toHaveText('Documentation')
  await page.goto('/homenew')
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow')
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0)
  await page.locator('#nav-docs').click()
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0)
  await page.goto('/docs/cultivation/does-not-exist')
  await expect(page.locator('h1')).toHaveText('Article not found')
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
  expect(errors).toEqual([])
})

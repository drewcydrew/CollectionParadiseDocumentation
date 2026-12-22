import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import content from '../public/documentation-content.json'
import { adjacentEntry, articlePath, embedVideoUrl, headings, isBookClubsRoute, isDemoRoute, isHomeNewRoute, isHomeRoute, isSupportRoute, mediaUrl, mediaWidth, parseWiki, resolveRoute, richText, searchableText, searchSnippet } from './wiki'
import { formatted } from './components/ui'
import { demoAppFromSearch, hasBookClubAccess, renderDemoPage } from './components/demo'
import { renderBookClubsPage } from './components/book-clubs'
import { renderSupportPage, supportEndpoint } from './components/support'
import { renderHomePage } from './components/home'
import { docsView } from './wiki'
import { applyHead, headHtml, indexableRoutes, pageMeta, robotsTxt, sitemapXml, SITE_URL } from './seo'
import { prerenderSite } from './prerender'
import { shellHtml } from './components/shell'

const wiki = parseWiki(content)

describe('analytics', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.stubEnv('PROD', true)
    vi.stubEnv('VITE_GA_MEASUREMENT_ID', 'G-B3P5739VNV')
    window.history.replaceState(null, '', '/')
    document.title = 'Test page'
    delete window.dataLayer
    delete window.gtag
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
    delete window.dataLayer
    delete window.gtag
    document.querySelectorAll('script[src*="googletagmanager.com"]').forEach(script => script.remove())
    window.history.replaceState(null, '', '/')
  })
  const views = () => (window.dataLayer ?? []).map(command => Array.from(command))
    .filter(command => command[0] === 'event' && command[1] === 'page_view')

  it('initializes once and counts transitions rather than rerenders', async () => {
    const { trackPageView } = await import('./analytics')
    trackPageView('/', { group: 'main' })
    trackPageView('/', { group: 'main' })
    window.history.pushState(null, '', '/support')
    trackPageView('/support', { group: 'support' })
    window.history.pushState(null, '', '/')
    trackPageView('/', { group: 'main' })
    expect(views()).toHaveLength(3)
    expect(views()[1][2]).toMatchObject({ page_referrer: `${location.origin}/`, send_to: 'G-B3P5739VNV' })
    expect(views()[2][2]).toMatchObject({ page_referrer: `${location.origin}/support` })
    const commands = window.dataLayer!.map(command => Array.from(command))
    expect(commands.filter(command => command[0] === 'config')).toEqual([
      ['config', 'G-B3P5739VNV', expect.objectContaining({ send_page_view: false, allow_google_signals: false })],
    ])
    expect(document.querySelectorAll('script[src*="googletagmanager.com"]')).toHaveLength(1)
    expect(document.querySelector<HTMLScriptElement>('script[src*="googletagmanager.com"]')?.async).toBe(true)
  })
  it('sanitizes event and config metadata including the initial referrer', async () => {
    vi.spyOn(document, 'referrer', 'get').mockReturnValue('https://example.org/from?email=private#secret')
    window.history.replaceState(null, '', '/support?email=private#secret')
    const { trackPageView } = await import('./analytics')
    trackPageView('/support?email=private#secret', { group: 'support' })
    expect(views()[0][2]).toMatchObject({
      page_location: `${location.origin}/support`, page_referrer: 'https://example.org/from', page_title: 'Test page',
    })
    expect(JSON.stringify(window.dataLayer!.map(command => Array.from(command)))).not.toMatch(/private|secret|email=/)
  })
  it('counts legacy article changes but not heading changes', async () => {
    const { trackPageView } = await import('./analytics')
    window.history.replaceState(null, '', '/wiki/docs#intro')
    trackPageView('/wiki/docs/intro/introduction', { group: 'documentation' })
    window.history.replaceState(null, '', '/wiki/docs#heading')
    trackPageView('/wiki/docs/intro/introduction', { group: 'documentation' })
    window.history.replaceState(null, '', '/wiki/docs#harvest')
    trackPageView('/wiki/docs/harvesting/harvest-screen', { group: 'documentation' })
    expect(views()).toHaveLength(2)
    expect(views()[1][2]).toMatchObject({ page_location: `${location.origin}/wiki/docs/harvesting/harvest-screen` })
  })
  it('does not count a retry as another visit and keeps the resolved identity', async () => {
    const { trackPageView } = await import('./analytics')
    window.history.replaceState(null, '', '/docs')
    trackPageView('/docs', { group: 'documentation' }, true)
    trackPageView('/docs/intro/introduction', { group: 'documentation' })
    trackPageView('/docs/intro/introduction', { group: 'documentation' })
    expect(views()).toHaveLength(1)
    trackPageView('/docs/harvesting/harvest-screen', { group: 'documentation' })
    expect(views()).toHaveLength(2)
  })
  it.each([
    [false, 'G-B3P5739VNV'], [true, ''], [true, 'not-an-id'],
  ])('does not load Google when PROD=%s and ID=%s', async (production, id) => {
    vi.stubEnv('PROD', production)
    vi.stubEnv('VITE_GA_MEASUREMENT_ID', id)
    const { trackPageView } = await import('./analytics')
    trackPageView('/', { group: 'main' })
    expect(window.dataLayer).toBeUndefined()
    expect(document.querySelector('script[src*="googletagmanager.com"]')).toBeNull()
  })
  it('isolates tag failures from the application', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    window.gtag = () => { throw new Error('Tag failed') }
    const { trackPageView } = await import('./analytics')
    expect(() => trackPageView('/', { group: 'main' })).not.toThrow()
    expect(warn).toHaveBeenCalledWith('Unable to send Google Analytics page view.', expect.any(Error))
  })
  it('groups views and clears documentation metadata when leaving an article', async () => {
    const { trackPageView } = await import('./analytics')
    const entry = wiki.entries[0]
    trackPageView(articlePath(entry), { group: 'documentation', entry })
    window.history.pushState(null, '', '/support')
    trackPageView('/support', { group: 'support' })
    window.history.pushState(null, '', '/')
    trackPageView('/', { group: 'main' })
    window.history.pushState(null, '', '/docs/missing')
    trackPageView('/docs/missing', { group: 'documentation' }, true)
    const metadata = [
      { content_group: 'documentation', documentation_section: entry.section.title, documentation_article: entry.article.title },
      { content_group: 'support', documentation_section: '', documentation_article: '' },
      { content_group: 'main', documentation_section: '', documentation_article: '' },
      { content_group: 'documentation', documentation_section: '', documentation_article: '' },
    ]
    expect(views().map(view => view[2])).toEqual(metadata.map(value => expect.objectContaining(value)))
    const commands = window.dataLayer!.map(command => Array.from(command))
    expect(commands.find(command => command[0] === 'config')?.[2]).toMatchObject(metadata[0])
    expect(commands.filter(command => command[0] === 'set').map(command => command[1]))
      .toEqual(metadata.map(value => expect.objectContaining(value)))
  })
})

describe('home introduction', () => {
  it('mounts the announcement, hero card and media without the dormant marketing sections', () => {
    const container = document.createElement('div')
    renderHomePage(container, { base: '/', mediaBase: '' })
    expect(container.querySelectorAll('h1')).toHaveLength(1)
    expect(container.querySelector('#article-title')?.textContent).toBe('Know what to weed, move, promote and buy')
    expect(container.querySelector<HTMLElement>('#article-title')?.tabIndex).toBe(-1)
    expect(container.querySelector('.home-hero-card #article-title')).not.toBeNull()
    expect(container.querySelector('.home-announcement')).toBeNull()
    expect(container.querySelector('.hero-text-link')).toBeNull()
    // The intro, the closing call to action and the video pop-up's heading
    expect(container.querySelectorAll('h2')).toHaveLength(3)
    expect(container.querySelectorAll('.hm-feature-row')).toHaveLength(8)
    expect(container.textContent).not.toContain('Using this guide')
    // The full demo only loads when it is asked for.
    expect(container.querySelector('dialog.hm-player iframe')).toBeNull()
    const watch = container.querySelector<HTMLButtonElement>('.home-hero-card button.hero-btn')!
    expect(watch.textContent).toContain('Watch the full demo · 5:44')
    watch.click()
    const dialog = container.querySelector<HTMLDialogElement>('dialog.hm-player')!
    expect(dialog.open).toBe(true)
    expect(dialog.querySelector('.hm-player-title')?.textContent).toBe('Collection Paradise demo')
    const player = dialog.querySelector('iframe')
    expect(player?.getAttribute('src')).toBe('https://player.vimeo.com/video/1255642951?h=a6fe6c057d&autopause=0')
    expect(player?.title).toBe('Collection Paradise Demonstration')
    dialog.querySelector<HTMLButtonElement>('.hm-player-close')!.click()
    expect(dialog.open).toBe(false)
    // The hero embeds the overview video, not the picture of the app on every device.
    expect(container.querySelector('.hero-card-img')).toBeNull()
    expect(container.textContent).not.toContain('On web and mobile')
    expect(container.querySelector('.home-coming-soon, .home-trust-section, .home-metrics-section, .home-features, .home-bottom-cta, .home-story-section')).toBeNull()
    expect(container.textContent).not.toContain('under construction')
    for (const link of container.querySelectorAll<HTMLAnchorElement>('a[target="_blank"]')) {
      expect(link.rel).toBe('noopener noreferrer')
    }
    expect(container.querySelector('.hero-btn[href="/demo"]')?.textContent).toContain('Request a demo')
  })
  it('gives every video chapter a button, a section and a silent loop that loads on demand', () => {
    const container = document.createElement('div')
    const dispose = renderHomePage(container, { base: '/wiki/', mediaBase: '' })
    const times = ['0:17', '1:03', '1:49', '2:24', '3:10', '3:37', '4:11', '4:57']
    const rows = Array.from(container.querySelectorAll('.hm-feature-row'))
    const names = rows.map(row => row.querySelector('.hm-feature-tag')!.textContent)
    expect(Array.from(container.querySelectorAll('.hm-player .hm-chapter'), button => button.textContent)).toEqual(names.map((name, index) => `${name} ${times[index]}`))
    expect(Array.from(container.querySelectorAll<HTMLAnchorElement>('.hm-toc-link'), link => [link.textContent, link.getAttribute('href')])).toEqual(rows.map(row => [row.querySelector('.hm-feature-tag')!.textContent, `#${row.id}`]))
    expect(rows.map(row => row.id)).toEqual(['cultivate', 'harvest', 'shelf', 'social-tiles', 'export', 'targets', 'analysis', 'acquisitions'])
    rows.forEach((row, index) => {
      expect(row.querySelector('.hm-watch')?.textContent).toBe(`Watch this part · ${times[index]}`)
      const still = row.querySelector('img')!
      expect(still.getAttribute('src')).toMatch(/home-media\/[a-z]+\.webp$/)
      expect(still.alt).not.toBe('')
      expect(row.querySelector('video')?.muted).toBe(true)
      expect(row.querySelector('video source')).toBeNull()
    })
    dispose()
  })
  it('opens the video at a chapter once the player is ready, ignores messages from anywhere else, and pauses on close', () => {
    const container = document.createElement('div')
    document.body.append(container)
    const dispose = renderHomePage(container, { base: '/', mediaBase: '' })
    try {
      const watch = container.querySelectorAll<HTMLButtonElement>('.hm-watch')[1]
      watch.click()
      const dialog = container.querySelector<HTMLDialogElement>('dialog.hm-player')!
      expect(dialog.open).toBe(true)
      const frame = dialog.querySelector('iframe')!
      const sent: unknown[] = []
      frame.contentWindow!.postMessage = ((message: string) => { sent.push(JSON.parse(message)) }) as Window['postMessage']
      const ready = (origin: string) => window.dispatchEvent(new MessageEvent('message', { origin, source: frame.contentWindow, data: JSON.stringify({ event: 'ready' }) }))
      ready('https://evil.example')
      expect(sent).toEqual([])
      ready('https://player.vimeo.com')
      expect(sent).toEqual([{ method: 'setCurrentTime', value: 63.4 }, { method: 'play' }])
      dialog.querySelectorAll<HTMLButtonElement>('.hm-chapter')[2].click()
      expect(sent.slice(2)).toEqual([{ method: 'setCurrentTime', value: 109.4 }, { method: 'play' }])
      dialog.querySelector<HTMLButtonElement>('.hm-player-close')!.click()
      expect(dialog.open).toBe(false)
      expect(sent.at(-1)).toEqual({ method: 'pause' })
      expect(document.activeElement).toBe(watch)
    } finally {
      dispose()
      container.remove()
    }
  })
  it('embeds the overview in the hero, and pauses it when the full demo starts', () => {
    const container = document.createElement('div')
    document.body.append(container)
    const dispose = renderHomePage(container, { base: '/', mediaBase: '' })
    try {
      const frame = container.querySelector<HTMLIFrameElement>('.home-hero-card .inline-video iframe')!
      expect(frame.getAttribute('src')).toBe('https://player.vimeo.com/video/1256906062?h=1bfa8ddb02&autopause=0')
      expect(frame.title).toBe('Collection Paradise overview')
      const sent: unknown[] = []
      frame.contentWindow!.postMessage = ((message: string) => { sent.push(JSON.parse(message)) }) as Window['postMessage']
      window.dispatchEvent(new MessageEvent('message', { origin: 'https://player.vimeo.com', source: frame.contentWindow, data: JSON.stringify({ event: 'ready' }) }))
      container.querySelector<HTMLButtonElement>('.home-hero-card button.hero-btn')!.click()
      expect(sent).toEqual([{ method: 'pause' }])
    } finally {
      dispose()
      container.remove()
    }
  })
  it('preserves base-aware documentation links and media overrides', () => {
    const container = document.createElement('div')
    renderHomePage(container, { base: '/wiki/', mediaBase: 'https://cdn.example.com/media' })
    const links = Array.from(container.querySelectorAll<HTMLAnchorElement>('a[href^="/wiki/"]'), link => link.getAttribute('href'))
    expect(links).toEqual(['/wiki/demo', '/wiki/docs/cultivation/cultivate-screen', '/wiki/docs/harvesting/harvest-screen', '/wiki/docs/cultivation/physical-displays', '/wiki/docs/harvesting/social-tiles', '/wiki/docs/harvesting/exporting', '/wiki/docs/analysis/targets-screen', '/wiki/docs/analysis/analysis-screen', '/wiki/docs/cultivation/acquisition', '/wiki/demo', '/wiki/docs'])
    renderHomePage(container, { base: '/wiki/', mediaBase: '' })
    expect(container.querySelectorAll('h1')).toHaveLength(1)
  })
})

describe('support configuration and routing', () => {
  it('recognizes only exact base-aware support routes', () => {
    expect(isSupportRoute('/support')).toBe(true)
    expect(isSupportRoute('/support/')).toBe(true)
    expect(isSupportRoute('/wiki/support/', '/wiki/')).toBe(true)
    for (const path of ['/support/extra', '/supportive', '/docs/support', '/support//']) {
      expect(isSupportRoute(path)).toBe(false)
    }
    expect(isSupportRoute('/support', '/wiki/')).toBe(false)
    expect(resolveRoute(wiki, '/support')).toBeUndefined()
  })
  it('accepts public HTTPS endpoints without credentials or secret query parameters', () => {
    expect(supportEndpoint('https://example.com/api/support-tickets/anonymous')).toBe('https://example.com/api/support-tickets/anonymous')
    for (const value of ['', '/api/support', 'http://example.com/api', 'javascript:alert(1)', 'https://user:secret@example.com/api', 'https://example.com/api?token=secret', 'https://example.com/api#secret']) {
      expect(supportEndpoint(value)).toBeUndefined()
    }
  })
  it('preserves complete endpoint overrides without appending anonymous', () => {
    for (const value of ['https://example.com/custom-support', 'https://example.com/api/support-tickets', 'https://example.com/api/support-tickets/anonymous', 'https://example.com/api/support-tickets/anonymous/']) {
      expect(supportEndpoint(value)).toBe(value)
    }
  })
  it('explains Teams contact and describes optional email without requiring personal information', () => {
    const container = document.createElement('div')
    const dispose = renderSupportPage(container, '')
    try {
      expect(container.querySelector('.article-summary')?.textContent).toContain('If a Microsoft Teams team has been set up for your tenancy')
      expect(container.querySelector('h2')?.textContent).toBe('Send a message')
      expect(container.querySelector('form')?.getAttribute('aria-labelledby')).toBe('support-form-title')
      expect(container.querySelector('.support-form-lead')?.textContent).toContain('do not need to sign in or provide any personally identifiable information')
      const email = container.querySelector<HTMLInputElement>('#support-email')!
      expect(email.required).toBe(false)
      expect(email.getAttribute('aria-describedby')).toBe('support-email-hint support-email-error')
      for (const id of email.getAttribute('aria-describedby')!.split(' ')) {
        expect(container.querySelector(`#${id}`)).not.toBeNull()
      }
      expect(container.querySelector('#support-email-hint')?.textContent).toContain('if you would like us to get back to you')
      expect(container.querySelector('#support-email-hint')?.textContent).toContain('leave this blank')
      expect(container.querySelector('.support-privacy')?.textContent).toContain('configured tenancy reference')
      expect(container.querySelector('.support-privacy')?.textContent).toContain('IP address')
      for (const id of ['support-subject', 'support-description']) {
        expect(container.querySelector<HTMLInputElement | HTMLTextAreaElement>(`#${id}`)?.required).toBe(true)
      }
    } finally {
      dispose()
    }
  })
  it('disables submission when configuration is missing', () => {
    const container = document.createElement('div')
    const dispose = renderSupportPage(container, '')
    expect(container.querySelector('button')?.disabled).toBe(true)
    expect(container.querySelector('[role="status"]')?.textContent).toContain('unavailable')
    expect(container.querySelector('a')?.href).toBe('mailto:contact@collectionparadise.com.au')
    const email = container.querySelector<HTMLInputElement>('#support-email')!
    expect(email.type).toBe('email')
    expect(email.required).toBe(false)
    expect(email.maxLength).toBe(254)
    expect(email.value).toBe('')
    dispose()
  })
})

describe('alternate full home page', () => {
  it('recognizes only exact base-aware homenew routes', () => {
    expect(isHomeNewRoute('/homenew')).toBe(true)
    expect(isHomeNewRoute('/homenew/')).toBe(true)
    expect(isHomeNewRoute('/wiki/homenew', '/wiki/')).toBe(true)
    for (const path of ['/homenew/x', '/homenews', '/docs/homenew']) expect(isHomeNewRoute(path)).toBe(false)
  })
  it('renders the full feature sections only for the full variant', () => {
    const full = document.createElement('div')
    renderHomePage(full, { base: '/', mediaBase: '/', variant: 'full' })
    expect(full.querySelector('.home-hero-card')).not.toBeNull()
    expect(full.querySelector('#core-workflows')).not.toBeNull()
    expect(full.querySelectorAll('.home-feature-row')).toHaveLength(4)
    expect(full.querySelector('.home-basic-page')).toBeNull()
    expect(full.querySelector('.hero-text-link')).not.toBeNull()
    expect(full.querySelectorAll('#article-title')).toHaveLength(1)
    const basic = document.createElement('div')
    renderHomePage(basic, { base: '/', mediaBase: '/' })
    expect(basic.querySelector('.home-basic-page')).toBeNull()
    expect(basic.querySelector('.home-hero-card')).not.toBeNull()
    expect(basic.querySelector('#core-workflows.hm-features')).not.toBeNull()
  })
})

describe('request a demo page', () => {
  const endpoint = 'https://example.com/api/support-tickets/anonymous'
  const fill = (container: HTMLElement, name: string, value: string) => {
    const input = container.querySelector<HTMLInputElement>(`#demo-${name}`)!
    input.value = value
    input.dispatchEvent(new Event('input'))
  }
  const fillDetails = (container: HTMLElement) => {
    fill(container, 'firstName', 'Ada')
    fill(container, 'lastName', 'Lovelace')
    fill(container, 'email', 'ada@example.org')
    fill(container, 'organization', 'Example Library')
    fill(container, 'jobFunction', 'Librarian')
  }
  afterEach(() => {
    localStorage.clear()
    history.replaceState(null, '', '/')
  })
  it('reads the chosen app from the address', () => {
    expect(demoAppFromSearch('?app=book-clubs')).toBe('book-clubs')
    expect(demoAppFromSearch('?app=both')).toBe('both')
    for (const search of ['', '?app=collection-paradise', '?app=other']) expect(demoAppFromSearch(search)).toBe('collection-paradise')
  })
  it('recognizes only exact base-aware demo routes', () => {
    expect(isDemoRoute('/demo')).toBe(true)
    expect(isDemoRoute('/demo/')).toBe(true)
    expect(isDemoRoute('/wiki/demo', '/wiki/')).toBe(true)
    for (const path of ['/demo/extra', '/demos', '/docs/demo']) expect(isDemoRoute(path)).toBe(false)
  })
  it('renders all required fields and validates before sending', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const dispose = renderDemoPage(container, { endpoint })
    try {
      expect(container.querySelector('h1')?.textContent).toBe('Request a demo')
      expect(container.querySelector<HTMLInputElement>('input[name="app"][value="collection-paradise"]')?.checked).toBe(true)
      expect(container.querySelector('#demo-country')).toBeNull()
      expect(container.querySelector<HTMLInputElement>('input[name="app"][value="book-clubs"]')?.checked).toBe(false)
      expect(container.querySelector<HTMLInputElement>('input[name="app"]')?.type).toBe('checkbox')
      expect(container.querySelector('.demo-app-choice legend')?.textContent).toBe('Press and hold to choose both')
      for (const name of ['firstName', 'lastName', 'email', 'organization', 'jobFunction', 'message']) {
        expect(container.querySelector<HTMLInputElement>(`#demo-${name}`)?.required).toBe(true)
      }
      container.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
      await Promise.resolve()
      expect(fetchMock).not.toHaveBeenCalled()
      expect(container.querySelector('#demo-firstName-error')?.textContent).toContain('required')
    } finally {
      dispose()
      vi.unstubAllGlobals()
      container.remove()
    }
  })
  it('submits details and shows the thank-you message with the app link', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: true, deliveryStatus: 'accepted' }), { status: 202 }))
    vi.stubGlobal('fetch', fetchMock)
    const dispose = renderDemoPage(container, { endpoint })
    try {
      fillDetails(container)
      fill(container, 'message', 'We would like to see the app.')
      container.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
      await vi.waitFor(() => expect(container.querySelector('.demo-thanks')).not.toBeNull())
      const body = JSON.parse(fetchMock.mock.calls[0][1].body)
      expect(body.subject).toBe('Demo request: Example Library')
      expect(body.email).toBe('ada@example.org')
      expect(body.includeContactDetails).toBe(true)
      expect(body.description).toContain('App: Collection Paradise')
      expect(body.description).toContain('Name: Ada Lovelace')
      expect(body.description).not.toContain('Country')
      expect(container.querySelector('.demo-thanks')?.textContent).toContain('Someone will be in touch with you shortly')
      expect(container.querySelector<HTMLAnchorElement>('.demo-app-link')?.href).toBe('https://collectionparadise.app/')
      expect(hasBookClubAccess()).toBe(false)
    } finally {
      dispose()
      vi.unstubAllGlobals()
      container.remove()
    }
  })
  it('gives the Book Club Paradise link once the details are sent, with the message optional', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: true, deliveryStatus: 'accepted' }), { status: 202 }))
    vi.stubGlobal('fetch', fetchMock)
    // The request in the previous test starts a one-minute wait before another can be sent.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(Date.now() + 120000)
    const dispose = renderDemoPage(container, { app: 'book-clubs', endpoint })
    try {
      expect(container.querySelector('h1')?.textContent).toBe('Try Book Club Paradise')
      expect(container.querySelector<HTMLInputElement>('input[name="app"][value="book-clubs"]')?.checked).toBe(true)
      expect(container.querySelector<HTMLTextAreaElement>('#demo-message')?.required).toBe(false)
      fillDetails(container)
      container.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
      await vi.waitFor(() => expect(container.querySelector('.demo-thanks')).not.toBeNull())
      const body = JSON.parse(fetchMock.mock.calls[0][1].body)
      expect(body.subject).toBe('Book Club Paradise access: Example Library')
      expect(body.description).toContain('App: Book Club Paradise')
      expect(body.description).not.toContain('like us to know')
      const link = container.querySelector<HTMLAnchorElement>('.demo-app-link')!
      expect(container.querySelector('.demo-thanks')?.textContent).toContain('start exploring Book Club Paradise straight away')
      expect(container.querySelector('.demo-thanks')?.textContent).toContain('will also be in touch')
      expect(link.textContent).toBe('Open Book Club Paradise')
      expect(link.href).toBe('https://bookclubparadise.app/')
      expect(link.target).toBe('_blank')
      expect(container.querySelector('.demo-app-address')?.textContent).toContain('https://bookclubparadise.app/')
      expect(hasBookClubAccess()).toBe(true)
    } finally {
      dispose()
      vi.useRealTimers()
      vi.unstubAllGlobals()
      container.remove()
    }
  })
  it('submits a request for both apps and gives the Book Club Paradise link', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: true, deliveryStatus: 'accepted' }), { status: 202 }))
    vi.stubGlobal('fetch', fetchMock)
    // Earlier requests start a one-minute wait before another can be sent.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(Date.now() + 240000)
    const dispose = renderDemoPage(container, { app: 'both', endpoint })
    try {
      expect(container.querySelector('h1')?.textContent).toBe('Request a demo')
      for (const value of ['collection-paradise', 'book-clubs']) {
        expect(container.querySelector<HTMLInputElement>(`input[name="app"][value="${value}"]`)?.checked).toBe(true)
      }
      expect(container.querySelector<HTMLTextAreaElement>('#demo-message')?.required).toBe(true)
      fillDetails(container)
      fill(container, 'message', 'We would like to see both.')
      container.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
      await vi.waitFor(() => expect(container.querySelector('.demo-thanks')).not.toBeNull())
      const body = JSON.parse(fetchMock.mock.calls[0][1].body)
      expect(body.subject).toBe('Demo request + Book Club Paradise access: Example Library')
      expect(body.description).toContain('App: Collection Paradise and Book Club Paradise')
      expect(body.description).toContain('We would like to see both.')
      expect(container.querySelector('.demo-thanks')?.textContent).toContain('schedule your Collection Paradise demo')
      expect(container.querySelector<HTMLAnchorElement>('.demo-app-link')?.href).toBe('https://bookclubparadise.app/')
      expect(container.querySelector('.demo-app-address')?.textContent).toContain('https://bookclubparadise.app/')
      expect(hasBookClubAccess()).toBe(true)
    } finally {
      dispose()
      vi.useRealTimers()
      vi.unstubAllGlobals()
      container.remove()
    }
  })
  it('switches app with a click and chooses both with a long press, keeping what was typed', () => {
    const container = document.createElement('div')
    document.body.append(container)
    const changes: string[] = []
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const dispose = renderDemoPage(container, { endpoint, onAppChange: app => changes.push(app) })
    try {
      fill(container, 'firstName', 'Ada')
      expect(container.querySelector('.demo-app-choice legend')?.textContent).toBe('Press and hold to choose both')
      const box = (value: string) => container.querySelector<HTMLInputElement>(`input[name="app"][value="${value}"]`)!
      const ticked = () => ['collection-paradise', 'book-clubs'].filter(value => box(value).checked)
      const press = (value: string, ms: number) => {
        const card = box(value).closest('label')!
        card.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }))
        vi.advanceTimersByTime(ms)
        card.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }))
        box(value).click()
      }
      const click = (value: string) => press(value, 50)
      // A click switches to that app.
      click('book-clubs')
      expect(ticked()).toEqual(['book-clubs'])
      expect(container.querySelector('h1')?.textContent).toBe('Try Book Club Paradise')
      expect(container.querySelector<HTMLTextAreaElement>('#demo-message')?.required).toBe(false)
      expect(container.querySelector('label[for="demo-message"]')?.textContent).toContain('Anything you’d like us to know?')
      expect(location.search).toBe('?app=book-clubs')
      // Clicking the chosen app keeps it.
      click('book-clubs')
      expect(ticked()).toEqual(['book-clubs'])
      // Pressing and holding the other app adds it.
      press('collection-paradise', 600)
      expect(ticked()).toEqual(['collection-paradise', 'book-clubs'])
      expect(container.querySelector('h1')?.textContent).toBe('Request a demo')
      expect(container.querySelector('.article-summary')?.textContent).toContain('Book Club Paradise’s link straight away')
      expect(container.querySelector<HTMLTextAreaElement>('#demo-message')?.required).toBe(true)
      expect(location.search).toBe('?app=both')
      // With both chosen, a click goes back to just that app; a long press removes it.
      click('collection-paradise')
      expect(ticked()).toEqual(['collection-paradise'])
      expect(location.search).toBe('')
      press('book-clubs', 600)
      press('collection-paradise', 600)
      expect(ticked()).toEqual(['book-clubs'])
      // The last chosen app cannot be removed.
      press('book-clubs', 600)
      expect(ticked()).toEqual(['book-clubs'])
      // From the keyboard, the boxes tick and untick like any checkbox.
      box('collection-paradise').click()
      expect(ticked()).toEqual(['collection-paradise', 'book-clubs'])
      box('book-clubs').click()
      expect(ticked()).toEqual(['collection-paradise'])
      expect(container.querySelector<HTMLInputElement>('#demo-firstName')?.value).toBe('Ada')
      expect(changes).toEqual(['book-clubs', 'both', 'collection-paradise', 'both', 'book-clubs', 'both', 'collection-paradise'])
    } finally {
      dispose()
      vi.useRealTimers()
      container.remove()
    }
  })
})

describe('wiki content and routing', () => {
  it('loads all articles and resolves every article path and internal link', () => {
    expect(wiki.sections).toHaveLength(content.sections.length)
    expect(wiki.entries).toHaveLength(content.sections.reduce((count, section) => count + (section.articles?.length ?? 0), 0))
    for (const entry of wiki.entries) {
      expect(resolveRoute(wiki, articlePath(entry))).toBe(entry)
      for (const block of entry.article.content) {
        const document = new DOMParser().parseFromString(block.text ?? '', 'text/html')
        for (const link of document.querySelectorAll('a[href^="/docs/"]')) {
          expect(resolveRoute(wiki, link.getAttribute('href')!)).toBeDefined()
        }
      }
    }
  })
  it('handles default, section, legacy hash, heading and base-prefixed routes', () => {
    expect(isHomeRoute('/')).toBe(true)
    expect(resolveRoute(wiki, '/')).toBeUndefined()
    expect(resolveRoute(wiki, '/docs')).toBe(wiki.entries[0])
    expect(resolveRoute(wiki, '/wiki')).toBe(wiki.entries[0])
    expect(resolveRoute(wiki, '/docs/cultivation')).toBe(wiki.entries[3])
    expect(resolveRoute(wiki, '/wiki/cultivation')).toBe(wiki.entries[3])
    expect(resolveRoute(wiki, '/docs', '#cultivate-screen')).toBe(wiki.entries[3])
    expect(resolveRoute(wiki, '/docs', '#tenancy-selection')).toBe(wiki.entries[1])
    expect(resolveRoute(wiki, '/wiki/docs/cultivation/cultivate-screen', '', '/wiki/')).toBe(wiki.entries[3])
    expect(resolveRoute(wiki, articlePath(wiki.entries[1]), '#cultivate-screen')).toBe(wiki.entries[1])
  })
  it('rejects invalid paths without throwing', () => {
    for (const path of ['/nope', '/docs/missing', '/docs/cultivation/missing', '/docs/%E0%A4%A', '/docs/cultivation/cultivate-screen/extra']) {
      expect(resolveRoute(wiki, path)).toBeUndefined()
    }
  })
  it('navigates across sections and stops at boundaries', () => {
    expect(adjacentEntry(wiki, wiki.entries[2], 1)).toBe(wiki.entries[3])
    expect(adjacentEntry(wiki, wiki.entries[0], -1)).toBeUndefined()
    expect(adjacentEntry(wiki, wiki.entries.at(-1)!, 1)).toBeUndefined()
  })
  it('validates content and preserves section-aware identity', () => {
    expect(parseWiki({ sections: [] }).entries).toEqual([])
    expect(() => parseWiki({ sections: [{}] })).toThrow()
    expect(() => parseWiki({ sections: [content.sections[0], content.sections[0]] })).toThrow()
    expect(() => parseWiki({ sections: [{ id: 'a', title: 'A', articles: [{ id: 'a', title: 'A', content: [{ type: 'script' }] }] }] })).toThrow()
    const gettingStarted = content.sections.find(section => section.id === 'getting-started')!
    const emptyFirst = parseWiki({ sections: [{ id: 'empty', title: 'Empty', articles: [] }, gettingStarted] })
    expect(resolveRoute(emptyFirst, '/docs')?.section.id).toBe('getting-started')
    const duplicateIds = parseWiki({ sections: [gettingStarted, { ...gettingStarted, id: 'another', slug: 'explicit' }] })
    expect(resolveRoute(duplicateIds, '/docs/explicit/account-and-tenancy')?.section.slug).toBe('explicit')
    expect(resolveRoute(wiki, '/docs/tending-your-garden/garden-screen')?.article.id).toBe('garden-screen')
    expect(resolveRoute(wiki, '/docs/tending-your-garden')).toBeUndefined()
  })
  it('assigns stable, unique anchors by block position', () => {
    const article = { ...wiki.entries[0].article, content: [
      { type: 'heading' as const, text: 'Details' }, { type: 'heading' as const, text: 'Details' },
      { type: 'heading' as const, text: 'Details 2' },
    ] }
    expect(headings(article).map(heading => heading.anchor)).toEqual(['details', 'details-2', 'details-2-2'])
  })
  it('assigns anchors for all heading levels', () => {
    const article = { ...wiki.entries[0].article, content: [
      { type: 'heading' as const, level: 2, text: 'High level section' },
      { type: 'heading' as const, level: 4, text: 'Subsection note' },
      { type: 'heading' as const, level: 3, text: 'Another level' },
    ] }
    expect(headings(article).map(heading => ({ level: heading.level, anchor: heading.anchor }))).toEqual([
      { level: 2, anchor: 'high-level-section' },
      { level: 4, anchor: 'subsection-note' },
      { level: 3, anchor: 'another-level' },
    ])
  })
})

describe('search and safe rendering', () => {
  it('includes lists and strips HTML from readable search snippets', () => {
    const dataPortal = wiki.entries.find(entry => entry.article.id === 'data-portal-and-tenancy-setup')!
    const text = searchableText(dataPortal.article)
    expect(text).toContain('LMS')
    expect(searchSnippet(text, 'lms export')).toContain('LMS')
    const cultivate = wiki.entries.find(entry => entry.article.id === 'cultivate-screen')!
    expect(searchableText(cultivate.article)).not.toContain('<a')
    expect(searchSnippet(text, 'not-in-the-document')).toBe('')
  })
  it('preserves article links but removes scripts, event handlers and unsafe URLs', () => {
    const cleaned = richText('<a href="/docs/cultivation/cultivate-screen">Crop</a><script>alert(1)</script><img onerror="alert(1)"><a href="javascript:alert(1)" onclick="alert(1)">Bad</a>')
    expect(cleaned).toContain('href="/docs/cultivation/cultivate-screen"')
    expect(cleaned).not.toMatch(/script|onerror|onclick|<img/)
  })
  it('preserves download links while sanitizing rich text', () => {
    const cleaned = richText('<a href="/DataSetupExample.xlsx" download="DataSetupExample.xlsx">Download example data</a>')
    expect(cleaned).toContain('href="/DataSetupExample.xlsx"')
    expect(cleaned).toContain('download="DataSetupExample.xlsx"')
  })
  it('resolves download links under the configured app base path', () => {
    const paragraph = formatted('p', '<a href="/DataSetupExample.xlsx" download="DataSetupExample.xlsx">Download example data</a>', '', '/wiki/')
    expect(paragraph.querySelector('a')?.getAttribute('href')).toBe('/wiki/DataSetupExample.xlsx')
  })
})

describe('portable media', () => {
  it('resolves local files independently of the article route', () => {
    expect(mediaUrl('/docs-images/cultivate-screen.png')).toBe('/docs-images/cultivate-screen.png')
    expect(mediaUrl('./docs-images/cultivate-screen.png', '/wiki/')).toBe('/wiki/docs-images/cultivate-screen.png')
    expect(mediaUrl('/docs-images/test.png', '/', '/images')).toBe('/images/test.png')
    expect(mediaUrl('/docs-images/test.png', '/', 'https://cdn.example.com/wiki')).toBe('https://cdn.example.com/wiki/test.png')
    expect(mediaUrl('https://example.com/photo.png')).toBe('https://example.com/photo.png')
  })
  it('normalizes embeddable video URLs for Vimeo and YouTube', () => {
    expect(embedVideoUrl('https://vimeo.com/1214146223/f3193a6917?share=copy&fl=sv&fe=ci')).toBe('https://player.vimeo.com/video/1214146223?h=f3193a6917')
    expect(embedVideoUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('https://www.youtube.com/embed/dQw4w9WgXcQ')
    expect(embedVideoUrl('https://example.com/video.mp4')).toBeUndefined()
  })
  it('rejects unsafe URLs and CSS sizes', () => {
    for (const path of ['javascript:alert(1)', '//evil.example/a', '../secret', '/%2e%2e/secret', 'data:text/html,hi']) expect(mediaUrl(path)).toBe('')
    expect(mediaWidth('50%')).toBe('50%')
    expect(mediaWidth('50%; color:red')).toBe('100%')
  })
})
describe('book clubs page', () => {
  it('recognizes only exact base-aware book clubs routes', () => {
    expect(isBookClubsRoute('/book-clubs')).toBe(true)
    expect(isBookClubsRoute('/book-clubs/')).toBe(true)
    expect(isBookClubsRoute('/wiki/book-clubs', '/wiki/')).toBe(true)
    for (const path of ['/book-clubs/extra', '/bookclubs', '/docs/book-clubs']) expect(isBookClubsRoute(path)).toBe(false)
  })

  it('presents the sister app in the lighter layout, with Try app asking for details first', () => {
    localStorage.clear()
    const container = document.createElement('div')
    const dispose = renderBookClubsPage(container)
    expect(container.querySelector('h1#article-title')?.textContent).toBe('Run book clubs without the spreadsheets.')
    const names = [...container.querySelectorAll('.hm-feature-tag')].map(tag => tag.textContent)
    expect(names).toEqual(['Gather', 'Compare', 'Schedule', 'Share'])
    expect([...container.querySelectorAll('.hm-chapter span:first-child')].map(span => span.textContent)).toEqual(names)
    expect(container.querySelectorAll('.hm-feature-row .hm-device')).toHaveLength(4)
    expect(container.querySelectorAll('.hm-watch')).toHaveLength(4)
    expect(container.querySelector('.hm-cta')?.textContent).toContain('never enter real names')
    expect(container.querySelector('.landing-light')).not.toBeNull()
    expect(container.querySelector('.hero-badge')).toBeNull()
    expect(container.textContent).not.toMatch(/\bfree\b/i)
    expect(container.querySelector('.hero-eyebrow')?.textContent).toContain('From the makers of Collection Paradise')
    expect(container.querySelectorAll('.hm-feature-link')).toHaveLength(0)
    const tryLinks = [...container.querySelectorAll<HTMLAnchorElement>('a')].filter(link => link.textContent?.trim() === 'Try app')
    expect(tryLinks.map(link => link.getAttribute('href'))).toEqual(['/demo?app=book-clubs', '/demo?app=book-clubs'])
    expect(container.querySelectorAll('a[target="_blank"]')).toHaveLength(0)
    const partner = container.querySelector('.hm-cta-panel.is-partner')!
    expect(Array.from(partner.querySelectorAll('a'), link => [link.textContent, link.getAttribute('href')])).toEqual([['Explore Collection Paradise', '/'], ['Request a demo', '/demo']])
    for (const img of container.querySelectorAll('img')) expect(img.alt).toBeTruthy()
    expect(container.querySelector('dialog.hm-player iframe')).toBeNull()
    // The one video is embedded in the hero, in place of a "Watch the overview" button.
    expect(container.querySelector('.home-hero-card button.hero-btn')).toBeNull()
    const promo = container.querySelector<HTMLIFrameElement>('.home-hero-card .inline-video iframe')
    expect(promo?.getAttribute('src')).toBe('https://player.vimeo.com/video/1255738542?h=18be50d573&autopause=0')
    expect(promo?.title).toBe('Book Club Paradise Promo')
    // Each part also opens in the pop-up.
    container.querySelector<HTMLButtonElement>('.hm-watch')!.click()
    expect(container.querySelector('dialog.hm-player iframe')?.getAttribute('src')).toBe('https://player.vimeo.com/video/1255738542?h=18be50d573&autopause=0')
    expect(container.querySelectorAll('.bc-video-toggle[aria-label]')).toHaveLength(3)
    dispose()
  })

  it('opens the app directly from Try app once this browser has sent its details', () => {
    localStorage.setItem('bcp-access', '1')
    const container = document.createElement('div')
    const dispose = renderBookClubsPage(container)
    try {
      const links = [...container.querySelectorAll<HTMLAnchorElement>('a[target="_blank"]')]
      expect(links.map(link => link.textContent?.trim())).toEqual(['Try app', 'Try app'])
      for (const link of links) {
        expect(link.href).toBe('https://bookclubparadise.app/')
        expect(link.rel).toContain('noopener')
      }
    } finally {
      dispose()
      localStorage.clear()
    }
  })
})

describe('site footer', () => {
  it('names Collection Paradise and links to its pages, the sister app and the contact address', () => {
    const shell = document.createElement('div')
    shell.innerHTML = shellHtml('/wiki/', 2026)
    const footer = shell.querySelector('.page-footer')!
    expect(footer.querySelector('.footer-brand')?.textContent).toBe('Collection Paradise')
    expect(Array.from(footer.querySelectorAll<HTMLAnchorElement>('.footer-links a'), link => link.getAttribute('href'))).toEqual(['/wiki/docs', '/wiki/demo', '/wiki/book-clubs'])
    expect(footer.querySelector('.footer-links')?.textContent).toContain('Book Club Paradise')
    expect(footer.textContent).not.toMatch(/\bfree\b/i)
    expect(footer.querySelector('a[href^="mailto:"]')?.getAttribute('href')).toBe('mailto:contact@collectionparadise.com.au')
    expect(footer.textContent).toContain('© 2026 Convivial Technologies')
  })
})

describe('search engine metadata', () => {
  const routes = indexableRoutes(wiki)

  it('gives every indexable page a unique title, description and canonical URL', () => {
    const metas = routes.map(route => pageMeta(route))
    for (const key of ['title', 'description', 'canonical'] as const) {
      const values = metas.map(meta => meta[key])
      expect(values.every(Boolean), key).toBe(true)
      expect(new Set(values).size, key).toBe(values.length)
    }
    for (const meta of metas) {
      expect(meta.canonical!.startsWith(`${SITE_URL}/`)).toBe(true)
      if (meta.canonical !== `${SITE_URL}/`) expect(meta.canonical).not.toMatch(/\/$/)
      expect(meta.description.length).toBeLessThanOrEqual(160)
      if (meta.type === 'website') expect(meta.description, meta.title).not.toMatch(/…$/)
      expect(meta.robots).toBeUndefined()
    }
    const article = pageMeta({ kind: 'article', entry: wiki.entries[0] })
    expect(article.canonical).toBe(`${SITE_URL}${articlePath(wiki.entries[0])}`)
    expect(article.title).toBe(`${wiki.entries[0].article.title} | Collection Paradise`)
    expect(JSON.stringify(article.jsonLd)).toContain('"TechArticle"')
    expect(JSON.stringify(article.jsonLd)).toContain('"BreadcrumbList"')
    expect(JSON.stringify(pageMeta({ kind: 'home' }).jsonLd)).toContain('"SoftwareApplication"')
  })

  it('keeps unlisted and missing pages out of the index', () => {
    for (const route of [{ kind: 'homenew' }, { kind: 'bookclubs', indexable: false }, { kind: 'not-found', documentation: true }, { kind: 'support' }] as const) {
      const meta = pageMeta(route)
      expect(meta.robots).toMatch(/noindex/)
      expect(meta.canonical).toBeUndefined()
    }
    expect(pageMeta({ kind: 'homenew' }).robots).toBe('noindex, nofollow')
  })

  it('lists only indexable pages in the sitemap and points robots.txt at it', () => {
    const xml = sitemapXml([...routes, { kind: 'bookclubs', indexable: true }, { kind: 'homenew' }])
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1])
    expect(locs).toContain(`${SITE_URL}/`)
    expect(locs).toContain(`${SITE_URL}/docs`)
    expect(locs).toContain(`${SITE_URL}/demo`)
    expect(locs).toContain(`${SITE_URL}/book-clubs`)
    expect(sitemapXml([{ kind: 'bookclubs', indexable: false }])).not.toContain('<loc>')
    for (const entry of wiki.entries) expect(locs).toContain(`${SITE_URL}${articlePath(entry)}`)
    expect(locs.some(loc => /\.au\/(homenew|support)$/.test(loc))).toBe(false)
    expect(new Set(locs).size).toBe(locs.length)
    expect(robotsTxt()).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`)
  })

  it('escapes head markup and replaces managed tags in the live document', () => {
    const meta = { ...pageMeta({ kind: 'docs' }), title: 'A <b>"quoted"</b> title' }
    expect(headHtml(meta)).toContain('<title>A &lt;b&gt;&quot;quoted&quot;&lt;/b&gt; title</title>')
    applyHead(pageMeta({ kind: 'homenew' }))
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, nofollow')
    applyHead(pageMeta({ kind: 'article', entry: wiki.entries[1] }))
    expect(document.title).toBe(`${wiki.entries[1].article.title} | Collection Paradise`)
    expect(document.head.querySelectorAll('meta[name="robots"]')).toHaveLength(0)
    expect(document.head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1)
    expect(document.head.querySelectorAll('meta[name="description"]')).toHaveLength(1)
    expect(document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')!.href).toBe(`${SITE_URL}${articlePath(wiki.entries[1])}`)
    expect(document.head.querySelectorAll('script[type="application/ld+json"]')).toHaveLength(1)
  })
})

describe('documentation views', () => {
  const entry = wiki.entries.find(entry => entry.section.articles.length > 1)!
  const heading = headings(entry.article)[0]

  it('distinguishes the landing page, sections, articles and missing pages', () => {
    expect(docsView(wiki, '/')).toBeUndefined()
    expect(docsView(wiki, '/demo')).toBeUndefined()
    expect(docsView(wiki, '/docs')).toEqual({ kind: 'index' })
    expect(docsView(wiki, '/docs/')).toEqual({ kind: 'index' })
    expect(docsView(wiki, `/docs/${entry.section.slug}`)).toEqual({ kind: 'section', section: entry.section })
    expect(docsView(wiki, articlePath(entry))).toEqual({ kind: 'article', entry })
    expect(docsView(wiki, `/wiki/${entry.section.slug}/${entry.article.slug}`)).toEqual({ kind: 'article', entry })
    expect(docsView(wiki, '/docs/not-a-section')).toEqual({ kind: 'missing' })
    expect(docsView(wiki, `/docs/${entry.section.slug}/not-an-article-zzz`)).toEqual({ kind: 'missing' })
    expect(docsView(wiki, '/docs/a/b/c/d')).toEqual({ kind: 'missing' })
  })

  it('opens articles from legacy hash links and ignores unknown hashes', () => {
    expect(docsView(wiki, '/docs', `#${entry.article.slug}`)).toEqual({ kind: 'article', entry })
    if (heading) expect(docsView(wiki, `/docs/${entry.section.slug}`, `#${heading.anchor}`)).toEqual({ kind: 'article', entry })
    expect(docsView(wiki, '/docs', '#zzzz-not-anything')).toEqual({ kind: 'index' })
  })
})

describe('pre-rendering', () => {
  const template = `<!doctype html><html lang="en"><head><meta name="description" content="old" /><title>Old</title><script type="module" crossorigin src="/assets/index-abc.js"></script></head><body><noscript>JS</noscript><div id="app"></div></body></html>`
  const pages = prerenderSite(template, content, { base: '/', mediaBase: '' })
  const page = (file: string) => {
    const found = pages.find(page => page.file === file)
    expect(found, file).toBeDefined()
    return found!.html
  }

  it('writes one complete HTML file per public route', () => {
    const entry = wiki.entries[0]
    const html = page(`${articlePath(entry).slice(1)}/index.html`)
    expect(html).toContain(`<title>${entry.article.title} | Collection Paradise</title>`)
    expect(html).toContain(`<link rel="canonical" href="${SITE_URL}${articlePath(entry)}"`)
    expect(html).toContain(`data-prerendered="${articlePath(entry)}"`)
    expect(html).toMatch(new RegExp(`<h1[^>]*>${entry.article.title}</h1>`))
    expect(html).toContain('class="article-link"')
    expect(html).not.toContain('content="old"')
    expect(html).not.toContain('<noscript>')
    expect(html).toContain('src="/assets/index-abc.js"')
    for (const entry of wiki.entries) page(`${articlePath(entry).slice(1)}/index.html`)
    expect(page('index.html')).toContain('<body class="page-home page-home-main page-landing">')
    expect(page('index.html')).toContain('Know what to weed, move, promote and buy')
    expect(page('docs/index.html')).toMatch(/<h1[^>]*>Documentation<\/h1>/)
    expect(page('demo/index.html')).toContain('Request a demo')
    expect(page('homenew/index.html')).toContain('noindex, nofollow')
    expect(page('404.html')).toContain('<meta name="robots" content="noindex"')
    expect(page('404.html')).not.toContain('data-prerendered')
    expect(page('sitemap.xml')).toContain('<urlset')
    expect(page('robots.txt')).toContain('Sitemap:')
  })
})

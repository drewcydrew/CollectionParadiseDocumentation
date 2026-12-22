import './style.css'
import { Sun, Moon, PanelLeftClose, PanelLeftOpen } from 'lucide'
import { appPath, articlePath, decode, docsView, isBookClubsRoute, isDemoRoute, isHomeNewRoute, isHomeRoute, isSupportRoute, parseWiki, searchableText } from './wiki'
import { trackPageView } from './analytics'
import type { Entry, Wiki } from './wiki'
import { applyHead, pageMeta, sectionPath } from './seo'
import { renderHomePage } from './components/home'
import { renderArticle, renderDocsIndex, renderSectionPage, showState } from './components/wiki-reader'
import { renderSidebar } from './components/sidebar'
import { renderSupportPage } from './components/support'
import { demoAppFromSearch, renderDemoPage } from './components/demo'
import type { DemoChoice } from './components/demo'
import { renderBookClubsPage } from './components/book-clubs'
import { bookClubsNavEnabled, setHeaderNav, setPageClasses, shellHtml, supportEnabled } from './components/shell'
import { icon } from './components/ui'

const base = import.meta.env.BASE_URL
const isSupportPath = (pathname: string) => supportEnabled && isSupportRoute(pathname, base)
const mediaBase = import.meta.env.VITE_DOCS_MEDIA_BASE_URL ?? ''
const themeKey = 'collection-paradise-theme'
const collapseKey = 'collection-paradise-docs-sidebar-collapsed'
const mobile = matchMedia('(max-width: 768px)')
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const systemTheme = matchMedia('(prefers-color-scheme: dark)')

function getStored(key: string) {
  try { return localStorage.getItem(key) } catch { return null }
}

function store(key: string, value: string) {
  try { localStorage.setItem(key, value) } catch { return }
}

const samePath = (a: string, b: string) => (a.replace(/\/+$/, '') || '/') === (b.replace(/\/+$/, '') || '/')
const app = document.querySelector<HTMLDivElement>('#app')!
// Pages built by scripts/prerender.mjs already contain the shell and this URL's content. Keep that content on
// screen until the documentation has loaded, rather than flashing a loading state. Markup pre-rendered for a
// different URL (e.g. a host fallback to index.html) is replaced as soon as the route renders.
let prerenderPending = Boolean(app.dataset.prerendered) && samePath(app.dataset.prerendered!, location.pathname)
if (!app.querySelector('.site-header')) app.innerHTML = shellHtml(base)

const sidebar = document.querySelector<HTMLElement>('#sidebar')!
const navigation = document.querySelector<HTMLElement>('#navigation')!
const search = document.querySelector<HTMLInputElement>('#wiki-search')!
const searchClear = document.querySelector<HTMLButtonElement>('#search-clear')!
const searchStatus = document.querySelector<HTMLElement>('#search-status')!
const reader = document.querySelector<HTMLElement>('#reader')!
const main = document.querySelector<HTMLElement>('#main-content')!
const header = document.querySelector<HTMLElement>('.site-header')!
const themeToggle = document.querySelector<HTMLButtonElement>('#theme-toggle')!
const collapseToggle = document.querySelector<HTMLButtonElement>('#collapse-toggle')!
const menuToggle = document.querySelector<HTMLButtonElement>('#menu-toggle')!
const backdrop = document.querySelector<HTMLElement>('#backdrop')!
let disposeSupport: (() => void) | undefined
let disposeDemo: (() => void) | undefined
/** The app, or both, the mounted demo page has chosen, kept in step with its cards. */
let demoApp: DemoChoice | undefined
let disposeBookClubs: (() => void) | undefined
let disposeHome: (() => void) | undefined
let mountedHome: 'basic' | 'full' | undefined
let wikiError: string | undefined
let wiki: Wiki | undefined
let selected: Entry | undefined
let searchIndex = new Map<Entry, string>()
let drawerOpen = false
let returnFocus: HTMLElement | null = null
let anchorPending = false

function applyTheme(theme: string | null) {
  const dark = theme === 'dark' || (theme !== 'light' && systemTheme.matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  themeToggle.innerHTML = icon(dark ? Sun : Moon)
  themeToggle.title = dark ? 'Switch to light mode' : 'Switch to dark mode'
  themeToggle.setAttribute('aria-label', themeToggle.title)
  themeToggle.setAttribute('aria-pressed', String(dark))
}

function setCollapsed(collapsed: boolean) {
  document.documentElement.classList.toggle('sidebar-collapsed', collapsed)
  collapseToggle.innerHTML = icon(collapsed ? PanelLeftOpen : PanelLeftClose)
  collapseToggle.title = collapsed ? 'Expand navigation' : 'Collapse navigation'
  collapseToggle.setAttribute('aria-label', collapseToggle.title)
  collapseToggle.setAttribute('aria-expanded', String(!collapsed))
}

function setDrawer(open: boolean, restoreFocus = true) {
  if (open && !mobile.matches) return
  if (open) returnFocus = document.activeElement as HTMLElement
  drawerOpen = open
  sidebar.classList.toggle('is-open', open)
  backdrop.hidden = !open
  document.body.classList.toggle('drawer-open', open)
  header.inert = open
  main.inert = open
  document.querySelector<HTMLElement>('.skip-link')!.inert = open
  sidebar.inert = mobile.matches && !open
  menuToggle.setAttribute('aria-expanded', String(open))
  if (open) {
    sidebar.setAttribute('role', 'dialog')
    sidebar.setAttribute('aria-modal', 'true')
    sidebar.setAttribute('aria-labelledby', 'contents-title')
    search.focus()
  } else {
    sidebar.removeAttribute('role')
    sidebar.removeAttribute('aria-modal')
    sidebar.removeAttribute('aria-labelledby')
    if (restoreFocus) returnFocus?.focus()
  }
}

function scrollToAnchor() {
  if (!anchorPending) return
  const target = document.getElementById(decode(location.hash.slice(1)))
  if (target && reader.contains(target)) target.scrollIntoView({ block: 'start' })
}

function updateSidebar() {
  // Keep the pre-rendered article list until the documentation has loaded.
  if (!wiki && prerenderPending) return
  renderSidebar({
    container: navigation,
    statusEl: searchStatus,
    clearBtn: searchClear,
    wiki,
    searchIndex,
    query: search.value,
    selected,
    base,
  })
}

function syncRoute(focus = false) {
  const path = location.pathname
  const isHomeNew = isHomeNewRoute(path, base)
  const isHome = isHomeRoute(path, base) || isHomeNew
  const isSupport = isSupportPath(path)
  const isBookClubs = isBookClubsRoute(path, base)
  const isDemo = isDemoRoute(path, base)
  setPageClasses(document.body, { home: isHome, homeMain: isHome && !isHomeNew, support: isSupport, demo: isDemo, bookClubs: isBookClubs })
  const homeVariant = !isHome ? undefined : isHomeNew ? 'full' : 'basic'
  if (homeVariant !== mountedHome && disposeHome) {
    disposeHome()
    disposeHome = undefined
    mountedHome = undefined
  }
  if (!isSupport && disposeSupport) {
    disposeSupport()
    disposeSupport = undefined
  }
  if (!isBookClubs && disposeBookClubs) {
    disposeBookClubs()
    disposeBookClubs = undefined
  }
  if (!isDemo && disposeDemo) {
    disposeDemo()
    disposeDemo = undefined
  }
  if (isDemo || isBookClubs || isSupport) {
    // Form and feature pages do not depend on the documentation, so they replace any pre-rendered copy at once.
    const fromPrerender = prerenderPending
    prerenderPending = false
    selected = undefined
    anchorPending = false
    reader.removeAttribute('aria-busy')
    let mounted: boolean
    if (isDemo) {
      applyHead(pageMeta({ kind: 'demo' }, base))
      setHeaderNav(document, 'demo')
      // A link to the demo page for the other app opens it afresh, with that app chosen.
      const app = demoAppFromSearch(location.search)
      if (disposeDemo && app !== demoApp) {
        disposeDemo()
        disposeDemo = undefined
      }
      mounted = Boolean(disposeDemo)
      if (!disposeDemo) {
        demoApp = app
        disposeDemo = renderDemoPage(reader, { app, onAppChange: next => { demoApp = next } })
      }
    } else if (isBookClubs) {
      applyHead(pageMeta({ kind: 'bookclubs', indexable: bookClubsNavEnabled }, base))
      setHeaderNav(document, 'bookclubs')
      mounted = Boolean(disposeBookClubs)
      if (!disposeBookClubs) disposeBookClubs = renderBookClubsPage(reader)
    } else {
      applyHead(pageMeta({ kind: 'support' }, base))
      setHeaderNav(document, 'support')
      mounted = Boolean(disposeSupport)
      if (!disposeSupport) disposeSupport = renderSupportPage(reader)
    }
    updateSidebar()
    if (focus) document.getElementById('article-title')?.focus({ preventScroll: true })
    if ((!mounted && !fromPrerender) || focus) window.scrollTo({ top: 0, behavior: 'instant' })
    if (isDemo) trackPageView(appPath('demo', base), { group: 'demo' })
    else if (isBookClubs) trackPageView(appPath('book-clubs', base), { group: 'bookclubs' })
    else trackPageView(appPath('support', base), { group: 'support' })
    return
  }
  if (homeVariant) {
    const fromPrerender = prerenderPending
    prerenderPending = false
    selected = undefined
    anchorPending = false
    applyHead(pageMeta({ kind: isHomeNew ? 'homenew' : 'home' }, base))
    setHeaderNav(document, 'home')
    // Home does not depend on the documentation, so it stays mounted when that loads and its videos keep playing.
    const mounted = mountedHome === homeVariant
    if (!mounted) {
      disposeHome = renderHomePage(reader, { base, mediaBase, variant: homeVariant })
      mountedHome = homeVariant
      reader.removeAttribute('aria-busy')
    }
    if (focus) document.getElementById('article-title')?.focus({ preventScroll: true })
    if ((!mounted && !fromPrerender) || focus) window.scrollTo({ top: 0, behavior: 'instant' })
    trackPageView(appPath(isHomeNew ? 'homenew' : '', base), { group: isHomeNew ? 'homenew' : 'main' })
    return
  }

  setHeaderNav(document, 'docs')
  if (!wiki) {
    if (prerenderPending) return
    showState(reader, wikiError ? 'Unable to load documentation' : 'Loading documentation',
      wikiError ?? 'Fetching the Collection Paradise wiki.',
      { retry: Boolean(wikiError), onRetry: () => void loadWiki() })
    if (wikiError) {
      document.title = 'Unable to load documentation | Collection Paradise'
      trackPageView(path, { group: 'documentation' }, true)
    }
    return
  }
  const fromPrerender = prerenderPending
  prerenderPending = false
  anchorPending = Boolean(location.hash)
  const view = docsView(wiki, path, location.hash, base) ?? { kind: 'missing' as const }
  const inDocs = docsView(wiki, path, '', base) !== undefined
  let next: Entry | undefined
  let trackPath = path
  let isError = false
  if (!wiki.entries.length) {
    selected = undefined
    showState(reader, 'No documentation yet', 'There are no published articles in this collection.', { wiki, base })
    applyHead(pageMeta({ kind: 'docs' }, base))
    isError = true
  } else if (view.kind === 'article') {
    next = view.entry
    if (selected !== next) {
      selected = next
      renderArticle(reader, next, wiki, {
        base,
        mediaBase,
        reducedMotion,
        onMediaLoaded: scrollToAnchor,
      })
    }
    applyHead(pageMeta({ kind: 'article', entry: next }, base))
    trackPath = articlePath(next, base)
  } else {
    selected = undefined
    if (view.kind === 'index') {
      renderDocsIndex(reader, wiki, base)
      applyHead(pageMeta({ kind: 'docs' }, base))
      trackPath = appPath('docs', base)
    } else if (view.kind === 'section') {
      renderSectionPage(reader, view.section, wiki, base)
      applyHead(pageMeta({ kind: 'section', section: view.section }, base))
      trackPath = sectionPath(view.section, base)
    } else {
      showState(reader, inDocs ? 'Article not found' : 'Page not found',
        'This page may have moved, or the address may be incorrect.', { wiki, base })
      applyHead(pageMeta({ kind: 'not-found', documentation: inDocs }, base))
      isError = true
    }
  }
  updateSidebar()
  if (focus) document.getElementById('article-title')?.focus({ preventScroll: true })
  if (location.hash) requestAnimationFrame(scrollToAnchor)
  else if (!fromPrerender) window.scrollTo({ top: 0, behavior: 'instant' })
  trackPageView(trackPath, { group: 'documentation', entry: next }, isError)
}

async function loadWiki() {
  selected = undefined
  wiki = undefined
  wikiError = undefined
  syncRoute()
  updateSidebar()
  try {
    const response = await fetch(appPath('documentation-content.json', base), { cache: 'no-store' })
    if (!response.ok) throw new Error(`The content request returned HTTP ${response.status}.`)
    wiki = parseWiki(await response.json())
    searchIndex = new Map(wiki.entries.map(entry => [entry, searchableText(entry.article)]))
    syncRoute()
  } catch (error) {
    wikiError = error instanceof Error ? error.message : 'Please try again.'
    prerenderPending = false
    if (!isHomeRoute(location.pathname, base) && !isHomeNewRoute(location.pathname, base) && !isSupportPath(location.pathname) && !isDemoRoute(location.pathname, base) && !isBookClubsRoute(location.pathname, base)) {
      syncRoute()
      searchStatus.textContent = 'Documentation unavailable'
    }
  } finally {
    reader.removeAttribute('aria-busy')
  }
}

search.addEventListener('input', updateSidebar)
searchClear.addEventListener('click', () => {
  search.value = ''
  updateSidebar()
  search.focus()
})
themeToggle.addEventListener('click', () => {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'
  store(themeKey, theme)
  applyTheme(theme)
})
collapseToggle.addEventListener('click', () => {
  const collapsed = !document.documentElement.classList.contains('sidebar-collapsed')
  setCollapsed(collapsed)
  store(collapseKey, String(collapsed))
})
menuToggle.addEventListener('click', () => setDrawer(true))
document.querySelector('#menu-close')!.addEventListener('click', () => setDrawer(false))
backdrop.addEventListener('click', () => setDrawer(false))
mobile.addEventListener('change', () => setDrawer(false, false))
systemTheme.addEventListener('change', () => { if (!getStored(themeKey)) applyTheme(null) })
window.addEventListener('storage', event => {
  if (event.key === themeKey || event.key === null) applyTheme(getStored(themeKey))
  if (event.key === collapseKey || event.key === null) setCollapsed(getStored(collapseKey) === 'true')
})
document.addEventListener('keydown', event => {
  if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(event.key)) anchorPending = false
  if (!drawerOpen) return
  if (event.key === 'Escape') { event.preventDefault(); setDrawer(false) }
  if (event.key === 'Tab') {
    const focusable = Array.from(sidebar.querySelectorAll<HTMLElement>('a[href], button, input')).filter(node => !node.hidden && node.getClientRects().length)
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
  }
})
document.addEventListener('click', event => {
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.defaultPrevented) return
  const link = (event.target as Element).closest<HTMLAnchorElement>('a[href]')
  if (!link || link.target || link.hasAttribute('download')) return
  const url = new URL(link.href)
  const docs = appPath('docs', base)
  const wikiPath = appPath('wiki', base)
  const homePath = appPath('', base)
  const isDocLink = url.pathname === docs || url.pathname.startsWith(`${docs}/`)
  const isWikiLink = url.pathname === wikiPath || url.pathname.startsWith(`${wikiPath}/`)
  const isHomeLink = url.pathname === homePath || url.pathname === `${homePath}/`
  if (url.origin !== location.origin || !(isHomeLink || isDocLink || isWikiLink || isSupportPath(url.pathname) || isDemoRoute(url.pathname, base) || isBookClubsRoute(url.pathname, base) || isHomeNewRoute(url.pathname, base))) return
  event.preventDefault()
  if (url.href !== location.href) history.pushState(null, '', url)
  if (drawerOpen) setDrawer(false, false)
  syncRoute(true)
})
window.addEventListener('popstate', () => syncRoute())
window.addEventListener('hashchange', () => syncRoute())
window.addEventListener('wheel', () => { anchorPending = false }, { passive: true })
window.addEventListener('touchstart', () => { anchorPending = false }, { passive: true })
document.fonts.ready.then(scrollToAnchor)
applyTheme(document.documentElement.dataset.theme ?? null)
setCollapsed(getStored(collapseKey) === 'true')
setDrawer(false, false)
void loadWiki()

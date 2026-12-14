import './style.css'
import { Menu, X, Sun, Moon, PanelLeftClose, PanelLeftOpen, Search } from 'lucide'
import { appPath, articlePath, decode, isBookClubsRoute, isDemoRoute, isHomeNewRoute, isHomeRoute, isSupportRoute, parseWiki, resolveRoute, searchableText } from './wiki'
import { trackPageView } from './analytics'
import type { Entry, Wiki } from './wiki'
import { icon } from './components/ui'
import { renderHomePage } from './components/home'
import { renderArticle, showState } from './components/wiki-reader'
import { renderSidebar } from './components/sidebar'
import { renderSupportPage } from './components/support'
import { renderDemoPage } from './components/demo'
import { renderBookClubsPage } from './components/book-clubs'

const base = import.meta.env.BASE_URL
// Set to true to restore the Support page, its nav link and route.
const supportEnabled = false
// Set to true to show the Book clubs tab. While false, /book-clubs still works by direct link but is not
// listed in the header and asks search engines not to index it.
const bookClubsNavEnabled = false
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

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <a class="skip-link" href="#article-title">Skip to content</a>
  <header class="site-header">
    <div class="header-left">
      <button id="collapse-toggle" class="icon-button desktop-only" type="button" aria-controls="sidebar"></button>
      <a class="brand" href="${appPath('', base)}" aria-label="Collection Paradise home">
        <img class="brand-mark" src="${appPath('logonew.png', base)}" alt="" width="44" height="44" />
        <span class="brand-name">Collection Paradise<span class="brand-subtitle">Library Management</span></span>
      </a>
      <nav class="header-nav" aria-label="Main navigation">
        <a id="nav-home" class="header-nav-link" href="${appPath('', base)}">Home</a>
        <a id="nav-demo" class="header-nav-link" href="${appPath('demo', base)}"><span class="nav-label-long">Request a demo</span><span class="nav-label-short">Demo</span></a>
        <a id="nav-docs" class="header-nav-link" href="${appPath('docs', base)}"><span class="nav-label-long">Documentation</span><span class="nav-label-short">Docs</span></a>
        ${bookClubsNavEnabled ? `<a id="nav-bookclubs" class="header-nav-link" href="${appPath('book-clubs', base)}">Book clubs</a>` : ''}
        ${supportEnabled ? `<a id="nav-support" class="header-nav-link" href="${appPath('support', base)}">Support</a>` : ''}
      </nav>
    </div>
    <div class="header-actions">
      <button id="open-app" class="header-action-button" type="button">Open app</button>
      <button id="theme-toggle" class="icon-button" type="button"></button>
      <button id="menu-toggle" class="icon-button mobile-only" type="button" title="Open contents" aria-label="Open contents" aria-controls="sidebar" aria-expanded="false">${icon(Menu)}</button>
    </div>
  </header>
  <div class="wiki-layout">
    <aside id="sidebar" class="sidebar" aria-label="Documentation navigation">
      <div class="sidebar-heading"><h2 id="contents-title">Contents</h2><button id="menu-close" class="icon-button mobile-only" type="button" title="Close contents" aria-label="Close contents">${icon(X)}</button></div>
      <div class="search-field">${icon(Search)}<input id="wiki-search" type="search" placeholder="Search documentation" aria-label="Search documentation" maxlength="250"><button id="search-clear" type="button" class="icon-button" title="Clear search" aria-label="Clear search" hidden>${icon(X)}</button></div>
      <p id="search-status" class="search-status" role="status"></p>
      <nav id="navigation" aria-label="Articles"></nav>
      <div class="sidebar-footer">Collection Paradise<span>Library collection management</span></div>
    </aside>
    <main id="main-content"><div id="reader"></div><footer class="page-footer">Collection Paradise <span>Documentation</span></footer></main>
  </div>
  <div id="backdrop" class="backdrop" hidden></div>
`

const sidebar = document.querySelector<HTMLElement>('#sidebar')!
const navigation = document.querySelector<HTMLElement>('#navigation')!
const search = document.querySelector<HTMLInputElement>('#wiki-search')!
const searchClear = document.querySelector<HTMLButtonElement>('#search-clear')!
const searchStatus = document.querySelector<HTMLElement>('#search-status')!
const reader = document.querySelector<HTMLElement>('#reader')!
const main = document.querySelector<HTMLElement>('#main-content')!
const header = document.querySelector<HTMLElement>('.site-header')!
const themeToggle = document.querySelector<HTMLButtonElement>('#theme-toggle')!
const openAppButton = document.querySelector<HTMLButtonElement>('#open-app')!
const collapseToggle = document.querySelector<HTMLButtonElement>('#collapse-toggle')!
const menuToggle = document.querySelector<HTMLButtonElement>('#menu-toggle')!
const backdrop = document.querySelector<HTMLElement>('#backdrop')!
const navHome = document.querySelector<HTMLAnchorElement>('#nav-home')!
const navDocs = document.querySelector<HTMLAnchorElement>('#nav-docs')!
const navSupport = document.querySelector<HTMLAnchorElement>('#nav-support')
const navDemo = document.querySelector<HTMLAnchorElement>('#nav-demo')!
const navBookClubs = document.querySelector<HTMLAnchorElement>('#nav-bookclubs')
let disposeSupport: (() => void) | undefined
let disposeDemo: (() => void) | undefined
let disposeBookClubs: (() => void) | undefined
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

function updateHeaderNav(page: 'home' | 'docs' | 'support' | 'demo' | 'bookclubs') {
  for (const [name, link] of [['home', navHome], ['docs', navDocs], ['support', navSupport], ['demo', navDemo], ['bookclubs', navBookClubs]] as const) {
    if (!link) continue
    link.classList.toggle('active', name === page)
    if (name === page) link.setAttribute('aria-current', 'page')
    else link.removeAttribute('aria-current')
  }
}

function scrollToAnchor() {
  if (!anchorPending) return
  const target = document.getElementById(decode(location.hash.slice(1)))
  if (target && reader.contains(target)) target.scrollIntoView({ block: 'start' })
}

function updateSidebar() {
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
  const isHomeNew = isHomeNewRoute(location.pathname, base)
  const isHome = isHomeRoute(location.pathname, base) || isHomeNew
  const isSupport = isSupportPath(location.pathname)
  document.body.classList.toggle('page-home', isHome)
  document.body.classList.toggle('page-home-main', isHome && !isHomeNew)
  document.querySelector('meta[name="robots"][data-alt-home]')?.remove()
  const isBookClubs = isBookClubsRoute(location.pathname, base)
  if (isHomeNew || (isBookClubs && !bookClubsNavEnabled)) {
    const robots = document.createElement('meta')
    robots.name = 'robots'
    robots.content = 'noindex, nofollow'
    robots.dataset.altHome = 'true'
    document.head.append(robots)
  }
  const isDemo = isDemoRoute(location.pathname, base)
  document.body.classList.toggle('page-support', isSupport)
  document.body.classList.toggle('page-demo', isDemo)
  document.body.classList.toggle('page-bookclubs', isBookClubs)
  document.querySelector('.page-footer span')!.textContent = isSupport ? 'Support' : isDemo ? 'Request a demo' : isBookClubs ? 'Book clubs' : 'Documentation'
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
  if (isDemo) {
    selected = undefined
    anchorPending = false
    reader.removeAttribute('aria-busy')
    document.title = 'Request a demo | Collection Paradise'
    updateHeaderNav('demo')
    const mounted = Boolean(disposeDemo)
    if (!disposeDemo) disposeDemo = renderDemoPage(reader)
    updateSidebar()
    if (focus) document.getElementById('article-title')?.focus({ preventScroll: true })
    if (!mounted || focus) window.scrollTo({ top: 0, behavior: 'instant' })
    trackPageView(appPath('demo', base), { group: 'demo' })
    return
  }
  if (isBookClubs) {
    selected = undefined
    anchorPending = false
    reader.removeAttribute('aria-busy')
    document.title = 'Book clubs | Collection Paradise'
    updateHeaderNav('bookclubs')
    const mounted = Boolean(disposeBookClubs)
    if (!disposeBookClubs) disposeBookClubs = renderBookClubsPage(reader)
    updateSidebar()
    if (focus) document.getElementById('article-title')?.focus({ preventScroll: true })
    if (!mounted || focus) window.scrollTo({ top: 0, behavior: 'instant' })
    trackPageView(appPath('book-clubs', base), { group: 'bookclubs' })
    return
  }
  if (isSupport) {
    selected = undefined
    anchorPending = false
    reader.removeAttribute('aria-busy')
    document.title = 'Support | Collection Paradise'
    updateHeaderNav('support')
    const mounted = Boolean(disposeSupport)
    if (!disposeSupport) disposeSupport = renderSupportPage(reader)
    updateSidebar()
    if (focus) document.getElementById('article-title')?.focus({ preventScroll: true })
    if (!mounted || focus) window.scrollTo({ top: 0, behavior: 'instant' })
    trackPageView(appPath('support', base), { group: 'support' })
    return
  }
  if (isHome) {
    selected = undefined
    anchorPending = false
    document.title = 'Collection Paradise | Library Collection Management'
    updateHeaderNav('home')
    renderHomePage(reader, { base, mediaBase, variant: isHomeNew ? 'full' : 'basic' })
    if (focus) document.getElementById('article-title')?.focus({ preventScroll: true })
    window.scrollTo({ top: 0, behavior: 'instant' })
    trackPageView(appPath(isHomeNew ? 'homenew' : '', base), { group: isHomeNew ? 'homenew' : 'main' })
    return
  }

  updateHeaderNav('docs')
  if (!wiki) {
    showState(reader, wikiError ? 'Unable to load documentation' : 'Loading documentation',
      wikiError ?? 'Fetching the Collection Paradise wiki.',
      { retry: Boolean(wikiError), onRetry: () => void loadWiki() })
    if (wikiError) {
      document.title = 'Unable to load documentation | Collection Paradise'
      trackPageView(location.pathname, { group: 'documentation' }, true)
    }
    return
  }
  let next = resolveRoute(wiki, location.pathname, location.hash, base)

  // /docs is the documentation landing page.
  // If no specific article was requested, show the first article.
  const docsPath = appPath('docs', base)

  if (!next && (location.pathname === docsPath || location.pathname === `${docsPath}/`)) {
    next = wiki.entries[0]
  }
  anchorPending = Boolean(location.hash)
  if (!next) {
    selected = undefined
    showState(
      reader,
      wiki.entries.length ? 'Article not found' : 'No documentation yet',
      wiki.entries.length ? 'This article may have moved, or the address may be incorrect.' : 'There are no published articles in this collection.',
      { wiki, base }
    )
    document.title = `${wiki.entries.length ? 'Article not found' : 'Documentation'} | Collection Paradise`
  } else {
    if (selected !== next) {
      selected = next
      renderArticle(reader, next, wiki, {
        base,
        mediaBase,
        reducedMotion,
        onMediaLoaded: scrollToAnchor,
      })
    }
    document.title = `${next.article.title} | Collection Paradise`
  }
  updateSidebar()
  if (focus) document.getElementById('article-title')?.focus({ preventScroll: true })
  if (location.hash) requestAnimationFrame(scrollToAnchor)
  else window.scrollTo({ top: 0, behavior: 'instant' })
  trackPageView(next ? articlePath(next, base) : location.pathname, { group: 'documentation', entry: next }, !next)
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
openAppButton.addEventListener('click', () => {
  window.open('https://collectionparadise.app/', '_blank', 'noopener,noreferrer')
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

// Build-time page rendering. scripts/prerender.mjs loads this module through Vite inside a jsdom window,
// so the browser components below produce the same markup a visitor's browser would.
import { renderHomePage } from './components/home'
import { renderArticle, renderDocsIndex, renderSectionPage, showState } from './components/wiki-reader'
import { renderSidebar } from './components/sidebar'
import { renderDemoPage } from './components/demo'
import { renderBookClubsPage } from './components/book-clubs'
import { bookClubsNavEnabled, setHeaderNav, setPageClasses, shellHtml } from './components/shell'
import type { HeaderPage } from './components/shell'
import { headHtml, indexableRoutes, pageMeta, robotsTxt, sectionPath, sitemapXml } from './seo'
import type { PageRoute } from './seo'
import { appPath, articlePath, parseWiki, searchableText } from './wiki'
import type { Entry, Wiki } from './wiki'

export interface PrerenderedPage {
  /** Output file relative to dist/, e.g. docs/cultivation/cultivate-screen/index.html */
  file: string
  html: string
}

const staticMotion = { matches: false } as MediaQueryList

function routePath(route: PageRoute, base: string): string {
  switch (route.kind) {
    case 'home': return appPath('', base)
    case 'homenew': return appPath('homenew', base)
    case 'demo': return appPath('demo', base)
    case 'bookclubs': return appPath('book-clubs', base)
    case 'support': return appPath('support', base)
    case 'docs': return appPath('docs', base)
    case 'section': return sectionPath(route.section, base)
    case 'article': return articlePath(route.entry, base)
    case 'not-found': return appPath('404', base)
  }
}

function outputFile(route: PageRoute, base: string): string {
  if (route.kind === 'not-found') return '404.html'
  const path = routePath(route, base).slice(appPath('', base).length).replace(/\/+$/, '')
  return path ? `${path}/index.html` : 'index.html'
}

function renderPage(template: string, route: PageRoute, wiki: Wiki, base: string, mediaBase: string): PrerenderedPage {
  document.body.className = ''
  document.body.innerHTML = `<div id="app">${shellHtml(base)}</div>`
  const app = document.querySelector<HTMLElement>('#app')!
  const reader = document.querySelector<HTMLElement>('#reader')!
  let selected: Entry | undefined
  let nav: HeaderPage = 'docs'
  let dispose: (() => void) | undefined

  switch (route.kind) {
    case 'home':
    case 'homenew':
      nav = 'home'
      setPageClasses(document.body, { home: true, homeMain: route.kind === 'home' })
      dispose = renderHomePage(reader, { base, mediaBase, variant: route.kind === 'home' ? 'basic' : 'full' })
      break
    case 'demo':
      nav = 'demo'
      setPageClasses(document.body, { demo: true })
      dispose = renderDemoPage(reader)
      break
    case 'bookclubs':
      nav = 'bookclubs'
      setPageClasses(document.body, { bookClubs: true })
      dispose = renderBookClubsPage(reader)
      break
    case 'docs':
      renderDocsIndex(reader, wiki, base)
      break
    case 'section':
      renderSectionPage(reader, route.section, wiki, base)
      break
    case 'article':
      selected = route.entry
      renderArticle(reader, route.entry, wiki, { base, mediaBase, reducedMotion: staticMotion })
      break
    case 'not-found':
      showState(reader, 'Page not found', 'This page may have moved, or the address may be incorrect.', { wiki, base })
      break
    case 'support':
      throw new Error('The support page is not pre-rendered.')
  }
  setHeaderNav(document, nav)
  renderSidebar({
    container: document.querySelector<HTMLElement>('#navigation')!,
    statusEl: document.querySelector<HTMLElement>('#search-status')!,
    clearBtn: document.querySelector<HTMLButtonElement>('#search-clear')!,
    wiki,
    searchIndex: new Map(wiki.entries.map(entry => [entry, searchableText(entry.article)])),
    query: '',
    selected,
    base,
  })
  // Tells the browser app which URL this markup belongs to, so it can keep it on screen while loading.
  if (route.kind !== 'not-found') app.dataset.prerendered = routePath(route, base)
  const appHtml = app.outerHTML
  const bodyClass = document.body.className
  dispose?.()

  const meta = pageMeta(route, base)
  const html = template
    .replace(/<title>[\s\S]*?<\/title>\s*/, '')
    .replace(/<meta name="description"[^>]*>\s*/, '')
    .replace('</head>', `  ${headHtml(meta)}\n  </head>`)
    .replace(/<noscript>[\s\S]*?<\/noscript>\s*/, '')
    .replace('<body>', bodyClass ? `<body class="${bodyClass}">` : '<body>')
    .replace('<div id="app"></div>', appHtml)
  return { file: outputFile(route, base), html }
}

/** Renders every public page plus robots.txt and sitemap.xml. */
export function prerenderSite(template: string, content: unknown, options: { base: string; mediaBase: string; lastmod?: string }): PrerenderedPage[] {
  const { base, mediaBase, lastmod } = options
  if (!template.includes('<div id="app"></div>')) throw new Error('dist/index.html does not contain <div id="app"></div>.')
  const wiki = parseWiki(content)
  const routes: PageRoute[] = [
    ...indexableRoutes(wiki),
    { kind: 'homenew' },
    { kind: 'bookclubs', indexable: bookClubsNavEnabled },
    { kind: 'not-found', documentation: false },
  ]
  const pages = routes.map(route => renderPage(template, route, wiki, base, mediaBase))
  const files = new Set<string>()
  for (const page of pages) {
    if (files.has(page.file)) throw new Error(`Two pages would be written to ${page.file}.`)
    files.add(page.file)
  }
  pages.push(
    { file: 'robots.txt', html: robotsTxt(base) },
    { file: 'sitemap.xml', html: sitemapXml(routes, base, lastmod) },
  )
  return pages
}

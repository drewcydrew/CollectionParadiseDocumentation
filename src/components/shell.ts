import { Menu, X, Search } from 'lucide'
import { appPath } from '../wiki'
import { COMPANY_NAME } from '../seo'
import { icon } from './ui'

// Set to true to restore the Support page, its nav link and route.
export const supportEnabled = false
// Set to false to hide the Book clubs tab. /book-clubs then still works by direct link, but it is left out of the
// sitemap and asks search engines not to index it.
export const bookClubsNavEnabled = true
export const appUrl = 'https://collectionparadise.app/'
export const bookClubAppUrl = 'https://bookclubparadise.app/'
export const CONTACT_EMAIL = 'contact@collectionparadise.com.au'

export type HeaderPage = 'home' | 'docs' | 'support' | 'demo' | 'bookclubs'

/** Site header, documentation sidebar and footer. Shared by the browser app and the build-time pre-renderer. */
export function shellHtml(base: string, year = new Date().getFullYear()): string {
  return `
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
        ${bookClubsNavEnabled ? `<a id="nav-bookclubs" class="header-nav-link" href="${appPath('book-clubs', base)}"><span class="nav-label-long">Book clubs</span><span class="nav-label-short">Clubs</span></a>` : ''}
        ${supportEnabled ? `<a id="nav-support" class="header-nav-link" href="${appPath('support', base)}">Support</a>` : ''}
      </nav>
    </div>
    <div class="header-actions">
      <a id="open-app" class="header-action-button" href="${appUrl}" target="_blank" rel="noopener noreferrer">Open app</a>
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
    <main id="main-content"><div id="reader"></div>
      <footer class="page-footer">
        <div class="footer-about">
          <a class="footer-brand" href="${appPath('', base)}"><img class="footer-mark" src="${appPath('logonew.png', base)}" alt="" width="28" height="28" loading="lazy" />Collection Paradise</a>
          <p class="footer-tagline">Collection management for public libraries.</p>
        </div>
        <nav class="footer-links" aria-label="Footer">
          <a href="${appPath('docs', base)}">Documentation</a>
          <a href="${appPath('demo', base)}">Request a demo</a>
          ${bookClubsNavEnabled ? `<a href="${appPath('book-clubs', base)}">Book Club Paradise</a>` : ''}
        </nav>
        <div class="footer-meta">
          <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>
          <span class="footer-copy">&copy; ${year} ${COMPANY_NAME}</span>
        </div>
      </footer>
    </main>
  </div>
  <div id="backdrop" class="backdrop" hidden></div>
`
}

/** Marks the current section in the header navigation. */
export function setHeaderNav(root: ParentNode, page: HeaderPage): void {
  for (const name of ['home', 'docs', 'support', 'demo', 'bookclubs'] as const) {
    const link = root.querySelector<HTMLAnchorElement>(`#nav-${name}`)
    if (!link) continue
    link.classList.toggle('active', name === page)
    if (name === page) link.setAttribute('aria-current', 'page')
    else link.removeAttribute('aria-current')
  }
}

/** Body classes that switch the layout between home, form and documentation pages. */
export function setPageClasses(body: HTMLElement, page: { home?: boolean; homeMain?: boolean; support?: boolean; demo?: boolean; bookClubs?: boolean }): void {
  body.classList.toggle('page-home', Boolean(page.home))
  body.classList.toggle('page-home-main', Boolean(page.homeMain))
  // The look shared by the home page and Book Clubs.
  body.classList.toggle('page-landing', Boolean(page.homeMain || page.bookClubs))
  body.classList.toggle('page-support', Boolean(page.support))
  body.classList.toggle('page-demo', Boolean(page.demo))
  body.classList.toggle('page-bookclubs', Boolean(page.bookClubs))
}

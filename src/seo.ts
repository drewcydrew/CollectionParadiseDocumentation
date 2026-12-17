import { appPath, articlePath } from './wiki'
import type { Entry, Section, Wiki } from './wiki'

// Canonical origin. www.collectionparadise.com.au already redirects here.
export const SITE_URL = 'https://collectionparadise.com.au'
export const SITE_NAME = 'Collection Paradise'
export const COMPANY_NAME = 'Convivial Technologies'
const appUrl = 'https://collectionparadise.app/'
const socialImage = 'docs-images/crossplatformimageharvest.png'

export type PageRoute =
  | { kind: 'home' }
  | { kind: 'homenew' }
  | { kind: 'demo' }
  | { kind: 'bookclubs'; indexable: boolean }
  | { kind: 'support' }
  | { kind: 'docs' }
  | { kind: 'section'; section: Section }
  | { kind: 'article'; entry: Entry }
  | { kind: 'not-found'; documentation: boolean }

export interface PageMeta {
  title: string
  description: string
  /** Absolute canonical URL; omitted for pages that should not be indexed. */
  canonical?: string
  robots?: string
  type: 'website' | 'article'
  image: string
  jsonLd: Record<string, unknown>[]
}

const absolute = (path: string) => `${SITE_URL}${path}`

function clip(text: string, limit = 160): string {
  const value = text.replace(/\s+/g, ' ').trim()
  if (value.length <= limit) return value
  const cut = value.slice(0, limit - 1)
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), limit - 20)).replace(/[\s,;:.]+$/, '')}…`
}

function organization(base: string) {
  return {
    '@type': 'Organization',
    '@id': `${absolute(appPath('', base))}#organization`,
    name: COMPANY_NAME,
    url: absolute(appPath('', base)),
    logo: absolute(appPath('logonew.png', base)),
    brand: { '@type': 'Brand', name: SITE_NAME },
  }
}

function website(base: string) {
  return {
    '@type': 'WebSite',
    '@id': `${absolute(appPath('', base))}#website`,
    name: SITE_NAME,
    url: absolute(appPath('', base)),
    publisher: { '@id': `${absolute(appPath('', base))}#organization` },
  }
}

function breadcrumbs(items: { name: string; path: string }[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem', position: index + 1, name: item.name, item: absolute(item.path),
    })),
  }
}

function graph(...nodes: Record<string, unknown>[]): Record<string, unknown>[] {
  return [{ '@context': 'https://schema.org', '@graph': nodes }]
}

/** Path of a documentation section's overview page. */
export function sectionPath(section: Section, base = '/'): string {
  return appPath(`docs/${section.slug}`, base)
}

export function pageMeta(route: PageRoute, base = '/'): PageMeta {
  const image = absolute(appPath(socialImage, base))
  const page = (path: string, title: string, description: string, extra: Partial<PageMeta> = {}): PageMeta => ({
    title, description: clip(description), canonical: absolute(path), type: 'website', image,
    jsonLd: graph(organization(base), website(base)), ...extra,
  })
  const hidden = (title: string, description: string, robots = 'noindex'): PageMeta => ({
    title, description: clip(description), robots, type: 'website', image, jsonLd: [],
  })
  const docsCrumb = { name: 'Documentation', path: appPath('docs', base) }

  switch (route.kind) {
    case 'home':
      return page(appPath('', base), `${SITE_NAME} | Smarter Library Collection Management`,
        "Make confident weeding, transfer and buying decisions with your library's own circulation data. Designed by librarians, on web and mobile. Request a demo.",
        {
          jsonLd: graph(organization(base), website(base), {
            '@type': 'SoftwareApplication',
            name: SITE_NAME,
            url: appUrl,
            applicationCategory: 'BusinessApplication',
            operatingSystem: 'Web, iOS, Android',
            description: 'Collection management software that helps public libraries make evidence-based weeding, transfer, promotion and acquisition decisions.',
            publisher: { '@id': `${absolute(appPath('', base))}#organization` },
          }),
        })
    case 'docs':
      return page(appPath('docs', base), `Documentation | ${SITE_NAME}`,
        'Collection Paradise documentation: getting started, cultivation, harvesting, collection analysis, the data portal and worked examples.',
        { jsonLd: graph(organization(base), website(base), breadcrumbs([docsCrumb])) })
    case 'section': {
      const { section } = route
      const lead = `${section.title} guides for Collection Paradise: `
      const titles = section.articles.map(article => article.title)
      let shown = titles.length
      const describe = (count: number) => {
        const rest = titles.length - count
        return `${lead}${titles.slice(0, count).join(', ')}${rest ? `, and ${rest} more` : ''}.`
      }
      while (shown > 1 && describe(shown).length > 160) shown--
      return page(sectionPath(section, base), `${section.title} | ${SITE_NAME} Documentation`, describe(shown),
        { jsonLd: graph(organization(base), website(base), breadcrumbs([docsCrumb, { name: section.title, path: sectionPath(section, base) }])) })
    }
    case 'article': {
      const { entry } = route
      const path = articlePath(entry, base)
      const description = entry.article.summary || `${entry.article.title}: ${entry.section.title} documentation for Collection Paradise.`
      return page(path, `${entry.article.title} | ${SITE_NAME}`, description, {
        type: 'article',
        jsonLd: graph(organization(base), website(base), {
          '@type': 'TechArticle',
          headline: entry.article.title,
          description: clip(description),
          url: absolute(path),
          articleSection: entry.section.title,
          keywords: entry.article.keywords.join(', ') || undefined,
          isPartOf: { '@id': `${absolute(appPath('', base))}#website` },
          publisher: { '@id': `${absolute(appPath('', base))}#organization` },
          inLanguage: 'en-AU',
        }, breadcrumbs([docsCrumb, { name: entry.section.title, path: sectionPath(entry.section, base) }, { name: entry.article.title, path }])),
      })
    }
    case 'demo':
      return page(appPath('demo', base), `Request a demo | ${SITE_NAME}`,
        'Request a demo of Collection Paradise, collection management software for public libraries. Tell us about your library and we will arrange a walkthrough.')
    case 'bookclubs':
      return route.indexable
        ? page(appPath('book-clubs', base), `Book clubs | ${SITE_NAME}`, 'Book Club Paradise is a free app for library book clubs from the makers of Collection Paradise: member preferences, meeting schedules and kit calendars.')
        : hidden(`Book clubs | ${SITE_NAME}`, 'Run library book-club kits without the spreadsheets.', 'noindex, nofollow')
    case 'homenew':
      return hidden(`${SITE_NAME} | Library Collection Management`, 'Collection management for public libraries.', 'noindex, nofollow')
    case 'support':
      return hidden(`Support | ${SITE_NAME}`, 'Contact Collection Paradise support.')
    case 'not-found':
      return hidden(route.documentation ? `Article not found | ${SITE_NAME}` : `Page not found | ${SITE_NAME}`,
        'This page may have moved, or the address may be incorrect.')
  }
}

const escapeHtml = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const jsonScript = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c')

/** Name/property → content pairs for every managed meta tag. */
function metaTags(meta: PageMeta): [string, string, string | undefined][] {
  return [
    ['name', 'description', meta.description],
    ['name', 'robots', meta.robots],
    ['property', 'og:site_name', SITE_NAME],
    ['property', 'og:type', meta.type],
    ['property', 'og:title', meta.title],
    ['property', 'og:description', meta.description],
    ['property', 'og:url', meta.canonical],
    ['property', 'og:image', meta.image],
    ['property', 'og:locale', 'en_AU'],
    ['name', 'twitter:card', 'summary_large_image'],
    ['name', 'twitter:title', meta.title],
    ['name', 'twitter:description', meta.description],
    ['name', 'twitter:image', meta.image],
  ]
}

/** Static head markup for pre-rendered pages. */
export function headHtml(meta: PageMeta): string {
  const lines = [`<title>${escapeHtml(meta.title)}</title>`]
  for (const [attr, key, content] of metaTags(meta)) {
    if (content) lines.push(`<meta ${attr}="${key}" content="${escapeHtml(content)}" data-seo />`)
  }
  if (meta.canonical) lines.push(`<link rel="canonical" href="${escapeHtml(meta.canonical)}" data-seo />`)
  if (meta.jsonLd.length) lines.push(`<script type="application/ld+json" data-seo>${jsonScript(meta.jsonLd.length === 1 ? meta.jsonLd[0] : meta.jsonLd)}</script>`)
  return lines.join('\n    ')
}

/** Replaces the managed head tags in the live document after a client-side navigation. */
export function applyHead(meta: PageMeta, doc: Document = document): void {
  doc.title = meta.title
  doc.head.querySelectorAll('[data-seo], meta[name="description"], meta[name="robots"], link[rel="canonical"]').forEach(node => node.remove())
  for (const [attr, key, content] of metaTags(meta)) {
    if (!content) continue
    const tag = doc.createElement('meta')
    tag.setAttribute(attr, key)
    tag.content = content
    tag.dataset.seo = ''
    doc.head.append(tag)
  }
  if (meta.canonical) {
    const link = doc.createElement('link')
    link.rel = 'canonical'
    link.href = meta.canonical
    link.dataset.seo = ''
    doc.head.append(link)
  }
  if (meta.jsonLd.length) {
    const script = doc.createElement('script')
    script.type = 'application/ld+json'
    script.dataset.seo = ''
    script.textContent = jsonScript(meta.jsonLd.length === 1 ? meta.jsonLd[0] : meta.jsonLd)
    doc.head.append(script)
  }
}

/** Indexable routes, in sitemap order. */
export function indexableRoutes(wiki: Wiki): PageRoute[] {
  return [
    { kind: 'home' },
    { kind: 'demo' },
    { kind: 'docs' },
    ...wiki.sections.filter(section => section.articles.length).map(section => ({ kind: 'section', section }) as PageRoute),
    ...wiki.entries.map(entry => ({ kind: 'article', entry }) as PageRoute),
  ]
}

export function sitemapXml(routes: PageRoute[], base = '/', lastmod?: string): string {
  const urls = routes.map(route => pageMeta(route, base).canonical).filter((url): url is string => Boolean(url))
  const entries = urls.map(url => `  <url><loc>${escapeHtml(url)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}</url>`)
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`
}

export function robotsTxt(base = '/'): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${absolute(appPath('sitemap.xml', base))}\n`
}

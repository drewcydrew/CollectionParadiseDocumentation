import DOMPurify from 'dompurify'

export interface Block {
  type: 'paragraph' | 'heading' | 'list' | 'ordered-list' | 'quote' | 'image' | 'video'
  text?: string
  level?: number
  items?: string[]
  src?: string
  alt?: string
  caption?: string
  layout?: string
  align?: string
  width?: string
  poster?: string
  autoplay?: boolean
  muted?: boolean
  loop?: boolean
  playsinline?: boolean
  controls?: boolean
  preload?: string
}

export interface Article {
  id: string
  slug: string
  title: string
  summary?: string
  keywords: string[]
  content: Block[]
}

export interface Section {
  id: string
  slug: string
  title: string
  articles: Article[]
}

export interface Entry { section: Section; article: Article }
export interface Wiki { sections: Section[]; entries: Entry[] }

export function slugify(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Expected a content object.')
  return value as Record<string, unknown>
}

function requiredText(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) throw new Error('Each section and article needs an ID and title.')
  return value
}

function array(value: unknown): unknown[] {
  if (!Array.isArray(value)) throw new Error('Expected sections, articles or content to be an array.')
  return value
}

function validateBlock(value: unknown): Block {
  const block = record(value)
  const types = ['paragraph', 'heading', 'list', 'ordered-list', 'quote', 'image', 'video']
  if (!types.includes(String(block.type))) throw new Error(`Unsupported content block: ${String(block.type)}`)
  for (const key of ['text', 'src', 'alt', 'caption', 'layout', 'align', 'width', 'poster', 'preload']) {
    if (block[key] !== undefined && typeof block[key] !== 'string') throw new Error(`Invalid block ${key}.`)
  }
  for (const key of ['autoplay', 'muted', 'loop', 'playsinline', 'controls']) {
    if (block[key] !== undefined && typeof block[key] !== 'boolean') throw new Error(`Invalid video ${key}.`)
  }
  if (block.type === 'list' || block.type === 'ordered-list') {
    if (!array(block.items).every(item => typeof item === 'string')) throw new Error('List items must be text.')
  } else if (block.type === 'image' || block.type === 'video') {
    requiredText(block.src)
  } else if (typeof block.text !== 'string') throw new Error('Text blocks require text.')
  if (block.level !== undefined && (!Number.isInteger(block.level) || Number(block.level) < 2 || Number(block.level) > 6)) {
    throw new Error('Article heading levels must be between 2 and 6.')
  }
  return block as unknown as Block
}

function unique(values: string[]) {
  if (values.some(value => !value) || new Set(values).size !== values.length) {
    throw new Error('Section and article IDs and slugs must be nonempty and unique within their parent.')
  }
}

export function parseWiki(value: unknown): Wiki {
  const sections = array(record(value).sections).map(value => {
    const raw = record(value)
    const id = requiredText(raw.id)
    const title = requiredText(raw.title)
    const section: Section = { id, title, slug: slugify(requiredText(raw.slug ?? id)), articles: [] }
    section.articles = array(raw.articles).map(value => {
      const article = record(value)
      const id = requiredText(article.id)
      const keywords = article.keywords ?? []
      if (!Array.isArray(keywords) || !keywords.every(word => typeof word === 'string')) throw new Error('Keywords must be an array of text.')
      if (article.summary !== undefined && typeof article.summary !== 'string') throw new Error('Article summaries must be text.')
      return {
        id, slug: slugify(requiredText(article.slug ?? id)), title: requiredText(article.title),
        summary: article.summary as string | undefined, keywords,
        content: array(article.content ?? []).map(validateBlock),
      }
    })
    unique(section.articles.map(article => article.id))
    unique(section.articles.map(article => article.slug))
    return section
  })
  unique(sections.map(section => section.id))
  unique(sections.map(section => section.slug))
  return { sections, entries: sections.flatMap(section => section.articles.map(article => ({ section, article }))) }
}

export function richText(text: string): string {
  return DOMPurify.sanitize(text, {
    ALLOWED_TAGS: ['a', 'strong', 'em', 'b', 'i', 'code', 'br', 'sup', 'sub'],
    ALLOWED_ATTR: ['href', 'title', 'download'], ALLOW_DATA_ATTR: false,
  })
}

export function plainText(text: string): string {
  const element = document.createElement('div')
  element.innerHTML = richText(text)
  return (element.textContent ?? '').replace(/\s+/g, ' ').trim()
}

export function headings(article: Article) {
  const used = new Set<string>()
  return article.content.flatMap((block, index) => {
    if (block.type !== 'heading') return []
    const level = block.level ?? 2
    const text = plainText(block.text ?? '')
    const base = slugify(text) || 'section-heading'
    let anchor = base
    let suffix = 2
    while (used.has(anchor)) anchor = `${base}-${suffix++}`
    used.add(anchor)
    return [{ index, text, anchor, level }]
  })
}

export function appPath(path: string, base = '/'): string {
  return `${base.replace(/\/$/, '')}/${path.replace(/^\/+/, '')}`
}

export function articlePath(entry: Entry, base = '/'): string {
  return appPath(`docs/${entry.section.slug}/${entry.article.slug}`, base)
}

export function decode(value: string): string {
  try { return decodeURIComponent(value) } catch { return '' }
}

export function isHomeRoute(pathname: string, base = '/'): boolean {
  const prefix = appPath('', base)
  if (!pathname.startsWith(prefix)) return false
  const rawParts = pathname.slice(prefix.length).replace(/\/+$/, '').split('/').filter(Boolean)
  return rawParts.length === 0
}

export function isHomeNewRoute(pathname: string, base = '/'): boolean {
  const path = appPath('homenew', base)
  return pathname === path || pathname === `${path}/`
}

export function isSupportRoute(pathname: string, base = '/'): boolean {
  const path = appPath('support', base)
  return pathname === path || pathname === `${path}/`
}

export function isDemoRoute(pathname: string, base = '/'): boolean {
  const path = appPath('demo', base)
  return pathname === path || pathname === `${path}/`
}

export function isBookClubsRoute(pathname: string, base = '/'): boolean {
  const path = appPath('book-clubs', base)
  return pathname === path || pathname === `${path}/`
}

function aliases(value: { slug: string; id: string; title: string }, requested: string) {
  const req = slugify(requested)
  if (!req) return false
  return [value.slug, value.id, value.title].some(candidate => {
    const cand = slugify(candidate)
    return cand === req || cand.endsWith(`-${req}`) || cand.startsWith(`${req}-`) || cand.includes(`-${req}-`)
  })
}

export function resolveRoute(wiki: Wiki, pathname: string, hash = '', base = '/'): Entry | undefined {
  const prefix = appPath('', base)
  if (!pathname.startsWith(prefix)) return undefined
  const rawParts = pathname.slice(prefix.length).replace(/\/+$/, '').split('/').filter(Boolean)
  const parts = rawParts.map(decode)
  if (parts.length === 0 || parts.some(part => !part) || parts.length > 3 || (parts[0] !== 'docs' && parts[0] !== 'wiki')) return undefined
  const section = parts[1] ? wiki.sections.find(section => section.slug === parts[1]) ?? wiki.sections.find(section => aliases(section, parts[1])) : undefined
  // An unknown section with an article still resolves below, so links into a removed section keep working.
  if (parts[1] && !section && !parts[2]) return undefined
  const candidates = section ? wiki.entries.filter(entry => entry.section === section) : wiki.entries
  // The last lookup keeps old links working when an article moves to another section.
  if (parts[2]) return candidates.find(entry => entry.article.slug === parts[2]) ?? candidates.find(entry => aliases(entry.article, parts[2]))
    ?? wiki.entries.find(entry => entry.article.slug === parts[2])
  return matchAnchor(candidates, hash) ?? candidates[0]
}

function matchAnchor(candidates: Entry[], hash: string): Entry | undefined {
  const anchor = slugify(decode(hash.replace(/^#/, '')))
  if (!anchor) return undefined
  return candidates.find(entry => aliases(entry.article, anchor) || headings(entry.article).some(heading => heading.anchor === anchor))
}

export type DocsView =
  | { kind: 'index' }
  | { kind: 'section'; section: Section }
  | { kind: 'article'; entry: Entry }
  | { kind: 'missing' }

/**
 * Decides what a documentation URL shows: the landing page (/docs), a section overview (/docs/<section>),
 * an article, or not found. Legacy /docs#<article-or-heading> and /docs/<section>#<heading> links still
 * open the matching article. Returns undefined for paths outside /docs and /wiki.
 */
export function docsView(wiki: Wiki, pathname: string, hash = '', base = '/'): DocsView | undefined {
  const prefix = appPath('', base)
  if (!pathname.startsWith(prefix)) return undefined
  const parts = pathname.slice(prefix.length).replace(/\/+$/, '').split('/').filter(Boolean).map(decode)
  if (parts[0] !== 'docs' && parts[0] !== 'wiki') return undefined
  if (parts.some(part => !part) || parts.length > 3) return { kind: 'missing' }
  if (parts.length === 1) {
    const entry = matchAnchor(wiki.entries, hash)
    return entry ? { kind: 'article', entry } : { kind: 'index' }
  }
  const section = wiki.sections.find(section => section.slug === parts[1]) ?? wiki.sections.find(section => aliases(section, parts[1]))
  if (parts.length === 2 && section) {
    const entry = matchAnchor(wiki.entries.filter(entry => entry.section === section), hash)
    return entry ? { kind: 'article', entry } : { kind: 'section', section }
  }
  const entry = resolveRoute(wiki, pathname, hash, base)
  return entry ? { kind: 'article', entry } : { kind: 'missing' }
}

export function adjacentEntry(wiki: Wiki, entry: Entry, direction: number): Entry | undefined {
  return wiki.entries[wiki.entries.indexOf(entry) + direction]
}

export function searchableText(article: Article): string {
  return plainText([article.title, article.summary, ...article.keywords,
    ...article.content.flatMap(block => [block.text, ...(block.items ?? []), block.alt, block.caption]),
  ].filter(Boolean).join(' '))
}

export function searchSnippet(text: string, query: string): string {
  const normalized = query.trim().toLowerCase()
  const position = text.toLowerCase().indexOf(normalized)
  if (!normalized || position < 0) return ''
  const start = Math.max(0, position - 45)
  const end = Math.min(text.length, position + normalized.length + 65)
  return `${start ? '... ' : ''}${text.slice(start, end).trim()}${end < text.length ? ' ...' : ''}`
}

export function mediaUrl(source: string, base = '/', mediaBase = ''): string {
  const value = source.trim()
  if (/^https?:\/\//i.test(value)) {
    try { return new URL(value).href } catch { return '' }
  }
  if (/^data:(image\/(png|jpeg|gif|webp)|video\/(mp4|webm));base64,[a-z0-9+/=\s]+$/i.test(value)) return value
  if (!value || /^[a-z][a-z0-9+.-]*:/i.test(value) || value.startsWith('//') || value.includes('\\')) return ''
  const path = value.replace(/^(\.\/|\/)/, '')
  if (path.split('/').some(part => decode(part) === '..')) return ''
  if (path.startsWith('docs-images/') && mediaBase) {
    const target = `${mediaBase.replace(/\/$/, '')}/${path.slice('docs-images/'.length)}`
    return mediaUrl(target, base)
  }
  return appPath(path, base)
}

export function embedVideoUrl(source: string): string | undefined {
  const value = source.trim()
  if (!value) return undefined
  try {
    const url = new URL(value)
    const host = url.hostname.replace(/^www\./, '').toLowerCase()

    if (host === 'vimeo.com') {
      const segments = url.pathname.split('/').filter(Boolean)
      const id = segments.find((segment, index) => index === 0 && /^\d+$/.test(segment))
        ?? segments.find((segment, index) => index === 1 && /^\d+$/.test(segment))
      const hash = url.searchParams.get('h') ?? segments.find((segment, index) => index > 0 && /^[-\w]+$/.test(segment))
      const base = id ? `https://player.vimeo.com/video/${id}` : undefined
      if (!base) return undefined
      if (hash) return `${base}?h=${encodeURIComponent(hash)}`
      return base
    }

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtu.be') {
      if (host === 'youtu.be') {
        const id = url.pathname.split('/').filter(Boolean)[0]
        if (id) return `https://www.youtube.com/embed/${id}`
        return undefined
      }

      const id = url.searchParams.get('v')
      if (id) return `https://www.youtube.com/embed/${id}`
      return undefined
    }
  } catch {
    return undefined
  }

  return undefined
}

export function mediaWidth(value = ''): string {
  return /^(?:\d+(?:\.\d+)?)(?:%|px|rem)$/.test(value) && parseFloat(value) > 0 ? value : '100%'
}
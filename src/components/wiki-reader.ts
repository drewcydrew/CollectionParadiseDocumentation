import { ArrowLeft, ArrowRight, ImageOff, Link } from 'lucide'
import { adjacentEntry, articlePath, embedVideoUrl, headings, mediaUrl, mediaWidth } from '../wiki'
import type { Block, Entry, Wiki } from '../wiki'
import { element, formatted, icon } from './ui'

export interface WikiReaderOptions {
  base: string
  mediaBase: string
  reducedMotion: MediaQueryList
  onMediaLoaded?: () => void
}

export function renderMedia(
  block: Block,
  options: WikiReaderOptions
): HTMLElement {
  const { base, mediaBase, reducedMotion, onMediaLoaded } = options
  const figure = element('figure', 'wiki-figure')
  const aside = block.layout === 'aside'
  const align = ['left', 'right', 'center'].includes(block.align ?? '') ? block.align! : 'center'
  figure.classList.add(aside ? 'figure-aside' : 'figure-inline', `align-${align}`)
  figure.style.setProperty('--media-width', mediaWidth(block.width ?? (aside ? '42%' : '100%')))
  const source = mediaUrl(block.src ?? '', base, mediaBase)
  const label = block.alt || (block.type === 'video' ? 'Documentation video' : 'Documentation image')
  const fallback = () => {
    const notice = element('div', 'media-unavailable')
    notice.innerHTML = icon(ImageOff)
    notice.append(element('span', '', label), element('small', '', 'Media unavailable'))
    figure.querySelector('img, video, iframe')?.remove()
    figure.prepend(notice)
    onMediaLoaded?.()
  }
  if (source) {
    if (block.type === 'video') {
      const embedSrc = embedVideoUrl(source)
      if (embedSrc) {
        const iframe = element('iframe')
        iframe.setAttribute('title', label)
        iframe.setAttribute('loading', 'lazy')
        iframe.setAttribute('allow', 'autoplay; fullscreen; picture-in-picture; clipboard-write')
        iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin')
        iframe.setAttribute('allowfullscreen', 'true')
        iframe.setAttribute('src', embedSrc)
        iframe.style.width = '100%'
        iframe.style.aspectRatio = '16 / 9'
        iframe.style.border = '0'
        iframe.style.borderRadius = '4px'
        iframe.addEventListener('load', () => onMediaLoaded?.(), { once: true })
        figure.append(iframe)
      } else {
        const video = element('video')
        video.setAttribute('aria-label', label)
        video.controls = true
        video.autoplay = block.autoplay !== false && !reducedMotion.matches
        video.muted = block.muted !== false
        video.loop = block.loop !== false
        video.playsInline = block.playsinline !== false
        video.preload = block.preload === 'none' || block.preload === 'auto' ? block.preload : 'metadata'
        const poster = mediaUrl(block.poster ?? '', base, mediaBase)
        if (poster) video.poster = poster
        video.addEventListener('error', fallback, { once: true })
        video.addEventListener('loadedmetadata', () => onMediaLoaded?.(), { once: true })
        video.src = source
        figure.append(video)
      }
    } else {
      const image = element('img')
      image.alt = label
      image.decoding = 'async'
      image.addEventListener('error', fallback, { once: true })
      image.addEventListener('load', () => onMediaLoaded?.(), { once: true })
      image.src = source
      figure.append(image)
    }
  } else fallback()
  if (block.caption) figure.append(formatted('figcaption', block.caption, '', base))
  return figure
}

export function showState(
  container: HTMLElement,
  title: string,
  detail: string,
  options: { retry?: boolean; onRetry?: () => void; wiki?: Wiki; base?: string } = {}
): void {
  const { retry = false, onRetry, wiki, base = '/' } = options
  container.replaceChildren()
  const state = element('section', 'reader-state')
  const heading = element('h1', '', title)
  heading.id = 'article-title'
  heading.tabIndex = -1
  state.append(heading, element('p', '', detail))
  if (retry && onRetry) {
    const button = element('button', 'action-button', 'Retry loading')
    button.type = 'button'
    button.addEventListener('click', onRetry)
    state.append(button)
  } else if (wiki?.entries.length) {
    const link = element('a', 'text-link', 'Return to documentation')
    link.href = articlePath(wiki.entries[0], base)
    state.append(link)
  }
  container.append(state)
}

export function renderArticle(
  container: HTMLElement,
  entry: Entry,
  wiki: Wiki,
  options: WikiReaderOptions
): void {
  const { base } = options
  container.replaceChildren()
  const article = element('article', 'article')
  const articleHeader = element('header', 'article-header')
  articleHeader.append(element('div', 'breadcrumb', `Documentation / ${entry.section.title}`))
  const heading = element('h1', '', entry.article.title)
  heading.id = 'article-title'
  heading.tabIndex = -1
  articleHeader.append(heading)
  if (entry.article.summary) articleHeader.append(element('p', 'article-summary', entry.article.summary))
  const articleHeadings = headings(entry.article)
  const content = element('div', 'article-body')
  entry.article.content.forEach((block, index) => {
    if (block.type === 'image' || block.type === 'video') {
      content.append(renderMedia(block, options))
    } else if (block.type === 'heading') {
      const level = block.level ?? 2
      const title = formatted(`h${Math.min(level, 6)}` as 'h2', block.text ?? '', '', base)
      const anchor = articleHeadings.find(heading => heading.index === index)!
      title.id = anchor.anchor
      const link = element('a', 'heading-anchor')
      link.href = `${articlePath(entry, base)}#${anchor.anchor}`
      link.setAttribute('aria-label', `Link to ${anchor.text}`)
      link.title = `Link to ${anchor.text}`
      link.innerHTML = icon(Link)
      title.append(link)
      content.append(title)
    } else if (block.type === 'list' || block.type === 'ordered-list') {
      const list = element(block.type === 'list' ? 'ul' : 'ol')
      for (const item of block.items ?? []) list.append(formatted('li', item, '', base))
      content.append(list)
    } else {
      content.append(formatted(block.type === 'quote' ? 'blockquote' : 'p', block.text ?? '', '', base))
    }
  })
  const pagination = element('nav', 'article-pagination')
  pagination.setAttribute('aria-label', 'Previous and next articles')
  for (const direction of [-1, 1]) {
    const target = adjacentEntry(wiki, entry, direction)
    const link = element(target ? 'a' : 'span', `page-link ${direction === 1 ? 'page-next' : 'page-previous'}`)
    if (target && link instanceof HTMLAnchorElement) link.href = articlePath(target, base)
    else link.setAttribute('aria-disabled', 'true')
    const label = element('span', 'page-direction', direction === 1 ? 'Next' : 'Previous')
    label.insertAdjacentHTML(direction === 1 ? 'beforeend' : 'afterbegin', icon(direction === 1 ? ArrowRight : ArrowLeft))
    link.append(label, element('span', 'page-title', target?.article.title ?? (direction === 1 ? 'End of documentation' : 'Start of documentation')))
    pagination.append(link)
  }
  article.append(articleHeader, content, pagination)
  container.append(article)
  const navigationHeadings = articleHeadings.filter(heading => heading.level <= 3)
  if (navigationHeadings.length) {
    const toc = element('nav', 'on-this-page')
    toc.setAttribute('aria-label', 'On this page')
    toc.append(element('h2', '', 'On this page'))
    for (const heading of navigationHeadings) {
      const link = element('a', '', heading.text)
      link.href = `${articlePath(entry, base)}#${heading.anchor}`
      toc.append(link)
    }
    container.append(toc)
  }
}

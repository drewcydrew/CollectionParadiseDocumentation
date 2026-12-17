import { Play } from 'lucide'
import { prefersReducedMotion } from './loop-video'
import type { LoopOptions } from './loop-video'
import { element, icon } from './ui'
import { clock, videoDialog } from './video-dialog'

// The layout shared by the home page and its sister page, Book Clubs: hero, a short introduction with links to each
// section, one full-width section per chapter of the video, and a closing call to action. The video itself opens in a
// pop-up (video-dialog.ts) from the hero and from each section, so watching it never moves the page.
//
// tone 'brand' is Collection Paradise: the full gradient hero and closing banner. tone 'light' is for the smaller,
// free sister app: a pale hero and a closing panel that points back to Collection Paradise.

export type LandingChapter = {
  name: string
  /** Where the chapter's title card appears in the video, in seconds. */
  start: number
  title: string
  description: string
}

export type LandingAction = { title: string; text: string; actions: HTMLElement[] }

export interface LandingOptions<Chapter extends LandingChapter> {
  className?: string
  tone?: 'brand' | 'light'
  /** The Vimeo player URL (including its h= key), the iframe's title, the pop-up's heading and the video's length. */
  video: { src: string; title: string; heading: string; length: number }
  /** watch opens the video from the start. */
  hero: (watch: (opener?: HTMLElement | null) => void, length: string) => HTMLElement
  intro: { title: string; lead: string }
  chapters: Chapter[]
  /** An optional link beside "Watch this part". */
  chapterLink?: (chapter: Chapter) => HTMLAnchorElement
  /** The chapter's picture or loop, usually inside deviceFrame(). */
  chapterMedia: (chapter: Chapter, options: LoopOptions) => HTMLElement
  closing: LandingAction & {
    /** A second panel beside the closing one: Book Clubs uses it to introduce Collection Paradise. */
    partner?: LandingAction & { eyebrow: string }
    notes?: string[]
  }
}

/** A tablet, a phone, or the web app in a browser window. */
export function deviceFrame(device: 'tablet' | 'phone' | 'desk', media: HTMLElement): HTMLElement {
  const frame = element('div', `hm-device is-${device}`)
  if (device === 'desk') {
    const bar = element('div', 'hm-device-bar')
    bar.setAttribute('aria-hidden', 'true')
    bar.append(element('span'), element('span'), element('span'))
    frame.append(bar)
  }
  frame.append(media)
  return frame
}

export function sectionId(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

function closingPanel({ title, text, actions }: LandingAction, className: string, eyebrow?: string): HTMLElement {
  const panel = element('div', className)
  if (eyebrow) panel.append(element('span', 'hm-closing-eyebrow', eyebrow))
  const buttons = element('div', 'hm-cta-actions')
  buttons.append(...actions)
  panel.append(element('h2', 'hm-cta-title', title), element('p', 'hm-cta-text', text), buttons)
  return panel
}

export function renderLanding<Chapter extends LandingChapter>(container: HTMLElement, options: LandingOptions<Chapter>): () => void {
  const { className = '', tone = 'brand', video, hero, intro, chapters, chapterLink, chapterMedia, closing } = options
  const reducedMotion = prefersReducedMotion()
  const cleanups: (() => void)[] = []
  const page = element('div', ['home-page', tone === 'light' ? 'landing-light' : '', className].filter(Boolean).join(' '))

  const player = videoDialog({ src: video.src, title: video.title, heading: video.heading, chapters })
  cleanups.push(() => player.dispose())

  // A short introduction, with a link to each section below
  const introSection = element('section', 'hm-intro')
  const introHeader = element('div', 'hm-section-header')
  introHeader.append(element('h2', 'hm-section-title', intro.title), element('p', 'hm-section-lead', intro.lead))
  const toc = element('nav', 'hm-toc')
  toc.setAttribute('aria-label', 'On this page')
  const tocList = element('ul')
  for (const chapter of chapters) {
    const item = element('li')
    const link = element('a', 'hm-toc-link', chapter.name)
    link.href = `#${sectionId(chapter.name)}`
    // Handled here rather than by the router, which would treat it as a new page and scroll to the top.
    link.addEventListener('click', event => {
      event.preventDefault()
      const target = page.querySelector<HTMLElement>(`#${sectionId(chapter.name)}`)
      if (!target) return
      target.scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth', block: 'start' })
      target.querySelector<HTMLElement>('.hm-feature-heading')?.focus({ preventScroll: true })
    })
    item.append(link)
    tocList.append(item)
  }
  toc.append(tocList)
  introSection.append(introHeader, toc)

  // One section per chapter
  const features = element('section', 'hm-features')
  features.id = 'core-workflows'
  chapters.forEach((chapter, index) => {
    const row = element('article', `hm-feature-row${index % 2 === 1 ? ' is-reversed' : ''}`)
    row.id = sectionId(chapter.name)
    const textCol = element('div', 'hm-feature-col text-col')
    const actions = element('div', 'hm-feature-actions')
    const watch = element('button', 'hm-watch')
    watch.type = 'button'
    watch.innerHTML = icon(Play)
    watch.append(element('span', '', `Watch this part · ${clock(chapter.start)}`))
    watch.setAttribute('aria-label', `Watch this part: ${chapter.name}, from ${clock(chapter.start)}`)
    watch.setAttribute('aria-haspopup', 'dialog')
    watch.addEventListener('click', () => player.open(chapter.start, watch))
    actions.append(watch)
    if (chapterLink) actions.append(chapterLink(chapter))
    const heading = element('h3', 'hm-feature-heading', chapter.title)
    heading.tabIndex = -1
    textCol.append(
      element('span', 'hm-feature-tag', chapter.name),
      heading,
      element('p', 'hm-feature-desc', chapter.description),
      actions
    )
    const visualCol = element('div', 'hm-feature-col visual-col')
    visualCol.append(chapterMedia(chapter, { reducedMotion, cleanups, lazy: true }))
    row.append(textCol, visualCol)
    features.append(row)
  })

  // Closing call to action
  const cta = element('section', `hm-cta${closing.partner ? ' has-partner' : ''}`)
  const panels = element('div', 'hm-cta-panels')
  panels.append(closingPanel(closing, 'hm-cta-panel'))
  if (closing.partner) panels.append(closingPanel(closing.partner, 'hm-cta-panel is-partner', closing.partner.eyebrow))
  cta.append(panels)
  for (const note of closing.notes ?? []) cta.append(element('p', 'hm-cta-note', note))

  page.append(hero(opener => player.open(0, opener), clock(video.length)), introSection, features, cta, player.element)
  container.replaceChildren(page)
  return () => cleanups.forEach(cleanup => cleanup())
}

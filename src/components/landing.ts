import { Play } from 'lucide'
import { prefersReducedMotion } from './loop-video'
import type { LoopOptions } from './loop-video'
import { element, icon } from './ui'
import { vimeoPlayer } from './vimeo-player'

// The layout shared by the home page and its sister page, Book Clubs: hero, video with chapter buttons, one
// full-width section per chapter, and a closing banner that runs into the site footer.

export type LandingChapter = {
  name: string
  /** Where the chapter's title card appears in the video, in seconds. */
  start: number
  title: string
  description: string
}

export interface LandingOptions<Chapter extends LandingChapter> {
  className?: string
  /** A Vimeo player URL, including its h= key. */
  video: { src: string; title: string }
  hero: (watchVideo: () => void) => HTMLElement
  intro: { title: string; lead: string }
  chapters: Chapter[]
  /** The link beside "Watch this part". */
  chapterLink: (chapter: Chapter) => HTMLAnchorElement
  /** The chapter's picture or loop, usually inside deviceFrame(). */
  chapterMedia: (chapter: Chapter, options: LoopOptions) => HTMLElement
  closing: { title: string; text: string; actions: HTMLElement[]; notes?: string[] }
}

function clock(seconds: number): string {
  const whole = Math.floor(seconds)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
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

export function renderLanding<Chapter extends LandingChapter>(container: HTMLElement, options: LandingOptions<Chapter>): () => void {
  const { className = '', video, hero, intro, chapters, chapterLink, chapterMedia, closing } = options
  const reducedMotion = prefersReducedMotion()
  const cleanups: (() => void)[] = []
  const page = element('div', `home-page ${className}`.trim())

  const frame = element('iframe')
  frame.src = video.src
  frame.title = video.title
  frame.loading = 'lazy'
  frame.allow = 'autoplay; fullscreen; picture-in-picture; clipboard-write; encrypted-media; web-share'
  frame.referrerPolicy = 'strict-origin-when-cross-origin'
  frame.allowFullscreen = true
  const player = vimeoPlayer(frame)
  cleanups.push(() => player.dispose())
  const videoFrame = element('div', 'hm-video-frame')
  videoFrame.append(frame)
  const watchFrom = (seconds: number) => {
    player.playFrom(seconds)
    videoFrame.scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth', block: 'center' })
    frame.focus({ preventScroll: true })
  }

  // The video and its chapters
  const demo = element('section', 'hm-demo')
  const demoHeader = element('div', 'hm-section-header')
  demoHeader.append(element('h2', 'hm-section-title', intro.title), element('p', 'hm-section-lead', intro.lead))
  const chapterList = element('ul', 'hm-chapters')
  chapterList.setAttribute('aria-label', 'Video chapters')
  for (const chapter of chapters) {
    const item = element('li')
    const button = element('button', 'hm-chapter')
    button.type = 'button'
    button.append(element('span', '', chapter.name), ' ', element('span', 'hm-chapter-time', clock(chapter.start)))
    button.addEventListener('click', () => watchFrom(chapter.start))
    item.append(button)
    chapterList.append(item)
  }
  demo.append(demoHeader, videoFrame, chapterList)

  // One section per chapter
  const features = element('section', 'hm-features')
  features.id = 'core-workflows'
  chapters.forEach((chapter, index) => {
    const row = element('article', `hm-feature-row${index % 2 === 1 ? ' is-reversed' : ''}`)
    const textCol = element('div', 'hm-feature-col text-col')
    const actions = element('div', 'hm-feature-actions')
    const watch = element('button', 'hm-watch')
    watch.type = 'button'
    watch.innerHTML = icon(Play)
    watch.append(element('span', '', `Watch this part · ${clock(chapter.start)}`))
    watch.setAttribute('aria-label', `Watch this part: ${chapter.name}, from ${clock(chapter.start)}`)
    watch.addEventListener('click', () => watchFrom(chapter.start))
    actions.append(watch, chapterLink(chapter))
    textCol.append(
      element('span', 'hm-feature-tag', chapter.name),
      element('h3', 'hm-feature-heading', chapter.title),
      element('p', 'hm-feature-desc', chapter.description),
      actions
    )
    const visualCol = element('div', 'hm-feature-col visual-col')
    visualCol.append(chapterMedia(chapter, { reducedMotion, cleanups, lazy: true }))
    row.append(textCol, visualCol)
    features.append(row)
  })

  const cta = element('section', 'hm-cta')
  const ctaActions = element('div', 'hm-cta-actions')
  ctaActions.append(...closing.actions)
  cta.append(element('h2', 'hm-cta-title', closing.title), element('p', 'hm-cta-text', closing.text), ctaActions)
  for (const note of closing.notes ?? []) cta.append(element('p', 'hm-cta-note', note))

  page.append(hero(() => watchFrom(0)), demo, features, cta)
  container.replaceChildren(page)
  return () => cleanups.forEach(cleanup => cleanup())
}

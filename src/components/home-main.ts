import { ArrowRight, Play } from 'lucide'
import { appPath } from '../wiki'
import { element, icon } from './ui'
import { renderHeroCard } from './hero'
import { loopVideo, prefersReducedMotion } from './loop-video'
import { vimeoPlayer } from './vimeo-player'

export interface MainHomeOptions {
  base: string
  mediaBase: string
}

// The video is hosted on Vimeo; to replace it, change src to the new video's player URL (including its h= key),
// then check each chapter's start time below.
const promo = {
  src: 'https://player.vimeo.com/video/1255642951?h=a6fe6c057d&autopause=0',
  title: 'Collection Paradise Demonstration',
}

const heroLead = 'Collection Paradise turns your library’s circulation and catalogue data into clear next steps: what to weed, what to move, what to promote and what to buy.'

const intro = {
  title: 'Thousands of items.\nWhich ones need you today?',
  lead: 'See how Collection Paradise answers that in under six minutes, or jump straight to the part you need.',
}

type Chapter = {
  name: string
  /** Where the chapter's title card appears in the video, in seconds (PromotionalVideo/timeline.json). */
  start: number
  title: string
  description: string
  link: { text: string; path: string }
  /** public/home-media/<media>.mp4 and .webp, made by scripts/home-media.mjs. */
  media: string
  device: 'tablet' | 'desk'
  alt: string
}

// One section per chapter of the video, in the same order. This list makes both the chapter buttons and the sections.
const chapters: Chapter[] = [
  {
    name: 'Cultivate', start: 17.3,
    title: 'Find what to weed or move, in a few taps',
    description: 'Pick a library and its collections, then drag a slider. Every chart redraws as you go, so worn, old and idle stock stands out, ready to save as a list.',
    link: { text: 'Learn about Cultivate', path: 'docs/cultivation/cultivate-screen' },
    media: 'cultivate', device: 'tablet',
    alt: 'The Cultivate screen: sliders for age, loans and last activity narrow 4,000 items to 1,106, and the charts redraw each time.',
  },
  {
    name: 'Harvest', start: 63.4,
    title: 'Take the list to the shelves',
    description: 'Sort into shelf order, filter to what you need, and browse by cover. Tap any book for its availability by branch and its checkout history before you decide.',
    link: { text: 'Learn about Harvest', path: 'docs/harvesting/harvest-screen' },
    media: 'harvest', device: 'tablet',
    alt: 'The Harvest screen: a gallery of book covers, then one book’s details with its availability and checkout history by branch.',
  },
  {
    name: 'Shelf', start: 109.4,
    title: 'Snap a shelf, get a list',
    description: 'Photograph a display and its titles are read and matched to your catalogue. Close calls are flagged for you to check.',
    link: { text: 'Learn about Shelf', path: 'docs/cultivation/physical-displays' },
    media: 'shelf', device: 'tablet',
    alt: 'The Shelf screen: a photo of a gardening display becomes a list of titles, with covers for the matches and flags on the ones to check.',
  },
  {
    name: 'Social Tiles', start: 144,
    title: 'Turn a list into a post',
    description: 'Choose a format and a backdrop, arrange the covers, then add a headline, stickers or a doodle. Short on time? Tap Random.',
    link: { text: 'Learn about Social Tiles', path: 'docs/harvesting/social-tiles' },
    media: 'social', device: 'tablet',
    alt: 'The Social Tile screen: book covers scattered over a leafy backdrop change from plain to neon, rounded and Polaroid frames.',
  },
  {
    name: 'Export', start: 190.1,
    title: 'One list, every format',
    description: 'Send a spreadsheet to colleagues, print a worksheet for the floor, or put a cover gallery on your website.',
    link: { text: 'Learn about Export', path: 'docs/harvesting/exporting' },
    media: 'export', device: 'tablet',
    alt: 'The Export screen: one list of books shown as a carousel, then as a scrolling wall of covers.',
  },
  {
    name: 'Targets', start: 215,
    title: 'See collection health at a glance',
    description: 'Set limits for worn, old and inactive items, and see which libraries and collections are over target. Save the problem items as a list and get to work.',
    link: { text: 'Learn about Targets', path: 'docs/analysis/targets-screen' },
    media: 'targets', device: 'desk',
    alt: 'The Targets screen: a library’s health chart and cards recount as unhealthy items are targeted and healthy ones hidden.',
  },
  {
    name: 'Analysis', start: 249.6,
    title: 'See which collections work hardest',
    description: 'Compare collections, follow borrowing over time and find your top authors. Share any chart as an image, spreadsheet or web page.',
    link: { text: 'Learn about Analysis', path: 'docs/analysis/analysis-screen' },
    media: 'analysis', device: 'desk',
    alt: 'The Analysis screen: a bubble chart of top authors by items and checkouts, then the same authors as a table.',
  },
  {
    name: 'Acquisitions', start: 295.7,
    title: 'Know what to buy next',
    description: 'Start from a ready-made list or paste your own. See what your branches already hold and what the rest will cost, updated as you change it.',
    link: { text: 'Learn about Acquisitions', path: 'docs/cultivation/acquisition' },
    media: 'acquisitions', device: 'desk',
    alt: 'The Acquisition screen: copies the library already holds, then the titles to buy, with the total cost rising as a copy is added.',
  },
]

const closing = {
  title: 'Managing collections, made delightful.',
  text: 'See what Collection Paradise could do for your library.',
}

const sizes = { tablet: { width: 1200, height: 900 }, desk: { width: 1280, height: 800 } }

function clock(seconds: number): string {
  const whole = Math.floor(seconds)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

export function renderMainHome(container: HTMLElement, { base, mediaBase }: MainHomeOptions): () => void {
  const reducedMotion = prefersReducedMotion()
  const cleanups: (() => void)[] = []
  const home = element('div', 'home-page')

  const frame = element('iframe')
  frame.src = promo.src
  frame.title = promo.title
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

  const heroCard = renderHeroCard({ base, mediaBase, lead: heroLead, onWatchDemo: () => watchFrom(0) })

  // The demo video and its chapters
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
    const link = element('a', 'hm-feature-link', chapter.link.text)
    link.href = appPath(chapter.link.path, base)
    link.insertAdjacentHTML('beforeend', ` ${icon(ArrowRight)}`)
    actions.append(watch, link)
    textCol.append(
      element('span', 'hm-feature-tag', chapter.name),
      element('h3', 'hm-feature-heading', chapter.title),
      element('p', 'hm-feature-desc', chapter.description),
      actions
    )

    const visualCol = element('div', 'hm-feature-col visual-col')
    const device = element('div', `hm-device is-${chapter.device}`)
    if (chapter.device === 'desk') {
      const bar = element('div', 'hm-device-bar')
      bar.setAttribute('aria-hidden', 'true')
      bar.append(element('span'), element('span'), element('span'))
      device.append(bar)
    }
    device.append(loopVideo(
      { src: `home-media/${chapter.media}.webp`, ...sizes[chapter.device], alt: chapter.alt },
      [{ src: appPath(`home-media/${chapter.media}.mp4`, base), type: 'video/mp4' }],
      { reducedMotion, cleanups, lazy: true }
    ))
    visualCol.append(device)

    row.append(textCol, visualCol)
    features.append(row)
  })

  const cta = element('section', 'hm-cta')
  const ctaActions = element('div', 'hm-cta-actions')
  const demoLink = element('a', 'hero-btn primary-pill-btn', 'Request a Demo')
  demoLink.href = appPath('demo', base)
  const docsLink = element('a', 'hero-btn outline-pill-btn', 'Explore the documentation')
  docsLink.href = appPath('docs', base)
  ctaActions.append(demoLink, docsLink)
  cta.append(element('h2', 'hm-cta-title', closing.title), element('p', 'hm-cta-text', closing.text), ctaActions)

  home.append(heroCard, demo, features, cta)
  container.replaceChildren(home)
  return () => cleanups.forEach(cleanup => cleanup())
}

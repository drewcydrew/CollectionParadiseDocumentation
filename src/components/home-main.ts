import { ArrowRight } from 'lucide'
import { appPath } from '../wiki'
import { element, icon } from './ui'
import { renderHeroCard } from './hero'
import { deviceFrame, renderLanding } from './landing'
import type { LandingChapter } from './landing'
import { loopVideo } from './loop-video'
import { inlineVideo } from './inline-video'

export interface MainHomeOptions {
  base: string
  mediaBase: string
}

// Two videos, both on Vimeo. The short overview is embedded in the hero, showing its Vimeo cover; the full demo opens
// in a pop-up, from the hero's "Watch the full demo" and from each section at its chapter. To replace the overview,
// change src (including its h= key).
const overview = {
  src: 'https://player.vimeo.com/video/1256906062?h=1bfa8ddb02&autopause=0',
  title: 'Collection Paradise overview',
}

// To replace the full demo, change src to the new video's player URL (including its h= key), then check each
// chapter's start time below.
const promo = {
  src: 'https://player.vimeo.com/video/1255642951?h=a6fe6c057d&autopause=0',
  title: 'Collection Paradise Demonstration',
  heading: 'Collection Paradise demo',
  /** In seconds, for the "Watch the demo" button. */
  length: 344,
}

const heroLead = 'Collection Paradise reads your circulation and catalogue data and turns it into lists you can act on, on the web and on your phone.'

const intro = {
  title: 'From the weeding list to the order list',
  lead: 'Collection Paradise shows you, from what to weed this week to what to buy next.',
}

type Chapter = LandingChapter & {
  link: { text: string; path: string }
  /** public/home-media/<media>.mp4 and .webp, made by scripts/home-media.mjs. */
  media: string
  device: 'tablet' | 'desk'
  alt: string
}

// One section per chapter of the video, in the same order. This list makes the sections, the links to them and the
// video's chapter buttons.
// Start times come from PromotionalVideo/timeline.json.
const chapters: Chapter[] = [
  {
    name: 'Cultivate', start: 17.3,
    title: 'Build a weeding or transfer list with a slider',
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
    title: 'Send a list as a spreadsheet, worksheet or web gallery',
    description: 'Send a spreadsheet to colleagues, print a worksheet for the floor, or put a cover gallery on your website.',
    link: { text: 'Learn about Export', path: 'docs/harvesting/exporting' },
    media: 'export', device: 'tablet',
    alt: 'The Export screen: one list of baking books shown as a numbered list, then a carousel, then a gallery of covers.',
  },
  {
    name: 'Targets', start: 217,
    title: 'See which collections are over their weeding targets',
    description: 'Set limits for worn, old and inactive items, and see which libraries and collections are over target. Save the problem items as a list and get to work.',
    link: { text: 'Learn about Targets', path: 'docs/analysis/targets-screen' },
    media: 'targets', device: 'desk',
    alt: 'The Targets screen: a library’s health chart and cards recount as unhealthy items are targeted and healthy ones hidden.',
  },
  {
    name: 'Analysis', start: 251.6,
    title: 'See which collections work hardest',
    description: 'Compare collections, follow borrowing over time and find your top authors. Share any chart as an image, spreadsheet or web page.',
    link: { text: 'Learn about Analysis', path: 'docs/analysis/analysis-screen' },
    media: 'analysis', device: 'desk',
    alt: 'The Analysis screen: a bubble chart of top authors by items and checkouts, then the same authors as a table.',
  },
  {
    name: 'Acquisitions', start: 297.7,
    title: 'Check holdings and cost before you order',
    description: 'Start from a ready-made list or paste your own. See what your branches already hold and what the rest will cost, updated as you change it.',
    link: { text: 'Learn about Acquisitions', path: 'docs/cultivation/acquisition' },
    media: 'acquisitions', device: 'desk',
    alt: 'The Acquisition screen: copies the library already holds, then the titles to buy, with the total cost rising as a copy is added.',
  },
]

const closing = {
  title: 'Book a demo for your library team',
  text: 'See what Collection Paradise could do for your library.',
}

const sizes = { tablet: { width: 1200, height: 900 }, desk: { width: 1280, height: 800 } }

function pillLink(className: string, text: string, href: string): HTMLAnchorElement {
  const link = element('a', `hero-btn ${className}`, text)
  link.href = href
  return link
}

export function renderMainHome(container: HTMLElement, { base, mediaBase }: MainHomeOptions): () => void {
  const heroVideo = inlineVideo(overview)
  const dispose = renderLanding(container, {
    video: promo,
    hero: (onWatchDemo, demoLength) => renderHeroCard({ base, mediaBase, lead: heroLead, onWatchDemo, demoLength, visual: heroVideo.element }),
    intro,
    chapters,
    chapterLink: ({ link: { text, path } }) => {
      const link = element('a', 'hm-feature-link', text)
      link.href = appPath(path, base)
      link.insertAdjacentHTML('beforeend', ` ${icon(ArrowRight)}`)
      return link
    },
    chapterMedia: ({ media, device, alt }, options) => deviceFrame(device, loopVideo(
      { src: `home-media/${media}.webp`, ...sizes[device], alt },
      [{ src: appPath(`home-media/${media}.mp4`, base), type: 'video/mp4' }],
      options
    )),
    closing: {
      ...closing,
      actions: [
        pillLink('primary-pill-btn', 'Request a demo', appPath('demo', base)),
        pillLink('outline-pill-btn', 'Explore the documentation', appPath('docs', base)),
      ],
    },
  })
  return () => {
    heroVideo.dispose()
    dispose()
  }
}

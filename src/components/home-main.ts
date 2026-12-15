import { ArrowRight } from 'lucide'
import { appPath, mediaUrl } from '../wiki'
import { element, icon } from './ui'
import { renderHeroCard } from './hero'

export interface MainHomeOptions {
  base: string
  mediaBase: string
}

// Independent copy of the /homenew story and feature sections; edit freely.
// The video is a web-sized copy of PromotionalVideo/renders; raise ?v= whenever the file is replaced.
const promo = {
  src: 'home/collection-paradise-promo.mp4?v=5',
  poster: 'home/collection-paradise-promo-poster.webp?v=3',
  label: 'Collection Paradise introduction video: a four-and-a-half-minute tour with music and on-screen captions, showing Cultivate, Harvest, social tiles, exports, targets, analysis and acquisitions.',
}

const story = {
  //badge: 'Built for public libraries',
  title: 'Designed by librarians to make collection data visible, accessible and useful.',
  paragraphs: [
    'Designed by librarians to make collection data visible, accessible and useful to staff at every level of your library service, from the customer service desk to the library manager’s office.',
    'Collection Paradise draws inspiration from the Paradise Gardens of ancient Persia, which sought to create beautiful, ordered microcosms of the world’s knowledge. These gardens served as curated spaces for reflection and discovery, just as public libraries do today.',
  ],
}

//const featuresHeader = {
  //badge: 'Core Workflows',
  //title: 'Designed for library staff at every level',
  //lead: 'From frontline desk staff weeding physical stacks to collection managers planning multi-branch procurement.',
//}

export function renderMainHome(container: HTMLElement, { base, mediaBase }: MainHomeOptions): void {
  container.replaceChildren()
  const home = element('div', 'home-page')
  const heroCard = renderHeroCard({ base, mediaBase })

  const storySection = element('section', 'hm-story-section')
  const storyGrid = element('div', 'hm-story-grid')
  const storyCopy = element('div', 'hm-story-copy')
  storyCopy.append(
    //element('span', 'hm-badge', story.badge),
    element('h2', 'hm-story-title', story.title),
    ...story.paragraphs.map(text => element('p', '', text))
  )
  const storyMedia = element('div', 'hm-story-media')
  const videoFrame = element('div', 'hm-video-frame')
  const player = element('video')
  player.controls = true
  player.playsInline = true
  player.preload = 'none'
  player.poster = appPath(promo.poster, base)
  player.src = appPath(promo.src, base)
  player.setAttribute('aria-label', promo.label)
  videoFrame.append(player)
  storyMedia.append(videoFrame)
  storyGrid.append(storyCopy, storyMedia)
  storySection.append(storyGrid)

  const features = element('section', 'hm-features')
  features.id = 'core-workflows'
  const header = element('div', 'hm-section-header')
  //header.append(
    //element('span', 'hm-badge', featuresHeader.badge),
    //element('h2', 'hm-section-title', featuresHeader.title),
    //element('p', 'hm-section-lead', featuresHeader.lead)
  //)
  features.append(header)

  const featureItems = [
    {
      badge: 'Cultivate',
      title: 'Targeted Weeding & Transfer Queries',
      description: 'Filter by library branch, collection, and usage thresholds. Interactive sliders make it fast and simple to identify high-circulating titles for weeding, or idle titles ready for transfer to other branches.',
      linkText: 'Learn about Cultivate',
      linkHref: appPath('docs/cultivation/cultivate-screen', base),
      imageSrc: 'Cultivatingsimple.png',
      imageAlt: 'Cultivate screen in Collection Paradise',
    },
    {
      badge: 'Harvest',
      title: 'Mobile Weeding and Floor Audits',
      description: 'Take your cultivated lists straight onto the library floor. View rich cover thumbnails in gallery mode, verify real-time branch availability and checkout history, and safeguard final copies before weeding.',
      linkText: 'Learn about Harvesting',
      linkHref: appPath('docs/harvesting/harvest-screen', base),
      imageSrc: 'Harvestingsimple.png',
      imageAlt: 'Harvest screen in Collection Paradise',
    },
        {
      badge: 'Export',
      title: 'Display Promotion & Social Tiles',
      description: 'Share your lists quickly, as spreadsheets or html for immediate promotion. Generate eye-catching social media announcement tiles and website embed widgets for your community reading lists.',
      linkText: 'Learn about Social Tiles',
      linkHref: appPath('docs/harvesting/social-tiles', base),
      imageSrc: 'Promotionsimple.png',
      imageAlt: 'Social tile generator in Collection Paradise',
    },
    {
      badge: 'Targets',
      title: 'Collection Health at a Glance',
      description: 'Set limits for worn, old and inactive items, and see straight away which libraries and collections are over target. Focus on the ones that need attention, adjust limits with a live preview, and save the unhealthy items as a list ready to work through.',
      linkText: 'Learn about Targets',
      linkHref: appPath('docs/analysis/targets-screen', base),
      imageSrc: 'Targetssimple.png',
      imageAlt: 'Targets screen in Collection Paradise, showing collection health against set limits',
    },
    {
      badge: 'Analyze',
      title: 'Collection Analytics',
      description: 'View statistics for your collections, available in a variety of chart types and exportable as csv and html. Generate comparative bar, pie, and timeline charts to demonstrate community demand and usage patterns.',
      linkText: 'Learn about Analytics',
      linkHref: appPath('docs/analysis/analysis-screen', base),
      imageSrc: 'Analysissimple.png',
      imageAlt: 'Analysis and Survey screen in Collection Paradise',
    },
    {
      badge: 'Acquisitions',
      title: 'Buy Only What You Need',
      description: 'Load a ready-made list, such as the ABC Top 100 Australian Books, or paste in your own. One search shows the copies your libraries already own and builds a purchase list for the rest, with an estimated cost that updates as you make changes.',
      linkText: 'Learn about Acquisitions',
      linkHref: appPath('docs/cultivation/acquisition', base),
      imageSrc: 'Acquisitionssimple.png',
      imageAlt: 'Acquisition screen in Collection Paradise, with copies already held beside the titles still to buy',
    },

  ]

  const list = element('div', 'hm-feature-list')
  featureItems.forEach((item, index) => {
    const row = element('article', `hm-feature-row ${index % 2 === 1 ? 'is-reversed' : ''}`)
    const textCol = element('div', 'hm-feature-col text-col')
    textCol.append(
      element('span', 'hm-feature-tag', item.badge),
      element('h3', 'hm-feature-heading', item.title),
      element('p', 'hm-feature-desc', item.description)
    )
    const link = element('a', 'hm-feature-link', item.linkText)
    link.href = item.linkHref
    link.insertAdjacentHTML('beforeend', ` ${icon(ArrowRight)}`)
    textCol.append(link)

    const visualCol = element('div', 'hm-feature-col visual-col')
    const img = element('img', 'hm-feature-img')
    img.src = mediaUrl(item.imageSrc, base, mediaBase)
    img.alt = item.imageAlt
    img.loading = 'lazy'
    visualCol.append(img)

    row.append(textCol, visualCol)
    list.append(row)
  })
  features.append(list)

  home.append(heroCard, storySection, features)
  container.append(home)
}

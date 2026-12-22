import { Play } from 'lucide'
import { appPath, mediaUrl } from '../wiki'
import { element, icon } from './ui'

export interface HeroOptions {
  base: string
  mediaBase?: string
  showFindSolution?: boolean
  /** Replaces the standard introduction under the headline. */
  lead?: string
  /** Adds a "Watch the demo" button beside "Request a demo"; it is passed the button, to return focus to. */
  onWatchDemo?: (opener: HTMLElement) => void
  /** The demo's length, shown on that button, such as 5:44. */
  demoLength?: string
  /** Replaces the picture of the app on every device. */
  visual?: HTMLElement
}

export function renderAnnouncement({ base }: Pick<HeroOptions, 'base'>): HTMLElement {
  const announcement = element('a', 'home-announcement')
  announcement.href = appPath('docs/harvesting/harvest-screen', base)
  announcement.setAttribute('aria-label', 'New feature announcement: Mobile floor harvesting')
  announcement.innerHTML = `
    <span class="announcement-badge">New</span>
    <span class="announcement-text">On the floor and at the shelf — mobile barcode scanning & audits are live.</span>
    <span class="announcement-link">See what it can do <span aria-hidden="true">&rarr;</span></span>
  `
  return announcement
}

export interface HeroLayout {
  /** A small label before the eyebrow, such as "New". */
  badge?: string
  eyebrow: string
  title: string
  lead: string
  actions: HTMLElement[]
  /** Small print under the buttons. */
  note?: string
  visual: HTMLElement
}

/** The banner at the top of the home page and Book Clubs. */
export function heroLayout({ badge, eyebrow: eyebrowText, title: titleText, lead, actions: buttons, note, visual: media }: HeroLayout): HTMLElement {
  const heroCard = element('section', 'home-hero-card')
  const body = element('div', 'hero-card-body')
  const eyebrow = element('div', 'hero-eyebrow')
  if (badge) eyebrow.append(element('span', 'hero-badge', badge), ` ${eyebrowText}`)
  else eyebrow.append(eyebrowText)
  const title = element('h1', 'home-hero-title', titleText)
  title.id = 'article-title'
  title.tabIndex = -1
  const actions = element('div', 'home-hero-actions')
  actions.append(...buttons)
  body.append(eyebrow, title, element('p', 'home-hero-lead', lead), actions)
  if (note) body.append(element('p', 'hero-note', note))
  const visual = element('div', 'hero-card-visual')
  visual.append(media)
  heroCard.append(body, visual)
  return heroCard
}

/** Opens the video pop-up. */
export function watchButton(label: string, onClick: (opener: HTMLElement) => void): HTMLButtonElement {
  const watch = element('button', 'hero-btn outline-pill-btn')
  watch.type = 'button'
  watch.innerHTML = icon(Play)
  watch.append(` ${label}`)
  watch.setAttribute('aria-haspopup', 'dialog')
  watch.addEventListener('click', () => onClick(watch))
  return watch
}

export function renderHeroCard({ base, mediaBase = '', showFindSolution = false, lead, onWatchDemo, demoLength, visual }: HeroOptions): HTMLElement {
  const demoCta = element('a', `hero-btn ${onWatchDemo ? 'primary' : 'outline'}-pill-btn`, 'Request a demo')
  demoCta.href = appPath('demo', base)
  const actions: HTMLElement[] = [demoCta]
  if (onWatchDemo) actions.push(watchButton(demoLength ? `Watch the full demo · ${demoLength}` : 'Watch the full demo', onWatchDemo))
  if (showFindSolution) {
    const quickJump = element('a', 'hero-text-link', 'Find your solution')
    quickJump.href = '#core-workflows'
    quickJump.addEventListener('click', event => {
      event.preventDefault()
      document.querySelector('#core-workflows')?.scrollIntoView({ behavior: 'smooth' })
    })
    actions.push(quickJump)
  }

  return heroLayout({
    eyebrow: 'Designed by librarians',
    title: 'Know what to weed, move, promote and buy',
    lead: lead ?? 'Collection Paradise helps libraries explore their circulation and catalogue data to come up with clear, practical recommendations to weed, transfer, and promote titles — so teams act with confidence, not guesswork.',
    actions,
    visual: visual ?? devicesImage(base, mediaBase),
  })
}

function devicesImage(base: string, mediaBase: string): HTMLImageElement {
  const image = element('img', 'hero-card-img')
  image.src = mediaUrl('/docs-images/crossplatformimageharvest.png', base, mediaBase)
  image.alt = 'Collection Paradise available on web, iOS, and Android devices'
  image.decoding = 'async'
  image.width = 1024
  image.height = 650
  return image
}

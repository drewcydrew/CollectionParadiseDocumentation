import { Play, Sparkles } from 'lucide'
import { appPath, mediaUrl } from '../wiki'
import { element, icon } from './ui'

export interface HeroOptions {
  base: string
  mediaBase?: string
  showFindSolution?: boolean
  /** Replaces the standard introduction under the headline. */
  lead?: string
  /** Adds a "Watch the demo" button beside "Request a Demo". */
  onWatchDemo?: () => void
}

export function renderAnnouncement({ base }: Pick<HeroOptions, 'base'>): HTMLElement {
  const announcement = element('a', 'home-announcement')
  announcement.href = appPath('docs/harvesting/harvest-screen', base)
  announcement.setAttribute('aria-label', 'New feature announcement: Mobile floor harvesting')
  announcement.innerHTML = `
    <span class="announcement-badge">${icon(Sparkles)} New</span>
    <span class="announcement-text">On the floor and at the shelf — mobile barcode scanning & audits are live.</span>
    <span class="announcement-link">See what it can do <span aria-hidden="true">&rarr;</span></span>
  `
  return announcement
}

export interface HeroLayout {
  eyebrow: string
  title: string
  lead: string
  actions: HTMLElement[]
  /** Small print under the buttons. */
  note?: string
  visual: HTMLElement
}

/** The gradient banner at the top of the home page and Book Clubs. */
export function heroLayout({ eyebrow: eyebrowText, title: titleText, lead, actions: buttons, note, visual: media }: HeroLayout): HTMLElement {
  const heroCard = element('section', 'home-hero-card')
  const body = element('div', 'hero-card-body')
  const eyebrow = element('div', 'hero-eyebrow')
  eyebrow.append(element('span', 'eyebrow-dot'), ` ${eyebrowText}`)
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

export function watchButton(onClick: () => void): HTMLButtonElement {
  const watch = element('button', 'hero-btn outline-pill-btn')
  watch.type = 'button'
  watch.innerHTML = `${icon(Play)} Watch the demo`
  watch.addEventListener('click', onClick)
  return watch
}

export function renderHeroCard({ base, mediaBase = '', showFindSolution = false, lead, onWatchDemo }: HeroOptions): HTMLElement {
  const demoCta = element('a', `hero-btn ${onWatchDemo ? 'primary' : 'outline'}-pill-btn`, 'Request a Demo')
  demoCta.href = appPath('demo', base)
  const actions: HTMLElement[] = [demoCta]
  if (onWatchDemo) actions.push(watchButton(onWatchDemo))
  if (showFindSolution) {
    const quickJump = element('a', 'hero-text-link', 'Find your solution')
    quickJump.href = '#core-workflows'
    quickJump.addEventListener('click', event => {
      event.preventDefault()
      document.querySelector('#core-workflows')?.scrollIntoView({ behavior: 'smooth' })
    })
    actions.push(quickJump)
  }

  const image = element('img', 'hero-card-img')
  image.src = mediaUrl('/docs-images/crossplatformimageharvest.png', base, mediaBase)
  image.alt = 'Collection Paradise available on web, iOS, and Android devices'
  image.decoding = 'async'
  image.width = 1024
  image.height = 650

  return heroLayout({
    eyebrow: 'Collection Management Platform',
    title: 'Smarter collection decisions, powered by evidence.',
    lead: lead ?? 'Collection Paradise helps libraries explore their circulation and catalogue data to come up with clear, practical recommendations to weed, transfer, and promote titles — so teams act with confidence, not guesswork.',
    actions,
    visual: image,
  })
}

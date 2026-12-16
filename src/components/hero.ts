import { ArrowRight, ExternalLink, Play, Sparkles } from 'lucide'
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

export function renderHeroCard({ base, mediaBase = '', showFindSolution = false, lead: leadText, onWatchDemo }: HeroOptions): HTMLElement {
  const heroCard = element('section', 'home-hero-card')

  const body = element('div', 'hero-card-body')
  const eyebrow = element('div', 'hero-eyebrow')
  eyebrow.innerHTML = '<span class="eyebrow-dot"></span> Collection Management Platform'

  const title = element('h1', 'home-hero-title', 'Smarter collection decisions, powered by evidence.')
  title.id = 'article-title'
  title.tabIndex = -1

  const lead = element(
    'p',
    'home-hero-lead',
    leadText ?? 'Collection Paradise helps libraries explore their circulation and catalogue data to come up with clear, practical recommendations to weed, transfer, and promote titles — so teams act with confidence, not guesswork.'
  )

  const actions = element('div', 'home-hero-actions')
  const docsCta = element('a', 'hero-btn primary-pill-btn', 'Explore Documentation')
  docsCta.href = appPath('docs', base)
  docsCta.insertAdjacentHTML('beforeend', ` ${icon(ArrowRight)}`)

  const demoCta = element('a', 'hero-btn outline-pill-btn', 'Request a Demo')
  demoCta.href = appPath('demo', base)

  const appCta = element('a', 'hero-btn outline-pill-btn', 'Open Live App')
  appCta.href = 'https://collectionparadise.app/'
  appCta.target = '_blank'
  appCta.rel = 'noopener noreferrer'
  appCta.insertAdjacentHTML('beforeend', ` ${icon(ExternalLink)}`)
  actions.append(demoCta)
  if (onWatchDemo) {
    demoCta.className = 'hero-btn primary-pill-btn'
    const watch = element('button', 'hero-btn outline-pill-btn')
    watch.type = 'button'
    watch.innerHTML = `${icon(Play)} Watch the demo`
    watch.addEventListener('click', onWatchDemo)
    actions.append(watch)
  }

  if (showFindSolution) {
    const quickJump = element('a', 'hero-text-link', 'Find your solution')
    quickJump.href = '#core-workflows'
    quickJump.addEventListener('click', event => {
      event.preventDefault()
      document.querySelector('#core-workflows')?.scrollIntoView({ behavior: 'smooth' })
    })
    actions.append(quickJump)
  }

  body.append(eyebrow, title, lead, actions)
  const visual = element('div', 'hero-card-visual')
  const image = element('img', 'hero-card-img')
  image.src = mediaUrl('/docs-images/crossplatformimageharvest.png', base, mediaBase)
  image.alt = 'Collection Paradise available on web, iOS, and Android devices'
  image.decoding = 'async'
  image.width = 1024
  image.height = 650
  visual.append(image)

  heroCard.append(body, visual)
  return heroCard
}

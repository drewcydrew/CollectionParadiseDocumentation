import { ArrowRight, BookOpen, Smartphone, ShieldCheck, Layers, BarChart3 } from 'lucide'
import { appPath, embedVideoUrl, mediaUrl } from '../wiki'
import { element, icon } from './ui'
import { renderAnnouncement, renderHeroCard } from './hero'
import { renderMainHome } from './home-main'

export interface HomeOptions {
  base: string
  mediaBase: string
  variant?: 'basic' | 'full'
}

export function renderHomePage(container: HTMLElement, { base, mediaBase, variant = 'basic' }: HomeOptions): () => void {
  if (variant === 'basic') return renderMainHome(container, { base, mediaBase })
  container.replaceChildren()
  const home = element('div', 'home-page')

  const announcement = renderAnnouncement({ base })
  const heroCard = renderHeroCard({ base, mediaBase, showFindSolution: true })

  // Intro narrative section informed by the docs "Intro" article
  const introSection = element('section', 'home-story-section')
  const introGrid = element('div', 'home-story-grid')

  const storyText = element('div', 'home-story-copy')
  storyText.innerHTML = `
    <span class="home-badge">Built for public libraries</span>
    <h2 class="home-story-title">Designed by librarians to make collection data visible, accessible and useful.</h2>
    <p>Designed by librarians to make collection data visible, accessible and useful to staff at every level of your library service, from the customer service desk to the library manager’s office.</p>
    <p>Collection Paradise draws inspiration from the Paradise Gardens of ancient Persia, which sought to create beautiful, ordered microcosms of the world’s knowledge. These gardens served as curated spaces for reflection and discovery, just as public libraries do today.</p>
  `

  const storyMedia = element('div', 'home-story-media')
  const videoFrame = element('div', 'home-video-frame')
  const videoSource = 'https://vimeo.com/1214146223/f3193a6917?share=copy&fl=sv&fe=ci'
  const embedSrc = embedVideoUrl(videoSource)
  if (embedSrc) {
    const videoIframe = element('iframe')
    videoIframe.setAttribute('title', 'Collection Paradise introduction video')
    videoIframe.setAttribute('loading', 'lazy')
    videoIframe.setAttribute('allow', 'autoplay; fullscreen; picture-in-picture; clipboard-write')
    videoIframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin')
    videoIframe.setAttribute('allowfullscreen', 'true')
    videoIframe.setAttribute('src', embedSrc)
    videoIframe.style.width = '100%'
    videoIframe.style.aspectRatio = '16 / 9'
    videoIframe.style.border = '0'
    videoIframe.style.borderRadius = '4px'
    videoFrame.append(videoIframe)
  }
  storyMedia.append(videoFrame)

  introGrid.append(storyText, storyMedia)

  introSection.append(introGrid)

  // Partner Trust Strip (Infinite Marquee)
  const partnersSection = element('section', 'home-trust-section')
  const trustHeader = element('p', 'trust-heading', 'What library teams are saying')
  partnersSection.append(trustHeader)

  const quotes = [
    { quote: 'Collection Paradise gave our team a way to act on collection evidence instead of relying on instinct.', attribution: 'Collection manager' },
    { quote: 'The mobile harvesting workflow is exactly what our floor staff needed for quick, confident decisions.', attribution: 'Library operations lead' },
    { quote: 'It helped us see which titles were still valuable, and which ones were ready to move on.', attribution: 'Branch services manager' },
    { quote: 'The dashboards make it easy to explain collection decisions to senior leadership and community stakeholders.', attribution: 'Library director' },
    { quote: 'We can bring data into the room, not just reports, and make better choices in real time.', attribution: 'Collection development team' },
    { quote: 'The system turns a complex collection conversation into something practical and actionable for staff.', attribution: 'Public library manager' },
  ]

  const marquee = element('div', 'partner-marquee')
  marquee.setAttribute('aria-label', 'Customer quotes')
  const track = element('div', 'marquee-track')

  const duplicated = [...quotes, ...quotes]
  for (const item of duplicated) {
    const card = element('div', 'partner-card quote-card')
    card.innerHTML = `
      <div class="partner-icon">${icon(BookOpen)}</div>
      <div class="partner-info">
        <span class="partner-quote">“${item.quote}”</span>
        <span class="partner-region">${item.attribution}</span>
      </div>
    `
    track.append(card)
  }
  marquee.append(track)
  partnersSection.append(marquee)

  // Value Metrics Strip
  const metricsSection = element('section', 'home-metrics-section')
  const metricsGrid = element('div', 'home-metrics-grid')
  const metrics = [
    {
      iconNode: Layers,
      stat: 'LMS Agnostic',
      label: 'Automated CSV & table exports from any LMS (Spydus, Symphony, Alma, Koha)',
    },
    {
      iconNode: ShieldCheck,
      stat: 'Zero Patron PII',
      label: 'Privacy-first architecture. No borrower names or personal records ever stored',
    },
    {
      iconNode: Smartphone,
      stat: 'Stacks-Ready',
      label: 'Take curated crops onto the library floor for handheld barcode audits',
    },
    {
      iconNode: BarChart3,
      stat: 'Multi-Factor Sliders',
      label: 'Filter simultaneously by age, checkouts, and idle activity thresholds',
    },
  ]

  for (const m of metrics) {
    const card = element('div', 'metric-card')
    card.innerHTML = `
      <div class="metric-icon">${icon(m.iconNode)}</div>
      <h3 class="metric-stat">${m.stat}</h3>
      <p class="metric-label">${m.label}</p>
    `
    metricsGrid.append(card)
  }
  metricsSection.append(metricsGrid)

  // Core Workflows Feature Showcase
  const features = element('section', 'home-features')
  features.id = 'core-workflows'
  const featuresHeader = element('div', 'home-section-header')
  featuresHeader.append(
    element('span', 'home-badge', 'Core Workflows'),
    element('h2', 'home-section-title', 'Designed for library staff at every level'),
    element('p', 'home-section-lead', 'From frontline desk staff weeding physical stacks to collection managers planning multi-branch procurement.')
  )
  features.append(featuresHeader)

  const featureItems = [
    {
      badge: 'Cultivate',
      title: 'Targeted Weeding & Transfer Queries',
      description: 'Filter by library branch, collection, and usage thresholds. Interactive histogram sliders make it simple to isolate high-circulating titles for grubby weeding, or identify idle titles ready for transfer to other branches.',
      linkText: 'Learn about Cultivate',
      linkHref: appPath('docs/cultivation/cultivate-screen', base),
      imageSrc: 'Cultivating.png',
      imageAlt: 'Cultivate screen in Collection Paradise',
    },
    {
      badge: 'Harvest',
      title: 'Mobile Weeding and Floor Audits',
      description: 'Take your curated crops straight onto the library floor. Use barcode scanning, view rich cover thumbnails in gallery mode, verify real-time branch availability, and safeguard final copies before weeding.',
      linkText: 'Learn about Harvesting',
      linkHref: appPath('docs/harvesting/harvest-screen', base),
      imageSrc: 'Harvesting.png',
      imageAlt: 'Harvest screen in Collection Paradise',
    },
    {
      badge: 'Survey',
      title: 'Collection Analytics & Health Surveys',
      description: 'Analyse collection composition across BISAC categories, DEI markers, age, and geography. Generate comparative bar, pie, and timeline charts to demonstrate community demand and usage patterns.',
      linkText: 'Learn about Survey & Analysis',
      linkHref: appPath('docs/analysis/analysis-screen', base),
      imageSrc: 'Analysis.png',
      imageAlt: 'Analysis and Survey screen in Collection Paradise',
    },
    {
      badge: 'Displays & Social',
      title: 'Shelf Photo Recognition & Social Tiles',
      description: 'Recreate physical shelf displays inside the app from a single photo, or generate eye-catching social media announcement tiles and website embed widgets for your community reading lists.',
      linkText: 'Learn about Social Tiles',
      linkHref: appPath('docs/harvesting/social-tiles', base),
      imageSrc: 'Promotion.png',
      imageAlt: 'Social tile generator in Collection Paradise',
    },
  ]

  const featureList = element('div', 'home-feature-list')
  featureItems.forEach((item, index) => {
    const row = element('article', `home-feature-row ${index % 2 === 1 ? 'is-reversed' : ''}`)
    const textCol = element('div', 'home-feature-col text-col')
    textCol.append(
      element('span', 'home-feature-tag', item.badge),
      element('h3', 'home-feature-heading', item.title),
      element('p', 'home-feature-desc', item.description)
    )
    const link = element('a', 'home-feature-link', item.linkText)
    link.href = item.linkHref
    link.insertAdjacentHTML('beforeend', ` ${icon(ArrowRight)}`)
    textCol.append(link)

    const visualCol = element('div', 'home-feature-col visual-col')
    const img = element('img', 'home-feature-img')
    img.src = mediaUrl(item.imageSrc, base, mediaBase)
    img.alt = item.imageAlt
    img.loading = 'lazy'
    visualCol.append(img)

    row.append(textCol, visualCol)
    featureList.append(row)
  })
  features.append(featureList)

  const bottomCta = element('section', 'home-bottom-cta')
  const ctaCard = element('div', 'home-cta-card')
  ctaCard.append(
    element('h2', '', 'Ready to explore the documentation?'),
    element('p', '', 'Review detailed guides covering account setup, LMS data portal configuration, and worked examples.')
  )
  const ctaLinks = element('div', 'home-cta-links')
  const docsLink = element('a', 'action-button hero-cta-btn', 'Open Documentation Wiki')
  docsLink.href = appPath('docs', base)
  docsLink.insertAdjacentHTML('beforeend', ` ${icon(ArrowRight)}`)
  const gettingStartedLink = element('a', 'secondary-button hero-cta-btn', 'Getting Started Guide')
  gettingStartedLink.href = appPath('docs/getting-started/account-and-tenancy', base)
  ctaLinks.append(docsLink, gettingStartedLink)
  ctaCard.append(ctaLinks)
  bottomCta.append(ctaCard)

  home.append(announcement, heroCard, introSection, partnersSection, metricsSection, features, bottomCta)
  container.append(home)
  return () => {}
}

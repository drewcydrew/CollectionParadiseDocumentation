import { ArrowRight, CalendarDays, ListOrdered, Package, Pause, Play, Share } from 'lucide'
import { appPath } from '../wiki'
import { element, icon } from './ui'

// A port of the Book Club Paradise About page (Book-Club-Kit-Management/src/components/about) into this site.
// Screenshots are copied into public/book-clubs; the feature videos are large, so they stream from the app's own site.
export const bookClubAppUrl = 'https://bookclubparadise.app/'
const videoBase = 'https://bookclubparadise.app/media/'

type Shot = { src: string; width: number; height: number; alt: string }
type Video = { webm: string; mp4: string }
type Feature = { tag: string; title: string; text: string; shot: Shot; phone?: boolean; video?: Video }

const shot = (file: string, width: number, height: number, alt: string): Shot => ({ src: `book-clubs/${file}`, width, height, alt })
const video = (name: string): Video => ({
  webm: `${videoBase}${name}.webm?v=1`,
  mp4: `${videoBase}${name}.mp4?v=1`,
})

// The hero video is hosted on Vimeo; to replace it, change src to the new video's player URL (including its h= key).
const promo = {
  src: 'https://player.vimeo.com/video/1255738542?h=18be50d573&autopause=0',
  title: 'Book Club Paradise Promo',
}

const benefits = [
  { icon: ListOrdered, title: 'Ranked choices', text: 'Every club ranks the books it wants to read, so schedules start from real preferences.' },
  { icon: Package, title: 'Kit availability', text: 'Schedules respect copies, loan dates and turnaround, so a kit is never double-booked.' },
  { icon: CalendarDays, title: 'Meeting rules built in', text: 'Set each club’s cadence, meeting day and pickup timing once and reuse them every cycle.' },
  { icon: Share, title: 'Exports and handouts', text: 'Share schedules as CSV or PDF, and print one-page handouts for each club.' },
]

const steps = [
  { title: 'Clubs rank their choices', text: 'Members rank titles from your catalogue, and club leaders finalise the group’s list.' },
  { title: 'Compare demand', text: 'See which books several clubs want, side by side, before you commit any kits.' },
  { title: 'Generate a schedule', text: 'Fill every meeting using preferences, reading history and kit availability, then adjust by hand.' },
  { title: 'Publish and share', text: 'Clubs see their dates and covers, and staff track pickups, returns and inspections.' },
]

const features: Feature[] = [
  {
    tag: 'Gather', title: 'Hear from every club.', phone: true,
    shot: shot('member-ranking.webp', 780, 1688, 'A member’s phone screen showing their ranked book choices as numbered covers.'),
    text: 'Members rank the titles they would like to read, with covers, genres and vibes to help them choose. Autosave keeps their choices safe, or they can draft changes and save when ready. Club leaders review the group’s ranking and finalise it.',
  },
  {
    tag: 'Compare', title: 'See demand across all your clubs.', video: video('preference-demo'),
    shot: shot('preference-demo-poster.webp', 1280, 800, 'A short silent video: a member ranks book covers in their choices, then staff sort the preference grid by one club’s ranking to compare demand across clubs.'),
    text: 'Compare every club’s ranking side by side. Spot the titles several clubs want, see what each club has been assigned, and sort or hide rows and columns. Export the comparison as CSV, PDF or an HTML snapshot to share.',
  },
  {
    tag: 'Schedule', title: 'Turn preferences into a draft schedule.', video: video('schedule-highlight'),
    shot: shot('schedule-highlight-poster.webp', 1280, 800, 'A short silent video: a flagged meeting is opened to show a turnaround warning, then its title is highlighted and a line traces that book through the schedules of five clubs.'),
    text: 'Generate a full year of meetings that respects reading history, kit availability, loan windows and turnaround. Prioritise clubs or kit utilisation, review each club’s fairness score, adjust any meeting, then save a draft and publish when you are ready. If a loan looks tight, open it to see why, then highlight its title to trace it through every club’s schedule.',
  },
  {
    tag: 'Track', title: 'Know where every kit is.',
    shot: shot('kit-calendar.webp', 1440, 900, 'A kit’s twelve-month calendar with coloured bars showing the days it is out on loan.'),
    text: 'Manage titles, kits, copy counts, barcodes and genre and vibe labels. See each kit’s loans on a calendar, and record pickups, deliveries, returns and inspections so staff always know what is out and what is back.',
  },
  {
    tag: 'Share', title: 'Give members and clubs a clear view.', video: video('club-share'),
    shot: shot('club-calendar.webp', 1280, 800, 'A short silent video: staff copy a club’s shareable schedule link, scroll the overview calendars with each book cover, then export the compact PDF to send to the club.'),
    text: 'Every club gets a shareable schedule with calendars that mark pickup, meeting and return dates beside each book’s cover. Staff can also export schedules and one-page club handouts as PDF.',
  },
]

function appLink(className: string, label: string, arrow = false): HTMLAnchorElement {
  const link = element('a', className)
  link.href = bookClubAppUrl
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  link.append(element('span', '', label))
  if (arrow) link.insertAdjacentHTML('beforeend', icon(ArrowRight))
  return link
}

function sized(node: HTMLElement, { width, height }: Shot) {
  node.style.aspectRatio = `${width} / ${height}`
}

function image(item: Shot): HTMLImageElement {
  const img = element('img', 'bc-media-fill')
  img.src = appPath(item.src, import.meta.env.BASE_URL)
  img.alt = item.alt
  img.width = item.width
  img.height = item.height
  img.loading = 'lazy'
  img.decoding = 'async'
  return img
}

// A silent looping demonstration. It plays only while on screen, never autoplays for people who prefer reduced
// motion, and always has a visible pause control (WCAG 2.2.2). If the video fails it falls back to the poster.
function loopVideo(item: Shot, source: Video, reducedMotion: MediaQueryList, cleanups: (() => void)[]): HTMLElement {
  const frame = element('div', 'bc-video')
  sized(frame, item)
  const player = element('video', 'bc-media-fill')
  player.muted = true
  player.loop = true
  player.playsInline = true
  player.preload = 'metadata'
  player.poster = appPath(item.src, import.meta.env.BASE_URL)
  player.setAttribute('aria-label', item.alt)
  player.disablePictureInPicture = true
  for (const [src, type] of [[source.webm, 'video/webm'], [source.mp4, 'video/mp4']]) {
    const node = element('source')
    node.src = src
    node.type = type
    player.append(node)
  }
  const toggle = element('button', 'bc-video-toggle')
  toggle.type = 'button'
  let choice: boolean | undefined
  let visible = false
  const wantsPlay = () => choice ?? !reducedMotion.matches
  const sync = () => {
    const playing = wantsPlay()
    toggle.innerHTML = icon(playing ? Pause : Play)
    toggle.setAttribute('aria-label', playing ? 'Pause video' : 'Play video')
    toggle.title = toggle.getAttribute('aria-label')!
    if (playing && visible) void player.play()?.catch(() => { choice = false; sync() })
    else player.pause()
  }
  toggle.addEventListener('click', () => { choice = !wantsPlay(); sync() })
  player.addEventListener('click', () => { choice = !wantsPlay(); sync() })
  player.addEventListener('error', () => frame.replaceChildren(image(item)), true)
  reducedMotion.addEventListener('change', sync)
  cleanups.push(() => reducedMotion.removeEventListener('change', sync))
  if (typeof IntersectionObserver === 'undefined') visible = true
  else {
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync() }, { threshold: 0.35 })
    observer.observe(frame)
    cleanups.push(() => observer.disconnect())
  }
  cleanups.push(() => player.pause())
  sync()
  frame.append(player, toggle)
  return frame
}

function browserFrame(feature: Feature, reducedMotion: MediaQueryList, cleanups: (() => void)[]): HTMLElement {
  const frame = element('div', 'bc-browser')
  const bar = element('div', 'bc-browser-bar')
  bar.setAttribute('aria-hidden', 'true')
  bar.append(element('span'), element('span'), element('span'))
  let media: HTMLElement
  if (feature.video) media = loopVideo(feature.shot, feature.video, reducedMotion, cleanups)
  else {
    media = element('div', 'bc-screen')
    sized(media, feature.shot)
    media.append(image(feature.shot))
  }
  frame.append(bar, media)
  return frame
}

function phonePanel(item: Shot): HTMLElement {
  const panel = element('div', 'bc-phone-panel')
  const phone = element('div', 'bc-phone')
  const screen = element('div', 'bc-phone-screen')
  sized(screen, item)
  screen.append(image(item))
  phone.append(screen)
  panel.append(phone)
  return panel
}

export function renderBookClubsPage(container: HTMLElement): () => void {
  const reducedMotion = typeof matchMedia === 'function'
    ? matchMedia('(prefers-reduced-motion: reduce)')
    : ({ matches: true, addEventListener() {}, removeEventListener() {} } as unknown as MediaQueryList)
  const cleanups: (() => void)[] = []
  const page = element('div', 'book-clubs-page')

  // Hero
  const hero = element('section', 'bc-hero')
  const heroBody = element('div', 'bc-hero-body')
  const eyebrow = element('p', 'bc-eyebrow')
  eyebrow.append(element('span', 'bc-eyebrow-dot'), 'Book club kit management')
  const title = element('h1', 'bc-hero-title', 'Run book-club kits without the spreadsheets.')
  title.id = 'article-title'
  title.tabIndex = -1
  const actions = element('div', 'bc-hero-actions')
  const explore = element('a', 'bc-pill bc-pill-outline', 'See how it works')
  explore.href = '#bc-how-it-works'
  explore.addEventListener('click', event => {
    event.preventDefault()
    const target = page.querySelector<HTMLElement>('#bc-how-it-works')!
    target.scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth', block: 'start' })
    target.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true })
  })
  actions.append(appLink('bc-pill bc-pill-white', 'Try app', true), explore)
  heroBody.append(
    eyebrow,
    title,
    element('p', 'bc-hero-lead', 'Book Club Paradise brings reading preferences, kit stock, meeting schedules and circulation into one place, so your team spends less time juggling lists and more time getting great books to readers.'),
    actions,
    element('p', 'bc-hero-note', 'Made for library staff. Explore it now with fictional demo data.'),
  )
  const heroVisual = element('div', 'bc-hero-visual')
  const promoCard = element('div', 'bc-video-card')
  const player = element('iframe')
  player.src = promo.src
  player.title = promo.title
  player.allow = 'autoplay; fullscreen; picture-in-picture; clipboard-write; encrypted-media; web-share'
  player.referrerPolicy = 'strict-origin-when-cross-origin'
  player.allowFullscreen = true
  promoCard.append(player)
  heroVisual.append(promoCard)
  hero.append(heroBody, heroVisual)

  // Benefits
  const benefitList = element('ul', 'bc-benefits')
  benefitList.setAttribute('aria-label', 'Highlights')
  for (const item of benefits) {
    const card = element('li', 'bc-benefit')
    const tile = element('span', 'bc-icon-tile')
    tile.innerHTML = icon(item.icon)
    card.append(tile, element('p', 'bc-benefit-title', item.title), element('p', '', item.text))
    benefitList.append(card)
  }

  // Story and steps
  const story = element('section', 'bc-story')
  const storyCopy = element('div', 'bc-story-copy')
  storyCopy.append(
    element('span', 'hm-badge', 'Why Book Club Paradise'),
    element('h2', 'bc-story-title', 'Less juggling. More reading.'),
    element('p', '', 'Running book-club kits usually means preferences in one place, stock in another and a calendar somewhere else. Keeping them in step is slow, and one change can ripple through a whole year of meetings.'),
    element('p', '', 'Book Club Paradise keeps every club’s choices, every kit and every meeting together, so a schedule starts from what clubs actually want and what you can actually lend.'),
  )
  const stepList = element('ol', 'bc-steps')
  steps.forEach((step, index) => {
    const li = element('li', 'bc-step')
    const number = element('span', 'bc-step-number', String(index + 1))
    number.setAttribute('aria-hidden', 'true')
    const body = element('div')
    body.append(element('h3', '', step.title), element('p', '', step.text))
    li.append(number, body)
    stepList.append(li)
  })
  story.append(storyCopy, stepList)

  // Feature rows
  const featureSection = element('section', 'bc-features')
  featureSection.id = 'bc-how-it-works'
  const header = element('div', 'bc-section-header')
  const featuresTitle = element('h2', 'bc-section-title', 'From reading choices to returned kits')
  featuresTitle.tabIndex = -1
  header.append(featuresTitle, element('p', 'bc-section-lead', 'One place to gather preferences, plan the year and keep every kit moving.'))
  const rows = element('div', 'bc-feature-list')
  features.forEach((feature, index) => {
    const row = element('article', `bc-feature-row${index % 2 === 1 ? ' is-reversed' : ''}`)
    const text = element('div', 'bc-feature-text')
    text.append(
      element('span', 'bc-feature-tag', feature.tag),
      element('h3', 'bc-feature-title', feature.title),
      element('p', 'bc-feature-desc', feature.text),
      appLink('bc-arrow-link', 'Try it in the app', true),
    )
    const visual = element('div', 'bc-feature-visual')
    visual.append(feature.phone ? phonePanel(feature.shot) : browserFrame(feature, reducedMotion, cleanups))
    row.append(text, visual)
    rows.append(row)
  })
  featureSection.append(header, rows)

  // Closing call to action
  const cta = element('section', 'bc-cta')
  cta.append(
    element('h2', 'bc-cta-title', 'Take a look around'),
    element('p', 'bc-cta-text', 'Open the app, choose a library service and explore as a fictional demo member. Staff management features need an administrator sign-in.'),
    appLink('bc-pill bc-pill-accent', 'Try app', true),
    element('p', 'bc-cta-note', 'A public prototype. Demo members are publicly selectable, so use fictional data only and never enter real names or sensitive information.'),
  )
  const disclaimer = element('p', 'bc-disclaimer', 'Screenshots show a demonstration library. Its clubs and members are fictional. Book titles and covers belong to their authors and publishers.')

  page.append(hero, benefitList, story, featureSection, cta, disclaimer)
  container.replaceChildren(page)
  return () => cleanups.forEach(cleanup => cleanup())
}

import { ArrowRight, BookOpen, CalendarDays, Package, Users } from 'lucide'
import { element, icon } from './ui'

// First-pass content for the Book Club Paradise companion app. Replace with final copy when available.
export const bookClubAppUrl = 'https://bookclubparadise.app/'

const features = [
  {
    icon: Users,
    title: 'Manage your clubs',
    description: 'Keep every book club your library runs in one place, with its members, contact person, meeting branch and reading history.',
  },
  {
    icon: Package,
    title: 'Track book club kits',
    description: 'Record each kit’s title, number of copies and current location, and see at a glance which kits are available, on loan or overdue.',
  },
  {
    icon: CalendarDays,
    title: 'Schedule and book kits',
    description: 'Reserve kits for upcoming meetings, avoid double bookings and plan a club’s reading for the months ahead.',
  },
  {
    icon: BookOpen,
    title: 'Support discussion',
    description: 'Attach discussion notes, author information and reading-group questions to each title so clubs have what they need.',
  },
]

const steps = [
  { title: 'Sign in', description: 'Open Book Club Paradise and sign in with your library account.' },
  { title: 'Add your kits', description: 'Enter your book club kits, or import them from a spreadsheet.' },
  { title: 'Set up your clubs', description: 'Create a record for each club and add its contact details and meeting schedule.' },
  { title: 'Book kits for meetings', description: 'Assign kits to clubs, then track them as they are dispatched and returned.' },
]

export function renderBookClubsPage(container: HTMLElement): void {
  const page = element('section', 'book-clubs-page')

  const intro = element('header', 'bc-intro')
  const heading = element('h1', 'bc-title', 'Book clubs')
  heading.id = 'article-title'
  heading.tabIndex = -1
  const appLink = element('a', 'action-button bc-app-link')
  appLink.href = bookClubAppUrl
  appLink.target = '_blank'
  appLink.rel = 'noopener noreferrer'
  appLink.innerHTML = `<span>Open Book Club Paradise</span> ${icon(ArrowRight)}`
  intro.append(
    element('span', 'hm-badge', 'Book Club Paradise'),
    heading,
    element('p', 'article-summary', 'Book Club Paradise is a companion app to Collection Paradise. Use it to track and manage your library’s book clubs and book club kits, from first booking through to return.'),
    appLink,
  )

  const featureSection = element('section', 'bc-section')
  featureSection.setAttribute('aria-labelledby', 'bc-features-title')
  const featureTitle = element('h2', '', 'What you can do')
  featureTitle.id = 'bc-features-title'
  const grid = element('div', 'bc-feature-grid')
  for (const item of features) {
    const card = element('article', 'bc-feature-card')
    const iconWrap = element('span', 'bc-feature-icon')
    iconWrap.innerHTML = icon(item.icon)
    card.append(iconWrap, element('h3', '', item.title), element('p', '', item.description))
    grid.append(card)
  }
  featureSection.append(featureTitle, grid)

  const stepsSection = element('section', 'bc-section')
  stepsSection.setAttribute('aria-labelledby', 'bc-steps-title')
  const stepsTitle = element('h2', '', 'Getting started')
  stepsTitle.id = 'bc-steps-title'
  const list = element('ol', 'bc-steps')
  for (const step of steps) {
    const li = element('li')
    li.append(element('strong', '', step.title), element('span', '', step.description))
    list.append(li)
  }
  stepsSection.append(stepsTitle, list)

  page.append(intro, featureSection, stepsSection)
  container.replaceChildren(page)
}

import { ArrowRight } from 'lucide'
import { heroLayout, watchButton } from './hero'
import { deviceFrame, renderLanding } from './landing'
import type { LandingChapter } from './landing'
import { loopVideo, shotImage, sized } from './loop-video'
import type { Shot } from './loop-video'
import { element, icon } from './ui'

// Book Club Paradise is Collection Paradise's sister app, so this page shares the home page's layout (landing.ts).
// Pictures are in public/book-clubs; the feature videos are large, so they stream from the app's own site.
export const bookClubAppUrl = 'https://bookclubparadise.app/'
const videoBase = 'https://bookclubparadise.app/media/'

type Chapter = LandingChapter & {
  device: 'phone' | 'desk'
  /** The picture, or the still shown until the video plays. */
  shot: Shot
  /** A silent loop at <videoBase><loop>.webm and .mp4. */
  loop?: string
}

const shot = (file: string, width: number, height: number, alt: string): Shot => ({ src: `book-clubs/${file}`, width, height, alt })

// The video is hosted on Vimeo; to replace it, change src to the new video's player URL (including its h= key),
// then check each chapter's start time below.
const promo = {
  src: 'https://player.vimeo.com/video/1255738542?h=18be50d573&autopause=0',
  title: 'Book Club Paradise Promo',
}

const heroShots = {
  desk: shot('club-calendar.webp', 1280, 800, 'A club’s shareable schedule, with pickup, meeting and return dates marked on calendars beside each book’s cover.'),
  phone: shot('member-ranking.webp', 780, 1688, 'A member’s ranked book choices on a phone.'),
}

// One section per part of the video, in the same order. This list makes both the chapter buttons and the sections.
const chapters: Chapter[] = [
  {
    name: 'Gather', start: 15.6, title: 'Hear from every club', device: 'phone',
    description: 'Members rank the titles they would like to read, with covers, genres and vibes to help them choose. Autosave keeps their choices safe, or they can draft changes and save when ready. Club leaders review the group’s ranking and finalise it.',
    shot: shot('member-ranking.webp', 780, 1688, 'A member’s phone screen showing their ranked book choices as numbered covers.'),
  },
  {
    name: 'Compare', start: 33.2, title: 'See demand across all your clubs', device: 'desk', loop: 'preference-demo',
    description: 'Compare every club’s ranking side by side. Spot the titles several clubs want, see what each club has been assigned, and sort or hide rows and columns. Export the comparison as CSV, PDF or an HTML snapshot to share.',
    shot: shot('preference-demo-poster.webp', 1280, 800, 'A short silent video: a member ranks book covers in their choices, then staff sort the preference grid by one club’s ranking to compare demand across clubs.'),
  },
  {
    name: 'Schedule', start: 48.5, title: 'Turn preferences into a draft schedule', device: 'desk', loop: 'schedule-highlight',
    description: 'Set each club’s cadence, meeting day and pickup timing once, then generate a full year of meetings that respects reading history, kit availability, loan windows and turnaround. Prioritise clubs or kit utilisation, review each club’s fairness score, adjust any meeting, then publish when you are ready. If a loan looks tight, open it to see why and trace the title through every club’s schedule.',
    shot: shot('schedule-highlight-poster.webp', 1280, 800, 'A short silent video: a flagged meeting is opened to show a turnaround warning, then its title is highlighted and a line traces that book through the schedules of five clubs.'),
  },
  {
    name: 'Track', start: 85, title: 'Know where every kit is', device: 'desk',
    description: 'Manage titles, kits, copy counts, barcodes and genre and vibe labels. See each kit’s loans on a calendar, and record pickups, deliveries, returns and inspections so staff always know what is out and what is back.',
    shot: shot('kit-calendar.webp', 1440, 900, 'A kit’s twelve-month calendar with coloured bars showing the days it is out on loan.'),
  },
  {
    name: 'Share', start: 100.3, title: 'Give members and clubs a clear view', device: 'desk', loop: 'club-share',
    description: 'Every club gets a shareable schedule with calendars that mark pickup, meeting and return dates beside each book’s cover. Staff can also export schedules and one-page club handouts as PDF.',
    shot: shot('club-calendar.webp', 1280, 800, 'A short silent video: staff copy a club’s shareable schedule link, scroll the overview calendars with each book cover, then export the compact PDF to send to the club.'),
  },
]

function appLink(className: string, label: string): HTMLAnchorElement {
  const link = element('a', className, label)
  link.href = bookClubAppUrl
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  link.insertAdjacentHTML('beforeend', ` ${icon(ArrowRight)}`)
  return link
}

function picture(item: Shot, eager = false): HTMLElement {
  const screen = element('div', 'hm-screen')
  sized(screen, item)
  const img = shotImage(item)
  if (eager) img.loading = 'eager'
  screen.append(img)
  return screen
}

function heroDevices(): HTMLElement {
  const devices = element('div', 'hm-hero-devices')
  devices.append(deviceFrame('desk', picture(heroShots.desk, true)), deviceFrame('phone', picture(heroShots.phone, true)))
  return devices
}

export function renderBookClubsPage(container: HTMLElement): () => void {
  return renderLanding(container, {
    className: 'book-clubs-page',
    video: promo,
    hero: watchVideo => heroLayout({
      eyebrow: 'Book club kit management',
      title: 'Run book-club kits without the spreadsheets.',
      lead: 'Book Club Paradise brings reading preferences, kit stock, meeting schedules and circulation into one place, so your team spends less time juggling lists and more time getting great books to readers.',
      actions: [appLink('hero-btn primary-pill-btn', 'Try app'), watchButton(watchVideo)],
      note: 'Made for library staff. Explore it now with fictional demo data.',
      visual: heroDevices(),
    }),
    intro: {
      title: 'From reading choices to returned kits',
      lead: 'One place to gather preferences, plan the year and keep every kit moving. Watch it in just over two minutes, or jump straight to the part you need.',
    },
    chapters,
    chapterLink: () => appLink('hm-feature-link', 'Try it in the app'),
    chapterMedia: ({ device, shot: still, loop }, options) => deviceFrame(device, loop
      ? loopVideo(still, [
        { src: `${videoBase}${loop}.webm?v=1`, type: 'video/webm' },
        { src: `${videoBase}${loop}.mp4?v=1`, type: 'video/mp4' },
      ], options)
      : picture(still)),
    closing: {
      title: 'Less juggling. More reading.',
      text: 'Open the app, choose a library service and explore as a fictional demo member. Staff management features need an administrator sign-in.',
      actions: [appLink('hero-btn primary-pill-btn', 'Try app')],
      notes: [
        'A public prototype. Demo members are publicly selectable, so use fictional data only and never enter real names or sensitive information.',
        'Screenshots show a demonstration library. Its clubs and members are fictional. Book titles and covers belong to their authors and publishers.',
      ],
    },
  })
}

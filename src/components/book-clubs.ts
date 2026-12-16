import { ArrowRight } from 'lucide'
import { heroLayout, watchButton } from './hero'
import { deviceFrame, renderLanding } from './landing'
import type { LandingChapter } from './landing'
import { loopVideo, shotImage, sized } from './loop-video'
import type { Shot } from './loop-video'
import { element, icon } from './ui'
import { appPath } from '../wiki'

// Book Club Paradise is Collection Paradise's sister app, so this page shares the home page's layout (landing.ts).
// Pictures and silent loops are in public/book-clubs, cut from the promo video's recordings by
// scripts/book-club-media.mjs, so they match the video.
export const bookClubAppUrl = 'https://bookclubparadise.app/'

type Chapter = LandingChapter & {
  device: 'phone' | 'tablet' | 'desk'
  /** The picture, or the still shown until the loop plays. */
  shot: Shot
  /** A silent loop at public/book-clubs/<loop>.mp4; its still is shot. */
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
  desk: shot('schedule-grid.webp', 1280, 800, 'A year of book-club meetings on one screen: a row of book covers for each club, one for every month.'),
  phone: shot('member-schedule.webp', 780, 1688, 'A member’s schedule on a phone, with the year’s first and next meetings and a calendar marking pickup, meeting and return dates.'),
}

// One section per part of the video, in the same order. This list makes both the chapter buttons and the sections.
// Generate also covers the video's Clashes chapter, and Share its Publish chapter.
const chapters: Chapter[] = [
  {
    name: 'Gather', start: 15.6, title: 'Every member gets a say', device: 'phone',
    description: 'Members browse the library’s titles on their phone, read each book’s description and discussion notes, and add the ones they’d love to read. Moving a favourite up the list takes a tap. Choices save automatically, or members can draft changes and save when ready. Club leaders finalise the club’s ranking.',
    shot: shot('member-ranking.webp', 780, 1688, 'A member’s ranked book choices on a phone, each cover numbered in order, with arrows to move a book up or down the list.'),
  },
  {
    name: 'Compare', start: 33.2, title: 'Know what every club wants to read', device: 'desk', loop: 'compare',
    description: 'See every club’s ranking side by side, sort by any club, and find the crowd-pleasers in Title demand. Check who has voted, hide clubs or titles to focus, and export the comparison as CSV, PDF or HTML.',
    shot: shot('compare.webp', 1280, 800, 'A short silent video: staff scroll a grid of every club’s ranking for each title, sort it by one club, open Title demand to see the titles most clubs want, then check each club’s voting progress.'),
  },
  {
    name: 'Generate', start: 48.5, title: 'A year of meetings, filled for you', device: 'desk', loop: 'generate',
    description: 'Choose whether to favour clubs or kit use, then generate a year of meetings, each with a kit. Schedules build on every club’s ranking and reading history, and respect kit availability, loan windows and turnaround. If a loan looks tight, the clash is flagged and explained. Trace the book across every club, pick a kit that’s free, and save the fix to your draft.',
    shot: shot('generate.webp', 1280, 800, 'A short silent video: staff generate a schedule and an empty year fills with book covers, then a flagged kit clash is opened, explained, and its book traced across five clubs.'),
  },
  {
    name: 'Kits', start: 85, title: 'Know where every kit is', device: 'tablet',
    description: 'See each kit’s loans on a calendar, day by day. Hand a kit over in a tap with the due date set for you. When it’s back, check it in, noting the copies returned and any damage. Every step stays in the kit’s history, alongside titles, barcodes, and genre and vibe labels.',
    shot: shot('kit-calendar.webp', 1280, 894, 'A kit’s loan calendar on a tablet, with a bar under each day it is out on loan.'),
  },
  {
    name: 'Share', start: 100.3, title: 'Keep every club in the loop', device: 'desk', loop: 'share',
    description: 'Changes stay in a draft until you check and publish them, so members only see a finished schedule. Then send each member a link to their own schedule, with pickup, meeting and return dates beside every cover. Or print a one-page schedule for each club.',
    shot: shot('share.webp', 1280, 800, 'A short silent video: staff review the draft’s changes and publish them, view every meeting date on one calendar, then copy a member’s link to their own schedule.'),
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
      ? loopVideo(still, [{ src: appPath(`book-clubs/${loop}.mp4`, import.meta.env.BASE_URL), type: 'video/mp4' }], options)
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

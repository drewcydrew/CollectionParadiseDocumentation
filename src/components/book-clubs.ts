import { ArrowRight } from 'lucide'
import { heroLayout, watchButton } from './hero'
import { deviceFrame, renderLanding } from './landing'
import type { LandingChapter } from './landing'
import { loopVideo, shotImage, sized } from './loop-video'
import type { Shot } from './loop-video'
import { element, icon } from './ui'
import { appPath } from '../wiki'

// Book Club Paradise is a free, lightweight sister app to Collection Paradise (the paid product), so this page shares the
// home page's layout (landing.ts) in its lighter tone, and closes by pointing back to Collection Paradise.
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
  heading: 'Book Club Paradise overview',
  /** In seconds, for the "Watch the overview" button. */
  length: 131,
}

const heroShots = {
  desk: shot('schedule-grid.webp', 1280, 800, 'A year of book-club meetings on one screen: a row of book covers for each club, one for every month.'),
  phone: shot('member-schedule.webp', 780, 1688, 'A member’s schedule on a phone, with the year’s first and next meetings and a calendar marking pickup, meeting and return dates.'),
}

// One section per part of the video, in the same order. This list makes the sections, the links to them and the
// video's chapter buttons.
// Generate also covers the video's Clashes chapter, and Share its Publish chapter.
const chapters: Chapter[] = [
  {
    name: 'Gather', start: 15.6, title: 'Every member gets a say', device: 'phone',
    description: 'Members browse the library’s titles on their phone and rank the ones they’d love to read. Club leaders then finalise the club’s list.',
    shot: shot('member-ranking.webp', 780, 1688, 'A member’s ranked book choices on a phone, each cover numbered in order, with arrows to move a book up or down the list.'),
  },
  {
    name: 'Compare', start: 33.2, title: 'Know what every club wants to read', device: 'desk', loop: 'compare',
    description: 'See every club’s ranking side by side and find the titles most clubs want. Check who has voted, and export the comparison to share.',
    shot: shot('compare.webp', 1280, 800, 'A short silent video: staff scroll a grid of every club’s ranking for each title, sort it by one club, open Title demand to see the titles most clubs want, then check each club’s voting progress.'),
  },
  {
    name: 'Generate', start: 48.5, title: 'A year of meetings, filled for you', device: 'desk', loop: 'generate',
    description: 'Generate a year of meetings that respects every club’s choices, reading history and kit availability. If a loan looks tight, the clash is flagged and explained, so you can fix it first.',
    shot: shot('generate.webp', 1280, 800, 'A short silent video: staff generate a schedule and an empty year fills with book covers, then a flagged kit clash is opened, explained, and its book traced across five clubs.'),
  },
  {
    name: 'Kits', start: 85, title: 'Know where every kit is', device: 'tablet',
    description: 'See each kit’s loans on a calendar, and hand it over or check it back in with a tap. Every pickup, return and damage note stays in the kit’s history.',
    shot: shot('kit-calendar.webp', 1280, 894, 'A kit’s loan calendar on a tablet, with a bar under each day it is out on loan.'),
  },
  {
    name: 'Share', start: 100.3, title: 'Keep every club in the loop', device: 'desk', loop: 'share',
    description: 'Changes stay in a draft until you publish them, so members only see a finished schedule. Then send each member a link to their own schedule, or print one page per club.',
    shot: shot('share.webp', 1280, 800, 'A short silent video: staff review the draft’s changes and publish them, view every meeting date on one calendar, then copy a member’s link to their own schedule.'),
  },
]

function appLink(): HTMLAnchorElement {
  const link = element('a', 'hero-btn primary-pill-btn', 'Try app')
  link.href = bookClubAppUrl
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  link.insertAdjacentHTML('beforeend', ` ${icon(ArrowRight)}`)
  return link
}

function siteLink(className: string, text: string, path: string): HTMLAnchorElement {
  const link = element('a', `hero-btn ${className}`, text)
  link.href = appPath(path, import.meta.env.BASE_URL)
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
    tone: 'light',
    video: promo,
    hero: (watch, length) => heroLayout({
      badge: 'Free',
      eyebrow: 'From the makers of Collection Paradise',
      title: 'Run book clubs without the spreadsheets.',
      lead: 'Book Club Paradise is a free, lightweight app for library book clubs. Members rank what they’d like to read, and staff plan the year’s meetings and keep every kit moving.',
      actions: [appLink(), watchButton(`Watch the overview · ${length}`, watch)],
      note: 'Made for library staff. Explore it now with fictional demo data.',
      visual: heroDevices(),
    }),
    intro: {
      title: 'From reading choices to returned kits',
      lead: 'One place to gather preferences, plan the year and keep every kit moving.',
    },
    chapters,
    chapterMedia: ({ device, shot: still, loop }, options) => deviceFrame(device, loop
      ? loopVideo(still, [{ src: appPath(`book-clubs/${loop}.mp4`, import.meta.env.BASE_URL), type: 'video/mp4' }], options)
      : picture(still)),
    closing: {
      title: 'Free for book clubs. Ready when you are.',
      text: 'Open the app, choose a library service and explore as a fictional demo member. Staff features need an administrator sign-in.',
      actions: [appLink()],
      partner: {
        eyebrow: 'Collection Paradise',
        title: 'Need the whole collection, not just book clubs?',
        text: 'Collection Paradise is our full collection management platform for public libraries: what to weed, move, promote and buy.',
        actions: [
          siteLink('primary-pill-btn', 'Explore Collection Paradise', ''),
          siteLink('outline-pill-btn', 'Request a demo', 'demo'),
        ],
      },
      notes: [
        'Book Club Paradise is a public prototype. Demo members are publicly selectable, so use fictional data only and never enter real names or sensitive information.',
        'Screenshots show a demonstration library. Its clubs and members are fictional. Book titles and covers belong to their authors and publishers.',
      ],
    },
  })
}

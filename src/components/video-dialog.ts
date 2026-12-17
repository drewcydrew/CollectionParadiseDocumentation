import { X } from 'lucide'
import { element, icon } from './ui'
import { vimeoPlayer } from './vimeo-player'
import type { VimeoPlayer } from './vimeo-player'

export type VideoChapter = { name: string; start: number }

export interface VideoDialogOptions {
  /** A Vimeo player URL, including its h= key. */
  src: string
  /** The iframe's title, for screen readers. */
  title: string
  /** The heading shown above the player. */
  heading: string
  chapters: VideoChapter[]
}

export interface VideoDialog {
  element: HTMLDialogElement
  /** Opens the player and plays from a time in seconds. Focus returns to opener when it closes. */
  open(seconds: number, opener?: HTMLElement | null): void
  dispose(): void
}

export function clock(seconds: number): string {
  const whole = Math.floor(seconds)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

let dialogCount = 0

// The demo video in a pop-up, so watching it never moves the page. The Vimeo player is only created on first open,
// so it costs nothing until someone asks for it. Closing pauses it; reopening carries on in the same player.
export function videoDialog({ src, title, heading, chapters }: VideoDialogOptions): VideoDialog {
  const dialog = element('dialog', 'hm-player')
  const headingId = `hm-player-title-${++dialogCount}`
  dialog.setAttribute('aria-labelledby', headingId)

  const head = element('div', 'hm-player-head')
  const headingNode = element('h2', 'hm-player-title', heading)
  headingNode.id = headingId
  const close = element('button', 'hm-player-close')
  close.type = 'button'
  close.innerHTML = icon(X)
  close.setAttribute('aria-label', 'Close video')
  close.title = 'Close video'
  head.append(headingNode, close)

  const screen = element('div', 'hm-player-screen')

  const list = element('ul', 'hm-player-chapters')
  list.setAttribute('aria-label', 'Chapters')

  let player: VimeoPlayer | undefined
  let opener: HTMLElement | null | undefined
  const playFrom = (seconds: number) => {
    if (!player) {
      const frame = element('iframe')
      frame.src = src
      frame.title = title
      frame.allow = 'autoplay; fullscreen; picture-in-picture; clipboard-write; encrypted-media; web-share'
      frame.referrerPolicy = 'strict-origin-when-cross-origin'
      frame.allowFullscreen = true
      player = vimeoPlayer(frame)
      screen.append(frame)
    }
    player.playFrom(seconds)
  }

  for (const chapter of chapters) {
    const item = element('li')
    const button = element('button', 'hm-chapter')
    button.type = 'button'
    button.append(element('span', '', chapter.name), ' ', element('span', 'hm-chapter-time', clock(chapter.start)))
    button.addEventListener('click', () => playFrom(chapter.start))
    item.append(button)
    list.append(item)
  }

  dialog.append(head, screen, list)

  const shut = () => {
    if (typeof dialog.close === 'function') dialog.close()
    else if (dialog.hasAttribute('open')) {
      dialog.removeAttribute('open')
      dialog.dispatchEvent(new Event('close'))
    }
  }
  close.addEventListener('click', shut)
  // A click on the backdrop lands on the dialog itself; clicks inside land on its children.
  dialog.addEventListener('click', event => { if (event.target === dialog) shut() })
  const onClose = () => {
    player?.pause()
    document.documentElement.classList.remove('has-video-dialog')
    opener?.focus({ preventScroll: true })
    opener = undefined
  }
  dialog.addEventListener('close', onClose)

  return {
    element: dialog,
    open(seconds, from = document.activeElement as HTMLElement | null) {
      opener = from
      if (!dialog.open) {
        if (typeof dialog.showModal === 'function') dialog.showModal()
        else dialog.setAttribute('open', '')
        document.documentElement.classList.add('has-video-dialog')
      }
      playFrom(seconds)
      close.focus({ preventScroll: true })
    },
    dispose() {
      player?.pause()
      dialog.removeEventListener('close', onClose)
      if (dialog.open) shut()
      document.documentElement.classList.remove('has-video-dialog')
      player?.dispose()
    },
  }
}

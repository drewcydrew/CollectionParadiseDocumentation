import { element } from './ui'
import { vimeoPlayer } from './vimeo-player'

export interface InlineVideoOptions {
  /** A Vimeo player URL, including its h= key. */
  src: string
  /** The iframe's title, for screen readers. */
  title: string
}

export interface InlineVideo {
  element: HTMLElement
  dispose(): void
}

// A Vimeo video embedded in the page, showing the cover Vimeo gives it until it is played. It pauses when another
// video on the page starts, such as the pop-up's.
export function inlineVideo({ src, title }: InlineVideoOptions): InlineVideo {
  const box = element('div', 'inline-video')
  const frame = element('iframe')
  frame.src = src
  frame.title = title
  frame.allow = 'autoplay; fullscreen; picture-in-picture; clipboard-write; encrypted-media; web-share'
  frame.referrerPolicy = 'strict-origin-when-cross-origin'
  frame.allowFullscreen = true
  const player = vimeoPlayer(frame)
  box.append(frame)
  return {
    element: box,
    dispose() {
      player.pause()
      player.dispose()
    },
  }
}

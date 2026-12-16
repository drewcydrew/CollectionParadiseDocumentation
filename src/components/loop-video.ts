import { Pause, Play } from 'lucide'
import { appPath } from '../wiki'
import { element, icon } from './ui'

export type Shot = { src: string; width: number; height: number; alt: string }
export type VideoSource = { src: string; type: string }

export function prefersReducedMotion(): MediaQueryList {
  return typeof matchMedia === 'function'
    ? matchMedia('(prefers-reduced-motion: reduce)')
    : ({ matches: true, addEventListener() {}, removeEventListener() {} } as unknown as MediaQueryList)
}

export function sized(node: HTMLElement, { width, height }: Shot) {
  node.style.aspectRatio = `${width} / ${height}`
}

export function shotImage(item: Shot): HTMLImageElement {
  const img = element('img', 'bc-media-fill')
  img.src = appPath(item.src, import.meta.env.BASE_URL)
  img.alt = item.alt
  img.width = item.width
  img.height = item.height
  img.loading = 'lazy'
  img.decoding = 'async'
  return img
}

export interface LoopOptions {
  reducedMotion: MediaQueryList
  cleanups: (() => void)[]
  /** Show the still first, and only download the video when it is about to scroll into view. */
  lazy?: boolean
}

// A silent looping demonstration. It plays only while on screen, never autoplays for people who prefer reduced
// motion, and always has a visible pause control (WCAG 2.2.2). If the video fails it falls back to the still.
export function loopVideo(item: Shot, sources: VideoSource[], { reducedMotion, cleanups, lazy = false }: LoopOptions): HTMLElement {
  const frame = element('div', 'bc-video')
  sized(frame, item)
  const player = element('video', 'bc-media-fill')
  player.muted = true
  player.loop = true
  player.playsInline = true
  player.disablePictureInPicture = true
  let loaded = false
  const load = () => {
    if (loaded) return
    loaded = true
    for (const { src, type } of sources) {
      const node = element('source')
      node.src = src
      node.type = type
      player.append(node)
    }
  }
  if (lazy) {
    player.preload = 'none'
    player.setAttribute('aria-hidden', 'true')
    frame.classList.add('is-lazy')
  } else {
    player.preload = 'metadata'
    player.poster = appPath(item.src, import.meta.env.BASE_URL)
    player.setAttribute('aria-label', item.alt)
    load()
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
    if (playing && visible) {
      load()
      void player.play()?.catch((error: unknown) => {
        // Scrolling away pauses a video that is still starting; that is not a refusal to play.
        if (error instanceof DOMException && error.name === 'AbortError') return
        choice = false
        sync()
      })
    } else player.pause()
  }
  const flip = () => { choice = !wantsPlay(); sync() }
  toggle.addEventListener('click', flip)
  player.addEventListener('click', flip)
  player.addEventListener('error', () => frame.replaceChildren(shotImage(item)), true)
  reducedMotion.addEventListener('change', sync)
  cleanups.push(() => reducedMotion.removeEventListener('change', sync))
  if (typeof IntersectionObserver === 'undefined') visible = !lazy
  else {
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync() }, { threshold: 0.35 })
    observer.observe(frame)
    cleanups.push(() => observer.disconnect())
  }
  cleanups.push(() => player.pause())
  sync()
  if (lazy) frame.append(shotImage(item))
  frame.append(player, toggle)
  return frame
}

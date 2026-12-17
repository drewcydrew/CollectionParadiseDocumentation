const origin = 'https://player.vimeo.com'

export interface VimeoPlayer {
  /** Plays from a time in seconds. A request made before the player has loaded runs as soon as it is ready. */
  playFrom(seconds: number): void
  /** Pauses, and cancels a play request still waiting for the player to load. */
  pause(): void
  dispose(): void
}

// Vimeo's postMessage API, which is all that jumping to a chapter needs. Call before the iframe is added to the page.
export function vimeoPlayer(frame: HTMLIFrameElement): VimeoPlayer {
  let ready = false
  let pending: number | undefined
  const send = (method: string, value?: number) => frame.contentWindow?.postMessage(JSON.stringify({ method, value }), origin)
  const play = (seconds: number) => {
    send('setCurrentTime', seconds)
    send('play')
  }
  const onMessage = (event: MessageEvent) => {
    if (event.origin !== origin || event.source !== frame.contentWindow) return
    let data: { event?: string; method?: string } | undefined
    try { data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data } catch { return }
    if (data?.event !== 'ready' && data?.method !== 'ping') return
    ready = true
    if (pending === undefined) return
    play(pending)
    pending = undefined
  }
  window.addEventListener('message', onMessage)
  return {
    playFrom(seconds) {
      if (ready) return play(seconds)
      pending = seconds
      frame.loading = 'eager'
      send('ping')
    },
    pause() {
      pending = undefined
      if (ready) send('pause')
    },
    dispose: () => window.removeEventListener('message', onMessage),
  }
}

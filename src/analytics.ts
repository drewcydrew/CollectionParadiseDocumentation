import type { Entry } from './wiki'

type GoogleTag = (...args: unknown[]) => void

export type PageContext =
  | { group: 'main' | 'support' | 'demo' | 'homenew' | 'bookclubs' }
  | { group: 'documentation'; entry?: Entry }

declare global {
  interface Window {
    dataLayer?: IArguments[]
    gtag?: GoogleTag
  }
}

const measurementId = (import.meta.env.VITE_GA_MEASUREMENT_ID ?? 'G-B3P5739VNV').trim()
const enabled = import.meta.env.PROD && /^G-[A-Z0-9]+$/.test(measurementId)
let initialized = false
let previousLocation = ''
let previousBrowserPath = ''
let previousWasError = false

function sanitizedUrl(value: string): string {
  if (!value) return ''
  try {
    const url = new URL(value, location.origin)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return ''
    return `${url.origin}${url.pathname}`
  } catch { return '' }
}

export function trackPageView(path: string, context: PageContext, isError = false): void {
  if (!enabled) return
  try {
    const pageLocation = sanitizedUrl(path)
    const browserPath = location.pathname.replace(/\/+$/, '') || '/'
    const duplicate = previousLocation === pageLocation ||
      (previousBrowserPath === browserPath && (previousWasError || isError))
    const referrer = previousLocation || sanitizedUrl(document.referrer)
    previousLocation = pageLocation
    previousBrowserPath = browserPath
    previousWasError = isError
    if (duplicate) return

    const entry = context.group === 'documentation' ? context.entry : undefined
    const metadata = {
      page_location: pageLocation,
      page_referrer: referrer,
      page_title: document.title,
      content_group: context.group,
      documentation_section: entry?.section.title ?? '',
      documentation_article: entry?.article.title ?? '',
    }
    if (!initialized) {
      window.dataLayer = window.dataLayer || []
      window.gtag = window.gtag || function (..._args: unknown[]) {
        window.dataLayer!.push(arguments)
      }
      window.gtag('js', new Date())
      window.gtag('config', measurementId, {
        send_page_view: false,
        ...metadata,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
      })
      const script = document.createElement('script')
      script.async = true
      script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`
      document.head.append(script)
      initialized = true
    }
    window.gtag!('set', metadata)
    window.gtag!('event', 'page_view', {
      send_to: measurementId,
      ...metadata,
    })
  } catch (error) {
    console.warn('Unable to send Google Analytics page view.', error)
  }
}
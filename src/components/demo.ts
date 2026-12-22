import { Send } from 'lucide'
import { element, icon } from './ui'
import { supportEndpoint } from './support'
import { appUrl, bookClubAppUrl, CONTACT_EMAIL } from './shell'

const defaultEndpoint = 'https://collection-paradise-dev-server.onrender.com/api/support-tickets/anonymous'
let cooldownUntil = 0

/** One of the apps a request can be for. */
export type DemoApp = 'collection-paradise' | 'book-clubs'
/** What a request is for: one app, or both. /demo?app=book-clubs and /demo?app=both pick those; anything else is Collection Paradise. */
export type DemoChoice = DemoApp | 'both'

export function demoAppFromSearch(search: string): DemoChoice {
  const app = new URLSearchParams(search).get('app')
  return app === 'book-clubs' || app === 'both' ? app : 'collection-paradise'
}

// Book Club Paradise is free to try once we have someone's details. After a request goes through, this browser
// remembers it, so the book clubs page's Try app buttons then open the app directly.
const bookClubAccessKey = 'bcp-access'

export function hasBookClubAccess(): boolean {
  try { return localStorage.getItem(bookClubAccessKey) === '1' } catch { return false }
}

function rememberBookClubAccess() {
  try { localStorage.setItem(bookClubAccessKey, '1') } catch { /* storage unavailable: they see the form next time */ }
}

type AppCopy = {
  name: string
  /** One line on its card. */
  summary: string
  heading: string
  intro: string
  /** Starts the request's subject, before the organization. */
  subject: string
  messageLabel: string
  messageRequired: boolean
  /** Introduces the message in the request we receive. */
  messageHeading: string
  thanksTitle: string
  thanks: string
  link: { text: string; href: string }
  /** Also shows the app's address as text, to copy. */
  showAddress: boolean
}

const apps: Record<DemoChoice, AppCopy> = {
  'collection-paradise': {
    name: 'Collection Paradise',
    summary: 'Collection management for public libraries. We’ll arrange a demo.',
    heading: 'Request a demo',
    intro: 'Please complete the form below and a member of our team will reach out to you shortly to schedule a demo.',
    subject: 'Demo request',
    messageLabel: 'How can we help your library?',
    messageRequired: true,
    messageHeading: 'How can we help their library?',
    thanksTitle: 'Thank you!',
    thanks: 'Someone will be in touch with you shortly. If you\'ve been given an access code then feel free to try out the web app in the meantime.',
    link: { text: 'Try the web app', href: appUrl },
    showAddress: false,
  },
  'book-clubs': {
    name: 'Book Club Paradise',
    summary: 'Book clubs for libraries. Get the app’s link straight away.',
    heading: 'Try Book Club Paradise',
    intro: 'Tell us a little about your library and you’ll get the app’s link straight away.',
    subject: 'Book Club Paradise access',
    messageLabel: 'Anything you’d like us to know?',
    messageRequired: false,
    messageHeading: 'Anything they’d like us to know?',
    thanksTitle: 'Thanks for your interest!',
    thanks: 'You can start exploring Book Club Paradise straight away: open it below and look around as a fictional demo member. Someone from our team will also be in touch to talk further.',
    link: { text: 'Open Book Club Paradise', href: bookClubAppUrl },
    showAddress: true,
  },
  both: {
    name: 'Collection Paradise and Book Club Paradise',
    summary: '',
    heading: 'Request a demo',
    intro: 'Complete the form below and you’ll get Book Club Paradise’s link straight away. A member of our team will also reach out to schedule a Collection Paradise demo.',
    subject: 'Demo request + Book Club Paradise access',
    messageLabel: 'How can we help your library?',
    messageRequired: true,
    messageHeading: 'How can we help their library?',
    thanksTitle: 'Thank you!',
    thanks: 'You can start exploring Book Club Paradise straight away: open it below and look around as a fictional demo member. Someone from our team will be in touch shortly to schedule your Collection Paradise demo.',
    link: { text: 'Open Book Club Paradise', href: bookClubAppUrl },
    showAddress: true,
  },
}

/** The apps that get a card, in order. */
const cardApps: DemoApp[] = ['collection-paradise', 'book-clubs']

const jobFunctions = [
  'Librarian', 'Library manager / director', 'Collection development', 'Acquisitions',
  'Cataloguing / metadata', 'IT / systems', 'Administration', 'Other',
]

type FieldConfig = { name: string; label: string; limit: number; kind: 'input' | 'select' | 'textarea'; type?: string; options?: string[] }

const fieldConfigs: FieldConfig[] = [
  { name: 'firstName', label: 'First name', limit: 80, kind: 'input' },
  { name: 'lastName', label: 'Last name', limit: 80, kind: 'input' },
  { name: 'email', label: 'Email', limit: 254, kind: 'input', type: 'email' },
  { name: 'organization', label: 'Organization', limit: 120, kind: 'input' },
  { name: 'jobFunction', label: 'Job function', limit: 80, kind: 'select', options: jobFunctions },
  { name: 'message', label: 'How can we help your library?', limit: 1500, kind: 'textarea' },
]

export interface DemoPageOptions {
  /** The app, or both, chosen when the page opens. */
  app?: DemoChoice
  endpoint?: string
  /** Called when the visitor changes which apps are ticked, after the address has been updated to match. */
  onAppChange?: (app: DemoChoice) => void
}

export function renderDemoPage(container: HTMLElement, {
  app: initialApp = 'collection-paradise',
  endpoint: endpointValue = import.meta.env.VITE_DEMO_API_URL ?? import.meta.env.VITE_SUPPORT_API_URL ?? defaultEndpoint,
  onAppChange,
}: DemoPageOptions = {}): () => void {
  const endpoint = supportEndpoint(endpointValue)
  let app = initialApp
  const section = element('section', 'support-page demo-page')
  const heading = element('h1')
  heading.id = 'article-title'
  heading.tabIndex = -1
  const intro = element('p', 'article-summary')
  const form = element('form', 'support-form demo-form')
  form.noValidate = true
  form.autocomplete = 'off'

  // Checkboxes, though most visitors want one app: a click or tap switches to that card's app, and pressing and
  // holding a card (or Shift/Ctrl/Cmd-clicking it) adds or removes it, so both can be chosen. From the keyboard,
  // Space ticks and unticks as on any checkbox. At least one app always stays chosen.
  const choice = element('fieldset', 'demo-app-choice')
  const hint = element('legend', 'demo-app-hint', 'Press and hold to choose both')
  const options = element('div', 'demo-app-options')
  /** Whether the next click on a box comes from a pointer, rather than the keyboard. */
  let pointerClick = false
  /** Set once a press has been held long enough, so the click that ends it does nothing more. */
  let held = false
  let holdTimer: ReturnType<typeof setTimeout> | undefined
  let holdStart = { x: 0, y: 0 }
  const cancelHold = () => {
    clearTimeout(holdTimer)
    holdTimer = undefined
  }
  const boxes = cardApps.map(value => {
    const option = element('label', 'demo-app-option')
    const box = element('input')
    box.type = 'checkbox'
    box.name = 'app'
    box.value = value
    box.checked = app === value || app === 'both'
    option.addEventListener('pointerdown', event => {
      if (event.button > 0 || box.disabled) return
      pointerClick = true
      held = false
      holdStart = { x: event.clientX, y: event.clientY }
      cancelHold()
      holdTimer = setTimeout(() => {
        holdTimer = undefined
        held = true
        toggle(value)
      }, 500)
    })
    option.addEventListener('pointermove', event => {
      if (holdTimer && Math.hypot(event.clientX - holdStart.x, event.clientY - holdStart.y) > 10) cancelHold()
    })
    for (const type of ['pointerup', 'pointerleave', 'pointercancel']) option.addEventListener(type, cancelHold)
    // Holding a card on a touch screen would otherwise open the browser's menu.
    option.addEventListener('contextmenu', event => {
      if (holdTimer || held) event.preventDefault()
    })
    box.addEventListener('keydown', () => {
      pointerClick = false
      held = false
    })
    box.addEventListener('click', event => {
      const fromPointer = pointerClick
      pointerClick = false
      if (held) {
        held = false
        event.preventDefault()
        return
      }
      cancelHold()
      if (!fromPointer || event.shiftKey || event.ctrlKey || event.metaKey) toggle(value)
      else choose(value)
    })
    option.append(box, element('span', 'demo-app-name', apps[value].name), element('span', 'demo-app-summary', apps[value].summary))
    options.append(option)
    return box
  })
  choice.append(hint, options)

  /** Ticks the boxes for a choice and, when it has changed, shows its wording and updates the address. */
  function choose(next: DemoChoice) {
    for (const box of boxes) box.checked = next === 'both' || box.value === next
    if (next === app) return
    app = next
    const url = new URL(location.href)
    if (app === 'collection-paradise') url.searchParams.delete('app')
    else url.searchParams.set('app', app)
    history.replaceState(history.state, '', url)
    applyApp()
    onAppChange?.(app)
  }
  /** Adds or removes one app, keeping at least one chosen. */
  function toggle(value: DemoApp) {
    choose(app === 'both' ? cardApps.find(other => other !== value)! : app === value ? value : 'both')
  }
  form.append(choice)

  const fields = fieldConfigs.map(config => {
    const field = element('div', 'support-field')
    const label = element('label')
    label.htmlFor = `demo-${config.name}`
    const star = element('span', 'demo-required', '*')
    star.setAttribute('aria-hidden', 'true')
    const text = element('span', '', config.label)
    label.append(star, text)
    let input: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    if (config.kind === 'select') {
      const select = element('select')
      select.append(new Option(`-- Select ${config.label.toLowerCase()} --`, ''))
      for (const option of config.options!) select.append(new Option(option, option))
      input = select
    } else if (config.kind === 'textarea') {
      const area = element('textarea')
      area.rows = 6
      area.maxLength = config.limit
      input = area
    } else {
      const text = element('input')
      text.type = config.type ?? 'text'
      text.maxLength = config.limit
      if (config.type === 'email') text.inputMode = 'email'
      input = text
    }
    input.id = label.htmlFor
    input.name = config.name
    input.required = true
    const error = element('p', 'support-field-error')
    error.id = `${input.id}-error`
    input.setAttribute('aria-describedby', error.id)
    const clear = () => {
      input.setCustomValidity('')
      input.removeAttribute('aria-invalid')
      error.textContent = ''
    }
    input.addEventListener('input', clear)
    input.addEventListener('change', clear)
    field.append(label, input, error)
    form.append(field)
    return { input, error, config, star, text, clear }
  })
  const message = fields.find(field => field.config.name === 'message')!

  const submit = element('button', 'action-button support-submit demo-submit')
  submit.type = 'submit'
  submit.innerHTML = `${icon(Send)} <span>Submit</span>`
  const status = element('p', 'support-status')
  status.setAttribute('role', 'status')
  status.setAttribute('aria-live', 'polite')
  status.tabIndex = -1
  const countdown = element('p', 'support-cooldown')
  const fallback = element('p', 'support-fallback', 'Prefer email? Contact ')
  const email = element('a', '', CONTACT_EMAIL)
  email.href = `mailto:${CONTACT_EMAIL}`
  fallback.append(email, '.')
  form.append(submit, status, countdown)
  section.append(heading, intro, form, fallback)
  container.replaceChildren(section)

  /** Shows the chosen app's wording. What has been typed is kept. */
  function applyApp() {
    const copy = apps[app]
    heading.textContent = copy.heading
    intro.textContent = copy.intro
    form.setAttribute('aria-label', copy.heading)
    message.text.textContent = copy.messageLabel
    message.input.required = copy.messageRequired
    message.star.hidden = !copy.messageRequired
    if (!copy.messageRequired) message.clear()
  }
  applyApp()

  let disposed = false
  let pending = false
  let controller: AbortController | undefined
  let timeout: ReturnType<typeof setTimeout> | undefined
  const refresh = () => {
    const seconds = Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000))
    submit.disabled = !endpoint || pending || seconds > 0
    submit.querySelector('span')!.textContent = pending ? 'Sending...' : 'Submit'
    countdown.textContent = seconds ? `You can send another request in ${seconds} seconds.` : ''
  }
  const report = (message: string, state: string) => {
    status.textContent = message
    status.dataset.state = state
    status.focus({ preventScroll: true })
  }
  const uncertain = () => {
    cooldownUntil = Date.now() + 60000
    report('Delivery could not be confirmed. Your request may have been received; sending it again could create a duplicate.', 'unknown')
  }
  const showThanks = (copy: AppCopy) => {
    const thanks = element('div', 'demo-thanks')
    thanks.setAttribute('role', 'status')
    thanks.tabIndex = -1
    const title = element('h2', 'support-form-title', copy.thanksTitle)
    const body = element('p', 'article-summary', copy.thanks)
    const link = element('a', 'action-button demo-app-link', copy.link.text)
    link.href = copy.link.href
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    thanks.append(title, body, link)
    if (copy.showAddress) {
      const address = element('p', 'demo-app-address', 'The app’s address is ')
      address.append(element('strong', '', copy.link.href), '.')
      thanks.append(address)
    }
    form.replaceWith(thanks)
    fallback.remove()
    thanks.focus({ preventScroll: true })
  }
  if (!endpoint) status.textContent = 'Requests are currently unavailable. Please contact us by email.'
  const timer = setInterval(refresh, 1000)
  refresh()

  form.addEventListener('submit', async event => {
    event.preventDefault()
    if (!endpoint || pending || cooldownUntil > Date.now()) return
    for (const { input, error, config } of fields) {
      const value = input.value.trim()
      const invalid = (input.required && !value) || value.length > config.limit
        || (config.name === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))
      if (invalid) {
        const label = config.name === 'message' ? apps[app].messageLabel : config.label
        error.textContent = config.name === 'email'
          ? 'Enter a valid email address of at most 254 characters.'
          : config.kind === 'select' ? `Select a value for ${label}.`
            : input.required ? `${label} is required (up to ${config.limit} characters).` : `${label} can be up to ${config.limit} characters.`
        input.setCustomValidity(error.textContent)
        input.setAttribute('aria-invalid', 'true')
        input.reportValidity()
        input.focus()
        return
      }
    }
    const copy = apps[app]
    const v = Object.fromEntries(fields.map(({ input, config }) => [config.name, input.value.trim()]))
    const subject = `${copy.subject}: ${v.organization}`.slice(0, 160)
    const description = [
      `App: ${copy.name}`,
      `Name: ${v.firstName} ${v.lastName}`,
      `Email: ${v.email}`,
      `Organization: ${v.organization}`,
      `Job function: ${v.jobFunction}`,
      ...(v.message ? ['', copy.messageHeading, v.message] : []),
    ].join('\n')
    const controls = [...fields.map(({ input }) => input), ...boxes]
    pending = true
    controls.forEach(control => { control.disabled = true })
    form.setAttribute('aria-busy', 'true')
    status.textContent = 'Sending your request...'
    status.dataset.state = 'pending'
    refresh()
    controller = new AbortController()
    timeout = setTimeout(() => controller?.abort(), 45000)
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        credentials: 'omit',
        redirect: 'error',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject, description, includeContactDetails: true, email: v.email }),
        signal: controller.signal,
      })
      const data: unknown = await response.json().catch(() => null)
      if (disposed) return
      const result = data && typeof data === 'object' && !Array.isArray(data)
        ? data as Record<string, unknown> : undefined
      if (response.status === 202 && result?.success === true && result.deliveryStatus === 'accepted') {
        cooldownUntil = Date.now() + 60000
        if (copy !== apps['collection-paradise']) rememberBookClubAccess()
        showThanks(copy)
      } else if (response.status === 429) {
        const retry = result?.retryAfter ?? response.headers.get('Retry-After')
        const seconds = typeof retry === 'number' || typeof retry === 'string' ? Number(retry) : NaN
        cooldownUntil = Date.now() + (Number.isFinite(seconds) && seconds > 0 ? Math.min(Math.ceil(seconds), 86400) : 60) * 1000
        report('Please wait before sending another request. Your details have been kept.', 'limited')
      } else if (result?.deliveryStatus === 'unknown' || response.ok || !result) {
        uncertain()
      } else {
        const message = typeof result.error === 'string' ? result.error.slice(0, 1000) : 'Your request failed. Please try again later.'
        report(message, 'error')
      }
    } catch {
      if (!disposed) uncertain()
    } finally {
      clearTimeout(timeout)
      if (!disposed) {
        pending = false
        controls.forEach(control => { control.disabled = false })
        form.removeAttribute('aria-busy')
        refresh()
      }
    }
  })

  return () => {
    disposed = true
    if (pending) cooldownUntil = Math.max(cooldownUntil, Date.now() + 60000)
    controller?.abort()
    clearTimeout(timeout)
    clearInterval(timer)
    cancelHold()
  }
}

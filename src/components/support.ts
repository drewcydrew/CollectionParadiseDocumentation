import { Send } from 'lucide'
import { element, icon } from './ui'

const defaultEndpoint = 'https://collection-paradise-dev-server.onrender.com/api/support-tickets/anonymous'
let cooldownUntil = 0

export function supportEndpoint(value: string): string | undefined {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password || url.hash || url.search) return undefined
    return url.href
  } catch { return undefined }
}

export function renderSupportPage(
  container: HTMLElement,
  endpointValue = import.meta.env.VITE_SUPPORT_API_URL ?? defaultEndpoint
): () => void {
  const endpoint = supportEndpoint(endpointValue)
  const section = element('section', 'support-page')
  const heading = element('h1', '', 'Support')
  heading.id = 'article-title'
  heading.tabIndex = -1
  const intro = element('p', 'article-summary', 'If a Microsoft Teams team has been set up for your tenancy, feel free to use it to get in touch with us directly. You can also use the form below to send us a quick message.')
  const form = element('form', 'support-form')
  form.noValidate = true
  form.autocomplete = 'off'
  const formHeading = element('h2', 'support-form-title', 'Send a message')
  formHeading.id = 'support-form-title'
  form.setAttribute('aria-labelledby', formHeading.id)
  const formLead = element('p', 'support-form-lead', 'You do not need to sign in or provide any personally identifiable information.')
  form.append(formHeading, formLead)
  const fields = [
    { name: 'subject', label: 'Subject', limit: 160, tag: 'input' as const },
    { name: 'email', label: 'Contact email (optional)', limit: 254, tag: 'input' as const },
    { name: 'description', label: 'Message', limit: 3000, tag: 'textarea' as const },
  ].map(config => {
    const field = element('div', 'support-field')
    const label = element('label', '', config.label)
    label.htmlFor = `support-${config.name}`
    const input = element(config.tag)
    input.id = label.htmlFor
    input.name = config.name
    input.required = config.name !== 'email'
    input.maxLength = config.limit
    if (input instanceof HTMLInputElement) {
      input.type = config.name === 'email' ? 'email' : 'text'
      if (config.name === 'email') input.inputMode = 'email'
    }
    else input.rows = 8
    const error = element('p', 'support-field-error')
    error.id = `${input.id}-error`
    input.setAttribute('aria-describedby', error.id)
    input.addEventListener('input', () => {
      input.setCustomValidity('')
      input.removeAttribute('aria-invalid')
      error.textContent = ''
    })
    field.append(label, input, error)
    if (config.name === 'email') {
      const hint = element('p', 'support-field-hint', 'Only add an email address if you would like us to get back to you. Otherwise, leave this blank. You do not need to include personal information in your message.')
      hint.id = `${input.id}-hint`
      input.after(hint)
      input.setAttribute('aria-describedby', `${hint.id} ${error.id}`)
    }
    form.append(field)
    return { input, error, config }
  })
  const privacy = element('p', 'support-privacy', 'Messages are sent to our support team in Microsoft Teams. If you provide an email address, the service also includes its configured tenancy reference. Please avoid including sensitive information. Service providers may record operational information, such as your IP address.')
  if (import.meta.env.PROD && /^G-[A-Z0-9]+$/.test((import.meta.env.VITE_GA_MEASUREMENT_ID ?? 'G-B3P5739VNV').trim())) {
    privacy.append(' This site also uses Google Analytics cookies to measure page visits. We do not send your form contents to Google Analytics.')
  }
  const submit = element('button', 'action-button support-submit')
  submit.type = 'submit'
  submit.innerHTML = `${icon(Send)} <span>Send message</span>`
  const status = element('p', 'support-status')
  status.setAttribute('role', 'status')
  status.setAttribute('aria-live', 'polite')
  status.tabIndex = -1
  const countdown = element('p', 'support-cooldown')
  const fallback = element('p', 'support-fallback', 'Prefer email? Contact ')
  const email = element('a', '', 'contact@collectionparadise.com.au')
  email.href = 'mailto:contact@collectionparadise.com.au'
  fallback.append(email, '.')
  form.append(privacy, submit, status, countdown)
  section.append(heading, intro, form, fallback)
  container.replaceChildren(section)
  let disposed = false
  let pending = false
  let controller: AbortController | undefined
  let timeout: ReturnType<typeof setTimeout> | undefined
  const refresh = () => {
    const seconds = Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000))
    submit.disabled = !endpoint || pending || seconds > 0
    submit.querySelector('span')!.textContent = pending ? 'Sending...' : 'Send message'
    countdown.textContent = seconds ? `You can send another message in ${seconds} seconds.` : ''
  }
  const report = (message: string, state: string) => {
    status.textContent = message
    status.dataset.state = state
    status.focus({ preventScroll: true })
  }
  const uncertain = () => {
    cooldownUntil = Date.now() + 60000
    report('Delivery could not be confirmed. Your message may have been received; sending it again could create a duplicate.', 'unknown')
  }
  if (!endpoint) status.textContent = 'Support submission is currently unavailable. Please contact us by email.'
  const timer = setInterval(refresh, 1000)
  refresh()
  form.addEventListener('submit', async event => {
    event.preventDefault()
    if (!endpoint || pending || cooldownUntil > Date.now()) return
    for (const { input, error, config } of fields) {
      const value = input.value.trim()
      const isEmail = config.name === 'email'
      if (value.length > config.limit || (isEmail ? value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) : !value)) {
        error.textContent = isEmail
          ? 'If provided, email must be a valid address of at most 254 characters.'
          : `${config.label} must contain 1-${config.limit} characters.`
        input.setCustomValidity(error.textContent)
        input.setAttribute('aria-invalid', 'true')
        input.reportValidity()
        input.focus()
        return
      }
    }
    const values = Object.fromEntries(fields.map(({ input, config }) => [config.name, input.value.trim()]))
    pending = true
    fields.forEach(({ input }) => { input.readOnly = true })
    form.setAttribute('aria-busy', 'true')
    status.textContent = 'Sending your message...'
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
        body: JSON.stringify({
          subject: values.subject,
          description: values.description,
          includeContactDetails: Boolean(values.email),
          ...(values.email ? { email: values.email } : {}),
        }),
        signal: controller.signal,
      })
      const data: unknown = await response.json().catch(() => null)
      if (disposed) return
      const result = data && typeof data === 'object' && !Array.isArray(data)
        ? data as Record<string, unknown> : undefined
      if (response.status === 202 && result?.success === true && result.deliveryStatus === 'accepted') {
        cooldownUntil = Date.now() + 60000
        form.reset()
        report('Your message has been accepted for processing.', 'accepted')
      } else if (response.status === 429) {
        const retry = result?.retryAfter ?? response.headers.get('Retry-After')
        const seconds = typeof retry === 'number' || typeof retry === 'string' ? Number(retry) : NaN
        cooldownUntil = Date.now() + (Number.isFinite(seconds) && seconds > 0 ? Math.min(Math.ceil(seconds), 86400) : 60) * 1000
        report('Please wait before sending another message. Your message has been kept.', 'limited')
      } else if (result?.deliveryStatus === 'unknown' || response.ok || !result) {
        uncertain()
      } else {
        const message = typeof result.error === 'string' ? result.error.slice(0, 1000) : 'Support submission failed. Please try again later.'
        report(message, 'error')
      }
    } catch {
      if (!disposed) uncertain()
    } finally {
      clearTimeout(timeout)
      if (!disposed) {
        pending = false
        fields.forEach(({ input }) => { input.readOnly = false })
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
  }
}
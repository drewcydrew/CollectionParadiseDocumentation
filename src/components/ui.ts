import { createElement } from 'lucide'
import { appPath, richText } from '../wiki'

export function element<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  className = '',
  text?: string
): HTMLElementTagNameMap[Tag] {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

export function icon(node: Parameters<typeof createElement>[0]): string {
  return createElement(node, { width: 20, height: 20, 'aria-hidden': 'true' }).outerHTML
}

export function formatted<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  text: string,
  className = '',
  base = '/'
): HTMLElementTagNameMap[Tag] {
  const node = element(tag, className)
  node.innerHTML = richText(text)
  for (const link of node.querySelectorAll<HTMLAnchorElement>('a[href]')) {
    const href = link.getAttribute('href')!
    if (/^\/docs(?:\/|#|\?|$)/.test(href)) {
      link.setAttribute('href', appPath(href, base))
    } else if (link.hasAttribute('download') && href.startsWith('/')) {
      link.setAttribute('href', appPath(href, base))
    }
  }
  return node
}

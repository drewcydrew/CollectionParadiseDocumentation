import { articlePath, searchSnippet } from '../wiki'
import type { Entry, Wiki } from '../wiki'
import { element } from './ui'

export interface SidebarOptions {
  container: HTMLElement
  statusEl: HTMLElement
  clearBtn: HTMLButtonElement
  wiki: Wiki | undefined
  searchIndex: Map<Entry, string>
  query: string
  selected: Entry | undefined
  base: string
}

export function renderSidebar({
  container,
  statusEl,
  clearBtn,
  wiki,
  searchIndex,
  query,
  selected,
  base,
}: SidebarOptions): void {
  container.replaceChildren()
  const trimmed = query.trim().toLowerCase()
  clearBtn.hidden = !query
  if (!wiki) {
    statusEl.textContent = ''
    return
  }
  let count = 0
  for (const section of wiki.sections) {
    const entries = wiki.entries.filter(
      entry => entry.section === section && (!trimmed || searchIndex.get(entry)!.toLowerCase().includes(trimmed))
    )
    if (!entries.length) continue
    count += entries.length
    const group = element('div', 'nav-group')
    const title = element('h3', 'nav-group-title', section.title)
    title.append(element('span', 'section-count', String(entries.length)))
    group.append(title)
    for (const entry of entries) {
      const link = element('a', 'article-link')
      link.href = articlePath(entry, base)
      if (entry === selected) link.setAttribute('aria-current', 'page')
      link.append(element('span', '', entry.article.title))
      if (trimmed) link.append(element('span', 'search-snippet', searchSnippet(searchIndex.get(entry)!, trimmed)))
      group.append(link)
    }
    container.append(group)
  }
  statusEl.textContent = trimmed
    ? `${count} matching ${count === 1 ? 'article' : 'articles'}`
    : `${wiki.entries.length} articles / ${wiki.sections.length} sections`
  if (trimmed && !count) container.append(element('p', 'empty-search', 'No matching articles.'))
}

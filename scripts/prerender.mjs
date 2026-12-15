// Writes a complete static HTML file for every public route into dist/, plus robots.txt and sitemap.xml,
// so search engines and link previews see real content without running JavaScript.
// Runs after `vite build` (see the build script in package.json).
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { JSDOM } from 'jsdom'
import { createServer, loadEnv } from 'vite'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dist = resolve(root, 'dist')

// Browser globals for the DOM components (and DOMPurify, which checks for `window` when it loads).
const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', { url: 'https://collectionparadise.com.au/' })
const { window } = dom
for (const key of Object.getOwnPropertyNames(window)) {
  if (!(key in globalThis)) {
    try { globalThis[key] = window[key] } catch { /* read-only global */ }
  }
}
for (const key of ['window', 'document', 'navigator', 'location', 'HTMLElement', 'Node']) {
  Object.defineProperty(globalThis, key, { value: window[key], configurable: true, writable: true })
}
globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} })

const mode = 'production'
const env = loadEnv(mode, root, 'VITE_')
const template = await readFile(resolve(dist, 'index.html'), 'utf8')
// Use the base the client bundle was built with (e.g. `vite build --base=/wiki/`).
const base = template.match(/src="([^"]*)assets\/index-[^"]+\.js"/)?.[1] ?? '/'
const server = await createServer({
  root,
  mode,
  base,
  logLevel: 'error',
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, ws: false },
})

try {
  const { prerenderSite } = await server.ssrLoadModule('/src/prerender.ts')
  const content = JSON.parse((await readFile(resolve(root, 'public/documentation-content.json'), 'utf8')).replace(/^\uFEFF/, ''))
  const pages = prerenderSite(template, content, { base, mediaBase: env.VITE_DOCS_MEDIA_BASE_URL ?? '' })
  for (const page of pages) {
    const file = resolve(dist, page.file)
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, page.html)
  }
  console.log(`Pre-rendered ${pages.length} files into dist/.`)
} finally {
  await server.close()
  window.close()
}

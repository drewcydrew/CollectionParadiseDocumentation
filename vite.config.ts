import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [{
    // Make `vite preview` serve pre-rendered pages the way the Render static host does: /docs/a/b returns
    // dist/docs/a/b/index.html (no redirect). Without this, preview falls back to the home page's index.html.
    name: 'static-host-directory-index',
    configurePreviewServer(server) {
      const outDir = resolve(server.config.root, server.config.build.outDir)
      const base = server.config.base
      server.middlewares.use((req, _res, next) => {
        const [path, query] = (req.url ?? '').split('?')
        if (path.startsWith(base) && !path.endsWith('/') && !/\.[a-z0-9]+$/i.test(path)) {
          let relative = ''
          try { relative = decodeURIComponent(path.slice(base.length)) } catch { /* leave malformed URLs alone */ }
          if (relative && !relative.includes('..') && existsSync(resolve(outDir, relative, 'index.html'))) {
            req.url = `${path}/index.html${query ? `?${query}` : ''}`
          }
        }
        next()
      })
    },
  }],
})

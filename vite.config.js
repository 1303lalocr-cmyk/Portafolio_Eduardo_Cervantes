import { defineConfig } from 'vite'
import fs from 'node:fs'
import path from 'node:path'
import config from './site.config.js'

const url = config.url.replace(/\/+$/, '')
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;')

function seo() {
  let out
  return {
    name: 'seo',
    configResolved(c) { out = path.resolve(c.root, c.build.outDir) },
    transformIndexHtml(html) {
      const u = esc(url)
      const tags = url
        ? `<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="${u}/">
<meta property="og:url" content="${u}/">
<meta property="og:image" content="${u}/og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">`
        : '<meta name="robots" content="noindex">'
      html = html.replace('<!--seo-->', tags)
      return html.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/, (_, a, json, b) => {
        const d = JSON.parse(json)
        if (url) {
          d.url = `${url}/`
          d['@id'] = `${url}/#pagina`
          d.mainEntity['@id'] = `${url}/#eduardo`
          d.mainEntity.url = `${url}/`
        }
        return a + JSON.stringify(d).replace(/</g, '\\u003c') + b
      })
    },
    closeBundle() {
      const w = (f, t) => fs.writeFileSync(path.join(out, f), t)
      if (!url) return w('robots.txt', 'User-agent: *\nAllow: /\n')
      // "*" ya permite a todos; los buscadores de IA se nombran para dejarlo explícito.
      const bots = ['*', 'OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot']
      w('robots.txt', `${bots.map((b) => `User-agent: ${b}`).join('\n')}\nAllow: /\n\nSitemap: ${url}/sitemap.xml\n`)
      w('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${esc(url)}/</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url></urlset>
`)
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [seo()],
  build: { target: 'es2022', chunkSizeWarningLimit: 700, assetsInlineLimit: 0 },
})

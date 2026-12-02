// Turns the content Markdown files into JS modules at build time.
//
// Conventions (see CLAUDE.md for how to write content):
// - Optional YAML front matter between `---` lines becomes `attributes`.
// - A paragraph holding exactly one image becomes a <figure>; the image title is the caption,
//   classes from `{.wide}` (markdown-it-attrs) go on the figure.
// - A paragraph holding exactly two images becomes <div class="pair"> with two figures.
// - Any path starting with `media/` (image src or front matter value) is an asset: the module
//   imports it so Vite copies and fingerprints it, and the exported values hold the final URL.
import MarkdownIt from 'markdown-it'
import markdownItAttrs from 'markdown-it-attrs'
import type { Token } from 'markdown-it'
import type { Plugin } from 'vite'
import { parse as parseYaml } from 'yaml'

export interface RenderedMarkdown {
  attributes: Record<string, unknown>
  html: string
  assets: string[]
}

const ASSET = /^media\//
const md = MarkdownIt({ html: true, typographer: false }).use(markdownItAttrs)

function figureHtml(img: Token): string {
  const esc = md.utils.escapeHtml
  const attr = (name: string) => { const v = img.attrGet(name); return v == null ? null : String(v) }
  const src = attr('src') ?? ''
  const title = attr('title')
  const cls = attr('class')
  const alt = md.renderer.renderInlineAsText(img.children ?? [], md.options, {})
  const caption = title ? `<figcaption>${esc(title)}</figcaption>` : ''
  return `<figure${cls ? ` class="${esc(cls)}"` : ''}><img src="${esc(src)}" alt="${esc(alt)}" loading="lazy">${caption}</figure>`
}

// Paragraphs made only of images (and whitespace) are replaced by figures.
md.core.ruler.push('figures', state => {
  const out: Token[] = []
  const t = state.tokens
  for (let i = 0; i < t.length; i++) {
    if (t[i].type === 'paragraph_open' && t[i + 1]?.type === 'inline' && t[i + 2]?.type === 'paragraph_close') {
      const kids = t[i + 1].children ?? []
      const images = kids.filter(k => k.type === 'image')
      const onlyImages = kids.every(k => k.type === 'image' || k.type === 'softbreak' || (k.type === 'text' && k.content.trim() === ''))
      if (onlyImages && (images.length === 1 || images.length === 2)) {
        const block = new state.Token('html_block', '', 0)
        block.content = images.length === 1
          ? figureHtml(images[0]) + '\n'
          : `<div class="pair">${images.map(figureHtml).join('')}</div>\n`
        out.push(block)
        i += 2
        continue
      }
    }
    out.push(t[i])
  }
  state.tokens = out
})

function splitFrontMatter(source: string): { data: Record<string, unknown>; body: string } {
  const m = /^---\r?\n([\s\S]*?)\r?\n?---\r?\n?/.exec(source)
  if (!m) return { data: {}, body: source }
  const data = (parseYaml(m[1]) ?? {}) as Record<string, unknown>
  return { data, body: source.slice(m[0].length) }
}

function collectAssets(value: unknown, into: string[]): void {
  if (typeof value === 'string') { if (ASSET.test(value) && !into.includes(value)) into.push(value) }
  else if (Array.isArray(value)) value.forEach(v => collectAssets(v, into))
  else if (value && typeof value === 'object') Object.values(value).forEach(v => collectAssets(v, into))
}

export function renderMarkdown(source: string): RenderedMarkdown {
  const { data, body } = splitFrontMatter(source)
  const html = md.render(body)
  const assets: string[] = []
  collectAssets(data, assets)
  for (const m of html.matchAll(/\b(?:src|href|poster)="(media\/[^"]+)"/g)) if (!assets.includes(m[1])) assets.push(m[1])
  return { attributes: data, html, assets }
}

const placeholder = (i: number) => `__ASSET_${i}__`

function swapAssets(value: unknown, assets: string[]): unknown {
  if (typeof value === 'string') { const i = assets.indexOf(value); return i >= 0 ? placeholder(i) : value }
  if (Array.isArray(value)) return value.map(v => swapAssets(v, assets))
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, swapAssets(v, assets)]))
  return value
}

export function markdownToModule(source: string): string {
  const { attributes, html, assets } = renderMarkdown(source)
  let htmlWithPlaceholders = html
  assets.forEach((a, i) => { htmlWithPlaceholders = htmlWithPlaceholders.split(`="${a}"`).join(`="${placeholder(i)}"`) })
  let htmlCode = JSON.stringify(htmlWithPlaceholders)
  let attrCode = JSON.stringify(swapAssets(attributes, assets))
  assets.forEach((_, i) => {
    htmlCode = htmlCode.split(placeholder(i)).join(`" + __asset${i} + "`)
    attrCode = attrCode.split(`"${placeholder(i)}"`).join(`__asset${i}`)
  })
  const imports = assets.map((a, i) => `import __asset${i} from ${JSON.stringify('./' + a)};`).join('\n')
  return `${imports}\nexport const attributes = ${attrCode};\nexport const html = ${htmlCode};\n`
}

export function markdownPlugin(): Plugin {
  return {
    name: 'content-markdown',
    transform(code, id) {
      if (!id.endsWith('.md')) return null
      return { code: markdownToModule(code), map: null }
    },
  }
}

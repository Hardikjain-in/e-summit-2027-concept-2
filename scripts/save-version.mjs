// Saves the current site as a numbered version: npm run save
// Each version gets one double-click HTML file plus a zip of all the code.
import { build } from 'vite'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'

const root = fileURLToPath(new URL('..', import.meta.url))
process.chdir(root)

// `npm run save` makes the next save. `npm run save -- 1` refreshes save 1.
let n = Number(process.argv[2]) || 0
if (!n) { n = 1; while (existsSync(`Saved Versions/Concept 2, save ${n}`)) n++ }
const dir = `Saved Versions/Concept 2, save ${n}`

const result = await build({
  logLevel: 'warn',
  build: { write: false, assetsInlineLimit: 1e9, cssCodeSplit: false, modulePreload: false, chunkSizeWarningLimit: 5000, rolldownOptions: { output: { codeSplitting: false } } },
})
const files = (Array.isArray(result) ? result[0] : result).output
const js = files.filter((f) => f.type === 'chunk')
const css = files.filter((f) => f.fileName.endsWith('.css'))
if (js.length !== 1 || css.length !== 1) throw new Error(`Expected one script and one stylesheet, got ${js.length} and ${css.length}`)

const icon = `data:image/svg+xml;base64,${readFileSync('public/favicon.svg').toString('base64')}`
const code = js[0].code.replace(/<\/script/gi, '<\\/script')
const html = String(files.find((f) => f.fileName === 'index.html').source)
  .replace(/\s*<script[^>]*src=[^>]*><\/script>/g, '')
  .replace(/\s*<link[^>]*rel="stylesheet"[^>]*>/g, '')
  .replace(/\s*<script id="open-by-double-click">[\s\S]*?<\/script>/, '')
  .replace('/favicon.svg', () => icon)
  .replace('</head>', () => `<style>${css[0].source}</style>\n</head>`)
  .replace('</body>', () => `<script type="module">${code}</script>\n</body>`)

mkdirSync(dir, { recursive: true })
writeFileSync(`${dir}/E SUMMIT 2027 - Concept 2.html`, html)
writeFileSync('E SUMMIT 2027 - Concept 2.html', html) // index.html opens this copy
rmSync(`${dir}/Full code.zip`, { force: true })
execFileSync('zip', ['-rqX', `${dir}/Full code.zip`, '.', '-x', 'node_modules/*', 'dist/*', 'Saved Versions/*', '*.DS_Store', '.git/*'])
console.log(`Saved ${dir}`)

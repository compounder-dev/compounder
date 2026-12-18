import { build } from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'))
const read = (file) => fs.readFileSync(file, 'utf8')
const embed = (file, type) => 'data:' + type + ';base64,' + fs.readFileSync(file).toString('base64')
fs.mkdirSync('cache', { recursive: true })
const logos = {}
for (const file of fs.readdirSync('assets/logos').sort()) {
  const base = file.split('.')[0],
    ext = file.split('.').pop()
  logos[base] = embed('assets/logos/' + file, 'image/' + (ext === 'svg' ? 'svg+xml' : ext))
}
const fonts = ['archivo', 'bricolage-grotesque', 'space-mono']
const fontCss = fonts
  .map(
    (f, i) =>
      `@font-face{font-family:${['Archivo', 'Bricolage', 'Mono'][i]};src:url(${embed('assets/' + f + '.woff2', 'font/woff2')}) format('woff2');font-weight:${i === 0 ? '100 900' : i === 1 ? '200 800' : '400'};font-display:swap}`,
  )
  .join('\n')
const licenses = [...fonts, 'icons']
  .map((f) => '/* ' + read('assets/' + f + '-LICENSE').replaceAll('*/', '* /') + ' */')
  .join('\n')
const props = {
  __BADGES__: JSON.stringify(logos),
  __KERNEL__: JSON.stringify(fs.readFileSync('assets/coach.wasm').toString('base64')),
}
for (const inline of [false, true]) {
  const out = await build({
    entryPoints: ['src/main.tsx'],
    target: ['safari16.4', 'chrome112'],
    platform: 'browser',
    bundle: true,
    minify: true,
    legalComments: 'inline',
    format: 'iife',
    write: false,
    charset: 'utf8',
    define: { ...props, __EMBED__: String(inline), 'process.env.NODE_ENV': '"production"' },
  })
  const css =
    fontCss +
    '\n' +
    read('src/optics.css') +
    '\n' +
    read('src/league.css') +
    '\n' +
    read('src/daily.css') +
    '\n' +
    read('src/glass.css') +
    '\n' +
    (inline
      ? read('src/embed.css')
      : read('src/phone.css') +
        '\n#league{--prism:url("' +
        embed('assets/compounder.webp', 'image/webp') +
        '")}') +
    '\n' +
    licenses
  const js = out.outputFiles[0].text
  if (/<\/script/i.test(js) || /<\/style/i.test(css)) throw Error('Unsafe inline content')
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="theme-color" content="#f4f3ef"><meta name="referrer" content="no-referrer"><title>Compounder · Fantasy League</title><style>${css}</style></head><body><div id="league"></div><script>${js}</script></body></html>`
  fs.writeFileSync(inline ? 'cache/inline.html' : 'Compounder.html', html)
  if (inline)
    fs.writeFileSync('cache/run.html', html.replace('<head>', '<head><meta name="start" content="run">'))
  console.log((inline ? 'Inline' : 'Offline') + ' · ' + Math.round(Buffer.byteLength(html) / 1024) + ' KiB')
}
await build({
  entryPoints: [
    'src/game.ts',
    'src/links.ts',
    'src/memory.ts',
    'src/five.ts',
    'src/day.ts',
    'src/deals.ts',
    'cloud/club.ts',
    'cloud/quote.ts',
    'src/assets.ts',
    'src/operator.ts',
  ],
  outdir: 'cache/modules',
  entryNames: '[name]',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  define: { ...props, __EMBED__: 'false' },
})

import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

// Production and the browser tests assemble the public entry and wallet
// surfaces identically. Never add league data or member state to this map.
export function surfaces(host) {
  const read = (path) => readFileSync(path, 'utf8')
  const common = read('src/optics.css')
  const files = new Map()
  for (const font of ['bricolage-grotesque', 'archivo']) {
    const filename = font + '.woff2'
    files.set(filename, readFileSync('assets/' + filename))
  }
  files.set('compounder.webp', readFileSync('assets/compounder.webp'))
  files.set('join.js', read('cloud/join.js'))
  for (const icon of ['icon.svg', 'icon.png']) files.set(icon, readFileSync('deploy/' + icon))
  const version = (name) =>
    '/' + name + '?v=' + createHash('sha256').update(files.get(name)).digest('hex').slice(0, 14)
  const brandIcons = (html) =>
    html.replaceAll('/icon.svg', version('icon.svg')).replaceAll('/icon.png', version('icon.png'))
  files.set('app.webmanifest', brandIcons(read('deploy/app.webmanifest')))
  const notices = ['archivo', 'bricolage-grotesque']
    .map((font) => '/* ' + read('assets/' + font + '-LICENSE').replaceAll('*/', '* /') + ' */')
    .join('\n')
  const css = [common, read('cloud/enter.css'), notices].join('\n')
  let enter = read('cloud/enter.html').replace('/* ENTRY_STYLES */', () => css)
  // Reuse the entry fonts and artwork when the private app mounts. The
  // offline build keeps the same files embedded for airplane mode.
  const resources = []
  for (const [name, bytes] of files) {
    if (!name.endsWith('.woff2') && !name.endsWith('.webp')) continue
    const type = name.endsWith('.webp') ? 'image/webp' : 'font/woff2'
    const url = version(name)
    enter = enter.replaceAll('/' + name, url)
    resources.push(['data:' + type + ';base64,' + bytes.toString('base64'), url])
  }
  const hostedStyles = (source) =>
    resources.reduce((sheet, [inline, url]) => sheet.replaceAll(inline, url), source)
  files.set('enter.html', brandIcons(enter))
  files.set('wallet.html', brandIcons(read('cloud/wallet.html').replaceAll('__LEAGUE__', host)))
  files.set('wallet.css', common + '\n' + read('cloud/wallet.css'))
  files.set('wallet.js', read('cloud/wallet.js'))
  const digest = createHash('sha256')
  for (const data of files.values()) digest.update(data)
  return { files, hostedStyles, brandIcons, hash: digest.digest('hex') }
}

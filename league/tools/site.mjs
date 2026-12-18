import { readFileSync, writeFileSync, copyFileSync, mkdirSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
const folder = resolve(process.argv[2] || 'cache/site')
const out = folder + '/public'
mkdirSync(out, { recursive: true })
for (const file of ['icon.svg', 'icon.png', 'app.webmanifest'])
  if (existsSync('deploy/' + file)) copyFileSync('deploy/' + file, out + '/' + file)
copyFileSync('deploy/vercel.json', folder + '/vercel.json')
const meta =
  '<meta name="robots" content="noindex,nofollow,noarchive"><meta name="standalone-venue" content="1"><link rel="manifest" href="/app.webmanifest"><link rel="icon" href="/icon.svg"><link rel="apple-touch-icon" href="/icon.png"><meta name="apple-mobile-web-app-capable" content="yes">'
const html = readFileSync('Compounder.html', 'utf8').replace('<head>', '<head>' + meta)
writeFileSync(out + '/index.html', html)
writeFileSync(out + '/robots.txt', 'User-agent: *\nDisallow: /\n')
console.log('Built a standalone phone app in ' + out)

import {
  LocalData,
  Match,
  Company,
  board,
  rank,
  fundName,
  capital,
  getCompany,
  pct,
  usd,
  compact,
  sign,
  current,
  readable,
} from './game'

const black = '#211a14',
  cream = '#fbf8ee'
async function emblem(ctx: CanvasRenderingContext2D, c: Company, x: number, y: number, r: number) {
  ctx.save()
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = c.bg
  ctx.fill()
  ctx.clip()
  let src = __BADGES__[c.id] || __BADGES__[c.icon]
  if (src?.startsWith('data:image/svg+xml;')) {
    const svg = atob(src.split(',')[1]).replace(
      '<svg ',
      '<svg width="128" height="128" fill="' + c.fg + '" ',
    )
    src = 'data:image/svg+xml;base64,' + btoa(svg)
  }
  try {
    if (!src) throw Error()
    const img = new Image()
    img.src = src
    await img.decode()
    const side = r * (__BADGES__[c.id] ? 1.88 : 1.34)
    ctx.drawImage(img, x - side / 2, y - side / 2, side, side)
  } catch {
    ctx.fillStyle = c.fg
    ctx.font = '700 29px Archivo'
    ctx.textAlign = 'center'
    ctx.fillText(c.name.slice(0, 2), x, y + 10)
  }
  ctx.restore()
}
// A standalone result, with no tokens, invite IDs, player email or other players' lineups.
export async function createPoster(m: Match, s: LocalData, seat: number) {
  await document.fonts.ready
  const el = document.createElement('canvas')
  el.width = 1080
  el.height = 1350
  const ctx = el.getContext('2d')
  if (!ctx) throw Error('Image export is unavailable here.')
  const b = board(m.board),
    standings = rank(m, b.to, s),
    row = standings.find((a) => a.seat === seat)!
  const brite = ['#ff723f', '#f8bbd3', '#d0ee6c'][seat]
  const name = row.name === 'You' ? 'My fund' : row.name
  const write = (
    value: string,
    x: number,
    y: number,
    font: string,
    color: string,
    max = 928,
    right = false,
  ) => {
    ctx.font = font
    ctx.fillStyle = color
    ctx.textAlign = right ? 'right' : 'left'
    if (ctx.measureText(value).width > max * 1.35) {
      const arr = Array.from(value)
      while (arr.length && ctx.measureText(arr.join('') + '…').width > max * 1.25) arr.pop()
      value = arr.join('') + '…'
    }
    ctx.fillText(value, x, y, max)
  }
  ctx.fillStyle = cream
  ctx.fillRect(0, 0, el.width, el.height)
  ctx.fillStyle = brite
  ctx.fillRect(0, 0, 1080, 464)
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, 1080, 464)
  ctx.clip()
  ctx.lineWidth = 1.4
  ctx.strokeStyle = 'rgba(45,24,9,.27)'
  for (let i = 0; i < 72; i++) {
    ctx.beginPath()
    ctx.ellipse(952, 210, 255, 109, (i * Math.PI) / 72, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(-10, 364 + i * 1.9)
    ctx.bezierCurveTo(320, 258 + i * 7.1, 581, 404 - i * 6.6, 1100, 233 - i)
    ctx.strokeStyle = 'rgba(45,24,9,.1)'
    ctx.stroke()
  }
  ctx.restore()
  for (let x = 0; x <= 1080; x += 28) {
    ctx.beginPath()
    ctx.arc(x, 464, 7, 0, Math.PI * 2)
    ctx.fillStyle = cream
    ctx.fill()
  }
  write('compounder', 66, 95, '800 54px Archivo', black)
  write('FANTASY LEAGUE', 1010, 93, '400 28px Mono', black, 460, true)
  write(name, 66, 202, '750 60px Bricolage', black)
  write(usd(row.value), 62, 338, '800 131px Bricolage', black)
  write(
    pct(row.gain / capital) + '   /   ' + (b.live ? 'ONGOING' : b.short.toUpperCase()),
    68,
    412,
    '400 34px Mono',
    black,
  )
  write(b.live ? 'Latest standings' : b.title, 68, 564, '750 47px Bricolage', black, 650)
  write(
    m.people.length === 1 ? 'SOLO' : '#' + row.place + ' OF ' + m.people.length,
    1012,
    560,
    '400 29px Mono',
    black,
    292,
    true,
  )
  for (let i = 0; i < row.parts.length; i++) {
    const p = row.parts[i],
      c = getCompany(p.id, s.pitches),
      y = 662 + i * 119
    await emblem(ctx, c, 112, y, 42)
    write(c.name, 184, y + 2, '750 43px Archivo', black, 484)
    write(
      (c.marks ? 'Private' : c.id) + '   /   ' + compact(p.initial),
      184,
      y + 40,
      '500 27px Archivo',
      '#676257',
      500,
    )
    write(
      sign(p.gain),
      1012,
      y + 14,
      '750 45px Archivo',
      p.gain < 0 ? '#c74426' : p.gain > 0 ? '#007252' : black,
      314,
      true,
    )
    ctx.strokeStyle = '#ddddd2'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(68, y + 61)
    ctx.lineTo(1012, y + 61)
    ctx.stroke()
  }
  const time = b.live
    ? 'Public closes through ' + readable(s.quotes.at(-1)?.date || current, true)
    : readable(b.from, true) + ' – ' + readable(b.to, true)
  write(time, 68, 1268, '550 28px Archivo', black)
  write(
    'Simulated $1M. Private marks track company valuations.',
    68,
    1310,
    '500 27px Archivo',
    '#636053',
    950,
  )
  return new Promise<Blob>((res, rej) =>
    el.toBlob((b) => (b ? res(b) : rej(Error('Could not export image.'))), 'image/png'),
  )
}

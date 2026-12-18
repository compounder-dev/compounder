;(() => {
  const q = (s) => document.querySelector(s)
  const glyphs = {
    email: 'M5 5h14q2 0 2 2v10q0 2-2 2H5q-2 0-2-2V7q0-2 2-2zm-2 2 8 6a1.8 1.8 0 0 0 2 0l8-6',
    password:
      'M6 10h12a1.9 1.9 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7q0-2 2-2zm1 0V8a5 5 0 1 1 10 0v2m-5 4v3',
    name: 'M16.5 7A4.5 4.5 0 1 1 7.5 7a4.5 4.5 0 0 1 9 0zM4 21v-1c0-3.5 3.2-5.5 8-5.5s8 2 8 5.5v1',
    code: 'm10 3-4 18m12-18-4 18M4 9h17M3 15h17',
    pin: 'M6 10h12a1.9 1.9 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7q0-2 2-2zm1 0V8a5 5 0 1 1 10 0v2m-5 4v3',
    invite: 'm10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2m3 6a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
    show: 'M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7S2 12 2 12zm13.2 0a3.2 3.2 0 1 1-6.4 0 3.2 3.2 0 1 1 6.4 0',
    hide: 'M3 3l18 18M9 5.5A10 10 0 0 1 12 5c6.2 0 10 7 10 7s-.96 1.8-3 3.6M6 7C3 9 2 12 2 12s3.8 7 10 7q2.7 0 5-1.4M10 10a3 3 0 0 0 4 4',
    arrow: 'M4 12h16m-7-7 7 7-7 7',
  }
  function glyph(id) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    for (const [k, v] of Object.entries({
      width: 20,
      height: 20,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'stroke-width': 1.65,
      'aria-hidden': 'true',
    }))
      svg.setAttribute(k, v)
    const p = document.createElementNS(svg.namespaceURI, 'path')
    p.setAttribute('d', glyphs[id])
    svg.append(p)
    return svg
  }
  function toggle(input) {
    const eye = document.createElement('button'),
      what = input.name === 'pin' ? 'PIN' : 'password'
    eye.className = 'eye'
    eye.type = 'button'
    function reveal(visible) {
      input.type = visible ? 'text' : 'password'
      eye.setAttribute('aria-label', (visible ? 'Hide ' : 'Show ') + what)
      eye.setAttribute('aria-pressed', String(visible))
      eye.replaceChildren(glyph(visible ? 'hide' : 'show'))
    }
    reveal(false)
    eye.onpointerdown = (e) => {
      if (document.activeElement === input) e.preventDefault()
    }
    eye.onclick = () => reveal(input.type === 'password')
    return eye
  }
  // Mobile numbers. Each country's two letters and calling code. The first with
  // a code is the country a bare code means.
  const countries = (
    'ZA27 US1 GB44 RU7 NA264 BW267 ZW263 MZ258 LS266 SZ268 ZM260 MW265 AO244 NG234 KE254 GH233 TZ255 UG256 RW250 ET251 EG20 MA212 DZ213 TN216 LY218 ' +
    'SN221 CI225 CM237 CD243 CG242 GA241 BJ229 BF226 ML223 NE227 TG228 GN224 GW245 GM220 SL232 LR231 MR222 CV238 ST239 GQ240 CF236 TD235 SD249 SS211 ER291 DJ253 SO252 BI257 KM269 MG261 MU230 SC248 RE262 ' +
    'AF93 AL355 AD376 AR54 AM374 AW297 AU61 AT43 AZ994 BH973 BD880 BY375 BE32 BZ501 BT975 BO591 BA387 BR55 BN673 BG359 KH855 CA1 CL56 CN86 CO57 CR506 HR385 CU53 CW599 CY357 CZ420 DK45 EC593 SV503 EE372 ' +
    'FJ679 FI358 FR33 GF594 PF689 GE995 DE49 GI350 GR30 GL299 GP590 GT502 GY592 HT509 HN504 HK852 HU36 IS354 IN91 ID62 IR98 IQ964 IE353 IL972 IT39 JP81 JO962 KZ7 KI686 XK383 KW965 KG996 LA856 LV371 LB961 ' +
    'LI423 LT370 LU352 MO853 MY60 MV960 MT356 MH692 MQ596 MX52 FM691 MD373 MC377 MN976 ME382 MM95 NR674 NP977 NL31 NC687 NZ64 NI505 MK389 NO47 OM968 PK92 PW680 PS970 PA507 PG675 PY595 PE51 PH63 PL48 PT351 ' +
    'QA974 RO40 WS685 SM378 SA966 RS381 SG65 SK421 SI386 SB677 KR82 KP850 ES34 LK94 SR597 SE46 CH41 SY963 TW886 TJ992 TH66 TL670 TO676 TR90 TM993 TV688 UA380 AE971 UY598 UZ998 VU678 VE58 VN84 YE967 ' +
    'AS1 AI1 AG1 BS1 BB1 BM1 KY1 DM1 DO1 GD1 GU1 JM1 MS1 PR1 KN1 LC1 VC1 SX1 TT1 TC1 VG1 VI1'
  )
    .split(' ')
    .map((entry) => ({ iso: entry.slice(0, 2), code: entry.slice(2) }))
  let regions = null
  try {
    regions = new Intl.DisplayNames(['en'], { type: 'region' })
  } catch {}
  for (const c of countries) {
    c.flag = String.fromCodePoint(...[...c.iso].map((letter) => 0x1f1a5 + letter.charCodeAt(0)))
    try {
      c.name = (regions && regions.of(c.iso)) || c.iso
    } catch {
      c.name = c.iso
    }
  }
  const countryOf = (iso) => countries.find((c) => c.iso === iso) || countries[0]
  const digitsOf = (text) => text.replace(/\D/g, '')
  // What was typed, as a country and the number inside it. A number written
  // whole, with a plus or two zeros, names its own country. Zeros in front of
  // a local number are how it is dialled at home, and are not part of it.
  function readNumber(typed, iso) {
    const text = typed.trim()
    const whole = text.startsWith('+')
      ? digitsOf(text)
      : text.startsWith('00')
        ? digitsOf(text).slice(2)
        : null
    if (whole === null) return { iso, local: digitsOf(text).replace(/^0+/, '') }
    const picked = countryOf(iso)
    const found = whole.startsWith(picked.code)
      ? picked
      : [...countries].sort((a, b) => b.code.length - a.code.length).find((c) => whole.startsWith(c.code))
    return found
      ? { iso: found.iso, local: whole.slice(found.code.length).replace(/^0+/, '') }
      : { iso, local: whole }
  }
  // The number as the league keeps it, or '' while it cannot be one.
  function wholeNumber(iso, local) {
    const digits = countryOf(iso).code + local
    return local.length >= 5 && digits.length >= 8 && digits.length <= 15 ? '+' + digits : ''
  }
  // A first guess at the country: where the clock is set, then the language.
  function guessCountry() {
    try {
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
      const known = {
        'Africa/Johannesburg': 'ZA',
        'Africa/Windhoek': 'NA',
        'Africa/Gaborone': 'BW',
        'Africa/Harare': 'ZW',
        'Africa/Maputo': 'MZ',
        'Africa/Maseru': 'LS',
        'Africa/Mbabane': 'SZ',
        'Africa/Lusaka': 'ZM',
        'Africa/Lagos': 'NG',
        'Africa/Nairobi': 'KE',
        'Africa/Accra': 'GH',
        'Europe/London': 'GB',
        'Europe/Dublin': 'IE',
        'Europe/Berlin': 'DE',
        'Europe/Paris': 'FR',
        'Europe/Amsterdam': 'NL',
        'Europe/Lisbon': 'PT',
        'Asia/Dubai': 'AE',
        'Asia/Kolkata': 'IN',
        'Asia/Singapore': 'SG',
        'Australia/Sydney': 'AU',
        'Australia/Melbourne': 'AU',
        'Pacific/Auckland': 'NZ',
        'America/Toronto': 'CA',
      }[zone]
      if (known) return known
      if (zone.startsWith('America/')) return 'US'
      for (const tag of navigator.languages || []) {
        const region = (/-([A-Z]{2})\b/.exec(tag) || [])[1]
        if (region && countries.some((c) => c.iso === region)) return region
      }
    } catch {}
    return countries[0].iso
  }
  // The number last used on this phone, so coming back is only a PIN.
  const KEPT = 'compounder:phone'
  function kept() {
    try {
      return localStorage.getItem(KEPT) || ''
    } catch {
      return ''
    }
  }
  const guide = q('#guide')
  q('.guide').onclick = () => guide.showModal()
  for (const btn of guide.querySelectorAll('button')) btn.onclick = () => guide.close()
  guide.onclick = (e) => {
    if (e.target !== guide) return
    const b = guide.getBoundingClientRect()
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
      guide.close()
  }
  const prism = q('.prism')
  const respond = matchMedia('(pointer:fine) and (prefers-reduced-motion:no-preference)')
  document.addEventListener(
    'pointermove',
    (e) => {
      if (!respond.matches || e.pointerType === 'touch') return
      prism.style.setProperty('--tilt-x', (e.clientX / innerWidth - 0.5) * 13 + 'deg')
      prism.style.setProperty('--tilt-y', (0.5 - e.clientY / innerHeight) * 12 + 'deg')
      const btn = e.target instanceof Element && e.target.closest('.guide,.commit')
      if (btn) {
        const b = btn.getBoundingClientRect()
        btn.style.setProperty('--light-x', e.clientX - b.left + 'px')
        btn.style.setProperty('--light-y', e.clientY - b.top + 'px')
      }
    },
    { passive: true },
  )
  document.documentElement.addEventListener('pointerleave', () => {
    prism.style.removeProperty('--tilt-x')
    prism.style.removeProperty('--tilt-y')
  })
  const form = q('form'),
    error = q('#err'),
    params = new URLSearchParams(location.hash.slice(1))
  const before = readNumber(kept(), guessCountry())
  let invite = params.get('join') || '',
    email = '',
    name = '',
    iso = before.iso,
    local = before.local,
    busy = false,
    pending = null
  document.body.classList.toggle('invited', !!invite)
  if (invite) history.replaceState(null, '', location.pathname + location.search)
  // The first two are how everyone joins and comes back. The rest are for
  // accounts made with an email before mobile numbers.
  const pages = {
    signin: [
      'Welcome back.',
      'Your number and PIN. That’s it.',
      'Sign in',
      'phone,pin',
      ['signup', 'Create account'],
      ['email', 'Use email'],
    ],
    signup: [
      'Join the league.',
      'A name, your number and a PIN. No codes, no email.',
      'Create account',
      (invite ? '' : 'invite,') + 'name,phone,pin',
      ['signin', 'Sign in'],
    ],
    email: [
      'Welcome back.',
      'Sign in with the email you joined with.',
      'Sign in',
      'email,password',
      ['signin', 'Use mobile number'],
      ['forgot', 'Forgot password?'],
    ],
    verify: [
      'Check your email.',
      'Enter the six digits sent to your address.',
      'Verify email',
      'email,code',
      ['resend', 'Resend code'],
      ['email', 'Sign in'],
    ],
    forgot: [
      'Reset password.',
      'We’ll email you a six-digit code.',
      'Send reset code',
      'email',
      ['email', 'Back to sign in'],
    ],
    reset: [
      'New password.',
      'Use the reset code from your inbox.',
      'Save password',
      'email,code,password',
      ['forgot', 'Send another code'],
      ['email', 'Sign in'],
    ],
  }
  // What each page asks the league to do.
  const verbs = { signin: 'enter', signup: 'join', email: 'signin' }
  const fields = {
    email: ['Email', 'email', 'you@example.com', 'email'],
    name: ['Display name', 'text', 'Your league name', 'nickname'],
    code: ['Six-digit code', 'text', '000000', 'one-time-code'],
    password: ['Password', 'password', 'Choose a password', 'new-password'],
    invite: ['League invite', 'text', 'Paste your invite link', 'off'],
    phone: ['Mobile number', 'tel', '82 123 4567', 'tel'],
    pin: ['PIN', 'password', '••••', 'current-password'],
  }
  // The country in front of a number: its flag and code, over the phone's own picker.
  function countryPicker(input) {
    const chip = document.createElement('label'),
      shown = document.createElement('span'),
      select = document.createElement('select')
    chip.className = 'country'
    shown.setAttribute('aria-hidden', 'true')
    select.name = 'country'
    select.setAttribute('aria-label', 'Country')
    for (const c of [...countries].sort((a, b) => a.name.localeCompare(b.name))) {
      const option = document.createElement('option')
      option.value = c.iso
      option.textContent = c.name + ' +' + c.code
      select.append(option)
    }
    const show = () => {
      const c = countryOf(iso)
      select.value = iso
      shown.textContent = c.flag + ' +' + c.code
    }
    select.onchange = () => {
      iso = select.value
      show()
      input.focus()
    }
    input.oninput = () => {
      const read = readNumber(input.value, iso)
      iso = read.iso
      local = read.local.slice(0, 14)
      if (input.value !== local) input.value = local
      show()
    }
    show()
    chip.append(shown, select)
    return chip
  }
  function page(key) {
    if (key !== 'verify') pending = null
    const [title, lead, submit, inputs, ...actions] = pages[key]
    document.body.dataset.page = key
    document.title = title.replace(/\.$/, '') + ' · Compounder'
    q('#title').textContent = title
    q('#lead').textContent = lead
    error.textContent = ''
    form.replaceChildren()
    q('#choices').replaceChildren()
    for (const id of inputs.split(',')) {
      const label = document.createElement('label'),
        input = document.createElement('input'),
        props = fields[id]
      label.textContent = props[0]
      input.id = 'field-' + id
      input.name = id
      label.htmlFor = input.id
      if (id !== 'name') {
        input.spellcheck = false
        input.autocapitalize = 'none'
        input.setAttribute('autocorrect', 'off')
      }
      input.type = props[1]
      input.placeholder = key === 'email' && id === 'password' ? 'Your password' : props[2]
      input.autocomplete = key === 'email' && id === 'password' ? 'current-password' : props[3]
      input.required = true
      input.maxLength = id === 'name' ? 18 : id === 'code' ? 6 : id === 'pin' ? 4 : 200
      if (id === 'email') input.value = email
      if (id === 'name') input.value = name
      if (id === 'phone') {
        input.inputMode = 'tel'
        input.value = local
        // A number written whole can be longer than the local one it becomes.
        input.maxLength = 22
      }
      if (id === 'pin') {
        input.inputMode = 'numeric'
        input.pattern = '[0-9]{4}'
        input.oninput = () => {
          input.value = digitsOf(input.value).slice(0, 4)
          // A PIN someone already has goes in on its last digit.
          if (key === 'signin' && input.value.length === 4 && wholeNumber(iso, local)) form.requestSubmit()
        }
        if (key === 'signup') {
          // A new PIN stays readable, so it can be checked before it is kept.
          input.type = 'text'
          input.autocomplete = 'off'
        }
      }
      if (id === 'password') {
        input.minLength = 12
        input.pattern = '\\S{12,}'
      }
      if (id === 'code') {
        input.inputMode = 'numeric'
        input.pattern = '[0-9]{6}'
      }
      const field = document.createElement('div'),
        row = document.createElement('div'),
        box = document.createElement('div')
      field.className = 'field'
      row.className = 'fieldTitle'
      row.append(label)
      box.className = 'control'
      box.append(id === 'phone' ? countryPicker(input) : glyph(id), input)
      field.append(row, box)
      if (id === 'pin') {
        if (key === 'signin') box.append(toggle(input))
        else {
          const hint = document.createElement('p')
          hint.id = 'pinHint'
          hint.className = 'hint'
          hint.textContent = '4 digits you’ll remember. It’s how you sign in next time.'
          input.setAttribute('aria-describedby', hint.id)
          field.append(hint)
        }
      }
      if (id === 'password') {
        row.id = 'passwordRow'
        box.append(toggle(input))
        if (key !== 'email') {
          const hint = document.createElement('p')
          hint.id = 'lengthHint'
          hint.className = 'hint'
          hint.textContent = 'Use at least 12 characters without spaces.'
          input.setAttribute('aria-describedby', hint.id)
          field.append(hint)
        }
      }
      form.append(field)
    }
    const btn = document.createElement('button')
    btn.className = 'commit'
    btn.type = 'submit'
    btn.append(submit, glyph('arrow'))
    form.append(btn)
    if (key === 'signup' || key === 'signin')
      q('#choices').append(key === 'signin' ? 'Got an invite?' : 'Already playing?')
    for (const [to, text] of actions) {
      const b = document.createElement('button')
      b.className = 'text'
      b.type = 'button'
      b.textContent = text
      b.onclick = () => {
        if (busy) return
        email = form.elements.namedItem('email')?.value || email
        name = form.elements.namedItem('name')?.value || name
        if (to === 'resend') send('resend')
        else {
          page(to)
          q('#title').focus({ preventScroll: true })
          window.scrollTo({ top: 0, behavior: 'instant' })
        }
      }
      if (to === 'forgot' && key === 'email') q('#passwordRow').append(b)
      else q('#choices').append(b)
    }
    form.onsubmit = (e) => {
      e.preventDefault()
      send(verbs[key] || key)
    }
    // The pages for an emailed account send each other back to the email sign-in.
    const emailed = !verbs[key] || key === 'email'
    async function send(action) {
      if (busy) return
      busy = true
      btn.disabled = true
      btn.textContent = 'One moment…'
      form.setAttribute('aria-busy', 'true')
      error.textContent = ''
      const data = Object.fromEntries(new FormData(form))
      email = data.email || email
      name = data.name || name
      if ('phone' in data) {
        delete data.country
        data.phone = wholeNumber(iso, local)
      }
      const value = (data.invite || invite).trim().split('#join=').pop()
      try {
        if (data.phone === '') throw (error.textContent = 'Check your mobile number.')
        let r = await fetch('/api/auth', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ...data, action, invite: action === 'join' ? value : undefined }),
        })
        let result = await r.json()
        if (result.stage === 'verify' && data.password)
          pending = { email: data.email, password: data.password }
        if (action === 'verify' && r.ok && pending?.email === data.email) {
          const signin = { action: 'signin', ...pending }
          pending = null
          r = await fetch('/api/auth', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(signin),
          })
          result = await r.json()
          if (!r.ok && !result.stage) result.stage = 'signin'
        }
        if (result.stage === 'signin' && emailed) result.stage = 'email'
        if (r.ok && result.stage === 'play') {
          try {
            if (data.phone) localStorage.setItem(KEPT, data.phone)
          } catch {}
          const target = location.hash.startsWith('#CMP2-') ? location.hash : ''
          const params = new URLSearchParams(location.search)
          const mode = params.get('play')
          location.replace(
            '/' +
              (params.has('funds')
                ? '?funds=1'
                : mode && ['run', 'deal', 'five', 'move'].includes(mode)
                  ? '?play=' + mode
                  : '?play=1') +
              target,
          )
          return
        }
        if (result.stage && pages[result.stage]) {
          page(result.stage)
          q('#title').focus({ preventScroll: true })
          window.scrollTo({ top: 0, behavior: 'instant' })
        }
        error.className = r.ok ? 'ok' : ''
        error.textContent = result.message || 'Check the details and try again.'
        // A wrong PIN is typed again from empty.
        const pin = !r.ok && key === 'signin' && !result.stage && form.elements.namedItem('pin')
        if (pin) {
          pin.value = ''
          pin.focus({ preventScroll: true })
        }
      } catch (stopped) {
        error.className = ''
        if (typeof stopped !== 'string') error.textContent = 'Couldn’t reach the league. Try again.'
      } finally {
        if (!error.classList.contains('ok') && error.textContent) error.scrollIntoView({ block: 'nearest' })
        busy = false
        btn.disabled = false
        form.removeAttribute('aria-busy')
        btn.replaceChildren(submit, glyph('arrow'))
      }
    }
  }
  page(invite ? 'signup' : 'signin')
})()

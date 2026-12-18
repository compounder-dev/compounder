;(() => {
  const q = (s) => document.querySelector(s)
  const glyphs = {
    email: 'M5 5h14q2 0 2 2v10q0 2-2 2H5q-2 0-2-2V7q0-2 2-2zm-2 2 8 6a1.8 1.8 0 0 0 2 0l8-6',
    password:
      'M6 10h12a1.9 1.9 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7q0-2 2-2zm1 0V8a5 5 0 1 1 10 0v2m-5 4v3',
    name: 'M16.5 7A4.5 4.5 0 1 1 7.5 7a4.5 4.5 0 0 1 9 0zM4 21v-1c0-3.5 3.2-5.5 8-5.5s8 2 8 5.5v1',
    code: 'm10 3-4 18m12-18-4 18M4 9h17M3 15h17',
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
    const eye = document.createElement('button')
    eye.className = 'eye'
    eye.type = 'button'
    function reveal(visible) {
      input.type = visible ? 'text' : 'password'
      eye.setAttribute('aria-label', visible ? 'Hide password' : 'Show password')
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
  let invite = params.get('join') || '',
    email = '',
    name = '',
    busy = false,
    pending = null
  document.body.classList.toggle('invited', !!invite)
  if (invite) history.replaceState(null, '', location.pathname + location.search)
  const pages = {
    signin: [
      'Welcome back.',
      'Sign in to your private league.',
      'Sign in',
      'email,password',
      ['signup', 'Create account'],
      ['forgot', 'Forgot password?'],
    ],
    signup: [
      'Join the league.',
      'Pick a name your mates know.',
      'Create account',
      (invite ? '' : 'invite,') + 'name,email,password',
      ['signin', 'Sign in'],
    ],
    verify: [
      'Check your email.',
      'Enter the six digits sent to your address.',
      'Verify email',
      'email,code',
      ['resend', 'Resend code'],
      ['signin', 'Sign in'],
    ],
    forgot: [
      'Reset password.',
      'We’ll email you a six-digit code.',
      'Send reset code',
      'email',
      ['signin', 'Back to sign in'],
    ],
    reset: [
      'New password.',
      'Use the reset code from your inbox.',
      'Save password',
      'email,code,password',
      ['forgot', 'Send another code'],
      ['signin', 'Sign in'],
    ],
  }
  const fields = {
    email: ['Email', 'email', 'you@example.com', 'email'],
    name: ['Display name', 'text', 'Your league name', 'nickname'],
    code: ['Six-digit code', 'text', '000000', 'one-time-code'],
    password: ['Password', 'password', 'Choose a password', 'new-password'],
    invite: ['League invite', 'text', 'Paste your invite link', 'off'],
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
      input.placeholder = key === 'signin' && id === 'password' ? 'Your password' : props[2]
      input.autocomplete = key === 'signin' && id === 'password' ? 'current-password' : props[3]
      input.required = true
      input.maxLength = id === 'name' ? 18 : id === 'code' ? 6 : 200
      if (id === 'email') input.value = email
      if (id === 'name') input.value = name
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
      box.append(glyph(id), input)
      field.append(row, box)
      if (id === 'password') {
        row.id = 'passwordRow'
        box.append(toggle(input))
        if (key !== 'signin') {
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
        email = form.elements.email.value
        name = form.elements.namedItem('name')?.value || name
        if (to === 'resend') send('resend')
        else {
          page(to)
          q('#title').focus({ preventScroll: true })
          window.scrollTo({ top: 0, behavior: 'instant' })
        }
      }
      if (to === 'forgot' && key === 'signin') q('#passwordRow').append(b)
      else q('#choices').append(b)
    }
    form.onsubmit = (e) => {
      e.preventDefault()
      send(key)
    }
    async function send(action) {
      if (busy) return
      busy = true
      btn.disabled = true
      btn.textContent = 'One moment…'
      form.setAttribute('aria-busy', 'true')
      error.textContent = ''
      const data = Object.fromEntries(new FormData(form))
      email = data.email
      name = data.name || name
      const value = (data.invite || invite).trim().split('#join=').pop()
      try {
        let r = await fetch('/api/auth', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ...data, action, invite: action === 'signup' ? value : undefined }),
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
        if (r.ok && result.stage === 'play') {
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
      } catch {
        error.className = ''
        error.textContent = 'Couldn’t reach the league. Try again.'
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

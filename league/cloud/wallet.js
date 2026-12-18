;(() => {
  const by = (id) => document.getElementById(id)
  const launch = location.hash.slice(1)
  history.replaceState(null, '', location.pathname)
  const info = (txt) => {
    by('notice').textContent = txt
  }
  const script = (name, hash, id) =>
    new Promise((resolve, reject) => {
      const tag = document.createElement('script')
      tag.id = id
      tag.crossOrigin = 'anonymous'
      tag.integrity = 'sha384-' + hash
      tag.src = 'https://plugin.jup.ag/' + name
      tag.onload = resolve
      tag.onerror = reject
      document.head.append(tag)
    })
  async function load() {
    if (!/^[\w-]{43}$/.test(launch)) throw Error('Start with a fresh quote in Compounder.')
    const r = await fetch('/api/open', {
      method: 'POST',
      credentials: 'omit',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code: launch }),
      cache: 'no-store',
      signal: AbortSignal.timeout(12000),
    })
    const q = await r.json()
    if (!r.ok) throw Error(q.message || 'Start again in My funds.')
    const tick = q.symbol + 'x'
    const buy = q.side === 'buy'
    const amount = q.amount + ' ' + (buy ? 'USDC' : tick)
    by('heading').textContent = amount + ' → ' + (buy ? tick : 'USDC')
    by('explain').textContent =
      'This is a real Solana swap. Confirm the live price in your own wallet. You’ll need SOL for fees.'
    by('unit').textContent = tick + ' on Solana'
    by('ticker').textContent = q.asset.mint
    by('usd').textContent = buy ? q.inputMint : q.outputMint
    by('issuer').href = q.asset.source
    by('external').href = 'https://jup.ag/tokens/' + q.asset.mint
    by('label').textContent = q.asset.name + ' · ' + q.asset.isin
    by('check').hidden = false
    info('Opening Jupiter…')
    try {
      // The loader recognises this app script id. Both scripts are pinned before init.
      await script(
        'plugin-1.0.18.js',
        'aPExK0yy7w5DZjkLRMWvSKhuEz9kvz/9vESgWrctox51YnSfx6WWIWrsZBHqVJSy',
        'jupiter-loader',
      )
      await script(
        'plugin-1.0.18-app.js',
        '6biewkmJfDzET07cdGWHy+jwuhkI+oP98oqqwrvEHTiGUY/SqbybduLkiD5cawE+',
        'jupiter-load-script-app',
      )
      if (!window.Jupiter?.init || !window.JupiterRenderer?.RenderJupiter) throw Error()
      let halted = false
      const halt = () => {
        if (halted) return
        halted = true
        by('exchange').hidden = true
        info('The pair or amount changed. Reopen the intended swap from My funds.')
        setTimeout(() => window.Jupiter.close(), 0)
      }
      window.Jupiter.init({
        displayMode: 'integrated',
        integratedTargetId: 'exchange',
        defaultExplorer: 'Solscan',
        autoConnect: false,
        formProps: {
          initialInputMint: q.inputMint,
          initialOutputMint: q.outputMint,
          swapMode: 'ExactIn',
          fixedMint: q.asset.mint,
          initialAmount: q.base,
          fixedAmount: true,
        },
        onFormUpdate: (f) => {
          if (
            f?.fromMint &&
            f?.toMint &&
            (String(f.fromMint) !== q.inputMint || String(f.toMint) !== q.outputMint)
          )
            halt()
          if (f?.fromValue && Number(f.fromValue) > 0 && Number(f.fromValue) !== Number(q.amount)) halt()
        },
        onSuccess: ({ txid }) => {
          info('Jupiter reported a swap. Check confirmation on Solana.')
          if (/^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(txid)) {
            const link = document.createElement('a')
            link.href = 'https://solscan.io/tx/' + txid
            link.target = '_blank'
            link.rel = 'noreferrer'
            link.textContent = 'Check on Solscan ↗'
            by('notice').append(link)
          }
          by('notice').scrollIntoView({ block: 'center' })
        },
        onSwapError: () =>
          info('The swap could not be confirmed. Check your wallet activity before retrying.'),
      })
      if (!halted) info('')
      setTimeout(() => {
        const shadow = by('exchange').querySelector('#jupiter-plugin-instance > div')?.shadowRoot
        if (!halted && !shadow?.querySelector('input'))
          info(
            'Jupiter has not loaded. Try your Solana wallet’s in-app browser or use the verified token link below.',
          )
      }, 14000)
    } catch {
      info('The embedded form is unavailable. You can review this token directly on Jupiter below.')
    }
  }
  load().catch((e) => {
    by('heading').textContent = 'Review unavailable'
    by('explain').textContent = 'Return to My funds to start a new quote.'
    info(e.message)
  })
})()

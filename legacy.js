// Loaded before the feature scripts. Keep the native dialog and top layer
// wherever available. Older browsers only need the operations used here.
;(() => {
  'use strict'
  const html = document.documentElement
  if (!html.classList.contains('enhanced')) return

  // Some engines parse variable fonts but draw every weight as Inter Thin.
  // Test this font after layout instead of guessing from the browser name.
  if (document.fonts) document.fonts.ready.then(() => {
    const ctx = document.createElement('canvas').getContext('2d')
    if (!ctx) return
    function width(weight) {
      ctx.font = weight + ' 64px Inter, Arial, sans-serif'
      return ctx.measureText('Montalbo Imaging 2027').width
    }
    if (width(100) === width(850)) html.classList.add('static-type')
  })

  // The hero's <picture> is also our format test. Keep the PNG and original
  // news photographs usable without offering a reel of broken WebPs.
  const hero = document.querySelector('.plate:first-child img')
  function checkFormat() {
    if ((hero.currentSrc || hero.src) === hero.src) html.classList.add('no-webp')
  }
  if (hero.complete) checkFormat()
  else hero.addEventListener('load', checkFormat, {once:true})

  const dialogs = Array.from(document.querySelectorAll('dialog'))
  const hasModal = typeof dialogs[0].showModal === 'function'
  if (hasModal && window.CSS && CSS.supports('selector(body:has(dialog[open]))')) return
  function lock() {
    html.classList.toggle('modal-lock', !!document.querySelector('dialog[open]'))
  }
  if (hasModal) {
    // Some browsers ship native dialogs before the CSS :has selector.
    const changes = new MutationObserver(lock)
    dialogs.forEach(el => changes.observe(el, {attributeFilter:['open']}))
    return
  }

  // A local adapter for the five site panels, never a change to prototypes.
  let current = null
  let opener = null
  const tabStops = 'a[href],button,input,textarea,select,iframe,[tabindex]'
  function available() {
    return Array.from(current.querySelectorAll(tabStops))
      .filter(el => !el.disabled && el.tabIndex >= 0 && el.getClientRects().length)
  }
  function focus(el) {
    if (el && el.isConnected) el.focus({preventScroll:true})
  }
  function onKey(event) {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      current.close()
    } else if (event.key === 'Tab') {
      const items = available()
      const first = items[0] || current, last = items[items.length-1] || current
      if (event.target === (event.shiftKey ? first : last) || !current.contains(event.target)) {
        event.preventDefault()
        focus(event.shiftKey ? last : first)
      }
    }
  }
  function dismiss(event) {
    if (current.contains(event.target)) return
    event.preventDefault()
    event.stopPropagation()
    current.close()
  }
  for (const dialog of dialogs) {
    dialog.setAttribute('role', 'dialog')
    dialog.setAttribute('aria-modal', 'true')
    dialog.tabIndex = -1
    if (!('open' in dialog)) Object.defineProperty(dialog, 'open', {
      get: () => dialog.hasAttribute('open')
    })
    dialog.showModal = () => {
      if (current === dialog) return
      if (current) current.close()
      opener = document.activeElement
      current = dialog
      dialog.classList.add('modal-fallback')
      dialog.setAttribute('open','')
      lock()
      document.addEventListener('keydown', onKey, true)
      document.addEventListener('click', dismiss, true)
      focus(dialog.querySelector('[autofocus]') || available()[0] || dialog)
    }
    dialog.close = () => {
      if (current !== dialog) return
      document.removeEventListener('keydown', onKey, true)
      document.removeEventListener('click', dismiss, true)
      dialog.removeAttribute('open')
      current = null
      lock()
      focus(opener)
      opener = null
      dialog.dispatchEvent(new Event('close'))
    }
  }
})()

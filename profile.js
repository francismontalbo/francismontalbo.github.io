// Each enhancement keeps a readable static version of the same content.
(() => {
  const profile = document.querySelector('#about')
  if (!profile) return

  const feedback = document.querySelector('#profile-feedback')
  document.querySelectorAll('[data-profile-copy]').forEach(button => {
    const source = document.getElementById(button.dataset.profileCopy)
    const caption = button.querySelector('span')
    const label = caption.textContent
    let timer
    button.hidden = false
    button.addEventListener('click', async () => {
      clearTimeout(timer)
      try {
        await navigator.clipboard.writeText(source.textContent.trim())
        caption.textContent = 'Copied'
      } catch {
        const selection = window.getSelection()
        const range = document.createRange()
        range.selectNodeContents(source)
        selection.removeAllRanges()
        selection.addRange(range)
        caption.textContent = 'Text selected. Use Copy.'
      }
      feedback.textContent = caption.textContent
      timer = setTimeout(() => {
        caption.textContent = label
        feedback.textContent = ''
      }, 3000)
    })
  })

  const gallery = profile.querySelector('.bio-frame')
  const pager = profile.querySelector('.bio-pager')
  const slides = Array.from(gallery.children)
  const activeIndex = () => Math.round(gallery.scrollLeft / gallery.clientWidth)
  function changePhoto(delta) {
    const next = (activeIndex() + delta + slides.length) % slides.length
    gallery.scrollTo({
      left:next * gallery.clientWidth,
      behavior:document.documentElement.classList.contains('still') ? 'instant' : 'smooth'
    })
    feedback.textContent = slides[next].querySelector('figcaption').textContent
  }
  gallery.parentElement.classList.add('bio-paged')
  pager.hidden = false
  pager.firstElementChild.addEventListener('click', () => changePhoto(-1))
  pager.lastElementChild.addEventListener('click', () => changePhoto(1))
  gallery.addEventListener('keydown', event => {
    if (!['ArrowLeft','ArrowRight'].includes(event.key)) return
    event.preventDefault()
    changePhoto(event.key === 'ArrowLeft' ? -1 : 1)
  })

  // Timeline bars share one axis measured in calendar months. A degree with
  // only a year is placed on that year's tick, without inventing a month.
  const timeline = document.querySelector('#experience .career-list')
  const filter = document.querySelector('#experience .career-view')
  const rows = Array.from(timeline.children)
  const dates = rows.map(row => row.querySelector('time').dateTime.split('-').map(Number))
  const firstYear = Math.min(...dates.map(([year]) => year))
  const monthIndex = ([year,month=1]) => (year - firstYear) * 12 + month - 1
  const today = new Date()
  const elapsed = Math.max(monthIndex([today.getFullYear(),today.getMonth()+1]),...dates.map(monthIndex)) + 1
  const axis = document.createElement('div')
  axis.className = 'career-axis'
  axis.setAttribute('aria-hidden','true')
  for (const text of [firstYear, 'Present']) {
    const mark = document.createElement('span')
    mark.textContent = text
    axis.append(mark)
  }
  timeline.before(axis)
  timeline.style.setProperty('--tick', (1200/elapsed)+'%')
  rows.forEach((row,i) => {
    const bar = document.createElement('span')
    bar.className = 'career-graph'
    bar.setAttribute('aria-hidden','true')
    bar.style.setProperty('--start', (monthIndex(dates[i]) / elapsed * 100)+'%')
    row.append(bar)
  })
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (!entries[0].isIntersecting) return
      timeline.classList.add('run-axis')
      observer.disconnect()
    })
    observer.observe(timeline)
  }
  filter.hidden = false
  for (const option of filter.children) {
    option.addEventListener('click', () => {
      for (const item of filter.children) item.setAttribute('aria-pressed', String(item === option))
      for (const row of rows) row.hidden = option.dataset.track !== 'all' && option.dataset.track !== row.dataset.track
    })
  }

  const controls = document.querySelector('#skills .expert-switch')
  const tabs = Array.from(controls.children)
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')))
  const invite = document.querySelector('#skills [data-teaching-invite]')
  const topic = invite.querySelector('.expert-invite-topic')
  function inviteSpeaker(event) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || typeof window.openInquiry !== 'function') return
    event.preventDefault()
    window.openInquiry('speaking', undefined, topic.textContent)
  }
  invite.addEventListener('click', inviteSpeaker)
  document.querySelector('#skills [data-workshop-invite]').addEventListener('click', inviteSpeaker)
  controls.setAttribute('role','tablist')
  controls.setAttribute('aria-orientation','vertical')
  function select(index) {
    topic.textContent = panels[index].querySelector('h3').textContent
    invite.style.setProperty('--topic-offset', (index * 100) + '%')
    tabs.forEach((tab,i) => {
      tab.tabIndex = index === i ? 0 : -1
      tab.setAttribute('aria-selected', String(index === i))
      panels[i].hidden = index !== i
    })
  }
  tabs.forEach((tab,i) => {
    tab.setAttribute('role','tab')
    panels[i].setAttribute('role','tabpanel')
    panels[i].setAttribute('aria-labelledby',tab.id)
    panels[i].tabIndex = 0
    tab.addEventListener('click', () => select(i))
    tab.addEventListener('keydown', event => {
      const next = {
        ArrowUp:(i+tabs.length-1)%tabs.length,
        ArrowDown:(i+1)%tabs.length,
        Home:0,
        End:tabs.length-1
      }[event.key]
      if (next === undefined) return
      event.preventDefault()
      select(next)
      tabs[next].focus()
    })
  })
  const initial = panels.findIndex(panel => '#'+panel.id === location.hash)
  select(Math.max(initial,0))
  controls.hidden = false
  window.addEventListener('hashchange', () => {
    const next = panels.findIndex(panel => '#'+panel.id === location.hash)
    if (next < 0) return
    select(next)
    panels[next].scrollIntoView({block:'nearest'})
  })
})()


(() => {
  'use strict'
  const byId = id => document.getElementById(id)
  const gallery = byId('press-gallery')
  const stage = byId('press-stage')
  const original = byId('press-original')
  const photos = [...document.querySelectorAll('#news [data-photo]')]
  const archive = byId('news-gallery-open')
  const steps = [...gallery.querySelectorAll('[data-step]')]
  let current = 0
  let startX = null

  function showMedia(link, video = false) {
    const title = video ? link.closest('article').querySelector('h3').textContent :
      link.querySelector('img').alt
    const medium = document.createElement(video ? 'iframe' : 'img')
    if (video) {
      medium.title = title
      medium.allowFullscreen = true
      medium.referrerPolicy = 'strict-origin-when-cross-origin'
    } else {
      medium.alt = title
      current = photos.indexOf(link)
      original.href = link.href
    }
    medium.src = link.href
    original.hidden = video
    byId('press-caption').textContent = title
    byId('press-position').textContent = video ? 'Video' : 'Photo ' + (current + 1) + ' / ' + photos.length
    for (const control of steps) control.hidden = video || photos.length < 2
    stage.textContent = ''
    stage.append(medium)
    if (!gallery.open) gallery.showModal()
  }

  function stepGallery(delta) {
    if (!steps[0].hidden) showMedia(photos[(current + delta + photos.length) % photos.length])
  }

  if (typeof gallery.showModal === 'function') {
    window.openGallery = (key = 0) => {
      const match = photos.find(link => link.dataset.photo === key || link.dataset.index === String(key))
      if (match) showMedia(match)
      return Boolean(match)
    }
    if (photos.length) {
      archive.hidden = false
      archive.onclick = () => showMedia(photos[0])
    }
    for (const link of [...photos, ...document.querySelectorAll('#news [data-video]')]) {
      link.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button) return
        event.preventDefault()
        showMedia(link, 'video' in link.dataset)
      })
    }
    gallery.querySelector('[data-close]').onclick = () => gallery.close()
    gallery.addEventListener('close', () => {
      if (!gallery.open) stage.textContent = ''
    })
    gallery.onclick = event => {
      if (event.target !== gallery) return
      const r = gallery.getBoundingClientRect()
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) gallery.close()
    }
    for (const button of steps) button.onclick = () => stepGallery(Number(button.dataset.step))
    gallery.onkeydown = event => {
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault()
        stepGallery(event.key === 'ArrowRight' ? 1 : -1)
      }
    }
    stage.onpointerdown = event => {startX = event.pointerType === 'touch' && event.isPrimary ? event.clientX : null}
    stage.onpointercancel = () => {startX = null}
    stage.onpointerup = event => {
      if (startX !== null && Math.abs(event.clientX - startX) > 48) stepGallery(event.clientX < startX ? 1 : -1)
      startX = null
    }
  }

  // Keep separate, in-memory edits for each type of inquiry.
  const drafts = {
    collaboration: ['Research collaboration', 'I’d like to discuss a research collaboration.','Research question','Available data or methods','Proposed timeline'],
    consulting: ['Technical consulting', 'I’d like to ask about consulting on an AI project.','Application','Technical goals','Target date'],
    speaking: ['Speaking or workshop invitation', 'I’d like to invite you to speak or lead a workshop.','Event and audience','Topic and format','Date, time zone and location'],
    partnership: ['Academic or industry partnership', 'I’d like to explore a partnership.','Proposed project','Roles and resources','Timeline']
  }
  const form = byId('contact-form')
  const inbox = byId('contact-destination-value')
  const message = byId('contact-message')
  const subject = byId('contact-subject')
  const status = byId('contact-form-note')
  const review = byId('contact-review-message')
  const topics = [...form.querySelectorAll('[data-contact-preset]')]
  const edits = new Map(), gardenNotes = new Map()
  let active = null

  function draft() {
    const author = [byId('contact-name'),byId('contact-organization')].map(el => el.value.trim()).filter(Boolean)
    const body = [message.value.trim(),author.join('\n')].filter(Boolean).join('\n\n')
    const heading = subject.value.trim()
    const text = 'To: ' + inbox.value + '\nSubject: ' + heading + '\n\n' + body
    const mailto = 'mailto:' + inbox.value + '?subject=' + encodeURIComponent(heading) +
      '&body=' + encodeURIComponent(body.replace(/\n/g,'\r\n'))
    return {text, mailto}
  }
  function renderDraft() {
    review.textContent = draft().text
    status.textContent = 'You’ll review and send the draft in your email app.'
  }
  function useTopic(topic) {
    const choice = topics.find(control => control.value === topic)
    if (!choice) return
    if (active) edits.set(active, {heading:subject.value, body:message.value})
    const [heading, intro, ...fields] = drafts[topic]
    choice.checked = true
    subject.value = edits.get(topic)?.heading ?? heading
    message.value = edits.get(topic)?.body ??
      ['Hello Dr. Montalbo,', intro, fields.join(':\n') + ':', 'Thank you.'].join('\n\n')
    active = topic
    renderDraft()
  }
  window.openInquiry = (topic = 'collaboration', destination, workshop, idea) => {
    const box = [...inbox.options].find(option => option.dataset.contactDestination === destination)
    if (box) inbox.value = box.value
    useTopic(topic)
    // Replace only our own suggested line. Never overwrite anything the visitor typed.
    if (topic === 'speaking' && workshop) {
      const prev = message.dataset.prompt || 'Topic and format:'
      const next = 'Topic and format: ' + workshop
      const lines = message.value.split('\n')
      const found = lines.indexOf(prev)
      if (found >= 0) {
        lines[found] = next
        message.value = lines.join('\n')
        message.dataset.prompt = next
        renderDraft()
      } else if (!lines.includes(next)) {
        message.value = message.value.trimEnd() + '\n\nSuggested topic: ' + workshop
        message.dataset.prompt = 'Suggested topic: ' + workshop
        renderDraft()
      }
    }
    // The garden is optional. Transfer a visitor's words only on their
    // explicit action. Preserve a hand-written draft, even across topics.
    if(idea){
      const prompt=drafts[topic][2]+':'
      const previous=gardenNotes.get(topic)
      const line=prompt+' '+idea
      const lines=message.value.split('\n')
      const place=previous&&lines.includes(previous)?lines.indexOf(previous):lines.indexOf(prompt)
      if(place>=0)lines[place]=line
      else if(!lines.includes(line))lines.push('',line)
      message.value=lines.join('\n')
      gardenNotes.set(topic,line)
      renderDraft()
    }
    form.scrollIntoView({block:'start'})
    topics.find(control => control.checked).focus({preventScroll:true})
  }
  document.querySelector('#achievements a[href="#contact"]').addEventListener('click', () => useTopic('speaking'))
  form.addEventListener('input', renderDraft)
  for (const choice of topics) choice.onchange = () => useTopic(choice.value)
  // A shared link selects only a known template. Keep restored drafts intact.
  const checked = topics.find(choice => choice.checked)?.value || 'collaboration'
  if (subject.value || message.value) {
    active = checked
    renderDraft()
  } else {
    const requested = new URLSearchParams(location.search).get('inquiry')
    useTopic(topics.find(choice => choice.value === requested)?.value || checked)
  }
  form.hidden = false
  form.onsubmit = event => {
    event.preventDefault()
    if (!subject.value.trim() || !message.value.trim()) {
      status.textContent = 'Please enter a subject and message.'
      return
    }
    status.textContent = 'You can also copy the full draft into your preferred email app.'
    location.href = draft().mailto
  }

  async function copy(text, feedback, label, fallback) {
    try {
      await navigator.clipboard.writeText(text)
      feedback.textContent = label + ' copied.'
    } catch {
      const selection = window.getSelection()
      const target = fallback()
      const range = document.createRange()
      range.selectNodeContents(target)
      selection.removeAllRanges()
      selection.addRange(range)
      feedback.textContent = 'Use the copy command on the selected text.'
      target.scrollIntoView({block:'nearest'})
    }
  }
  byId('contact-copy-draft').onclick = () => copy(draft().text, status, 'Draft', () => {
    byId('contact-review').open = true
    return review
  })
  for (const button of document.querySelectorAll('#contact [data-copy-mail]')) {
    button.hidden = false
    button.onclick = () => copy(button.dataset.copyMail, byId('mail-feedback'), 'Address',
      () => button.closest('.mail-line').querySelector('a'))
  }
})()

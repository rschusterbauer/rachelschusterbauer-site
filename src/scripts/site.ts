// The site's only JavaScript (~1 KB): mobile menu, video playback, Vimeo
// click-to-play and the contact form. Everything works without it except the
// menu on phones and autoplaying loops.

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches

// Mobile menu
const toggle = document.querySelector<HTMLButtonElement>('.menu-toggle')
toggle?.addEventListener('click', () => {
  const open = toggle.getAttribute('aria-expanded') !== 'true'
  toggle.setAttribute('aria-expanded', String(open))
  document.documentElement.classList.toggle('menu-open', open)
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && toggle?.getAttribute('aria-expanded') === 'true') toggle.click()
})

// Looping videos: play only while on screen (saves data and battery), never
// for people who prefer reduced motion.
const videos = document.querySelectorAll<HTMLVideoElement>('video[data-autoplay]')
if (reduceMotion) {
  videos.forEach((v) => {
    v.removeAttribute('autoplay')
    v.pause()
  })
} else if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver(
    (entries) => {
      for (const {target, isIntersecting} of entries) {
        const v = target as HTMLVideoElement
        if (isIntersecting) {
          if (v.preload === 'none') v.preload = 'auto'
          v.play().catch(() => {})
        } else {
          v.pause()
        }
      }
    },
    {rootMargin: '200px 0px'},
  )
  videos.forEach((v) => io.observe(v))
}

// Vimeo: swap the thumbnail for the real player on click.
document.addEventListener('click', (e) => {
  const btn = (e.target as Element).closest<HTMLButtonElement>('[data-vimeo-src]')
  if (!btn) return
  const iframe = document.createElement('iframe')
  iframe.src = btn.dataset.vimeoSrc!
  iframe.title = btn.dataset.vimeoTitle || 'Video'
  iframe.allow = 'autoplay; fullscreen; picture-in-picture'
  iframe.allowFullscreen = true
  btn.replaceWith(iframe)
  iframe.focus()
})

// Contact form: send in the background and report the result inline.
const form = document.querySelector<HTMLFormElement>('[data-contact-form]')
form?.addEventListener('submit', async (e) => {
  e.preventDefault()
  const status = form.querySelector<HTMLElement>('.contact-form__status')!
  const button = form.querySelector<HTMLButtonElement>('button[type=submit]')!
  button.disabled = true
  status.textContent = 'Sending…'
  try {
    const res = await fetch(form.action, {method: 'POST', body: new FormData(form), headers: {Accept: 'application/json'}})
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.outcome === 'invalid' ? 'Please check the fields above.' : 'Something went wrong.')
    form.reset()
    status.textContent = 'Thank you!'
  } catch (err) {
    status.textContent = `${(err as Error).message} You can also email me at rachelschusterbauer@gmail.com.`
  } finally {
    button.disabled = false
  }
})

// Without JavaScript the Worker redirects back with ?sent=1 or ?error=1.
if (form) {
  const params = new URLSearchParams(location.search)
  const status = form.querySelector<HTMLElement>('.contact-form__status')!
  if (params.has('sent')) status.textContent = 'Thank you!'
  if (params.has('error')) status.textContent = 'Something went wrong. You can also email me at rachelschusterbauer@gmail.com.'
}

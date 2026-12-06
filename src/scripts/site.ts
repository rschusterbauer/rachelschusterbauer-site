// The site's only JavaScript (under 1 KB): video playback and Vimeo
// click-to-play. Everything works without it except autoplaying loops.

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches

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

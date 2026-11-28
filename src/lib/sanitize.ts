// Mostra contenuti dei post/commenti in modo sicuro: tutto l'HTML viene escapato,
// tranne i link http(s) e le immagini (https o data:image) generati dall'editor.
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const TOKEN = /<a\s[^>]*?href="([^"]*)"[^>]*>([^<]*)<\/a>|<img\s[^>]*?src="([^"]*)"[^>]*\/?>|<video\s[^>]*?src="([^"]*)"[^>]*>(?:<\/video>)?|<audio\s[^>]*?src="([^"]*)"[^>]*>(?:<\/audio>)?/gi

export function renderRich(raw: string): string {
  let out = ''
  let last = 0
  for (const m of raw.matchAll(TOKEN)) {
    out += esc(raw.slice(last, m.index))
    last = (m.index ?? 0) + m[0].length
    if (m[1] !== undefined) {
      const url = m[1]
      const isPdf = /\.pdf(\?|#|$)/i.test(url)
      out += /^https?:\/\//i.test(url)
        ? (isPdf
          ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer nofollow" class="inline-flex items-center gap-2 my-2 px-4 py-3 rounded-xl border border-line bg-ivory2 font-semibold text-navy hover:bg-white">${esc(m[2] || url)}</a>`
          : `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer nofollow" class="text-golddark underline hover:no-underline">${esc(m[2] || url)}</a>`)
        : esc(m[0])
    } else if (m[4] !== undefined) {
      out += /^https:\/\//i.test(m[4])
        ? `<video src="${esc(m[4])}" controls playsinline preload="metadata" class="max-w-full rounded-lg my-2"></video>`
        : esc(m[0])
    } else if (m[5] !== undefined) {
      out += /^https:\/\//i.test(m[5])
        ? `<audio src="${esc(m[5])}" controls preload="metadata" class="w-full my-2"></audio>`
        : esc(m[0])
    } else {
      const src = m[3]
      out += /^(https:\/\/|data:image\/(png|jpe?g|gif|webp);base64,)/i.test(src)
        ? `<img src="${esc(src)}" alt="Immagine" loading="lazy" class="max-w-full rounded-lg my-2" />`
        : esc(m[0])
    }
  }
  return out + esc(raw.slice(last))
}


// Come renderRich, ma separa foto e PDF dal testo, per mostrarli come galleria e riquadri.
export function parseRich(raw: string): { html: string; images: string[]; videos: string[]; audios: string[]; pdfs: { url: string; label: string }[] } {
  let html = ''
  const images: string[] = []
  const videos: string[] = []
  const audios: string[] = []
  const pdfs: { url: string; label: string }[] = []
  let last = 0
  for (const m of raw.matchAll(TOKEN)) {
    html += esc(raw.slice(last, m.index))
    last = (m.index ?? 0) + m[0].length
    if (m[1] !== undefined) {
      const url = m[1]
      if (!/^https?:\/\//i.test(url)) { html += esc(m[0]); continue }
      if (/\.pdf(\?|#|$)/i.test(url)) pdfs.push({ url, label: (m[2] || 'Documento PDF').replace(/^\s*\u{1F4C4}\s*/u, '') })
      else html += `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer nofollow" class="text-golddark underline hover:no-underline">${esc(m[2] || url)}</a>`
    } else if (m[4] !== undefined) {
      if (/^https:\/\//i.test(m[4])) videos.push(m[4]); else html += esc(m[0])
    } else if (m[5] !== undefined) {
      if (/^https:\/\//i.test(m[5])) audios.push(m[5]); else html += esc(m[0])
    } else {
      const src = m[3]
      if (/^(https:\/\/|data:image\/(png|jpe?g|gif|webp);base64,)/i.test(src)) images.push(src)
      else html += esc(m[0])
    }
  }
  html += esc(raw.slice(last))
  return { html: html.replace(/\n{3,}/g, '\n\n').trim(), images, videos, audios, pdfs }
}

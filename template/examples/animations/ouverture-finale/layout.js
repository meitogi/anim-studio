// Calculs purs (sans canvas ni DOM) : découpe du titre en blocs, mise en page,
// emplacements des pastilles et plan de vol sans chevauchement.
// Testable en Node : measure(texte, taille) est fourni par l'appelant.

export const W = 1920, H = 1080

const V = 'aeiouyàâäéèêëîïôöùûüœæ'
const isV = ch => V.includes(ch.toLowerCase())
const LIQ = /^(?:[bcdfgpstv][lr]|ch|gn|ph|th)$/i

// coupe un mot en syllabes (français, approximatif mais net : UL|TRA, TRANS|FOR|MÉ)
export function syllables(w) {
  const L = [...w], groups = []
  for (let k = 0; k < L.length;) {
    if (isV(L[k])) { let e = k; while (e < L.length && isV(L[e])) e++; groups.push([k, e]); k = e } else k++
  }
  const cuts = [0]
  for (let i = 0; i < groups.length - 1; i++) {
    const a = groups[i][1], b = groups[i + 1][0], n = b - a
    if (n === 0) continue
    cuts.push(n === 1 ? a : (LIQ.test(L[b - 2] + L[b - 1]) ? b - 2 : b - 1))
  }
  cuts.push(L.length)
  const out = []
  for (let i = 0; i < cuts.length - 1; i++) out.push(L.slice(cuts[i], cuts[i + 1]).join(''))
  return out.filter(Boolean)
}

const PUNCT = /^[^\p{L}\p{N}]+$/u
function words(t) {
  return t.trim().split(/\s+/).filter(Boolean).reduce((a, w) => {
    if (a.length && PUNCT.test(w)) a[a.length - 1] += ' ' + w; else a.push(w)
    return a
  }, [])
}

export function splitLines(text, isTitle) {
  const t = String(text || '').trim().toUpperCase()
  if (!t) return ['']
  if (isTitle) {
    const hy = t.indexOf('-')
    if (hy > 0 && hy < t.length - 1 && /\p{L}/u.test(t.slice(hy + 1))) return [t.slice(0, hy + 1), t.slice(hy + 1).trim()]
  }
  const w = words(t)
  if (w.length <= 2) return w
  return [w.slice(0, -1).join(' '), w[w.length - 1]]
}

export function blocksOf(text, { syl, mark, merge }) {
  const parts = text.match(/[\p{L}'’]+|[^\p{L}'’]+/gu) || []
  let blocks = [], pending = ''
  for (const p of parts) {
    if (/^[\p{L}'’]+$/u.test(p)) {
      const sy = syl ? syllables(p) : [p]
      sy.forEach((s, i) => blocks.push({ txt: (i === 0 ? pending : '') + s, mark, letters: true }))
      pending = ''
    } else if (/^\s+$/.test(p)) pending = p
    else blocks.push({ txt: p, mark: false })
  }
  if (merge) {
    const out = []
    for (let i = 0; i < blocks.length; i++) {
      if (blocks[i].letters && blocks[i].txt.trim().length <= 3 && i < blocks.length - 1) { blocks[i + 1] = { ...blocks[i + 1], txt: blocks[i].txt + blocks[i + 1].txt }; continue }
      out.push(blocks[i])
    }
    blocks = out
  }
  return blocks.map(b => ({ txt: b.txt, mark: !!b.mark }))
}

// ---------- pastilles : emplacements ----------
const rectDist = (x, y, r) => {
  const dx = Math.max(r.x0 - x, 0, x - r.x1), dy = Math.max(r.top - y, 0, y - r.bot)
  return Math.hypot(dx, dy)
}
const COL = 1.12   // rayon de collision / rayon dessiné (coins des formes)

function placeSlots(rects, x0, tryR) {
  for (const R of tryR) {
    const clear = R * COL + 24, gap = 2 * R * COL + 26
    for (const hugExtra of [130, 320]) {
      const cands = []
      for (let x = x0 + R; x <= 1824 - R; x += 10) {
        for (let y = 54 + R; y <= 1026 - R; y += 10) {
          let d = Infinity
          for (const r of rects) d = Math.min(d, rectDist(x, y, r))
          if (d >= clear && d <= clear + hugExtra) cands.push({ x, y, d })
        }
      }
      if (cands.length < 5) continue
      const chosen = []
      let first = cands[0]
      for (const c of cands) if (c.y * 1000 - c.x < first.y * 1000 - first.x) first = c
      chosen.push(first)
      while (chosen.length < 5) {
        let best = null, bestD = -1
        for (const c of cands) {
          let md = Infinity
          for (const s of chosen) md = Math.min(md, Math.hypot(c.x - s.x, c.y - s.y))
          if (md < gap) continue
          if (md > bestD + 1e-6 || (Math.abs(md - bestD) < 1e-6 && c.d < best.d)) { bestD = md; best = c }
        }
        if (!best) break
        chosen.push(best)
      }
      if (chosen.length === 5) return { R, slots: chosen.map(({ x, y }) => ({ x, y })) }
    }
  }
  return null
}

export function computeLayout({ titre, sous, measure, origin }) {
  const x0 = W * 0.46, maxW = W * 0.95 - x0
  const tl = splitLines(titre, true), sl = splitLines(sous, false)
  let result = null
  for (const sc of [1, 0.93, 0.86, 0.8, 0.74]) {
    const tBlocks = tl.map((t, i) => blocksOf(t, { syl: true, mark: i === tl.length - 1 }))
    const sBlocks = sl.map(t => blocksOf(t, { syl: false, mark: false, merge: true }))
    const width = (bl, size) => bl.reduce((a, b) => a + measure(b.txt, size), 0)
    const fit = (arr) => Math.min(...arr.map(bl => 100 * maxW / Math.max(1, width(bl, 100))))
    const tSize = Math.min(230, fit(tBlocks)) * sc
    const sSize = Math.min(0.68 * tSize, fit(sBlocks) * sc)
    const lines = [
      ...tBlocks.map(blocks => ({ role: 't', size: tSize, blocks })),
      ...sBlocks.map(blocks => ({ role: 's', size: sSize, blocks })),
    ]
    // positions verticales (hauteur des capitales : 0.7 × corps)
    const gapOf = (a, b) => a.role === b.role ? 0.26 * a.size : 0.34 * tSize
    let total = 0.7 * lines[0].size
    for (let i = 1; i < lines.length; i++) total += gapOf(lines[i - 1], lines[i]) + 0.7 * lines[i].size
    let y = H * 0.5 - total / 2 + 0.7 * lines[0].size
    lines.forEach((ln, i) => {
      if (i) y += gapOf(lines[i - 1], ln) + 0.7 * ln.size
      ln.base = y
      let x = x0
      ln.blocks.forEach(b => { b.x = x; b.w = measure(b.txt, ln.size); x += b.w })
      ln.total = x - x0
    })
    const tLast = lines.filter(l => l.role === 't').pop()
    const marked = tLast.blocks.filter(b => b.mark)
    const ul = marked.length ? { x: marked[0].x, w: marked[marked.length - 1].x + marked[marked.length - 1].w - marked[0].x, line: lines.indexOf(tLast) } : null
    const rects = lines.map(ln => ({ x0, x1: x0 + ln.total, top: ln.base - 0.92 * ln.size, bot: ln.base + 0.14 * ln.size }))
    const placed = total <= H * 0.82 ? placeSlots(rects, x0, [76, 68, 62, 58]) : null
    result = { lines, ul, rects, x0, scale: sc, totalH: total, placed }
    if (placed) break
  }
  const placed = result.placed
  if (placed) {
    // les plus proches du paquet partent en premier
    placed.slots.sort((a, b) => Math.hypot(a.x - origin.x, a.y - origin.y) - Math.hypot(b.x - origin.x, b.y - origin.y))
  }
  return result
}

// ---------- vol des pastilles ----------
export const power3out = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3)
export const backOut = (x, s = 2) => { const t = Math.min(1, Math.max(0, x)) - 1; return t * t * ((s + 1) * t + s) + 1 }

export function flightPos(fl, tau, dur) {
  const f = power3out(tau / dur), m = 1 - f
  return { x: m * m * fl.x0 + 2 * m * f * fl.cx + f * f * fl.x1, y: m * m * fl.y0 + 2 * m * f * fl.cy + f * f * fl.y1 }
}

// base : premier départ ; step : écart voulu ; dur : durée du vol ; popDur : durée de l'apparition.
// Pour chaque pastille on essaie plusieurs courbes et, si besoin, un départ un peu retardé :
// jamais deux pastilles en contact, en vol comme posées. On garde l'ordre de départ le plus court.
const AMPS = [0, 150, -150, 280, -280, 400, -400]

export function planFlights({ origin, slots, R, base, step, dur, popDur }) {
  const rc = R * COL
  const mk = (s, amp) => ({ x0: origin.x, y0: origin.y, x1: s.x, y1: s.y, cx: (origin.x + s.x) / 2, cy: (origin.y + s.y) / 2 - amp, launch: 0 })
  const state = (fl, t) => {
    const tau = t - fl.launch
    if (tau <= 0) return null
    const p = flightPos(fl, Math.min(tau, dur), dur)
    return { x: p.x, y: p.y, r: rc * backOut(tau / popDur) }
  }
  const clashes = (fl, done) => {
    for (let t = fl.launch; t <= fl.launch + dur + popDur + 0.2; t += 1 / 60) {
      const a = state(fl, t)
      if (!a) continue
      for (const o of done) {
        const b = state(o, t)
        if (b && Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r + 20) return true
      }
    }
    return false
  }
  const dist = s => Math.hypot(s.x - origin.x, s.y - origin.y)
  const near = [...slots].sort((a, b) => dist(a) - dist(b))
  const orders = [near, [...near].reverse(), [...slots].sort((a, b) => Math.atan2(a.y - origin.y, a.x - origin.x) - Math.atan2(b.y - origin.y, b.x - origin.x))]
  let best = null
  for (const order of orders) {
    const done = []
    order.forEach((s, j) => {
      const want = base + j * step
      let pick = null
      for (let delay = 0; delay <= 1.2 && !pick; delay += 0.04) {
        for (const amp of AMPS) {
          const fl = mk(s, amp * (s.y < origin.y ? 1 : -1)); fl.launch = want + delay
          if (!clashes(fl, done)) { pick = fl; break }
        }
      }
      if (!pick) { pick = mk(s, 0); pick.launch = want + 1.2 }
      done.push(pick)
    })
    const finish = Math.max(...done.map(f => f.launch)) + dur
    if (!best || finish < best.finish - 1e-6) best = { done, finish }
  }
  return best.done
}

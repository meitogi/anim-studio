// Claude's messages, as the chat shows them : plain text, except three kinds
// of lines that become cards — « Animation prête : [titre](/animations/<nom>/) »,
// « Plan prêt : [sujet](/videos/<sujet>/PLAN.md) » and
// « Page prête : [titre](/pages/<nom>/) ». Any other link stays
// text : nothing in a message can navigate the page. The text parts are
// Markdown (markdown() below) ; a card line inside a code block stays code.
// Pure : no DOM here, so Node tests import it as it is.

const ANIMATION = /^\s*\**Animation prête\s*:?\**\s*:?\s*\[([^\]\n]+)\]\(\s*\/animations\/([^/)\s]+)\/?(?:index\.html)?\s*\)\s*\.?\s*$/i
const PAGE = /^\s*\**Page prête\s*:?\**\s*:?\s*\[([^\]\n]+)\]\(\s*\/pages\/([^/)\s]+)\/?(?:index\.html)?\s*\)\s*\.?\s*$/i
const PLAN = /^\s*\**Plan prêt\s*:?\**\s*:?\s*\[([^\]\n]+)\]\(\s*\/videos\/([^/)\s]+)\/PLAN\.md\s*\)\s*\.?\s*$/i

/** A path segment from a link, decoded ; null when it could leave its folder. */
function segment(raw) {
  let name
  try {
    name = decodeURIComponent(raw)
  } catch {
    return null
  }
  return name && name !== '.' && name !== '..' && !/[/\\\0]/.test(name) ? name : null
}

/**
 * Splits a message into parts, in order :
 *   { type: 'text', text } — consecutive plain lines, newlines kept ;
 *   { type: 'animation', title, name } ;
 *   { type: 'plan', title, topic } ;
 *   { type: 'page', title, name }.
 */
export function parseMessage(text) {
  const parts = []
  let buffer = []
  const flush = () => {
    if (!buffer.length) return
    const joined = buffer.join('\n')
    if (joined.trim()) parts.push({ type: 'text', text: joined.replace(/^\n+|\n+$/g, '') })
    buffer = []
  }
  // Inside a fenced code block, a card line is code : it stays text.
  let fence = null
  for (const line of String(text).split('\n')) {
    if (fence) {
      if (fence.test(line)) fence = null
      buffer.push(line)
      continue
    }
    const f = FENCE.exec(line)
    if (f) {
      fence = fenceEnd(f[2])
      buffer.push(line)
      continue
    }
    const a = ANIMATION.exec(line)
    const name = a && segment(a[2])
    if (name) {
      flush()
      parts.push({ type: 'animation', title: a[1].trim(), name })
      continue
    }
    const g = PAGE.exec(line)
    const page = g && segment(g[2])
    if (page) {
      flush()
      parts.push({ type: 'page', title: g[1].trim(), name: page })
      continue
    }
    const p = PLAN.exec(line)
    const topic = p && segment(p[2])
    if (topic) {
      flush()
      parts.push({ type: 'plan', title: p[1].trim(), topic })
      continue
    }
    buffer.push(line)
  }
  flush()
  return parts
}

// ── Markdown : the text parts as a small block tree ─────────────────────────
// Blocks : paragraph, heading (1–3), code (an unterminated fence runs to the
// end : that is what a streaming bubble shows), list (one nesting level),
// quote, rule, table. Inline : code, strong, em, link. A link keeps its URL
// as data only : the page shows the label, never something to click.

const FENCE = /^(\s*)(`{3,}|~{3,})\s*([^\s`]*)[^`]*$/
/** The line that closes a fence opened with `mark` : the same character, at least as many. */
const fenceEnd = mark => new RegExp(`^\\s*${mark[0]}{${mark.length},}\\s*$`)
const HEADING = /^ {0,3}(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/
const RULE = /^ {0,3}([-*_])(?:\s*\1){2,}\s*$/
const QUOTE = /^ {0,3}> ?/
const ITEM = /^(\s*)([-*+]|(\d{1,9})[.)])\s+(.*)$/
const DELIMITER = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/

/** The cells of a table row : outer pipes dropped, `\|` and pipes inside code kept. */
function cells(line) {
  const out = []
  let cell = ''
  let code = false
  const s = line.trim().replace(/^\|/, '')
  const n = s.length
  for (let i = 0; i < n; i++) {
    const c = s[i]
    if (c === '\\' && s[i + 1] === '|') {
      cell += '|'
      i++
    } else if (c === '`') {
      code = !code
      cell += c
    } else if (c === '|' && !code) {
      out.push(cell.trim())
      cell = ''
    } else cell += c
  }
  if (cell.trim() || !s.endsWith('|')) out.push(cell.trim())
  return out
}

const isTable = (lines, i) => lines[i].includes('|') && i + 1 < lines.length && DELIMITER.test(lines[i + 1]) && lines[i + 1].includes('-') && cells(lines[i]).length === cells(lines[i + 1]).length

/** A line that ends a paragraph or a list item's text. */
const starts = (lines, i) => {
  const line = lines[i]
  return FENCE.test(line) || HEADING.test(line) || RULE.test(line) || QUOTE.test(line) || isTable(lines, i)
}

function table(lines, i) {
  const head = cells(lines[i])
  const width = head.length
  const align = []
  for (const d of cells(lines[i + 1])) align.push(d.startsWith(':') && d.endsWith(':') ? 'center' : d.endsWith(':') ? 'right' : d.startsWith(':') ? 'left' : '')
  const rows = []
  let j = i + 2
  for (; j < lines.length && lines[j].trim() && lines[j].includes('|'); j++) {
    const row = []
    const c = cells(lines[j])
    for (let k = 0; k < width; k++) row.push(inline(c[k] || ''))
    rows.push(row)
  }
  const header = []
  for (const h of head) header.push(inline(h))
  return [{ type: 'table', align, head: header, rows }, j]
}

function list(lines, i) {
  const first = ITEM.exec(lines[i])
  const base = first[1].length
  const ordered = first[3] !== undefined
  const block = { type: 'list', ordered, start: ordered ? Number(first[3]) : 1, items: [] }
  let item = null
  let sub = null
  let text = null
  const close = () => {
    if (text) text.node.inline = inline(text.lines.join('\n'))
  }
  const open = (node, line) => {
    close()
    text = { node, lines: [line] }
  }
  let j = i
  for (; j < lines.length; j++) {
    const line = lines[j]
    if (!line.trim()) {
      // A blank line keeps the list going only when more of it follows.
      let k = j + 1
      while (k < lines.length && !lines[k].trim()) k++
      const next = k < lines.length && ITEM.exec(lines[k])
      const indented = k < lines.length && /^\s{2,}\S/.test(lines[k]) && !FENCE.test(lines[k])
      if (!(next && (next[1].length > base + 1 || (next[3] !== undefined) === ordered)) && !indented) break
      continue
    }
    const m = ITEM.exec(line)
    if (m && !RULE.test(line) && m[1].length <= base + 1) {
      if ((m[3] !== undefined) !== ordered) break
      item = { inline: [], sub: null }
      sub = null
      block.items.push(item)
      open(item, m[4])
    } else if (m && !RULE.test(line)) {
      if (!sub) sub = item.sub = { type: 'list', ordered: m[3] !== undefined, start: m[3] !== undefined ? Number(m[3]) : 1, items: [] }
      const child = { inline: [], sub: null }
      sub.items.push(child)
      open(child, m[4])
    } else if (!starts(lines, j) && (/^\s/.test(line) || lines[j - 1].trim())) text.lines.push(line.trim())
    else break
  }
  close()
  return [block, j]
}

function blocks(lines) {
  const out = []
  const n = lines.length
  let i = 0
  while (i < n) {
    const line = lines[i]
    let m
    if (!line.trim()) i++
    else if ((m = FENCE.exec(line))) {
      const indent = m[1].length
      const end = fenceEnd(m[2])
      const body = []
      for (i++; i < n && !end.test(lines[i]); i++) body.push(lines[i].replace(new RegExp(`^ {0,${indent}}`), ''))
      i++
      out.push({ type: 'code', lang: m[3], text: body.join('\n') })
    } else if ((m = HEADING.exec(line))) {
      out.push({ type: 'heading', level: Math.min(m[1].length, 3), inline: inline(m[2]) })
      i++
    } else if (RULE.test(line)) {
      out.push({ type: 'rule' })
      i++
    } else if (QUOTE.test(line)) {
      const inner = []
      for (; i < n && QUOTE.test(lines[i]); i++) inner.push(lines[i].replace(QUOTE, ''))
      out.push({ type: 'quote', blocks: blocks(inner) })
    } else if (isTable(lines, i)) {
      ;[m, i] = table(lines, i)
      out.push(m)
    } else if (ITEM.test(line)) {
      ;[m, i] = list(lines, i)
      out.push(m)
    } else {
      const text = [line.trim()]
      for (i++; i < n && lines[i].trim() && !starts(lines, i) && !ITEM.test(lines[i]); i++) text.push(lines[i].trim())
      out.push({ type: 'paragraph', inline: inline(text.join('\n')) })
    }
  }
  return out
}

const WORD = /[\p{L}\p{N}]/u
const PUNCTUATION = /[!-/:-@[-`{-~]/

/** Where the delimiter `d` opened at `from` closes, or -1. */
function closing(s, d, from) {
  const ch = d[0]
  const n = s.length
  for (let k = s.indexOf(d, from + 1); k !== -1; k = s.indexOf(d, k + 1)) {
    if (/\s/.test(s[k - 1])) continue
    if (d.length === 1) {
      if (s[k + 1] === ch || s[k - 1] === ch) continue
    } else {
      // In a run of delimiters (« ***x*** »), the closing pair is its last two.
      let end = k
      while (end + d.length < n && s[end + d.length] === ch) end++
      k = end
    }
    if (ch === '_' && WORD.test(s[k + d.length] || '')) continue
    return k
  }
  return -1
}

/** Inline Markdown as nodes : text, code, strong, em, link { url }. */
function inline(s) {
  const out = []
  let text = ''
  const push = node => {
    if (text) out.push({ type: 'text', text })
    text = ''
    out.push(node)
  }
  const n = s.length
  for (let i = 0; i < n; ) {
    const c = s[i]
    if (c === '\\' && PUNCTUATION.test(s[i + 1] || '')) {
      text += s[i + 1]
      i += 2
      continue
    }
    if (c === '`') {
      let run = 1
      while (s[i + run] === '`') run++
      const ticks = '`'.repeat(run)
      let end = s.indexOf(ticks, i + run)
      while (end !== -1 && s[end + run] === '`') {
        let skip = end
        while (s[skip] === '`') skip++
        end = s.indexOf(ticks, skip)
      }
      if (end === -1) {
        text += ticks
        i += run
        continue
      }
      let code = s.slice(i + run, end).replace(/\n/g, ' ')
      if (code.length > 2 && code[0] === ' ' && code[code.length - 1] === ' ') code = code.slice(1, -1)
      push({ type: 'code', text: code })
      i = end + run
      continue
    }
    if (c === '[') {
      const m = /^\[([^\]\n]+)\]\(\s*<?([^\s()<>]*)>?(?:\s+"[^"]*")?\s*\)/.exec(s.slice(i))
      if (m) {
        push({ type: 'link', url: m[2], children: inline(m[1]) })
        i += m[0].length
        continue
      }
    }
    if (c === '*' || c === '_') {
      const d = s[i + 1] === c ? c + c : c
      const after = s[i + d.length]
      const opens = after && !/\s/.test(after) && !(c === '_' && WORD.test(s[i - 1] || ''))
      const end = opens ? closing(s, d, i + d.length - 1) : -1
      if (end > i + d.length) {
        push({ type: d.length === 2 ? 'strong' : 'em', children: inline(s.slice(i + d.length, end)) })
        i = end + d.length
        continue
      }
    }
    text += c
    i++
  }
  if (text) out.push({ type: 'text', text })
  return out
}

/** A text part as Markdown blocks. */
export function markdown(text) {
  return blocks(String(text).split('\n'))
}

// ── @mentions ───────────────────────────────────────────────────────────────
// The form Claude Code 2.1.337 attaches (measured) : « @ » at the start or
// after whitespace, then a path up to the next whitespace, or « @"…" » for a
// path holding spaces (a backslash escape is not read). A trailing « . » is
// not part of the path.

/** The mention of the /work path `path`, as Claude Code reads it. */
export const mentionText = path => (/\s/.test(path) ? `@"${path}"` : `@${path}`)

const MENTION = /(^|\s)@(?:"([^"\n]+)"|([^\s"]+))/g
const TRAILING = /[.,;:!?]+$/

/** `text` split into { type: 'text', text } and { type: 'mention', path, text } parts, in order. */
export function splitMentions(text) {
  const s = String(text)
  const parts = []
  let at = 0
  for (const m of s.matchAll(MENTION)) {
    const start = m.index + m[1].length
    let raw = m[0].slice(m[1].length)
    let path = m[2]
    if (path === undefined) {
      const cut = TRAILING.exec(m[3])
      path = cut ? m[3].slice(0, cut.index) : m[3]
      raw = `@${path}`
      if (!path) continue
    }
    if (start > at) parts.push({ type: 'text', text: s.slice(at, start) })
    parts.push({ type: 'mention', path, text: raw })
    at = start + raw.length
  }
  if (at < s.length) parts.push({ type: 'text', text: s.slice(at) })
  return parts
}

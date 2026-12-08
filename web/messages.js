// Claude's messages, as the chat shows them : plain text, except two kinds of
// lines that become cards — « Animation prête : [titre](/animations/<nom>/) »
// and « Plan prêt : [sujet](/videos/<sujet>/PLAN.md) ». Any other link stays
// text : nothing in a message can navigate the page. Pure : no DOM here, so
// Node tests import it as it is.

const ANIMATION = /^\s*\**Animation prête\s*:?\**\s*:?\s*\[([^\]\n]+)\]\(\s*\/animations\/([^/)\s]+)\/?(?:index\.html)?\s*\)\s*\.?\s*$/i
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
 *   { type: 'plan', title, topic }.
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
  for (const line of String(text).split('\n')) {
    const a = ANIMATION.exec(line)
    const name = a && segment(a[2])
    if (name) {
      flush()
      parts.push({ type: 'animation', title: a[1].trim(), name })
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

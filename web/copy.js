// Copy to the clipboard, for the chat's code and the « Vidéos » tab's
// prompts : an icon pinned top-right of a block, or a click on inline code.
// The token window's fallback : when the clipboard refuses, say « Sélectionne
// et copie ». Feedback lasts two seconds.

const SVG = 'http://www.w3.org/2000/svg'
const COPY = ['M9 9h10v12H9z', 'M5 15V3h10']
const DONE = ['M5 12l5 5L20 7']

function icon(paths) {
  const svg = document.createElementNS(SVG, 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  for (const d of paths) {
    const path = document.createElementNS(SVG, 'path')
    path.setAttribute('d', d)
    svg.append(path)
  }
  return svg
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

/** A small copy icon for a block ; place it in a `.copy-box` next to the block. */
export function copyIcon(text) {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'copy-icon'
  button.title = 'Copier'
  button.setAttribute('aria-label', 'Copier')
  button.append(icon(COPY))
  button.addEventListener('click', async () => {
    const ok = await copy(text)
    if (ok) button.replaceChildren(icon(DONE))
    else button.textContent = 'Sélectionne et copie'
    button.title = ok ? 'Copié' : 'Sélectionne et copie'
    button.setAttribute('aria-label', button.title)
    setTimeout(() => {
      button.replaceChildren(icon(COPY))
      button.title = 'Copier'
      button.setAttribute('aria-label', 'Copier')
    }, 2000)
  })
  return button
}

/** Inline code that copies itself on click (not when a part of it is selected). */
export function copyOnClick(node) {
  node.classList.add('copy-inline')
  node.title = 'Cliquer pour copier'
  node.addEventListener('click', async () => {
    if (String(getSelection()).trim()) return
    const ok = await copy(node.textContent)
    node.dataset.copied = ok ? 'Copié' : 'Sélectionne et copie'
    setTimeout(() => delete node.dataset.copied, 2000)
  })
  return node
}

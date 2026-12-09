// An in-page confirmation (a <dialog>, never window.confirm) and the one
// call that deletes a /work path, shared by the Galerie and Fichiers views.

function el(tag, cls, text) {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}

/**
 * Resolves true when the person clicks `ok`, false on Annuler / Escape.
 * With `check` (a label), an unticked box is shown above the buttons and
 * `ok` resolves to { checked } instead of true.
 */
export function confirmBox(title, detail, ok = 'Supprimer', check = '') {
  const dialog = el('dialog', 'confirm-dialog')
  const yes = el('button', 'danger', ok)
  const no = el('button', '', 'Annuler')
  yes.type = no.type = 'button'
  const row = el('div', 'row')
  row.append(no, yes)
  dialog.append(el('h2', '', title), el('p', 'muted', detail))
  const box = el('input')
  if (check) {
    box.type = 'checkbox'
    const label = el('label', 'confirm-check')
    label.append(box, ` ${check}`)
    dialog.append(label)
  }
  dialog.append(row)
  document.body.append(dialog)
  return new Promise(resolve => {
    let answer = false
    yes.addEventListener('click', () => {
      answer = true
      dialog.close()
    })
    no.addEventListener('click', () => dialog.close())
    dialog.addEventListener('close', () => {
      dialog.remove()
      resolve(answer && check ? { checked: box.checked } : answer)
    })
    dialog.showModal()
    no.focus()
  })
}

/** DELETE /api/files ; resolves to '' when done, else the reason in French. */
export async function deletePath(path, root = 'work') {
  try {
    const res = await fetch(`/api/files?path=${encodeURIComponent(path)}${root === 'claude' ? '&root=claude' : ''}`, { method: 'DELETE' })
    if (res.ok) return ''
    const body = await res.json().catch(() => ({}))
    return body.message || (res.status === 404 ? 'Déjà supprimé.' : `La suppression a échoué (${res.status}).`)
  } catch {
    return 'La suppression a échoué (serveur injoignable).'
  }
}

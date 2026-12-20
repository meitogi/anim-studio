// Where the browser suites find the running studio's folders, from this checkout : its work/
// and claude/ (the folders the compose stack mounts), its template/, and the folder a suite
// writes its proofs to. Each can be moved by the variable the suites have always read.

import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

/** The app's root folder, this checkout. */
export const REPO = fileURLToPath(new URL('../..', import.meta.url))

/**
 * The studio's /work : WORK, else this checkout's work/ (the stack must run from it).
 */
export const WORK = process.env.WORK || join(REPO, 'work')

/** The studio's ~/.claude : CLAUDE_DIR, else this checkout's claude/. */
export const CLAUDE_DIR = process.env.CLAUDE_DIR || join(REPO, 'claude')

/**
 * The studio's page : STUDIO_URL, else http://localhost:26300 (the dev stack's port). On the
 * agent browser's pool : STUDIO_URL=http://localhost:25003.
 */
export const STUDIO = (process.env.STUDIO_URL || 'http://localhost:26300').replace(/\/+$/, '')

/**
 * The studio's origin with its port moved by `step` : the stack publishes page, preview and
 * Sites autorisés on three ports in a row.
 * @param {number} step
 * @returns {string}
 */
const shifted = (step) => {
	const u = new URL(STUDIO)
	u.port = String(Number(u.port || 80) + step)
	return u.origin
}

/** The preview's origin : the page's port + 1, as server/gallery.mjs previewOrigin(). */
export const PREVIEW = shifted(1)

/** Sites autorisés (the gateway's Network page) : the page's port + 2. */
export const NETWORK = shifted(2)

/** The template the studio ships, this checkout's template/. */
export const TEMPLATE = join(REPO, 'template')

/**
 * The folder a suite writes its own proofs to : PROOFS, else .tmp/proofs/<name> in this checkout.
 * @param {string} name the suite's proofs folder name
 * @returns {string}
 */
export const proofsOf = (name) => process.env.PROOFS || join(REPO, '.tmp', 'proofs', name)

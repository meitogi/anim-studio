// Runs runtime/check.mjs on an animation written in a temporary folder of the repo, for the
// check's tests : the guide's own recipe (template/.claude/CLAUDE.md) and `check(name, html, env)`.

import { after } from 'node:test'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const run = promisify(execFile)
export const repo = new URL('../..', import.meta.url).pathname
const guide = readFileSync(join(repo, 'template/.claude/CLAUDE.md'), 'utf8')
/** The guide's GSAP recipe, the page Claude is told to write. */
export const recipe = /```html\n([\s\S]*?register\(\{ params, build[\s\S]*?)```/.exec(guide)[1]
// Inside the repo, so `import 'gsap'` resolves to the repo's node_modules like /work's in the image.
export const root = mkdtempSync(join(repo, '.check-test-'))
after(() => rmSync(root, { recursive: true, force: true }))

/**
 * Writes `html` as animations/<name>/index.html and runs the check on it.
 * @param {string} name the animation's folder
 * @param {string} html its index.html
 * @param {object} [env] variables added to the check's environment
 * @returns {Promise<{ code: number, out: string }>} the exit code and what it printed
 */
export async function check(name, html, env = {}) {
	const dir = join(root, 'animations', name)
	mkdirSync(dir, { recursive: true })
	writeFileSync(join(dir, 'index.html'), html)
	try {
		const { stdout } = await run(process.execPath, [join(repo, 'runtime/check.mjs'), dir], {
			timeout: 60_000,
			env: { ...process.env, ...env },
		})
		return { code: 0, out: stdout.trim() }
	} catch (e) {
		return { code: e.code, out: String(e.stdout).trim() }
	}
}

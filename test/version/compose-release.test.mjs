import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')

/** The file's meaningful lines : comments and blank lines dropped, and every
 *  line matching `drop` removed together with the lines nested under it. */
function body(text, drop) {
	const out = []
	let skipDeeperThan = -1
	for (const raw of text.split('\n')) {
		const line = raw.replace(/\s+#.*$/, '').trimEnd()
		if (!line.trim() || line.trim().startsWith('#')) continue
		const indent = line.length - line.trimStart().length
		if (skipDeeperThan >= 0 && indent > skipDeeperThan) continue
		skipDeeperThan = -1
		if (drop.test(line)) {
			skipDeeperThan = indent
			continue
		}
		out.push(line)
	}
	return out
}

const DEV = read('../../compose.yaml')
const RELEASE = read('../../compose.release.yaml')

test('compose.release.yaml : the dev compose.yaml line for line, images instead of builds', () => {
	// services, networks, volumes, ports, security_opt, cap_drop, read_only,
	// tmpfs, init, depends_on : any difference here is a drift.
	assert.deepEqual(body(RELEASE, /^\s+image:/), body(DEV, /^\s+build:/))
})

test('compose.release.yaml : pulls the published images, builds nothing', () => {
	assert.doesNotMatch(RELEASE, /^\s+build:/m)
	assert.doesNotMatch(RELEASE, /additional_contexts/)
	const images = [...RELEASE.matchAll(/^\s+image:\s*(\S+)$/gm)].map((m) => m[1])
	assert.deepEqual(images, [
		'ghcr.io/meitogi/anim-studio-gateway:${ANIM_STUDIO_CORE_VERSION:-latest}',
		'ghcr.io/meitogi/anim-studio:${ANIM_STUDIO_VERSION:-latest}',
	])
	// the workflow publishes exactly these two names
	const workflow = read('../../.github/workflows/image.yml')
	assert.match(workflow, /app=ghcr\.io\/\$owner\/anim-studio"/)
	assert.match(workflow, /gateway=ghcr\.io\/\$owner\/anim-studio-gateway"/)
	assert.match(workflow, /build-contexts: repo=\./)
})

test('the drift check sees a drift', () => {
	const drifted = RELEASE.replace('"seccomp=./seccomp.json", ', '')
	assert.notDeepEqual(body(drifted, /^\s+image:/), body(DEV, /^\s+build:/))
})

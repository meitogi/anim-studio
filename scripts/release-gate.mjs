// The release gate : what a version must pass before its tag, in one command.
//   npm run gate:release              the rule kit's release mode since the last tag, then the sandbox test in the image
//   npm run gate:release -- --full    the rule kit on the whole tree and the whole suite, then the same image test
//
// Step 1 is `tools/gate/gate.mjs --release <last tag>` (it says whether it ran the scoped suite or the
// full one, and why) or `--all`. Step 2 runs test/preview/process.test.mjs in the app image, in the
// `app` service's conditions (read-only, no capability, the studio's seccomp, no network) : the
// bubblewrap cases the devcontainer skips. No docker, no image or a run past its time : exit 2,
// « could not measure », never a pass. Exit 0 green, 1 a step refused something, 2 not measured.

import { spawnSync } from 'node:child_process'
import { lstatSync, realpathSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
/** The `app` image that `docker compose -p anim-studio up --build` makes. */
export const IMAGE = 'anim-studio-app:latest'
/** The sandbox test the devcontainer skips (no bubblewrap there). */
const IMAGE_TEST = 'test/preview/process.test.mjs'
/** How long the image run may take before it counts as not measured. */
const IMAGE_TIMEOUT_S = 600

const WORDS = { 0: 'green', 1: 'RED', 2: 'NOT MEASURED' }

/**
 * The gate's arguments : `--all` with `--full` or when no tag exists, else `--release <tag>`.
 * @param {{ full: boolean, tag: string | null }} options
 * @returns {string[]}
 */
export function gateArgs({ full, tag }) {
	return full || !tag ? ['--all'] : ['--release', tag]
}

/**
 * The last tag reachable from HEAD in `root`, or null when there is none.
 * @param {string} [root]
 * @returns {string | null}
 */
export function lastTag(root = ROOT) {
	const run = spawnSync('git', ['describe', '--tags', '--abbrev=0'], { cwd: root, encoding: 'utf8' })
	return run.status === 0 ? run.stdout.trim() : null
}

/**
 * The `docker run` arguments of the image test. A `node_modules` that is a link (a worktree borrowing
 * the main checkout's) is mounted read-only at its real path, or nothing resolves in the container.
 * @param {{ tree: string, image: string, name: string, nodeModules?: string | null }} options
 * @returns {string[]}
 */
export function imageArgs({ tree, image, name, nodeModules = null }) {
	return [
		'run',
		'--rm',
		'--init',
		'--name',
		name,
		'--cap-drop',
		'ALL',
		'--read-only',
		'--security-opt',
		'no-new-privileges:true',
		'--security-opt',
		`seccomp=${join(tree, 'seccomp.json')}`,
		'--security-opt',
		'systempaths=unconfined',
		'--tmpfs',
		'/tmp:exec,size=2g',
		'--tmpfs',
		'/work:uid=1000,gid=1000',
		'--network',
		'none',
		'-v',
		`${tree}:/src:ro`,
		...(nodeModules ? ['-v', `${nodeModules}:${nodeModules}:ro`] : []),
		'-w',
		'/src',
		'--entrypoint',
		'node',
		image,
		'--test',
		IMAGE_TEST,
	]
}

/**
 * The real path of `tree`'s node_modules when it is a link, else null.
 * @param {string} tree
 * @returns {string | null}
 */
function linkedNodeModules(tree) {
	try {
		return lstatSync(join(tree, 'node_modules')).isSymbolicLink() ? realpathSync(join(tree, 'node_modules')) : null
	} catch {
		return null
	}
}

/**
 * Reads `ℹ pass N`, `ℹ fail N`, `ℹ skipped N` from node:test's default output.
 * @param {string} text
 * @returns {{ pass: number, fail: number, skip: number }}
 */
export function countsOf(text) {
	/** The number on node:test's `ℹ <word> N` line, 0 when absent. */
	const count = (word) => Number(text.match(new RegExp(`^ℹ ${word} (\\d+)$`, 'm'))?.[1] ?? 0)
	return { pass: count('pass'), fail: count('fail'), skip: count('skipped') }
}

/**
 * Runs the sandbox test in the app image. Nothing ran, or a case skipped : 2, never a pass.
 * @param {{ tree?: string, image?: string, docker?: string, timeoutS?: number }} [options]
 * @returns {{ code: number, line: string, pass: number, fail: number, skip: number }}
 */
export function imageStep({ tree = ROOT, image = IMAGE, docker = 'docker', timeoutS = IMAGE_TIMEOUT_S } = {}) {
	const none = { pass: 0, fail: 0, skip: 0 }
	const inspect = spawnSync(docker, ['image', 'inspect', '--format', '{{.Created}}', image], {
		encoding: 'utf8',
		timeout: 30_000,
	})
	if (inspect.error) return { code: 2, line: `could not measure : no \`${docker}\` (${inspect.error.code})`, ...none }
	if (inspect.status !== 0) return { code: 2, line: `could not measure : no image ${image}`, ...none }
	const nodeModules = linkedNodeModules(tree)
	const name = `anim-studio-release-gate-${process.pid}`
	const run = spawnSync(docker, imageArgs({ tree, image, name, nodeModules }), {
		encoding: 'utf8',
		timeout: timeoutS * 1000,
		maxBuffer: 64 * 1024 * 1024,
	})
	if (run.error) {
		spawnSync(docker, ['rm', '-f', name], { stdio: 'ignore', timeout: 30_000 })
		return {
			code: 2,
			line: `could not measure : ${run.error.code === 'ETIMEDOUT' ? `past ${timeoutS} s` : run.error.code}`,
			...none,
		}
	}
	const counts = countsOf(`${run.stdout}\n${run.stderr}`)
	const where = `${IMAGE_TEST} in ${image} (built ${inspect.stdout.trim().slice(0, 10)})`
	const borrowed = nodeModules ? `, node_modules from ${nodeModules} (read-only)` : ''
	const tally = `${counts.pass} pass · ${counts.fail} fail · ${counts.skip} skip`
	if (counts.fail > 0 || (run.status !== 0 && counts.pass > 0))
		return { code: 1, line: `${tally} — ${where}${borrowed}`, ...counts }
	if (run.status !== 0 || counts.pass === 0 || counts.skip > 0)
		return { code: 2, line: `could not measure : ${tally}, exit ${run.status} — ${where}${borrowed}`, ...counts }
	return { code: 0, line: `${tally} — ${where}${borrowed}`, ...counts }
}

/**
 * Runs the rule kit's gate with `args`, its report as JSON ; its stderr shows as it comes.
 * @param {string[]} args
 * @param {string} [root]
 * @returns {{ code: number, line: string, pass: number, fail: number, skip: number }}
 */
export function gateStep(args, root = ROOT) {
	const run = spawnSync(process.execPath, [join(root, 'tools/gate/gate.mjs'), ...args, '--json'], {
		cwd: root,
		encoding: 'utf8',
		stdio: ['ignore', 'pipe', 'inherit'],
		maxBuffer: 64 * 1024 * 1024,
	})
	let report = null
	try {
		report = JSON.parse(run.stdout)
	} catch {}
	if (report === null)
		return {
			code: 2,
			line: `could not measure : gate.mjs wrote no report (exit ${run.status})`,
			pass: 0,
			fail: 0,
			skip: 0,
		}
	const t = report.totals
	const parts = Object.entries(report.steps).map(([name, step]) => `${name} ${step.verdict}`)
	const tests = report.steps.tests?.selection?.line ?? ''
	const code = run.status === 0 || run.status === 1 ? run.status : 2
	return {
		code,
		line: `${parts.join(' · ')} — ${t.errors} error(s) · ${t.pass} pass · ${t.fail} fail · ${t.skip} skip${tests ? ` — ${tests}` : ''}`,
		pass: t.pass,
		fail: t.fail,
		skip: t.skip,
	}
}

/**
 * The worst of the step codes : 1 when one refused, else 2 when one could not measure, else 0.
 * @param {number[]} codes
 * @returns {number}
 */
export function verdict(codes) {
	return codes.includes(1) ? 1 : codes.every((code) => code === 0) ? 0 : 2
}

/**
 * The two steps in order, one line each as they end, then the totals line.
 * @param {{ full: boolean, tag: string | null, gate?: typeof gateStep, image?: () => ReturnType<typeof imageStep>, write?: (line: string) => void }} options
 * @returns {{ code: number, lines: string[] }}
 */
export function releaseGate({
	full,
	tag,
	gate = gateStep,
	image = imageStep,
	write = (line) => process.stdout.write(`${line}\n`),
}) {
	const args = gateArgs({ full, tag })
	const why = full ? '--full' : tag ? `since ${tag}` : 'no tag yet'
	const lines = []
	/** Keeps the line and writes it. */
	const say = (line) => {
		lines.push(line)
		write(line)
	}
	say(`release gate : gate.mjs ${args.join(' ')} (${why}) — wtf test watch follows its tests`)
	const results = []
	for (const [name, run] of [
		['gate', () => gate(args)],
		['image', () => image()],
	]) {
		const result = run()
		results.push(result)
		say(`  ${name.padEnd(7)}${WORDS[result.code].padEnd(14)}${result.line}`)
	}
	const code = verdict(results.map((result) => result.code))
	/** The two steps' counts of `key`, added. */
	const sum = (key) => results.reduce((total, result) => total + result[key], 0)
	say(`release gate : ${WORDS[code]} — ${sum('pass')} pass · ${sum('fail')} fail · ${sum('skip')} skip`)
	if (code === 2) say('NOT MEASURED is not a pass : fix what the step names, then run again.')
	return { code, lines }
}

if (import.meta.main) {
	const full = process.argv.includes('--full')
	process.exitCode = releaseGate({ full, tag: full ? null : lastTag() }).code
}

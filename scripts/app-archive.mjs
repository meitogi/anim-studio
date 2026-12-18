#!/usr/bin/env node
// Builds the app alone for the « Mettre à jour » button : a gzipped tar of
// package.json, server/, web/, runtime/ and template/, its manifest app.json
// (version, core, size, sha256, notes from CHANGELOG.md) and app.json.sig
// (Ed25519 over app.json's bytes, base64). The gateway checks all three
// (gateway/update.mjs) against core/update.pub.
//
//   node scripts/app-archive.mjs --out dist/ --key release.pem
//   UPDATE_SIGNING_KEY="$(cat release.pem)" node scripts/app-archive.mjs --out dist/   (CI)
//   node scripts/app-archive.mjs --keygen <dir>   writes a key pair (release.pem, update.pub) for a test release
//
// Same files, same bytes : one date, sorted paths (core/tar.mjs).

import { createHash, createPrivateKey, generateKeyPairSync, sign } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pack } from '../core/tar.mjs'

const ROOT = join(fileURLToPath(import.meta.url), '..', '..')
/** What the archive holds : the app's four folders and its package.json. */
export const APP_PARTS = ['package.json', 'server', 'web', 'runtime', 'template']
/** The date every archived file carries (the Dockerfile's FIXED_TIME). */
export const FIXED_TIME = 1795392000

/**
 * The app's files under `root`, as { path, data }.
 * @param {string} [root]
 * @returns {{ path: string, data: Buffer }[]}
 */
export function collectApp(root = ROOT) {
	const out = []
	const walk = (abs) => {
		if (statSync(abs).isDirectory()) {
			for (const name of readdirSync(abs)) walk(join(abs, name))
		} else out.push({ path: relative(root, abs).split('\\').join('/'), data: readFileSync(abs) })
	}
	for (const part of APP_PARTS) walk(join(root, part))
	return out
}

/**
 * The CHANGELOG section of `version`, as plain lines (the panel's « what changes »).
 * @param {string} changelog
 * @param {string} version
 * @returns {string}
 */
export function notesFor(changelog, version) {
	const lines = changelog.split('\n')
	const start = lines.findIndex((l) => l.startsWith(`## ${version} `) || l === `## ${version}`)
	if (start === -1) return ''
	const out = []
	for (const line of lines.slice(start + 1)) {
		if (line.startsWith('## ')) break
		out.push(line)
	}
	return out.join('\n').trim()
}

/**
 * The three release files of the app under `root`, signed with `privateKey`.
 * @param {{ root?: string, privateKey: import('node:crypto').KeyObject | string, notes?: string }} options
 * @returns {{ name: string, archive: Buffer, manifest: Buffer, signature: string, version: string }}
 */
export function buildRelease({ root = ROOT, privateKey, notes }) {
	const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
	if (!pkg.core) throw new Error('package.json has no "core" range')
	const archive = pack(collectApp(root), { mtime: FIXED_TIME })
	let changelog = ''
	try {
		changelog = readFileSync(join(root, 'CHANGELOG.md'), 'utf8')
	} catch {}
	const manifest = Buffer.from(
		`${JSON.stringify(
			{
				version: pkg.version,
				core: pkg.core,
				size: archive.length,
				sha256: createHash('sha256').update(archive).digest('hex'),
				notes: notes ?? notesFor(changelog, pkg.version),
			},
			null,
			2,
		)}\n`,
	)
	const key = typeof privateKey === 'string' ? createPrivateKey(privateKey) : privateKey
	const signature = sign(null, manifest, key).toString('base64')
	return { name: `anim-studio-app-${pkg.version}.tar.gz`, archive, manifest, signature, version: pkg.version }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const args = process.argv.slice(2)
	const arg = (name) => {
		const i = args.indexOf(name)
		return i === -1 ? null : args[i + 1]
	}
	const keygen = arg('--keygen')
	if (keygen) {
		mkdirSync(keygen, { recursive: true })
		const { publicKey, privateKey } = generateKeyPairSync('ed25519')
		writeFileSync(join(keygen, 'release.pem'), privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 })
		writeFileSync(join(keygen, 'update.pub'), publicKey.export({ type: 'spki', format: 'pem' }))
		console.log(`[1/1] key pair written : ${keygen}/release.pem (secret) and ${keygen}/update.pub`)
		process.exit(0)
	}
	const out = arg('--out')
	const keyFile = arg('--key')
	const pem = keyFile ? readFileSync(keyFile, 'utf8') : process.env.UPDATE_SIGNING_KEY
	if (!out || !pem) {
		console.error('usage : node scripts/app-archive.mjs --out <dir> [--key <pem>] [--root <app>] [--notes <text>]')
		console.error('        (or the key in UPDATE_SIGNING_KEY) ; node scripts/app-archive.mjs --keygen <dir>')
		process.exit(2)
	}
	console.log('[1/2] packing package.json, server, web, runtime, template…')
	const r = buildRelease({ root: arg('--root') || ROOT, privateKey: pem, notes: arg('--notes') ?? undefined })
	mkdirSync(out, { recursive: true })
	writeFileSync(join(out, r.name), r.archive)
	writeFileSync(join(out, 'app.json'), r.manifest)
	writeFileSync(join(out, 'app.json.sig'), `${r.signature}\n`)
	console.log(`[2/2] ${out}/${r.name} (${r.archive.length} bytes), app.json, app.json.sig — app ${r.version}`)
}

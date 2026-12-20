import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const DEFAULT_RAW = read('../fixtures/seccomp-default-v27.5.1.json')
// sha256 of moby/moby v27.5.1 profiles/seccomp/default.json, as downloaded.
const DEFAULT_SHA256 = '9c1025c88ccaa517b648da571961838744ea2137f176bfe6a48b21294cae9c76'

// CLONE_NEWCGROUP | CLONE_NEWUTS | CLONE_NEWIPC | CLONE_NEWNET : still refused.
// CLONE_NEWUSER, CLONE_NEWPID and CLONE_NEWNS are the ones let through.
const OTHER_NAMESPACES = 0x02000000 | 0x04000000 | 0x08000000 | 0x40000000

const ADDITIONS = [
	{
		names: ['clone', 'unshare'],
		action: 'SCMP_ACT_ALLOW',
		args: [{ index: 0, value: OTHER_NAMESPACES, valueTwo: 0, op: 'SCMP_CMP_MASKED_EQ' }],
		comment: 'anim-studio: user, PID and mount namespaces for the bubblewrap sandbox',
		excludes: { caps: ['CAP_SYS_ADMIN'], arches: ['s390', 's390x'] },
	},
	{
		names: ['mount', 'umount2', 'pivot_root'],
		action: 'SCMP_ACT_ALLOW',
		comment: "anim-studio: bubblewrap builds the sandbox's mount tree inside its own user namespace",
		excludes: { caps: ['CAP_SYS_ADMIN'] },
	},
]

test('seccomp : the fixture is the pinned Docker default profile', () => {
	assert.equal(createHash('sha256').update(DEFAULT_RAW).digest('hex'), DEFAULT_SHA256)
})

test("seccomp : the profile is Docker's default plus only the listed additions", () => {
	const profile = JSON.parse(read('../../seccomp.json'))
	const base = JSON.parse(DEFAULT_RAW)
	const syscalls = profile.syscalls
	const kept = syscalls.length - ADDITIONS.length
	assert.deepEqual({ ...profile, syscalls: syscalls.slice(0, kept) }, base)
	assert.deepEqual(syscalls.slice(kept), ADDITIONS)
})

test('seccomp : what stays refused is not in any added rule', () => {
	// What seccomp.json adds on top of the pinned default, read from the file itself.
	const base = JSON.parse(DEFAULT_RAW)
	const rules = JSON.parse(read('../../seccomp.json')).syscalls.slice(base.syscalls.length)
	assert.ok(rules.length > 0, 'the profile adds rules')
	const added = rules.flatMap((rule) => rule.names)
	for (const name of [
		'keyctl',
		'add_key',
		'request_key',
		'bpf',
		'setns',
		'clone3',
		'open_tree',
		'move_mount',
		'fsopen',
	]) {
		assert.ok(!added.includes(name), name)
	}
	const mask = rules.find((rule) => rule.names.includes('clone')).args[0].value
	assert.equal(mask & 0x10000000, 0, 'CLONE_NEWUSER allowed')
	assert.equal(mask & 0x20000000, 0, 'CLONE_NEWPID allowed')
	assert.equal(mask & 0x00020000, 0, 'CLONE_NEWNS allowed')
	assert.equal(mask & 0x40000000, 0x40000000, 'CLONE_NEWNET refused')
})

test('seccomp : compose.yaml gives the app the profile, never unconfined', () => {
	const compose = read('../../compose.yaml')
	const app = compose.slice(compose.indexOf('\n  app:'), compose.indexOf('\nnetworks:'))
	const line = app.split('\n').find((l) => l.trim().startsWith('security_opt:'))
	assert.match(line, /"seccomp=\.\/seccomp\.json"/)
	assert.match(line, /"no-new-privileges:true"/)
	assert.doesNotMatch(compose, /seccomp=unconfined/)
})

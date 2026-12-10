import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { RAW_URL, INSTALL_URL, COMPOSE_URL, INSTALL_DIR, PAGE_PORT, COMMANDS } from '../web/version.js'

const SCRIPT = readFileSync(new URL('../install.ps1', import.meta.url), 'utf8')
const code = SCRIPT.split('\n').filter(line => !line.trim().startsWith('#')).join('\n')

test('install.ps1 : downloads files that exist in this repo, from the URLs the panel names', () => {
	const urls = [...code.matchAll(/'(https:\/\/raw\.githubusercontent\.com\/[^']+)'/g)].map(m => m[1])
	assert.deepEqual(urls, [COMPOSE_URL, `${RAW_URL}/seccomp.json`])
	for (const url of [...urls, INSTALL_URL]) {
		assert.ok(url.startsWith(`${RAW_URL}/`), url)
		const file = url.slice(RAW_URL.length + 1)
		assert.ok(existsSync(new URL(`../${file}`, import.meta.url)), `${file} is in the repo`)
	}
	assert.ok(SCRIPT.includes(`irm ${INSTALL_URL} | iex`), 'the header shows the install line')
	assert.equal(COMMANDS[0].command, `irm ${INSTALL_URL} | iex`)
})

test('install.ps1 : the folder, files and port the panel\'s commands expect', () => {
	assert.equal(INSTALL_DIR, '$HOME\\anim-studio')
	assert.match(code, /\$dir = Join-Path \$HOME 'anim-studio'/)
	assert.match(code, /\$compose = Join-Path \$dir 'compose\.yaml'/)
	assert.match(code, /Join-Path \$dir 'seccomp\.json'/)
	assert.match(code, /Join-Path \$dir 'work'\), \(Join-Path \$dir 'claude'\)/)
	assert.match(code, new RegExp(`\\$port = ${PAGE_PORT}\\b`))
	assert.match(code, /\$page = "http:\/\/127\.0\.0\.1:\$port"/)
	for (const { id, command } of COMMANDS.slice(1)) {
		if (command.includes('docker compose')) assert.ok(command.includes(`-f "${INSTALL_DIR}\\compose.yaml"`), id)
	}
})

test('install.ps1 : Windows PowerShell 5.1 syntax, no exit (it runs inside the caller\'s session)', () => {
	// `irm | iex` runs the script in the person's own PowerShell : `exit` would close it.
	assert.doesNotMatch(code, /\bexit\b/i)
	// PowerShell 7 only : ?? / ??= , && / || between commands, ?. member access, ternary.
	assert.doesNotMatch(code, /\?\?|&&|\|\||\?\.|\s\?\s/)
	// Invoke-WebRequest without -UseBasicParsing fails on 5.1 machines where IE never ran.
	const iwr = code.match(/Invoke-WebRequest[^\n]*/g)
	assert.ok(iwr.length >= 3)
	for (const line of iwr) assert.match(line, /-UseBasicParsing/)
	// every docker command is checked
	assert.match(code, /docker compose -f \$compose pull\n\s+if \(\$LASTEXITCODE -ne 0\)/)
	assert.match(code, /docker compose -f \$compose up -d\n\s+if \(\$LASTEXITCODE -ne 0\)/)
})

// install.sh : the macOS / Linux twin of install.ps1 (bash 3.2, macOS's own).
const SH = readFileSync(new URL('../install.sh', import.meta.url), 'utf8')
const shCode = SH.split('\n').filter(line => !line.trim().startsWith('#')).join('\n')

test('install.sh : downloads the same two files as install.ps1, from this repo', async () => {
	const { INSTALL_SH_URL, UNIX_COMMANDS } = await import('../web/version.js')
	assert.match(shCode, new RegExp(`local raw='${RAW_URL.replace(/[.]/g, '\\.')}'`))
	assert.match(shCode, /"\$raw\/compose\.release\.yaml" -o "\$compose"/)
	assert.match(shCode, /"\$raw\/seccomp\.json" -o "\$dir\/seccomp\.json"/)
	assert.ok(existsSync(new URL('../install.sh', import.meta.url)))
	assert.ok(INSTALL_SH_URL.endsWith('/install.sh'))
	assert.ok(SH.includes(UNIX_COMMANDS[0].command), 'the header shows the install line')
})

test('install.sh : the folder, files and port the README commands expect', async () => {
	const { UNIX_COMMANDS } = await import('../web/version.js')
	assert.match(shCode, /local dir="\$HOME\/anim-studio"/)
	assert.match(shCode, /local compose="\$dir\/compose\.yaml"/)
	assert.match(shCode, /mkdir -p "\$dir\/work" "\$dir\/claude"/)
	assert.match(shCode, new RegExp(`local port=${PAGE_PORT}\\b`))
	for (const { id, command } of UNIX_COMMANDS) {
		if (command.includes('docker compose')) assert.ok(command.includes('-f ~/anim-studio/compose.yaml'), id)
	}
})

test('install.sh : checks docker, compose and each docker step ; no exit (piped into bash)', () => {
	assert.doesNotMatch(shCode, /\bexit\b/)
	assert.match(shCode, /command -v docker/)
	assert.match(shCode, /docker info/)
	assert.match(shCode, /docker compose version/)
	assert.match(shCode, /if ! docker compose -f "\$compose" pull; then/)
	assert.match(shCode, /if ! docker compose -f "\$compose" up -d; then/)
	// bash 4+ only : associative arrays, ${x,,} / ${x^^}, mapfile, &>> ; macOS ships 3.2.
	assert.doesNotMatch(shCode, /declare -A|\$\{[^}]*(,,|\^\^)\}|\bmapfile\b|\breadarray\b|&>>/)
})

test('install.ps1 and install.sh : at the end, where the studio lives and the command that opens it', async () => {
	const { UNIX_COMMANDS } = await import('../web/version.js')
	const folder = COMMANDS.find(c => c.id === 'folder').command
	assert.equal(folder, 'explorer "$HOME\\anim-studio"')
	assert.match(code, /Write-Host "Dossier du studio : \$dir/)
	assert.ok(code.includes("Write-Host '  explorer \"$HOME\\anim-studio\"'") || code.includes('explorer `"$dir`"'), 'install.ps1 prints the explorer line')
	assert.equal(UNIX_COMMANDS.find(c => c.id === 'folder').command, 'open ~/anim-studio')
	assert.match(shCode, /echo "Dossier du studio : \$dir/)
	assert.match(shCode, /open \\"\$dir\\"|open ~\/anim-studio/)
	assert.deepEqual(UNIX_COMMANDS.map(c => c.id), COMMANDS.map(c => c.id), 'same commands, same order')
})

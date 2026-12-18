import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { RAW_URL, INSTALL_URL, COMPOSE_URL, INSTALL_DIR, PAGE_PORT, COMMANDS } from '../../web/version.js'

const SCRIPT = readFileSync(new URL('../../install.ps1', import.meta.url), 'utf8')
const code = SCRIPT.split('\n')
	.filter((line) => !line.trim().startsWith('#'))
	.join('\n')

test('install.ps1 : downloads files that exist in this repo, from the URLs the panel names', () => {
	const urls = [...code.matchAll(/'(https:\/\/raw\.githubusercontent\.com\/[^']+)'/g)].map((m) => m[1])
	assert.deepEqual(urls, [COMPOSE_URL, `${RAW_URL}/seccomp.json`])
	for (const url of [...urls, INSTALL_URL]) {
		assert.ok(url.startsWith(`${RAW_URL}/`), url)
		const file = url.slice(RAW_URL.length + 1)
		assert.ok(existsSync(new URL(`../../${file}`, import.meta.url)), `${file} is in the repo`)
	}
	assert.ok(SCRIPT.includes(`irm ${INSTALL_URL} | iex`), 'the header shows the install line')
	assert.equal(COMMANDS[0].command, `irm ${INSTALL_URL} | iex`)
})

test("install.ps1 : the folder, files and port the panel's commands expect", () => {
	assert.equal(INSTALL_DIR, '$HOME\\anim-studio')
	assert.match(code, /\$default = Join-Path \$HOME 'anim-studio'/)
	assert.match(code, /\$compose = Join-Path \$dir 'compose\.yaml'/)
	assert.match(code, /Join-Path \$dir 'seccomp\.json'/)
	assert.match(code, /Join-Path \$dir 'work'\), \(Join-Path \$dir 'claude'\)/)
	assert.match(code, new RegExp(`\\$port = ${PAGE_PORT}\\b`))
	assert.match(code, /\$page = "http:\/\/127\.0\.0\.1:\$port"/)
	for (const { id, command } of COMMANDS.slice(1)) {
		if (command.includes('docker compose')) assert.ok(command.includes(`-f "${INSTALL_DIR}\\compose.yaml"`), id)
	}
})

test("install.ps1 : Windows PowerShell 5.1 syntax, no exit (it runs inside the caller's session)", () => {
	// `irm | iex` runs the script in the person's own PowerShell : `exit` would close it.
	assert.doesNotMatch(code, /\bexit\b/i)
	// PowerShell 7 only : ?? / ??= , && / || between commands, ?. member access, ternary
	// (outside strings : « Où installer le studio ? » is French typography).
	assert.doesNotMatch(code.replace(/"[^"\n]*"|'[^'\n]*'/g, '""'), /\?\?|&&|\|\||\?\.|\s\?\s/)
	// Invoke-WebRequest without -UseBasicParsing fails on 5.1 machines where IE never ran.
	const iwr = code.match(/Invoke-WebRequest[^\n]*/g)
	assert.ok(iwr.length >= 3)
	for (const line of iwr) assert.match(line, /-UseBasicParsing/)
	// every docker command is checked
	assert.match(code, /docker compose -f \$compose pull\n\s+if \(\$LASTEXITCODE -ne 0\)/)
	assert.match(code, /docker compose -f \$compose up -d\n\s+if \(\$LASTEXITCODE -ne 0\)/)
})

// install.sh : the macOS / Linux twin of install.ps1 (bash 3.2, macOS's own).
const SH = readFileSync(new URL('../../install.sh', import.meta.url), 'utf8')
const shCode = SH.split('\n')
	.filter((line) => !line.trim().startsWith('#'))
	.join('\n')

test('install.sh : downloads the same two files as install.ps1, from this repo', async () => {
	const { INSTALL_SH_URL, UNIX_COMMANDS } = await import('../../web/version.js')
	assert.match(shCode, new RegExp(`local raw='${RAW_URL.replace(/[.]/g, '\\.')}'`))
	assert.match(shCode, /"\$raw\/compose\.release\.yaml" -o "\$compose"/)
	assert.match(shCode, /"\$raw\/seccomp\.json" -o "\$dir\/seccomp\.json"/)
	assert.ok(existsSync(new URL('../../install.sh', import.meta.url)))
	assert.ok(INSTALL_SH_URL.endsWith('/install.sh'))
	assert.ok(SH.includes(UNIX_COMMANDS[0].command), 'the header shows the install line')
})

test('install.sh : the folder, files and port the README commands expect', async () => {
	const { UNIX_COMMANDS } = await import('../../web/version.js')
	assert.match(shCode, /then default="\$HOME\/anim-studio"; fi/)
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
	const { UNIX_COMMANDS } = await import('../../web/version.js')
	const folder = COMMANDS.find((c) => c.id === 'folder').command
	assert.equal(folder, 'explorer "$HOME\\anim-studio"')
	assert.match(code, /Write-Host "Dossier du studio : \$dir/)
	assert.ok(
		code.includes('Write-Host "  explorer `"$dir`""'),
		'install.ps1 prints the explorer line, with the real folder',
	)
	assert.equal(UNIX_COMMANDS.find((c) => c.id === 'folder').command, 'open ~/anim-studio')
	assert.match(shCode, /echo "Dossier du studio : \$dir/)
	assert.match(shCode, /echo "  open \$shown"/)
	assert.match(shCode, /echo "  xdg-open \$shown"/)
	assert.match(shCode, /case "\$dir" in \*\[![^\]]*\]\*\) shown="\\"\$dir\\"" ;; esac/, 'quoted when it has spaces')
	assert.deepEqual(
		UNIX_COMMANDS.map((c) => c.id),
		COMMANDS.map((c) => c.id),
		'same commands, same order',
	)
})

// Where the studio goes : ANIM_STUDIO_DIR, else the remembered folder (an update, from
// any folder), else a question whose default is anim-studio in the current folder.
test('install.sh : Docker checked first, then ANIM_STUDIO_DIR, then the folder Docker knows, then the question read from /dev/tty', () => {
	const docker = shCode.indexOf('if ! docker info > /dev/null 2>&1; then')
	const env = shCode.indexOf('if [ -n "${ANIM_STUDIO_DIR:-}" ]; then')
	const known = shCode.indexOf(`--format '{{.Label "com.docker.compose.project.working_dir"}}'`)
	const ask = shCode.indexOf('printf \'Où installer le studio ? [Entrée = %s] \' "$default"')
	assert.ok(docker > 0 && docker < env && env < known && known < ask, 'that order')
	assert.match(
		shCode,
		/docker ps -a --filter "label=com\.docker\.compose\.project=\$\{COMPOSE_PROJECT_NAME:-anim-studio\}"/,
	)
	assert.doesNotMatch(
		shCode,
		/> "\$memo"|\$HOME\/\.anim-studio" \]; then remembered/,
		'nothing written in the home folder',
	)
	assert.match(
		shCode,
		/if \[ -z "\$remembered" \] && \[ -f "\$HOME\/anim-studio\/compose\.yaml" \]; then remembered="\$HOME\/anim-studio"; fi/,
		'the old fixed place counts as remembered',
	)
	assert.match(
		shCode,
		/\[ -f "\$remembered\/compose\.yaml" \]; then\n\s+dir="\$remembered"\n\s+echo "Mise à jour du studio dans \$dir"/,
	)
	assert.match(
		shCode,
		/local default="\$PWD\/anim-studio"\n\s+if \[ "\$PWD" = \/ \] \|\| \[ ! -w "\$PWD" \]; then default="\$HOME\/anim-studio"; fi/,
	)
	assert.match(shCode, /if \( : < \/dev\/tty \) 2> \/dev\/null; then/, 'no tty : the default, no question')
	assert.match(shCode, /read -r answer < \/dev\/tty/)
	// ~ expanded, relative from the current folder
	assert.match(shCode, /'~\/'\*\) dir="\$HOME\/\$\{answer#'~\/'\}" ;;/)
	assert.match(shCode, /\*\) dir="\$PWD\/\$answer" ;;/)
	// .env tells the page ; the folder is remembered once the studio is up
	assert.match(shCode, /grep -v '\^ANIM_STUDIO_DIR=' "\$dir\/\.env"/)
	assert.match(shCode, /printf "ANIM_STUDIO_DIR='%s'\\n" "\$dir"/)
	// 0.1.2's ~/.anim-studio is removed
	assert.match(shCode, /if \[ -f "\$HOME\/\.anim-studio" \]; then rm -f "\$HOME\/\.anim-studio"; fi/)
	// run from inside a studio : that studio is the default
	assert.match(
		shCode,
		/if \[ -f "\$PWD\/compose\.yaml" \] && \[ -d "\$PWD\/work\/\.anim-studio" \]; then default="\$PWD"; fi/,
	)
})

test('install.ps1 : Docker checked first, then ANIM_STUDIO_DIR, then the folder Docker knows, then Read-Host ; never under SystemRoot', () => {
	const docker = code.indexOf('docker info *> $null')
	const env = code.indexOf('$answer = $env:ANIM_STUDIO_DIR')
	const known = code.indexOf("$labels.'com.docker.compose.project.working_dir'")
	const ask = code.indexOf('Read-Host "Où installer le studio ? [Entrée = $default]"')
	assert.ok(docker > 0 && docker < env && env < known && known < ask, 'that order')
	// PowerShell 5.1 strips the inner quotes of a native argument : the labels come as JSON
	assert.match(code, /docker inspect --format '\{\{json \.Config\.Labels\}\}' \$ids\[0\]/)
	assert.doesNotMatch(code, /\{\{\.Label "/)
	assert.match(
		code,
		/if \(-not \$remembered -and \(Test-Path -LiteralPath \(Join-Path \$HOME 'anim-studio\\compose\.yaml'\)\)\) \{ \$remembered = Join-Path \$HOME 'anim-studio' \}/,
		'the old fixed place counts as remembered',
	)
	assert.match(code, /Write-Host "Mise à jour du studio dans \$dir"/)
	assert.match(code, /\$here\.StartsWith\(\$env:SystemRoot, \[StringComparison\]::OrdinalIgnoreCase\)/)
	assert.match(code, /\[IO\.Path\]::IsPathRooted\(\$answer\)\) \{ \$answer = Join-Path \$here \$answer \}/)
	assert.match(code, /\$lines \+= "ANIM_STUDIO_DIR='\$dir'"/)
	assert.match(
		code,
		/if \(Test-Path -LiteralPath \$oldMemo -PathType Leaf\) \{ Remove-Item -LiteralPath \$oldMemo -Force \}/,
	)
	assert.match(code, /\{ \$default = \$here \}/, 'run from inside a studio : that studio is the default')
	// Get-Content / Set-Content of PowerShell 5.1 read and write ANSI : a folder like C:\Users\Kévin would break.
	assert.doesNotMatch(code, /Get-Content|Set-Content|Out-File/)
})

test('install.sh and install.ps1 : a remembered studio that is gone is said before the question ; a typed studio is updated in place', () => {
	for (const text of [shCode, code]) {
		const gone = text.indexOf('Le studio retenu ($remembered) est introuvable : déplacé ou supprimé ?')
		const hint = text.indexOf("Si tu l'as déplacé, tape son nouveau chemin pour le retrouver.")
		const ask = text.indexOf('Où installer le studio ? [Entrée = ')
		assert.ok(gone > 0 && gone < hint && hint < ask, 'said, then the question')
	}
	assert.match(
		shCode,
		/if \[ -f "\$dir\/compose\.yaml" \]; then echo "Mise à jour du studio dans \$dir"\n\s+else echo "Installation du studio dans \$dir"/,
	)
	assert.match(
		code,
		/if \(Test-Path -LiteralPath \(Join-Path \$dir 'compose\.yaml'\)\) \{ Write-Host "Mise à jour du studio dans \$dir" \}\n\s+else \{ Write-Host "Installation du studio dans \$dir" \}/,
	)
	// work/ and claude/ are only created when missing : mkdir -p / New-Item -Force never empty them
	assert.match(shCode, /mkdir -p "\$dir\/work" "\$dir\/claude"/)
	assert.match(
		code,
		/New-Item -ItemType Directory -Force -Path \(Join-Path \$dir 'work'\), \(Join-Path \$dir 'claude'\)/,
	)
})

test('install.sh and install.ps1 : a remembered studio that is gone is searched for (compose.yaml + work/.anim-studio) before the question', () => {
	// install.sh : home, Desktop, Documents, Downloads ; two levels ; never ~/Library ; only with a tty to confirm
	assert.match(
		shCode,
		/for base in "\$PWD" "\$HOME" "\$HOME\/Desktop" "\$HOME\/Documents" "\$HOME\/Downloads"; do/,
		'the current folder first',
	)
	assert.match(shCode, /case "\$a" in "\$HOME\/Library\/" \| \*\/node_modules\/\) continue ;; esac/)
	assert.match(shCode, /if \[ -f "\$b\/compose\.yaml" \] && \[ -d "\$b\/work\/\.anim-studio" \]; then/)
	assert.match(shCode, /printf "Trouvé : %s — c'est ton studio \? \[O\/n\] " "\$1"/)
	assert.match(shCode, /printf 'Lequel est le tien \? \[numéro, Entrée = aucun\] '/)
	const search = shCode.indexOf('for base in')
	assert.ok(
		shCode.indexOf('introuvable') < search && search < shCode.indexOf("printf 'Où installer le studio"),
		'said, searched, then asked',
	)
	// install.ps1 : the same places, and OneDrive's
	assert.match(
		code,
		/\$roots = @\(\$here, \$HOME, \(Join-Path \$HOME 'Desktop'\), \(Join-Path \$HOME 'Documents'\), \(Join-Path \$HOME 'Downloads'\)\)/,
	)
	assert.match(
		code,
		/if \(\$env:OneDrive\) \{ \$roots \+= \$env:OneDrive, \(Join-Path \$env:OneDrive 'Documents'\), \(Join-Path \$env:OneDrive 'Desktop'\) \}/,
	)
	assert.match(code, /Join-Path \$path 'work\\\.anim-studio'/)
	assert.match(code, /Read-Host "Trouvé : \$\(\$found\[0\]\) — c'est ton studio \? \[O\/n\]"/)
	assert.ok(code.indexOf('$roots =') < code.indexOf('Read-Host "Où installer le studio'))
	// the marker is the one the server writes in work/
	assert.match(
		readFileSync(new URL('../../server/server.mjs', import.meta.url), 'utf8'),
		/join\(work, '\.anim-studio', 'stamp\.json'\)/,
	)
})

test('compose files : the project is anim-studio wherever the folder is ; work and claude are never created by Docker', () => {
	for (const file of ['../../compose.yaml', '../../compose.release.yaml']) {
		const text = readFileSync(new URL(file, import.meta.url), 'utf8')
		assert.match(text, /^name: anim-studio$/m, file)
		for (const [source, target] of [
			['./work', '/work'],
			['./claude', '/home/node/.claude'],
		]) {
			assert.ok(
				text.includes(
					`      - type: bind\n        source: ${source}\n        target: ${target}\n        bind:\n          create_host_path: false\n`,
				),
				`${file} ${source}`,
			)
		}
		assert.doesNotMatch(text, /- \.\/(work|claude):/, `${file} : no short bind left`)
		assert.equal(text.match(/ANIM_STUDIO_DIR: \$\{ANIM_STUDIO_DIR:-\}/g).length, 2, `${file} : gateway and app`)
	}
})

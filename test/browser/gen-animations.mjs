// Writes N animations into a work folder, for the gallery-scale suite :
// half of them copies of the sample (canvas 2D, template/animations/exemple),
// half a three.js scene (one WebGL context each, the case that used to blank
// the gallery's live thumbnails). Half of each kind declare a `poster`. Names
// gen-001 … gen-N ; their dates one second apart, gen-001 the oldest. An
// existing gen-XXX folder is rewritten ; nothing else in the folder is touched.
//
// Usage :
//   node test/browser/gen-animations.mjs <work folder> [N=200] [template folder]
//   node test/browser/gen-animations.mjs <work folder> --remove
//
// The work folder is the one mounted as /work (e.g. the checkout's ./work) ;
// three.js comes from the image's toolkit (/node_modules), nothing to
// bootstrap in /work. The template folder defaults to the main checkout's.

import { TEMPLATE } from './env.mjs'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [work, arg = '200', template = TEMPLATE] = process.argv.slice(2)
if (!work) {
	console.error('usage : gen-animations.mjs <work folder> [N=200 | --remove] [template folder]')
	process.exit(2)
}
const dir = join(work, 'animations')

if (arg === '--remove') {
	let n = 0
	for (const name of existsSync(dir) ? readdirSync(dir) : []) {
		if (!/^gen-\d{3,}$/.test(name)) continue
		rmSync(join(dir, name), { recursive: true, force: true })
		n++
	}
	console.log(`${n} gen-* animations removed from ${dir}`)
	process.exit(0)
}

const N = Number(arg)
if (!(N > 0)) {
	console.error(`N must be a positive number, not ${arg}`)
	process.exit(2)
}

const sample = readFileSync(join(template, 'animations', 'exemple', 'index.html'), 'utf8')

const threeScene = (i, poster) => `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>Cube ${i}</title>
</head>
<body>
<canvas width="1920" height="1080"></canvas>
<script type="module">
// Generated (gen-animations.mjs) : a lit cube turning, drawn as a pure function of time.
import * as THREE from 'three'
import { register } from '/anim-runtime.js'

const DURATION = 3
const canvas = document.querySelector('canvas')
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true })
renderer.setPixelRatio(1)
const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 100)
camera.position.set(0, 0, 6)
scene.add(new THREE.AmbientLight(0xffffff, 0.6))
const sun = new THREE.DirectionalLight(0xffffff, 2)
sun.position.set(3, 4, 5)
scene.add(sun)
const params = { couleur: { type: 'color', label: 'Couleur', value: '#${(((i * 2654435761) >>> 8) & 0xffffff).toString(16).padStart(6, '0')}' } }
let cube = null
function draw(t) {
  cube.rotation.set(t * 0.9, t * 1.3, 0)
  cube.position.x = Math.sin(t * 2) * 1.5
  renderer.render(scene, camera)
}
let current = null
function build(v) {
  if (cube) scene.remove(cube)
  cube = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 1.6), new THREE.MeshStandardMaterial({ color: v.couleur }))
  scene.add(cube)
  const timeline = {
    t: 0, playing: false, last: 0,
    time() { return this.t },
    seek(t) { this.t = t; draw(t) },
    pause() { this.playing = false },
    paused() { return !this.playing },
    play() { if (this.t >= DURATION) this.t = 0; this.playing = true; this.last = performance.now() },
    kill() { this.playing = false },
  }
  current = timeline
  draw(0)
  return timeline
}
function loop(now) {
  const tl = current
  if (tl?.playing) {
    tl.t = Math.min(tl.t + (now - tl.last) / 1000, DURATION)
    draw(tl.t)
    if (tl.t >= DURATION) tl.playing = false
  }
  if (tl) tl.last = now
  requestAnimationFrame(loop)
}
requestAnimationFrame(loop)
register({ params, build, duration: DURATION, fps: 30, width: 1920, height: 1080${poster === undefined ? '' : `, poster: ${poster}`} })
</script>
</body>
</html>
`

const width = Math.max(3, String(N).length)
const start = Math.floor(Date.now() / 1000) - N
mkdirSync(dir, { recursive: true })
let three = 0
for (let i = 1; i <= N; i++) {
	const name = `gen-${String(i).padStart(width, '0')}`
	const base = join(dir, name)
	rmSync(base, { recursive: true, force: true })
	mkdirSync(base)
	const poster = i % 4 === 0 ? 1 : i % 4 === 1 ? 0.5 : undefined
	let html
	let meta
	if (i % 2 === 0) {
		three++
		html = threeScene(i, poster)
		meta = { duration: 3, fps: 30, width: 1920, height: 1080 }
	} else {
		html = sample
			.replace('<title>Exemple</title>', `<title>Copie ${i}</title>`)
			.replace("value: 'Nitrites'", `value: 'Copie ${i}'`)
		if (poster !== undefined)
			html = html.replace(
				'register({ params, build, duration: DURATION,',
				`register({ params, build, poster: ${poster}, duration: DURATION,`,
			)
		meta = { duration: 2, fps: 30, width: 1920, height: 1080 }
	}
	writeFileSync(join(base, 'index.html'), html)
	writeFileSync(join(base, 'meta.json'), `${JSON.stringify(meta)}\n`)
	const when = start + i
	for (const f of ['index.html', 'meta.json']) utimesSync(join(base, f), when, when)
}
console.log(
	`${N} animations written in ${dir} (gen-${'1'.padStart(width, '0')} … gen-${String(N).padStart(width, '0')}) : ${N - three} canvas 2D, ${three} three.js, ${Math.floor(N / 4) + Math.floor((N + 3) / 4)} with a poster`,
)

// The runtimes' URLs (/anim-runtime.js, /pages-runtime.js) resolved to the
// files next to this one : they are served by the studio, not kept in /work.
// The preview uses the plugin (server/gallery.mjs) ; Claude checks that an
// animation builds with
//   npx vite build animations/<name> --outDir /tmp/<name> --config /opt/anim-studio/runtime/vite.config.mjs --configLoader native
// Both resolve a bare import the animation's folder and the toolkit lack from
// the pack store (packs.mjs), so a pack import works in both or in neither.

import { packsResolver } from './packs.mjs'

const here = new URL('.', import.meta.url).pathname
const RUNTIMES = { '/anim-runtime.js': true, '/pages-runtime.js': true }

export function runtimes(dir = here) {
	return {
		name: 'anim-studio-runtimes',
		enforce: 'pre',
		resolveId: (id) => (RUNTIMES[id] ? `${dir.replace(/\/$/, '')}${id}` : null),
	}
}

// Vite's cache in /tmp : its default, node_modules/.vite under the build's root, would land in /work.
export default { plugins: [runtimes(), packsResolver()], cacheDir: '/tmp/anim-studio-vite-build' }

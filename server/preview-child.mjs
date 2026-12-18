// The preview's own process, started by preview.mjs (under bubblewrap) :
//   node preview-child.mjs '<options as JSON>'
// It runs Vite over /work, so it runs whatever Claude put there : it is given
// no token, no way to name another process, and one pipe (fd 3) it only
// writes — `listening <port>` once, then `use <pack>` per pack import.

import { writeSync } from 'node:fs'
import { startPreview } from './gallery.mjs'

/** One line to the server ; a closed pipe loses the line, never the preview. */
function say(line) {
	try {
		writeSync(3, `${line}\n`)
	} catch {}
}

const options = JSON.parse(process.argv[2])
const server = await startPreview({ ...options, onPackUse: (pack) => say(`use ${pack}`) })
say(`listening ${server.address().port}`)

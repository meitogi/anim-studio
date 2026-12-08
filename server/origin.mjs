// Origin / Host checks for every /api request and the chat WebSocket.
//
// The page is served on a loopback port. Two attacks matter :
// - a foreign site posting to it (CSRF) → its Origin is not ours ;
// - DNS rebinding (evil.example resolving to 127.0.0.1) → its Host is not
//   a loopback name, even though Origin and Host agree.
// The rule does not hard-code the port, so a shifted port block and the dev
// forward keep working.

const LOOPBACK_NAMES = { localhost: true, '127.0.0.1': true, '[::1]': true }

export function hostAllowed(req) {
	return LOOPBACK_NAMES[(req.headers.host || '').replace(/:\d+$/, '')] === true
}

/**
 * `unsafe` (anything but GET/HEAD, and the WebSocket upgrade) requires an
 * Origin equal to `http://<Host>`. A GET without Origin passes only when the
 * browser marks it same-origin (Chromium omits Origin on same-origin GETs).
 */
export function originAllowed(req, { unsafe }) {
	if (!hostAllowed(req)) return false
	const origin = req.headers.origin
	if (origin !== undefined) return origin === `http://${req.headers.host}`
	if (unsafe) return false
	return req.headers['sec-fetch-site'] === 'same-origin'
}

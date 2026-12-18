// The side panel's tabs, as state (web/tabs.js createTabs) : opening,
// focusing, several of a kind, closing to a neighbour, the last one, a
// reload, and the panel's steps (Back / Forward) — a closed tab reopened, a
// closed terminal skipped, a session change that is no step.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createTabs, longTitle, viewOf, ago } from '../../web/tabs.js'

const ids = (t) => t.list().map((x) => x.id)
const titles = (t) => t.list().map((x) => x.title)

test('open : a new tab each time for Galerie, Fichiers, Vidéos, Pages, Terminal ; an animation, a page, a file focus the tab they have', () => {
	const t = createTabs()
	assert.deepEqual(t.list(), [], 'nothing saved : no tab (the page opens Galerie)')
	const g = t.open('gallery')
	assert.equal(t.active(), g)
	const a = t.open('animation', { key: 'molecule-3d' })
	assert.equal(a.title, 'molecule-3d')
	assert.equal(t.active(), a)
	t.open('terminal')
	t.open('terminal')
	t.open('files')
	t.open('files', { title: 'uploads', state: { place: { root: 'work', path: 'uploads', kind: 'dir' } } })
	t.open('gallery')
	assert.deepEqual(titles(t), ['Galerie', 'molecule-3d', 'Terminal', 'Terminal 2', 'work', 'uploads', 'Galerie'])
	assert.equal(t.list().filter((x) => x.kind === 'gallery').length, 2, 'Galerie twice')

	// The same animation : its tab, focused, not a second one.
	const again = t.open('animation', { key: 'molecule-3d' })
	assert.equal(again, a)
	assert.equal(t.active(), a)
	assert.equal(t.list().filter((x) => x.kind === 'animation').length, 1)
	const p = t.open('page', { key: 'quiz', title: 'Quiz nitrites' })
	assert.equal(t.open('page', { key: 'quiz' }), p)
	const e = t.open('editor', { key: 'work:projects/x/CLAUDE.md', title: 'CLAUDE.md' })
	assert.equal(t.open('editor', { key: 'work:projects/x/CLAUDE.md' }), e)
	assert.equal(
		t.open('editor', { key: 'claude:CLAUDE.md', title: 'CLAUDE.md' }) === e,
		false,
		'another file : another tab',
	)

	assert.equal(viewOf(a), 'preview')
	assert.equal(viewOf(p), 'page:quiz')
	assert.equal(viewOf(t.list()[2]), 'terminal')
	assert.equal(longTitle(t.list()[5]), 'Fichiers · uploads')
	assert.equal(t.latest('gallery').id, t.list()[6].id, 'the Galerie used last')
	t.activate(g.id)
	assert.equal(t.latest('gallery'), g)
})

test('Terminal numbering : the first name no open terminal has', () => {
	const t = createTabs()
	const one = t.open('terminal')
	t.open('terminal')
	assert.deepEqual(titles(t), ['Terminal', 'Terminal 2'])
	t.close(one.id)
	t.open('terminal')
	assert.deepEqual(titles(t), ['Terminal 2', 'Terminal'])
	t.open('terminal')
	assert.deepEqual(titles(t), ['Terminal 2', 'Terminal', 'Terminal 3'])
})

test('close : the active tab gives way to its right neighbour, else its left ; another closes without moving ; the last leaves none', () => {
	const t = createTabs()
	const [a, b, c, d] = ['gallery', 'files', 'videos', 'pages'].map((k) => t.open(k))
	t.activate(b.id)
	t.close(b.id)
	assert.equal(t.active(), c, 'right neighbour')
	assert.deepEqual(ids(t), [a.id, c.id, d.id])
	t.activate(d.id)
	t.close(d.id)
	assert.equal(t.active(), c, 'no right one : the left')
	t.close(a.id)
	assert.equal(t.active(), c, 'an inactive tab closes, the active one stays')
	t.close(c.id)
	assert.equal(t.active(), null)
	assert.deepEqual(t.list(), [])
	assert.equal(t.close('t99'), null, 'unknown : nothing')
})

test('reload : the open tabs and the active one come back ; a terminal comes back fresh, its title kept', () => {
	const t = createTabs()
	t.open('gallery')
	const a = t.open('animation', { key: 'exemple' })
	a.state = { t: 1.5, paused: true, background: 'black' }
	const term = t.open('terminal')
	term.state = { anything: 1 }
	t.open('files', { state: { place: { root: 'work', path: 'videos', kind: 'dir' } }, title: 'videos' })
	t.activate(a.id)
	const stored = JSON.parse(JSON.stringify(t.saved()))
	const r = createTabs(stored)
	assert.deepEqual(titles(r), ['Galerie', 'exemple', 'Terminal', 'videos'])
	assert.equal(r.active().id, a.id)
	assert.deepEqual(r.active().state, { t: 1.5, paused: true, background: 'black' })
	assert.deepEqual(r.list()[2].state, {}, 'a terminal reloads as a fresh one')
	assert.deepEqual(r.list()[3].state.place, { root: 'work', path: 'videos', kind: 'dir' })
	// New ids never reuse a saved one.
	const n = r.open('gallery')
	assert.equal(ids(r).filter((id) => id === n.id).length, 1)
	assert.ok(!ids(t).includes(n.id))
	// Junk in storage : ignored.
	assert.deepEqual(createTabs({ tabs: [null, { id: 3 }, { id: 't1', kind: 'nope' }], active: 'x' }).list(), [])
})

/** A panel driven as the page does : every move recorded, open and wide as given. */
function panel(t) {
	const p = { open: true, wide: false }
	p.move = () => t.record(p.open, p.wide)
	return p
}

test('steps : tab opened, switched, closed, a Fichiers folder, en grand, the panel closed ; the same place twice is one step', () => {
	const t = createTabs()
	const p = panel(t)
	const g = t.open('gallery')
	assert.equal(p.move(), true)
	assert.equal(p.move(), false, 'nothing changed : no step')
	const a = t.open('animation', { key: 'molecule-3d' })
	p.move()
	const f = t.open('files')
	f.state.place = { root: 'work', path: '', kind: 'dir' }
	p.move()
	// files.js follows the folder : the place and the title.
	f.state.place = { root: 'work', path: 'uploads', kind: 'dir' }
	f.title = 'uploads'
	assert.equal(p.move(), true, 'a folder opened in a Fichiers tab')
	p.wide = true
	assert.equal(p.move(), true, 'en grand')
	p.wide = false
	p.move()
	t.activate(g.id)
	p.move()
	p.open = false
	assert.equal(p.move(), true, 'the panel closed')
	assert.equal(t.cur(), 7)
	assert.deepEqual(
		t.steps(-1).map((s) => s.title),
		[
			'Galerie',
			'Fichiers · uploads',
			'Fichiers · uploads',
			'Fichiers · uploads',
			'Fichiers · work',
			'molecule-3d',
			'Galerie',
		],
		'nearest first',
	)
	assert.equal(t.steps(-1, 3).length, 3, 'at most the number asked (10 on the page)')
	assert.equal(t.target(1), -1, 'nothing ahead')
	assert.equal(a.id, t.step(1).id)
})

test('Back to a closed tab reopens it at its former position, with its last state ; Forward after it', () => {
	const t = createTabs()
	const p = panel(t)
	t.open('gallery')
	p.move()
	const m = t.open('animation', { key: 'molecule-3d' })
	m.state = { t: 2.5, background: 'green' }
	p.move()
	const term = t.open('terminal')
	p.move()
	// × on Molécule 3D (not on screen) : the panel shows the same, no step.
	t.close(m.id)
	assert.equal(p.move(), false)
	assert.deepEqual(titles(t), ['Galerie', 'Terminal'])
	const back = t.steps(-1)
	assert.deepEqual(
		back.map((s) => [s.title, s.closed]),
		[
			['molecule-3d', true],
			['Galerie', false],
		],
		'the list says it is closed',
	)
	const n = t.target(-1)
	assert.equal(n, 1)
	const { step, dead } = t.go(n)
	assert.equal(dead, false)
	assert.equal(step.id, m.id)
	assert.deepEqual(titles(t), ['Galerie', 'molecule-3d', 'Terminal'], 'at its place')
	assert.equal(t.active().id, m.id)
	assert.deepEqual(t.active().state, { t: 2.5, background: 'green' }, 'its last state')
	assert.equal(p.move(), false, 'going back is no new step')
	assert.equal(t.target(1), 2, 'Forward : the terminal')
	t.go(2)
	assert.equal(t.active(), term)
})

test('a closed terminal : its step is skipped both ways, and not listed', () => {
	const t = createTabs()
	const p = panel(t)
	const g = t.open('gallery')
	p.move()
	const term = t.open('terminal')
	p.move()
	const f = t.open('files')
	p.move()
	t.close(term.id)
	assert.equal(t.target(-1), 0, 'Back jumps over the closed terminal to Galerie')
	assert.deepEqual(
		t.steps(-1).map((s) => s.title),
		['Galerie'],
	)
	assert.equal(t.go(1).dead, true, "reached anyway (the browser's own Back) : nothing to show")
	assert.equal(t.cur(), 1)
	assert.equal(t.isClosed(term.id), true)
	assert.equal(
		t.list().some((x) => x.id === term.id),
		false,
		'not reopened',
	)
	assert.equal(t.target(1), 2, 'from there, Forward to Fichiers')
	assert.equal(t.target(-1), 0)
	t.go(0)
	assert.equal(t.active(), g)
	assert.equal(t.target(1), 2, 'Forward skips it too')
	assert.equal(f.id, t.step(2).id)
})

test('a session change is no step : the place has no session in it', () => {
	const t = createTabs()
	const p = panel(t)
	t.open('gallery')
	p.move()
	const before = t.cur()
	// The router rewrites the URL's ?session=… and records again : same place.
	assert.equal(p.move(), false)
	assert.equal(t.cur(), before)
	assert.equal(t.steps(-1).length, 0)
})

test('a new step after going back drops the ones ahead ; seat puts a reloaded entry at its index', () => {
	const t = createTabs()
	const p = panel(t)
	t.open('gallery')
	p.move()
	t.open('files')
	p.move()
	t.open('videos')
	p.move()
	t.go(0)
	t.open('pages')
	p.move()
	assert.equal(t.cur(), 1)
	assert.equal(t.target(1), -1, 'the old Forward steps are gone, as in a browser')
	// A reload whose history entry is n = 4 (the journal lost) : the steps before are unknown.
	const r = createTabs({ tabs: t.saved().tabs, active: t.active().id })
	r.seat(4, true, false)
	assert.equal(r.cur(), 4)
	assert.equal(r.target(-1), 3, 'unknown steps before : Back goes there (its URL says where)')
	assert.deepEqual(r.steps(-1), [], 'but the list shows none')
	const j = JSON.parse(JSON.stringify(t.journal()))
	const again = createTabs({ ...t.saved(), ...j })
	assert.equal(again.cur(), 1)
	assert.equal(again.target(-1), 0, 'the journal (sessionStorage) keeps the steps across a reload')
})

test('ago : minutes, hours, hier, a weekday, then a date', () => {
	const now = Date.UTC(2026, 11, 9, 12)
	assert.equal(ago(now - 5 * 60_000, now), '5 min')
	assert.equal(ago(now - 3 * 3_600_000, now), '3 h')
	assert.equal(ago(now - 30 * 3_600_000, now), 'hier')
	assert.match(ago(now - 3 * 86_400_000, now), /^[a-zé]+\.$/)
	assert.match(ago(now - 30 * 86_400_000, now), /^\d+ \S+/)
})

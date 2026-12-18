// For the jsdom tests that run the page's modules as classic scripts (their
// imports dropped) : web/tabs.js evaluated in window `w`, what the other
// modules import from it put on window — layout.js's `tabsUi` namespace,
// router.js's `saveTabs` (its `save`) included.

import { readFileSync } from 'node:fs'

const NAMES = [
	'KINDS',
	'viewOf',
	'longTitle',
	'createTabs',
	'tabIcon',
	'tabs',
	'save',
	'activeTab',
	'tabsOf',
	'latest',
	'onBeforeClose',
	'setDirty',
	'setTitle',
	'render',
	'show',
	'openTab',
	'selectTab',
	'closeTab',
	'goStep',
	'stepTab',
	'ago',
]
// What the modules import by name (the rest stays in tabsUi : `save` or `show` would shadow page globals).
const GLOBAL = [
	'viewOf',
	'tabIcon',
	'tabs',
	'activeTab',
	'tabsOf',
	'setDirty',
	'setTitle',
	'onBeforeClose',
	'closeTab',
	'goStep',
	'stepTab',
]

export function loadTabs(w) {
	const code = readFileSync(new URL('../web/tabs.js', import.meta.url), 'utf8')
		.replace(/^import\b[^'"]*['"][^'"]*['"]/gm, '')
		.replace(/^export /gm, '')
	const api = w.eval(`(() => {${code}\nreturn { ${NAMES.join(', ')} } })()`)
	w.tabsUi = api
	for (const k of GLOBAL) w[k] = api[k]
	w.saveTabs = api.save
	return api
}

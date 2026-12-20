// Aide › « Contexte, limites, cache » : what the composer's chips mean, one
// section per chip (a click on a chip opens its section, activity.js), and the
// gate that can stand in place of the prompt box (gate.js). Text only.

import { GATE_CONTEXT_AT } from './gate-rule.js'

/** [section id (help-<id> in the page), title, paragraphs]. */
export const USAGE_HELP = [
	[
		'context',
		'Le contexte (l’anneau)',
		[
			'La mémoire de la conversation : tout ce qui a été dit, lu et fait dans cette session y compte. L’anneau montre la part utilisée.',
			'Plus elle est pleine, plus Claude est lent et risque d’oublier des détails du début.',
			`À ${GATE_CONTEXT_AT} % : un encart remplace la zone de saisie et propose une nouvelle session avec un résumé. À 80 % : un bandeau rouge « arrête-toi ici ». Sans rien faire, Claude résume tout seul quand elle est pleine.`,
			'Tes fichiers restent dans /work : une nouvelle session les retrouve.',
		],
	],
	[
		'limits',
		'Les limites 5 h et semaine (le sablier, le calendrier)',
		[
			'Ton abonnement Claude (Pro, Max) limite l’usage sur 5 heures glissantes et sur 7 jours. Tout ce que Claude fait ici compte, comme dans Claude Code ou claude.ai. Ce sont les limites de ton compte, pas de la session.',
			'Le nombre passe à l’orange à 80 %, au rouge quand la limite est atteinte.',
			'Limite atteinte : attends sa réinitialisation (l’heure est au survol), rien n’est perdu. La conversation reprend là où elle en était.',
		],
	],
	[
		'cache',
		'Le cache (l’horloge)',
		[
			'Les minutes depuis la dernière réponse de Claude. Pendant que tu travailles, Claude garde la conversation en cache, 5 min ou 1 h selon la réponse.',
			'Passé ce délai, le cache expire : le prochain message fait tout relire à Claude. C’est plus lent, et environ 2× plus cher dans les limites 5 h et semaine.',
			'Une longue pause est un bon moment pour repartir sur une nouvelle session.',
		],
	],
	[
		'gate',
		'L’encart à la place de la saisie',
		[
			`Il apparaît quand continuer coûte plus ou répond moins bien : le cache a expiré, la conversation remplit ${GATE_CONTEXT_AT} % du contexte ou plus, ou c’est une session d’exemple livrée avec le studio.`,
			'« Récap du studio » : gratuit, le studio écrit lui-même la liste des fichiers que la session a touchés et tes derniers messages. « Résumé de Claude » : Claude relit toute la conversation une fois pour écrire un paragraphe sur ce qui est fait et ce qu’il reste, environ le prix d’un message dans une session froide. Dans les deux cas, le texte est écrit dans la zone de saisie de la nouvelle session, sans être envoyé : tu le modifies, puis tu l’envoies. « Continuer ici » rend la zone de saisie. Le survol d’un bouton dit ce qu’il fait et ce qu’il coûte.',
			'Dans un exemple, « Refaire cet exemple » ouvre une nouvelle session avec le premier message de l’exemple, prêt à être modifié et envoyé. L’exemple reste intact.',
			'Ce que tu as écrit sans l’envoyer est gardé pour chaque session, dans ce navigateur. L’encart le montre avec un bouton Copier, et il te suit dans la nouvelle session, après le récap ou le résumé, sans être envoyé.',
		],
	],
]

/**
 * Fills `section` with USAGE_HELP : one titled block per id, `help-<id>`.
 * @param {HTMLElement} section
 */
export function renderUsageHelp(section) {
	const d = section.ownerDocument
	for (const [id, title, paragraphs] of USAGE_HELP) {
		const block = d.createElement('section')
		block.id = `help-${id}`
		const h = d.createElement('h3')
		h.textContent = title
		block.append(h)
		for (const text of paragraphs) {
			const p = d.createElement('p')
			p.textContent = text
			block.append(p)
		}
		section.append(block)
	}
}

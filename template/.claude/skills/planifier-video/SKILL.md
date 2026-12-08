---
name: planifier-video
description: Plan a whole video's animations from a one-minute brief — at most two rounds of clickable AskUserQuestion questions, then videos/<topic>/PLAN.md with timecoded sequences, a shared style guide and one ready prompt per sequence, which the page's Vidéos tab turns into « Créer cette animation » buttons. Use when the person asks to plan, prepare or storyboard a video (« Planifie une vidéo de 6 min sur les nitrites »), or to change an existing plan (« ajoute une séquence sur le E252 »).
---

# Planifier une vidéo

The person writes a few lines (a topic, maybe 2–3 ideas). Everything else
is clicks. You end with `videos/<topic>/PLAN.md` in the exact format below
— the page parses it, so the format is a contract.

## 1. Read before asking

- The brief : topic, duration, anything already decided.
- `/work` : a script or voice-over text (`uploads/`, `videos/<topic>/`), a
  reference video (`reference/` — `ffprobe` for its duration and size,
  a few frames with `ffmpeg -vf fps=1/10` to see its look), sources
  (PDF, CSV, pasted text). Whatever you find is not asked again.
- `<topic>` : a short slug of the subject, lowercase, digits and `-`
  (`nitrites`, `ultra-transformes`, `e171`).

## 2. Ask : at most 2 rounds × 4 questions

Use **AskUserQuestion**, never questions in prose. Each question : a short
`header`, 2–4 options, **the recommended one first with « (Recommandé) »
at the end of its label**, a one-line `description` per option. The page
adds « Autre » for a typed answer — do not add it yourself. Do not ask what
you can infer ; skip a whole round if nothing is left to ask.

Round 1 — framing (pick the ≤ 4 that are still open) : audience, tone,
format (16:9 / 9:16), duration, voice-over or existing script, footage
already shot or not, sources available (they paste, drop a file, or « on
marquera [À VÉRIFIER] »).

Round 2 — look : visual style and colours. Before asking, build **three
3-second style samples** (`animations/<topic>-style-a`, `-b`, `-c` : the
same title card in three styles, see the `motion-design` skill), then ask
« Quel style ? » with the three as options (« Style A — … (Recommandé) »)
and tell them to look in the Galerie tab. Colours can be a second question
(palettes named in words : « Vert sauge et ambre (Recommandé) »).

## 3. Cut the video into sequences

- A sequence is one animation : a title, an explanation, a key figure, a
  comparison, a name band, a transition… Not every second of the video
  needs one ; aim for the moments where a picture explains better than
  the speaker (typically one every 20–60 s).
- Timecodes follow the script or the reference video when there is one
  (estimate speech at ~150 words per minute) ; otherwise spread them over
  the duration and say they are estimates.
- Each sequence says : role, on-screen text, animation type (name the
  `motion-design` recipe when one fits), layer (`calque`, transparent, over
  the footage) or full screen (`plein écran`), the data it needs with its
  source — or « [À VÉRIFIER] » — and its folder.
- Health rules apply (see CLAUDE.md) : no invented figure, generic packs.

## 4. Write `videos/<topic>/PLAN.md`

Exactly this shape. Four kinds of line are parsed by the page : `## Séquences`,
the `### S01 · …` headings, `#### Prompt` with its fenced block, and
`- Dossier : …`. Keep their words, punctuation and level, in French,
whatever language you speak with the person. Everything else is free text.

````markdown
# <Titre de la vidéo>

- Sujet : <one line>
- Public : <…>
- Ton : <…>
- Format : 16:9 · 1920×1080 · 30 images/s
- Durée : <6 min>
- Voix off : <script fourni (uploads/script.txt) | à écrire | aucune>
- Vidéo tournée : <reference/tournage.mp4 | non>
- Sources : <fichiers / textes fournis | aucune : chiffres [À VÉRIFIER]>

## Charte

- Palette : <names + hex>
- Polices : <@fontsource families + weights>
- Easings : <entrées, sorties, mouvements>
- Durées : <entrée, sortie, tenue minimale>
- Fond : <transparent (calque) | couleur pour le plein écran>
- Marges : zones de sécurité 90 % (titres) / 93 % (action)

## Séquences

### S01 · 00:00–00:12 · <Titre de la séquence>

- Rôle : <titre | explication | chiffre clé | comparaison | bandeau | transition>
- Texte à l'écran : « … »
- Animation : <what moves, which recipe>
- Mode : <calque | plein écran>
- Données : <value — source> | [À VÉRIFIER]
- Dossier : animations/<topic>-s01-<slug>

#### Prompt

```text
<the ready prompt, see below>
```

### S02 · 00:12–00:40 · <…>
…
````

Rules the page checks (it shows an error in the Vidéos tab otherwise) :

- one `## Séquences` heading ; every `###` under it is a sequence ;
- sequence heading : `### S<2–3 digits> · <start>–<end> · <title>`, times
  as `MM:SS` (or `H:MM:SS`), the separators are « · » (middle dot) and an
  en dash (or `-`) between the times ; ids unique ;
- each sequence has `#### Prompt` followed by one fenced block (```` ``` ````
  or `~~~` ; if the prompt itself contains ```` ``` ````, fence it with
  `~~~`) ; the block is the prompt, verbatim ;
- `- Dossier : animations/<name>` (optional but always write it) : the page
  ticks the sequence when `animations/<name>/index.html` exists.

Other `##` sections (notes, sources, voice-over text) may follow ; they are
not parsed.

## 5. The prompt of a sequence

Self-contained, in the person's language, starting a fresh session :

```text
Crée l'animation de la séquence S03 du plan videos/nitrites/PLAN.md (lis
d'abord sa charte et la skill motion-design) dans animations/nitrites-s03-dja/.
Durée 15 s, 30 images/s, 1920×1080, fond transparent (calque).
À l'écran : « Dose journalière admissible : 0,07 mg/kg » puis
« soit 4,9 mg pour 70 kg ».
Animation : recette « échelle de risque », curseur qui monte jusqu'à la DJA.
Données : DJA nitrites 0,07 mg/kg/j — source : uploads/efsa-2017.pdf p. 3.
S'il manque un chiffre, affiche « [À VÉRIFIER] » et dis-le moi. Si un vrai
choix se présente (variante de style, chiffre manquant), pose-moi la
question avec AskUserQuestion plutôt que de deviner.
```

## 6. Finish

- Reread PLAN.md against the rules above (headings, « · », en dash,
  fences, unique ids, a `Dossier` per sequence).
- Reply in a few lines : number of sequences, total animated time, every
  « [À VÉRIFIER] » figure, and « Ouvre l'onglet Vidéos : chaque séquence a
  un bouton Créer cette animation. » Then end with the line
  `Plan prêt : [<sujet>](/videos/<topic>/PLAN.md)` (see CLAUDE.md) — also
  after every change to the plan.

## Changing a plan

« Ajoute une séquence sur le E252 », « décale la S04 », « change la
palette » : edit PLAN.md in place, same format. A new sequence takes the
next free id (never renumber the others : their folders and sessions keep
their names) and sits in timecode order. A changed style guide : say which
existing animations no longer match.

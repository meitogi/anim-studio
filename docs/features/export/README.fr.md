> English : [README.md](README.md)

# Export (`export`)

![Aperçu ajoute une tâche à la file des exports ; la file ouvre l'animation dans un cadre caché, qui donne une image par image de la vidéo à l'encodeur du navigateur ; la vidéo va dans work/exports/ par le serveur, ou dans le dossier Téléchargements](schema.png)

« Exporter » transforme l'animation à l'écran en fichier vidéo : MP4, ou WebM qui garde la
transparence. Le navigateur calcule chaque image et l'encode — rien n'est encodé sur le serveur.
La vidéo arrive dans `work/exports/`, ou dans ton dossier Téléchargements.

## Comment ça s'imbrique

### Le déroulé

Les numéros sont ceux des flèches du schéma.

1. **Une tâche** — « Exporter » prend l'animation, le format, les images par seconde, le flou de
   mouvement, les valeurs de Réglages à l'écran et le fond, et ajoute une tâche à la file des
   exports. Il rend la main tout de suite : Aperçu reste libre.
2. **L'ouvre** — la file traite une tâche à la fois. Chaque tâche rouvre l'animation dans son
   propre cadre caché, et y applique ses valeurs de Réglages quand l'animation en a.
3. **Une image par image** — la file demande au cadre chaque instant de la vidéo ; l'animation
   s'arrête à cet instant et renvoie une image. Avec le flou de mouvement, chaque image de la
   vidéo est la moyenne de 4, 8 ou 32 instants.
4. **Envoi** — l'encodeur fait de ces images du H.264 (MP4) ou du VP9 avec transparence (WebM), et
   la page envoie le fichier au serveur du studio.
5. **Écrit** — le serveur l'écrit dans `work/exports/` sans jamais écraser : un nom déjà pris
   devient `nom-2.mp4`.
6. **Ou téléchargement** — « Exporter et télécharger » encode de la même façon, puis saute l'envoi
   et l'écriture : le navigateur enregistre le fichier dans Téléchargements, rien n'est écrit dans `work/`.

À la fin, un court avis s'affiche (une notification du bureau quand la fenêtre n'est pas devant et que les notifications sont activées),
avec « Voir dans Exports ». Le bouton « Exports » de l'en-tête compte les tâches restantes.

### Les pièces

| Pièce | Où elle tourne | Ce qu'elle fait |
|---|---|---|
| La barre d'export | la page, sous Aperçu | format, images par seconde, flou, « Exporter » et son menu |
| La file des exports | la page, « Exports » dans l'en-tête | une tâche à la fois, progression, annuler, résultat, télécharger |
| Le cadre caché | la page, à l'adresse de l'aperçu | l'animation elle-même, placée à chaque instant par le runtime |
| L'encodeur | la page (WebCodecs + mediabunny) | des images à un fichier vidéo, la vérification des images |
| Le serveur | le conteneur `app` | reçoit le fichier, choisit un nom libre, l'écrit |

### Les données

Une tâche ne vit que dans la mémoire de la page : recharger la page perd les tâches restantes (le
navigateur demande d'abord). Seul le fichier vidéo est gardé. Les formes : [DATA.md](DATA.md).

## Technique

<details>
<summary>Fichiers, fonctions, formats, tests</summary>

### Fichiers

- `web/export.js` — la barre d'export ; `encode()` (images → vidéo), `unsupported()` (ce
  navigateur sait-il encoder ce format), `warning()` (la vérification des images, en phrase),
  `fileName()`, `save()`.
- `web/queue.js` — la file : `add()`, `cancel()`, `encodeJob()` (le cadre caché), la fenêtre
  « Exports », les avis et le compteur. Écoute l'événement `anim:export` qu'envoie export.js.
- `web/blur.js` — le flou de mouvement : `subTimes()` (les instants sur un obturateur à 180°),
  `blender()` (la moyenne en lumière linéaire, pondérée par l'alpha).
- `web/queue.css` — la fenêtre, la pastille qui s'envole, le cadre caché (à l'écran mais
  invisible : Chrome ralentit un cadre hors de vue).
- Hors de la fonctionnalité : `frameAt()` et `animationUrl()` dans `web/preview.js`, le protocole
  de placement dans `runtime/anim-runtime.js`, `saveExport()` dans `server/gallery.mjs`.

### Formats

- MP4 : H.264, sans transparence — les pixels transparents vont sur du noir, ou sur du vert
  (`#00b140`) quand le fond de l'aperçu est vert. WebM : VP9 avec sa transparence.
- Débit : environ 0,12 bit par pixel et par image (7,5 Mbit/s en 1080p30), une image clé toutes
  les 2 s.
- Le protocole du cadre (postMessage) et l'envoi : [DATA.md](DATA.md).
- Limites : 20 s pour que le cadre charge ou applique ses Réglages, 10 s par image, 8 Gio par
  fichier.

### Tests

- Le cahier de tests, chaque test expliqué (pourquoi, ce qu'il vérifie, ses limites) : [tests/export/](../../tests/export/README.fr.md)
- `test/export/queue.test.mjs` — la barre et la file dans jsdom, sur le vrai `index.html` : ordre,
  annulation, lignes de résultat, téléchargement, compteur, notifications.
- `test/export/blur.test.mjs` — les instants des sous-images et la moyenne en lumière linéaire.
- `test/export/export-preview.test.mjs` — « Comme la vidéo » d'Aperçu, placé comme un export.
- Pas testé : WebCodecs et mediabunny eux-mêmes (jsdom n'a ni l'un ni l'autre) — `encode()` est
  remplacé par un enregistreur, et dans la plupart des tests `encodeJob()` (le cadre caché et
  l'encodeur) par une promesse que le test règle ; un test exécute le vrai `encodeJob()` et lit ce
  qu'il passe à `encode()`.

### Invariants

- Rien n'est encodé sur le serveur, et le serveur n'écrase jamais un export.
- Une tâche ne touche jamais le cadre d'Aperçu : l'aperçu reste utilisable pendant un export.
- La vérification des images (toutes identiques, toutes ou presque toutes vides) prévient ; elle ne bloque jamais le
  fichier.

</details>

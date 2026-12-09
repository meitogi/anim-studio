# Changelog

Release notes are written in French, the language of the studio's users.

## 0.1.0 — 2026-12-09

### Installation
- L'installation et la mise à jour tiennent en une seule ligne PowerShell, qui prépare le dossier anim-studio, télécharge les images et ouvre la page.
- La commande d'installation est en tête de l'Aide.

### Le studio
- Le panneau de droite est fait d'onglets : un par animation, terminal, dossier ou page ouvert, avec « + » pour en ouvrir, « ⌄ » pour tous les voir, et des flèches ← → en haut à gauche pour revenir sur ses pas (même sur un onglet fermé).
- Les onglets portent le nom de l'animation et sont marqués d'un point s'ils ne sont pas enregistrés.
- La rangée d'onglets se pilote au clavier ; fermer ou choisir un onglet garde le focus sur la rangée, même quand un terminal s'affiche.
- Chaque vue du panneau peut s'afficher en grand ou à côté du chat.
- Repliée, la barre des sessions ne montre que › et +.
- Une timeline sous l'aperçu permet d'aller à n'importe quelle image.
- Dans les fenêtres Paramètres et Aide, seul le contenu de l'onglet défile ; l'en-tête reste en place.
- Les boutons et les champs se voient nettement en clair comme en sombre.

### Export
- Un export file visiblement vers « Exports ».
- Un avertissement s'affiche si tu quittes la page pendant un export.

### Claude
- Les pages créées par Claude peuvent utiliser toutes les fonctions du studio : galerie, exports, fichiers, plans, sessions.

### Sécurité
- Une page te laisse toujours le dernier mot : un prompt qu'elle prépare arrive sans être envoyé, et une suppression demande confirmation.

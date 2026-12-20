# Changelog

Release notes are written in French, the language of the studio's users.

## 0.2.0 — 2026-12-20

- Mise à jour depuis la 0.1.4 : la même ligne d'installation que d'habitude ; `work` et `claude` restent tels quels. Celle-ci télécharge encore toute l'image, le moteur étant nouveau.
- Le studio est maintenant en deux parties : anim-studio core, le moteur (Node, Claude Code, ffmpeg, les bibliothèques, la passerelle), qui change rarement, et anim-studio, l'app (la page et son serveur, moins de 1 Mo).
- Une nouvelle version de l'app s'installe depuis la page : la pastille ouvre un panneau avec les nouveautés et la taille (environ 0,9 Mo, « le moteur ne change pas »), puis « Mettre à jour ». Le bouton attend qu'aucune session ne tourne, le studio redémarre en quelques secondes et redemande ton accès ; si la nouvelle version ne démarre pas, l'ancienne reprend.
- L'en-tête montre une seule ligne, « anim-studio 0.2.0 » ; la version du moteur s'affiche au survol, et les deux se copient en haut d'Aide › « Lancer / mettre à jour ».
- Nouvel onglet Skills : la liste des recettes que suit Claude (`work/.claude/skills/`), chacune avec son état (« d'origine », « modifié par toi », « ajouté », « nouvelle version disponible »), à ouvrir dans l'éditeur, « Version d'origine », et « + Nouveau skill ». Un skill enregistré sert dès le message suivant.
- Un skill que tu as modifié n'est plus jamais écrasé par une mise à jour : la nouvelle version est posée à côté, et l'onglet Skills propose Comparer, Prendre la nouvelle (la tienne est gardée de côté) ou Ignorer.
- Verrou de session : quand continuer coûterait plus cher ou répondrait moins bien (pas de réponse depuis plus longtemps que le cache, contexte plein à 60 % ou plus, ou une session d'exemple), un court encart remplace la zone de saisie. Trois boutons sur une ligne, leur prix au survol : « Récap du studio » (gratuit : les fichiers touchés, tes derniers messages) ou « Résumé de Claude » (environ une relecture de la conversation, en orange) ouvrent une nouvelle session avec ce texte écrit dans la zone de saisie, sans l'envoyer ; « Continuer ici » rend la zone. Une session d'exemple propose « Refaire cet exemple ».
- Chaque session garde le prompt commencé et pas envoyé : il revient quand tu la rouvres ou recharges la page, et il te suit dans la nouvelle session, sans être envoyé.
- Les pastilles sous la zone de saisie (contexte, 5 h, semaine, cache) donnent leurs nombres au survol ; un clic ouvre Aide › « Contexte, limites, cache » à la bonne section.
- « Déverrouiller le studio » : après avoir collé ton accès à Claude, tu peux le garder dans ce navigateur, chiffré derrière un code à 6 chiffres ou une phrase de passe. Au démarrage suivant, le studio demande le code au lieu de l'accès ; cinq codes faux l'effacent. Pendant que tu choisis le code, le dernier chiffre tapé s'affiche un instant. Paramètres › Token le change ou l'oublie. Sans rien choisir, rien ne change : l'accès reste en mémoire, comme avant.
- Paramètres › Token montre d'abord l'accès gardé ; coller un nouveau token passe derrière un lien.
- Un tour arrêté s'affiche « Interrompu. » dans l'historique, plus comme un message de toi.
- Interface plus légère : boutons à la hauteur de leur ligne, en-tête sur une ligne même en fenêtre moyenne, onglet coupé estompé, bande « Projet Exemples » discrète.
- La zone de saisie grandit avec ton texte jusqu'à 10 lignes, puis défile ; elle revient à 2 lignes une fois le message parti.
- « Ouvrir à côté » sur une carte du chat montre toujours la session à gauche et l'animation à droite, même si le panneau était resté « en grand ».
- Packs : quand une animation a besoin d'une bibliothèque absente de l'image (la physique Rapier, un lecteur `.lottie` ou `.riv`), Claude installe son pack tout seul ; il reste pour toutes les animations. La boîte à outils de l'image est gardée entière.
- Paramètres › Stockage montre chaque pack, sa taille et son dernier usage, et le retire en un clic ; un pack de plus de 20 Mo qui n'a pas servi depuis 30 jours passe en tête avec « Libérer N Mo ». Les tailles et les dates sont alignées en colonnes. En dessous, grisé, ce qui est livré avec le studio et ne se retire pas (l'app, Claude Code, la boîte à outils, ffmpeg), avec sa taille.
- L'Aperçu tourne dans son propre processus isolé, sans ton accès à Claude à portée : ce que Claude dépose dans `work/` (un préprocesseur CSS, une config) ne peut plus le lire. Sans ce bac à sable, pas d'Aperçu plutôt qu'un Aperçu non isolé.
- Fichiers ne modifie plus les fichiers qui décident de ce que Claude lance : ses réglages, agents, serveurs MCP, commandes, hooks et plugins dans `work/.claude/`, le dossier `work/.git/`, et dans le dossier de Claude tout sauf ton `CLAUDE.md` et sa mémoire. Si tu modifiais `work/.claude/settings.json` depuis Fichiers, c'est maintenant refusé : modifie-le dans le dossier `work` de ton PC. Les skills restent modifiables.
- Un pack abîmé (description trop grosse, ou remplacée par autre chose qu'un fichier) est laissé de côté au lieu de bloquer le studio.
- Envoyer un fichier dont le nom existe déjà dans le dossier demande dans la fenêtre du studio (Annuler / Remplacer) au lieu de celle du navigateur.
- Supprimer un fichier déjà supprimé ailleurs dit « Déjà supprimé. » au lieu d'une erreur en anglais.
- Le README dit ce que le studio fait vraiment : treize animations dans la Vitrine, ce qu'une page de Claude peut écrire, les sites qu'on ne peut jamais autoriser, l'envoi et le zip seulement dans `work`.
- Côté développement : une page par fonctionnalité réunie dans un atlas (publié sur GitHub Pages), un cahier qui explique chaque test, des tests qu'on regarde tourner, et une porte de vérification avant chaque commit et chaque version.

## 0.1.4 — 2026-12-10

- L'image du studio pèse environ 290 Mo de moins (1,73 Go → 1,44 Go une fois installée, environ 90 Mo de moins à télécharger) : ffmpeg vient d'une version 9.1 compacte (BtbN/FFmpeg-Builds) au lieu du paquet Debian, qui entraînait LLVM et Mesa, et les binaires du terminal pour macOS et Windows ne sont plus copiés. Les recettes vidéo de Claude (incrustation, flou, logo masqué, fond vert, montage, export H.264) marchent comme avant.
- Le guide de Claude floute un logo même dans une petite zone : la recette « recadrer + flou + superposer » échouait sous environ 80 px de large ou de haut.

## 0.1.3 — 2026-12-10

- L'installation n'écrit plus rien dans ton dossier personnel : elle demande à Docker où est le studio (il le note pour chaque conteneur) au lieu de le retenir dans `~/.anim-studio`, et efface ce fichier laissé par la 0.1.2. Pour repartir avec un studio neuf ailleurs, arrêter l'ancien suffit.
- Un studio déplacé est cherché d'abord là où tu lances la ligne : depuis son nouveau dossier, ou de l'intérieur, il est retrouvé tout de suite.

## 0.1.2 — 2026-12-10

- L'installation demande où mettre le studio : Entrée garde `anim-studio` dans le dossier d'où tu lances la ligne (ton dossier personnel si c'est `C:\Windows\System32`, `/` ou un dossier où tu ne peux pas écrire), sinon tape le dossier voulu. `ANIM_STUDIO_DIR` devant la ligne choisit le dossier sans question.
- Le dossier choisi est retenu (`~/.anim-studio`) : une mise à jour le reprend sans rien demander, d'où que tu lances la ligne, et affiche « Mise à jour du studio dans … ». Une installation existante dans `anim-studio` de ton dossier personnel est reprise telle quelle.
- Dossier du studio déplacé, renommé ou supprimé : le studio ne démarre plus au lieu de revenir vide (Docker ne recrée plus `work` et `claude` vides), et la page dit au bout de 30 s que son dossier est sans doute introuvable, avec le chemin attendu et les lignes d'installation. Relancer l'installation dit que le dossier retenu est introuvable, cherche le studio dans ton dossier personnel, le Bureau, Documents, Téléchargements (et OneDrive sous Windows) et propose ce qu'elle trouve ; sinon tape son nouveau chemin. Un dossier qui contient déjà un studio est mis à jour sur place.
- Le projet Docker s'appelle toujours `anim-studio`, quel que soit le nom ou l'emplacement du dossier : un dossier renommé met à jour le même studio au lieu d'en démarrer un second.
- À la fin, l'installation dit où est le studio (avec `work` et `claude`) et donne la commande qui l'ouvre dans l'Explorateur ou le Finder ; Aide › « Lancer / mettre à jour » montre les commandes avec le vrai dossier du studio, le README avec le dossier par défaut.

## 0.1.1 — 2026-12-10

- Le studio s'ouvre maintenant sur `http://127.0.0.1:24300` (la page), 24301 (l'aperçu) et 24302 (Sites autorisés), au lieu de 26300-26302 : ces ports restent libres pour d'autres outils de développement. `ANIM_STUDIO_PORTS` les déplace toujours tous les trois.
- Aide › « Lancer / mettre à jour » montre les commandes de macOS et Linux (la ligne `install.sh`, le terminal) quand la page est ouverte sur ces systèmes.
- Ouvrir une session pendant que Claude y écrit ne glisse plus « Session reprise » entre ta question et la réponse en cours.

## 0.1.0 — 2026-12-10

Première version : tout ce que fait le studio.

### Installation
- Une seule ligne PowerShell installe le studio ou le met à jour, puis ouvre la page ; `work\` et `claude\` restent tels quels.
- Sur macOS et Linux, la même chose en une ligne de terminal (`install.sh`) ; le README donne aussi les étapes à la main, en mode avancé.
- Deux images publiées (amd64 et arm64), téléchargées par l'installation.
- La version s'affiche sous le titre ; un bouton signale une version plus récente (vérifiée par le navigateur sur GitHub).
- Aide › « Lancer / mettre à jour » : la ligne d'installation en tête, puis ouvrir, arrêter, voir les journaux et Claude en console, chacune avec « Copier ».
- Les trois ports se déplacent ensemble avec `ANIM_STUDIO_PORTS`.

### Le studio
- Supprimer une session depuis son menu « ⋯ », plusieurs d'un coup avec « Sélectionner » en haut de la liste, ou un projet avec ses sessions — c'est définitif, les animations, pages et plans restent.
- « Fermer le terminal » arrête `claude` et vide l'écran.
- Le chat d'abord, le panneau à côté ; chaque vue du panneau peut s'afficher en grand ou à côté du chat.
- Le panneau est fait d'onglets : un par animation, terminal, dossier ou page, avec « + » pour en ouvrir, « ⌄ » pour tous les voir, un × pour fermer, et la rangée se pilote au clavier.
- Les onglets portent le nom de l'animation et un point quand un fichier n'est pas enregistré.
- Sessions : la barre de gauche liste les sessions passées, qu'on reprend d'un clic ; repliée, elle ne montre que › et +.
- Sessions en arrière-plan : Claude continue de travailler dans une session pendant que tu en ouvres une autre, jusqu'à trois en même temps ; la barre les marque « en cours » avec leurs secondes, ou « attend ta réponse » quand Claude pose une question, et une notification dit quand l'une a fini.
- La barre range les sessions par leur dernier message : ouvrir une session ne la déplace plus, et une session qu'un message fait monter glisse jusqu'à sa place.
- Projets : les sessions se rangent par projet, chacun avec son propre `CLAUDE.md` ; « Uniquement du projet en cours » filtre Galerie, Pages et Vidéos.
- Deux dossiers : `work\` pour ton travail, `claude\` pour l'historique et la mémoire de Claude, avec ton propre `CLAUDE.md`.
- Exemples : un studio neuf montre neuf animations de la Vitrine et les conversations qui les ont faites, dans le projet « Exemples », lisibles sans token ; supprimés, ils ne reviennent pas (l'animation `exemple` aussi).
- Galerie : une image fixe par animation, recherche, tri par date ou par nom, « Afficher plus », « Ajouter au prompt », suppression.
- Fichiers : les deux dossiers, aperçu des images, vidéos et textes, éditeur de texte, envoi par glisser-déposer avec progression, téléchargement en `.zip`.
- `@` dans le chat propose les fichiers et dossiers de `work\` ; un glisser depuis la Galerie ou Fichiers les cite aussi.
- Vidéos : chaque `PLAN.md` s'affiche en séquences avec timecodes, « Créer cette animation » et « Voir l'animation ».
- Pages : les mini-applications que Claude fait pour toi, chacune dans son onglet, qui écrivent dans leur propre dossier.
- Terminal : Claude Code en console dans la page, sur les mêmes sessions que le chat.
- Sites autorisés : les sites refusés à Claude, à autoriser pour la session ou toujours.
- Paramètres : le token, les raccourcis clavier (tous modifiables, « Échanger » sur une touche prise), les notifications du bureau.
- Chaque endroit a son adresse : ← → en haut à gauche, Alt+← / Alt+→ et les boutons du navigateur reviennent sur tes pas, même sur un onglet fermé.
- Thème clair et sombre selon le système, contrastes vérifiés ; dans Paramètres et Aide, seul le contenu de l'onglet défile.

### Aperçu
- Lecture, pause, rejouer, plein écran, et une timeline sous l'aperçu pour aller à n'importe quelle image.
- Des boutons ◀ ▶ pour avancer image par image, et le temps et le numéro d'image se tapent directement pour aller où l'on veut.
- Fonds damier, noir, vert ou ta vidéo de référence (`work\reference\`) ; formats 16:9, 9:16 et 1:1.
- « Comme la vidéo » joue l'animation comme sera l'export, à sa cadence et avec son flou.
- Réglages : textes, couleurs et durées que l'animation propose, modifiés en direct, enregistrés avec « Enregistrer ».

### Export
- MP4 (H.264) ou WebM transparent, encodés par le navigateur, à la cadence de l'animation (affichée, par exemple « 30 i/s (animation) ») ou à celle choisie (24 à 60 i/s).
- Flou de mouvement léger, fort ou film, pour des mouvements plus fluides.
- Les exports font la queue dans « Exports », avec leur avancement ; ils arrivent dans `work\exports\` ou se téléchargent tout de suite.
- Un message en bas de la page à la fin de chaque export, avec « Voir dans Exports » ; une notification du bureau quand tu es sur un autre onglet.
- Un export n'en écrase jamais un autre : la version floue s'appelle `exemple-flou4.mp4`, et un nom déjà pris devient `exemple-2.mp4`.
- Les notifications sont activées par défaut : le navigateur te les demande au premier export ou au premier message ; Paramètres › Notifications les coupe.
- Un avertissement s'affiche si tu quittes la page pendant un export.

### Claude
- Avant d'annoncer « Animation prête », Claude lance une vérification : l'animation démarre vraiment et se place sans erreur du début à la fin.
- Pendant que Claude travaille, une ligne en bas du chat montre ce qu'il fait : un verbe qui change, le temps écoulé et l'outil en cours.
- Claude répond en Markdown, en direct ; ses questions s'affichent en boutons à cliquer ; Stop l'interrompt.
- On peut déposer ou joindre des fichiers dans le chat (images, CSV, PDF, vidéos).
- La jauge de contexte, les pourcentages des limites 5 h et semaine et la durée du cache s'affichent à côté de « Envoyer » ; au-delà de 80 % de contexte, un bandeau propose de continuer dans une nouvelle session.
- La liste des sous-agents et des tâches de fond de Claude, avec leur dernière étape.
- Une boîte à outils d'animation préinstallée (Three.js, GSAP, PixiJS, D3, icônes Lucide…), ffmpeg, et un guide qui apprend à Claude à faire des animations exportables.
- `/planifier-video` prépare une vidéo entière par quelques questions à cliquer, puis écrit son `PLAN.md`.
- Aucun chiffre ni aucune affirmation de santé inventés : sans source, l'animation affiche « [À VÉRIFIER] ».
- Les pages créées par Claude peuvent utiliser les fonctions du studio : galerie, exports, fichiers, plans, sessions.

### Sécurité
- Le token n'est gardé qu'en mémoire, jamais écrit ; il se recolle après une mise à jour ou un redémarrage.
- Les commandes de Claude tournent dans un bac à sable sans le token, grâce à un profil seccomp sur mesure et sans aucune capability.
- Claude ne sort que par une liste de sites autorisés ; tout autre site est refusé et affiché dans Sites autorisés.
- Claude ne peut modifier ni ses réglages, ni ses hooks, ni les fichiers de son dossier personnel, sauf sa mémoire.
- La page refuse les requêtes venues d'un autre site ; les ports ne sont ouverts que sur l'ordinateur.
- Une page te laisse toujours le dernier mot : un prompt qu'elle prépare arrive sans être envoyé, et une suppression demande confirmation.

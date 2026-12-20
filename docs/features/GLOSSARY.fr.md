> English : [GLOSSARY.md](GLOSSARY.md)

# Les mots du studio

Les mots que l'on croise dans les écrans, les docs et le code d'anim-studio : une
ligne chacun, où on le voit, et la fonctionnalité qui le porte (la liste :
[README.md](README.md), en anglais).

## Les lieux

| Mot | Ce que c'est | Où on le voit | Fonctionnalité |
|---|---|---|---|
| **`work/`** | Le dossier de ton PC que Claude voit (`/work` dans le conteneur) : tes animations, exports, plans, pages, projets, fichiers déposés. | L'onglet Fichiers › « Mes fichiers ». | files |
| **`claude/`**, le dossier de Claude | Le dossier personnel de Claude : l'historique des conversations, sa mémoire, ton `CLAUDE.md`. Claude n'y écrit que sa mémoire. | Fichiers › « Claude ». | files |
| **`work/.claude/`** | Le guide et les skills que le studio donne à Claude. Dossier caché (il commence par un point). | Fichiers, en cochant « Afficher les fichiers cachés ». | skills |
| **`template/`**, le modèle | Dans le code : ce que le studio copie dans un `work/` neuf. | Nulle part à l'écran. | skills, examples |
| **cœur**, conteneur `app` | Le conteneur où tournent le serveur du studio, Claude et ses commandes. Sans accès direct à internet. | Le schéma « isolation » des docs. | shared |
| **passerelle**, `gateway` | Le second conteneur : la seule sortie vers internet, qui ne laisse passer que les sites autorisés. Claude ne peut pas la modifier. | Au survol de la version : « passerelle X ». | network |
| **origine d'aperçu** | Une seconde adresse (le port de la page + 1) où tournent les animations et les pages, pour qu'elles ne puissent pas toucher la page du studio. | Jamais nommée : c'est l'adresse des cadres d'Aperçu. | preview, pages |

## Ce qu'on voit dans la page

| Mot | Ce que c'est | Où on le voit | Fonctionnalité |
|---|---|---|---|
| **session** | Une conversation avec Claude. Trois peuvent travailler en même temps. | La colonne de gauche. | chat |
| **projet** | Un groupe de sessions qui partagent un `CLAUDE.md` à elles. « Sans projet » regroupe le reste. | La colonne de gauche, « + Nouveau projet ». | projects |
| **rail** | Dans le code : la colonne de gauche (sessions et projets). | À gauche du chat. | projects |
| **panneau**, **onglets** | La partie droite : un onglet par animation, page, dossier ou terminal. « En grand » le met sur toute la largeur. | À droite du chat. | layout |
| **Galerie** | Toutes les animations de `work/animations/`, en vignettes fixes. | Onglet Galerie. | gallery |
| **Aperçu** | Une animation jouée dans son onglet : lecture, ligne de temps, fond, format. | L'onglet d'une animation. | preview |
| **Réglages** | Les valeurs qu'une animation déclare (textes, couleurs, durées), modifiables en direct. À ne pas confondre avec Paramètres. | Dans Aperçu, à côté ou sous l'animation. | preview |
| **Paramètres** | La fenêtre du studio lui-même : token, raccourcis, notifications. | La roue dentée, en haut à droite. | layout |
| **Exports** | La file des vidéos en cours d'encodage, et leurs résultats. | Le bouton « Exports », en haut à droite. | export |
| **« Comme la vidéo »** | Joue l'animation comme l'export la rendra : image par image, avec son flou de mouvement. | Un bouton d'Aperçu. | preview, export |
| **Vidéos**, **plan** | Un plan de vidéo (`PLAN.md`) découpé en séquences, chacune avec « Créer cette animation ». | Onglet Vidéos. | plans |
| **Pages** | De petits outils web que Claude fabrique pour toi (`work/pages/`). | Le bouton « Pages » et ses onglets. | pages |
| **Exemples** | Les animations livrées avec le studio et les conversations qui les ont créées, dans un projet « Exemples ». Livrées une seule fois. | Le projet « Exemples », à gauche ; la Galerie. | examples |
| **Sites autorisés** | La page de la passerelle : ce que Claude a voulu joindre et qui a été refusé, avec « Autoriser ». | Le lien « Sites autorisés », en haut ; une page à part. | network |
| **Aide** | Les commandes (lancer, arrêter, mettre à jour), les bibliothèques installées, des liens. | Le « ? », en haut à droite. | version |
| **carte « Animation prête »** | La ligne que Claude écrit quand une animation est finie, changée en bouton qui l'ouvre. Pareil pour « Plan prêt » et « Page prête ». | Dans le chat. | chat |
| **mention `@`** | Taper `@` dans la zone de saisie pour citer un fichier ou une animation. | La zone de saisie du chat. | chat |

## Sous la zone de saisie

| Mot | Ce que c'est | Où on le voit | Fonctionnalité |
|---|---|---|---|
| **pastilles** | Les quatre petits indicateurs : contexte, limite des 5 h, limite de la semaine, horloge du cache. | En bas du chat, à côté d'« Envoyer ». | session-gate |
| **jauge de contexte** | La part de la conversation que Claude garde en tête. À 80 %, le bandeau « Conversation trop longue » propose « Nouvelle session ». | La première pastille. | session-gate |
| **limites** (5 h, semaine) | La part consommée des limites de ton abonnement Claude. | Les deux pastilles suivantes. | session-gate |
| **cache**, **horloge du cache** | Claude garde la conversation en cache 5 min ou 1 h. Passé ce délai, le message suivant lui fait tout relire : plus lent, et il compte davantage dans tes limites. L'horloge compte les minutes depuis sa dernière réponse. | La dernière pastille, rouge quand le cache a expiré. | session-gate |
| **relais** (« Nouvelle session ») | Claude écrit un paragraphe de passage de relais (ce qui est fait, ce qu'il reste), et une nouvelle session s'ouvre avec ce paragraphe dans la zone, pas envoyé. | Le bouton « Nouvelle session » du bandeau rouge. | session-gate |
| **ligne d'activité** | Les sous-agents et les tâches de fond que Claude a lancés. | Au-dessus de la zone de saisie. | session-gate |
| **token** | La clé de ton abonnement Claude (`claude setup-token`), collée dans la page. Le serveur la garde en mémoire seulement. | Paramètres › Token ; la pastille « Pas de token ». | token-pin |

## Sous le capot

| Mot | Ce que c'est | Où on le voit | Fonctionnalité |
|---|---|---|---|
| **guide** | `work/.claude/CLAUDE.md` : ce que le studio explique à Claude sur la façon de faire une animation. | Fichiers (fichiers cachés). | skills |
| **skill** | Une recette que Claude suit, un dossier dans `work/.claude/skills/` (par exemple `planifier-video`). | L'onglet Skills ; aussi Fichiers (fichiers cachés). | skills |
| **stamp**, empreinte | L'empreinte de chaque fichier que le studio a copié dans `work/` (`work/.anim-studio/stamp.json`). Au démarrage, un fichier resté identique à son empreinte est mis à jour ; un fichier modifié est gardé, et une nouvelle version du studio est posée à côté (`work/.anim-studio/new/`). | L'onglet Skills : « nouvelle version disponible ». | skills |
| **`bootstrapWork`** | La fonction du serveur qui remplit et met à jour `work/` au démarrage. | Dans le code : `server/server.mjs`. | shared |
| **toolkit**, boîte à outils | Les bibliothèques d'animation installées dans l'image (GSAP, three.js, PixiJS…), prêtes sans téléchargement. | Aide › Bibliothèques. | shared |
| **runtime** | Le petit fichier qu'une animation importe (`/anim-runtime.js`) pour que le studio puisse la jouer, la placer à un instant et l'exporter. Les pages ont le leur. | Nulle part à l'écran. | preview, pages |
| **check** | La vérification que Claude lance avant d'écrire « Animation prête » : l'animation démarre-t-elle, peut-on la placer à plusieurs instants. | Dans le chat, quand Claude la lance. | preview |
| **fichiers fantômes** (stubs) | Des fichiers vides que le bac à sable de Claude laisse à la racine de `work/`. La page les masque. | L'Explorateur de ton PC. | files |
| **bac à sable** | L'enveloppe où tournent les commandes de Claude : sans le token, sans internet direct. | Nulle part à l'écran. | shared |
| **fausse API** (mock) | Une imitation de l'API de Claude, pour tester le chat de bout en bout sans token. | Dans les tests : [TESTING.fr.md](../TESTING.fr.md). | shared |

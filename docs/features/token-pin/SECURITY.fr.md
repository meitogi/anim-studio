> English : [SECURITY.md](SECURITY.md)

# Le token et son code — qui peut lire quoi

## En bref

Le token gardé est **dans ton navigateur, sur ton PC**, chiffré. Le cœur (Claude, ses
commandes, le conteneur du serveur du studio) n'a aucun accès au stockage du navigateur.
L'effacement après 5 essais arrête **une personne devant l'écran**. Il n'arrête **pas**
quelqu'un qui a **copié les données de ton navigateur** : il peut essayer les 10⁶ codes sur sa
propre machine — des heures sur un cœur de processeur, sans doute quelques minutes sur une carte
graphique de jeu. Une phrase de passe de 4 mots tirés au hasard ne tombe pas comme ça. Si ce
risque compte pour toi, prends la phrase de passe, ou ne garde rien (« Pas cette fois ») et
recolle à chaque démarrage, comme en 0.1. L'écran le dit au survol de « Phrase de passe plutôt
qu'un code ».

## Comment ça s'emboîte — chaque lecteur, et ce qui l'arrête

- **Les commandes de Claude** (Bash dans son bac à sable) — **non**. Le stockage du navigateur
  est sur le disque de ton PC, dans ton profil ; le conteneur du cœur ne voit que `work/` et
  `claude/`. Le token arrive au processus `claude` par son environnement, vidé pour ses
  commandes — remesuré : `0`, `0`.
- **Ce que Claude écrit dans `/work`, quand l'aperçu le charge** — **non**, depuis la 0.2.0.
  Le Vite de l'aperçu exécute du code trouvé dans `/work` : un préprocesseur CSS dans
  `work/node_modules` suffit, appelé par un `@import "x.scss"` dans un simple `.css`. Jusqu'à
  la 0.1.4, ce code tournait dans le serveur du studio, le processus qui garde le token. Vite
  tourne maintenant dans **son propre processus**, sous bubblewrap comme les commandes de
  Claude : il ne peut nommer aucun autre processus du conteneur, il ne reçoit pas de token,
  rien ne lui est jamais envoyé, et de `/work` il n'écrit que `pages/`. Mesuré (voir Technique).
- **Un fichier de réglages écrit depuis le studio** — **non**, depuis la 0.2.0. Le processus
  `claude` tient le token dans son environnement et lit ses réglages dans `/work/.claude/`,
  `/work/.mcp.json` et le dossier de Claude : une commande de `hooks`, une `statusLine`, un
  `apiKeyHelper`, un bloc `env`, une `statusLine` ou un serveur MCP écrit là, c'est ce que
  `claude` lance ensuite, hors du bac à sable (les `hooks`, eux, sont déjà neutralisés par
  l'image : elle ignore ceux qui ne viennent pas de son propre fichier). L'image interdit aussi
  ces fichiers au Write de Claude (`Dockerfile`), mais l'éditeur de fichiers du studio acceptait
  un `.json` n'importe où dans `/work`, et son API répond à tout ce qui est sur la boucle locale
  du conteneur avec l'`Origin` qu'il écrit lui-même — le processus de l'aperçu compris. Le studio
  refuse maintenant **toute écriture** (enregistrement, envoi, suppression) sur ces fichiers —
  l'API Fichiers comme les routes de l'onglet Skills : les réglages, les agents, les serveurs MCP,
  les commandes, les hooks et les plugins de `/work`, le dossier `/work/.git` (dont `git` exécute
  la configuration), et, dans le dossier de Claude, **tout sauf ton `CLAUDE.md` et sa mémoire** —
  une liste de ce qui est permis, pour qu'un nom ajouté plus tard parte fermé. Les lire dans
  Fichiers reste ouvert, et les fichiers de l'onglet Skills continuent de s'écrire. Ils restent
  modifiables là où ils vivent : les dossiers `work/` et `claude/` de ton PC.
- **Les pages de Claude** (`:26301`, onglet Pages) — **non**. Une autre origine, donc un autre
  IndexedDB. Le pont des pages n'offre rien qui touche au coffre, et le serveur refuse
  `/api/token` à une page (testé). Une page pourrait dessiner une fausse fenêtre de
  déverrouillage dans son cadre : le code seul n'ouvre rien sans les données du navigateur.
- **Un fichier de `/work` ouvert sur l'adresse du studio** — **non**. Servi avec la CSP
  `sandbox` : origine opaque, pas d'IndexedDB. Un `.js` de `/work` part en `text/plain` avec
  `nosniff` : la page ne peut pas le charger comme script. La CSP de la page n'autorise que ses
  propres scripts.
- **Un autre navigateur, un autre profil, une autre adresse** — **rien à lire**. IndexedDB
  appartient à une origine : `http://127.0.0.1:24300` (par défaut), `http://localhost:24300` et
  un autre port ont chacun leur coffre, vide. Ouvrir le studio à une autre adresse, c'est
  recoller.
- **Une personne devant l'écran** — **pas sans le code**. 5 essais, puis effacé. L'essai est
  compté, en une seule étape, avant la vérification : fermer l'onglet, deux onglets ou un double
  clic ne sauvent pas d'essai.
- **Une copie des données de ton navigateur** (un logiciel malveillant, une extension autorisée
  sur la page, une sauvegarde, quelqu'un devant ton PC déverrouillé avec les outils de
  développement) — **oui, en essayant tous les codes hors ligne**. Il récupère l'enregistrement
  scellé et son compteur, qu'il peut remettre à zéro. Un essai coûte un PBKDF2 de 600 000
  itérations : 56 ms dans Chrome sur un Mac récent (mesuré), donc 10⁶ codes en 16 h environ sur
  un cœur ; une carte graphique en fait des milliers à la fois (de l'ordre de minutes, non
  mesuré). Une phrase de passe demande 4 mots et 16 lettres ; tirés au hasard dans une liste de
  7 776 mots, c'est 3,6 × 10¹⁵ possibilités : hors de portée. Des mots choisis par toi sont plus
  faibles. Le même lecteur peut aussi lire le token pendant que tu le colles — déjà en 0.1.
- **Un programme qui écoute plus tard sur l'adresse du studio** (studio arrêté) — c'est la même
  origine : il pourrait lire l'enregistrement scellé et montrer une fausse fenêtre pour attraper
  le code. Même portée qu'une copie des données du navigateur.
- **Qui peut remplacer le code de la page** (`web/`) — **oui, au prochain déverrouillage** : la
  page qui déchiffre est le code du studio. Voir dessous.
- **Le serveur du studio** — il a le token, comme en 0.1. Le coffre l'envoie à `/api/token`
  comme un collage.

**Effacer.** « Oublier », 5 codes faux, ou un token que Claude refuse (Anthropic répond 401 /
403 ; une panne réseau n'efface pas) suppriment l'enregistrement d'IndexedDB. Le navigateur peut
garder d'anciens octets dans ses fichiers jusqu'à ce qu'il les compacte : effacer empêche le
studio de s'en servir, ça ne nettoie pas le disque.

**Qui peut remplacer `web/` à partir de la 0.2.0** — construit en 0.2.0
(`gateway/update.mjs`, `core/launch.mjs`, [docs/features/core-split/README.md](../core-split/README.md)) ; la
vraie clé de signature attend le choix de Kev sur l'endroit où elle vit. Le bouton « Mettre à jour » n'écrit que
`server/`, `web/`, `runtime/`, `template/` et `package.json`, après avoir vérifié la
signature Ed25519 de la version, sans retour en arrière. Donc **qui détient la clé de
signature**, par le bouton, et **qui lance la commande d'installation** sur ton PC (comme en
0.1). Pas Claude, ni ses commandes, ni ses pages, ni une autre page web, ni quelqu'un sur le
réseau. Le coffre n'ajoute personne ; ce qui change, c'est le délai : une version t'arrive au
prochain clic, plus au prochain `install`. Selon l'endroit où vit la clé :

- **Clé dans les secrets GitHub** : qui prend le compte GitHub ou ses Actions peut publier un
  `web/` qui garde le code ou le token à ton prochain déverrouillage.
- **Clé hors ligne, sur la machine de Kev** : seulement qui prend cette machine.

En 0.1, la même personne pouvait déjà lire le token à ton prochain collage : la confiance repose
au même endroit.

**Pas livré** : Argon2id rendrait chaque essai hors ligne bien plus coûteux que PBKDF2, mais il
n'est pas dans WebCrypto ; il faut une version WebAssembly vérifiée, une dépendance de plus.

## Technique

Les mesures refaites après le changement, avec leurs commandes :
[SECURITY.md § Technical](SECURITY.md#technical--the-measures-re-run-after-the-change).

**Le processus de l'aperçu.** `server/preview.mjs` lance Vite dans son propre processus, sous
bubblewrap : ses propres espaces de noms utilisateur et PID, un `/proc` neuf, tout en lecture
seule sauf `/work/pages` (où écrivent les pages), un `/tmp` (512 Mo) et un `/dev/shm` (64 Mo) à
lui, tous deux en mémoire et plafonnés, le dossier de Claude vide.
Le reste de `/work` lui est en lecture seule : `claude` lit ses réglages dans `/work/.claude`. Son environnement : `PATH`,
`LANG`, `LC_ALL`, `TZ`, `NODE_ENV`, rien d'autre. Le serveur ne lui envoie rien ; il répond par
un tuyau où seules deux lignes sont lues (`listening <port>`, `use <pack>`). Ce qu'il affiche
est journalisé ligne par ligne, marqué `preview: says:` : il n'écrit jamais directement dans le
journal du conteneur, où sa ligne passerait pour une ligne du studio. Si bubblewrap ne
démarre pas, il n'y a pas d'aperçu, jamais un aperçu sans bac à sable. Mesuré dans les
conditions du service `app` : sans bac à sable, un simple processus enfant lit la mémoire du
serveur et le token dans l'environnement de `claude` ; avec, il ne voit que deux processus (son
bwrap et lui) et ne trouve le token nulle part (`0`). Il garde le réseau du conteneur : il peut
appeler l'`/api` et le chat du studio, dont aucune route ne renvoie le token.
Le tableau, les commandes et ce qui n'est pas couvert :
[SECURITY.md § The preview's process](SECURITY.md#the-previews-process--what-it-reaches-measured).

Qui peut écrire les réglages que `claude` lit — et donc ce qu'il lance — est repris en tableau
dans [SECURITY.md § What `claude` runs](SECURITY.md#what-claude-runs-and-who-may-write-it).
À dire franchement : la mesure dynamique prévue (une commande témoin lancée depuis un fichier
de réglages, qui rapporte ce qu'elle voit du token) **a été arrêtée par un classifieur de
sécurité et n'a pas tourné**. Les refus décrits ci-dessus sont écrits comme si cette commande
voyait le token : ils viennent de la lecture du code et des réglages gérés de l'image, pas d'un
essai.

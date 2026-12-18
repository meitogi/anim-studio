> English : [SECURITY.md](SECURITY.md)

# Le token et son code — qui peut lire quoi

## En bref

Le token gardé est **dans ton navigateur, sur ton PC**, chiffré. Le cœur (Claude, ses
commandes, le conteneur du serveur du studio) n'a aucun accès au stockage du navigateur.
L'effacement après 5 essais arrête **une personne devant l'écran**. Il n'arrête **pas**
quelqu'un qui a **copié ton profil de navigateur** : il peut essayer les 10⁶ codes sur sa propre
machine, en quelques heures. Une phrase de passe de 4 mots tirés au hasard ne tombe pas comme
ça. Si ce risque compte pour toi, prends la phrase de passe, ou ne garde rien (« Pas cette
fois ») et recolle à chaque démarrage, comme en 0.1.

## Comment ça s'emboîte — chaque lecteur, et ce qui l'arrête

| Qui                                                                                                                                                          | Peut-il lire le token gardé ?                  | Pourquoi pas, ou ce qu'il obtient                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Les commandes de Claude** (Bash dans son bac à sable)                                                                                                      | Non                                            | Le stockage du navigateur est sur le disque de ton PC, dans ton profil ; le conteneur du cœur ne voit que `work/` et `claude/`. Le token arrive au processus `claude` par son environnement, vidé pour ses commandes — remesuré : `0`, `0`.                                                                                                                                                                                                                                             |
| **Les pages de Claude** (`:26301`, onglet Pages)                                                                                                             | Non                                            | Une autre origine : un autre IndexedDB. Le pont des pages n'offre rien qui touche au coffre, et le serveur refuse `/api/token` à une page — un test vérifie les deux.                                                                                                                                                                                                                                                                                                                   |
| **Un fichier de `/work` ouvert sur `:26300`**                                                                                                                | Non                                            | Servi avec la CSP `sandbox` : origine opaque, pas d'IndexedDB. Un `.js` de `/work` part en `application/octet-stream` avec `nosniff` : la page ne peut pas le charger comme script. La CSP de la page n'autorise que ses propres scripts.                                                                                                                                                                                                                                               |
| **Un autre navigateur, un autre profil**                                                                                                                     | Non                                            | Chaque profil a son propre stockage.                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| **Une personne devant l'écran**                                                                                                                              | Pas sans le code                               | 5 essais, puis effacé. L'essai est compté avant la vérification : fermer l'onglet pendant ne le sauve pas.                                                                                                                                                                                                                                                                                                                                                                              |
| **Une copie de ton profil** (un logiciel malveillant dans ta session, une sauvegarde, quelqu'un devant ton PC déverrouillé avec les outils de développement) | **Oui, en essayant tous les codes hors ligne** | Il récupère l'enregistrement scellé et son compteur, qu'il peut remettre à zéro. Un essai coûte un PBKDF2 de 600 000 itérations : 56 ms dans Chrome sur un Mac récent (mesuré), donc 10⁶ codes en 16 h environ sur **un** cœur, bien moins sur plusieurs cœurs ou une carte graphique (non mesuré). 4 mots tirés au hasard dans une liste de 7 776 : 3,6 × 10¹⁵ possibilités, hors de portée. Quelqu'un dans ta session peut aussi lire le token pendant que tu le colles, déjà en 0.1. |
| **Qui peut remplacer le code de la page** (`web/`)                                                                                                           | **Oui, au prochain déverrouillage**            | La page qui déchiffre est le code du studio. Voir dessous.                                                                                                                                                                                                                                                                                                                                                                                                                              |
| **Le serveur du studio**                                                                                                                                     | Il a le token, comme en 0.1                    | Inchangé : le coffre envoie le token à `/api/token` comme un collage.                                                                                                                                                                                                                                                                                                                                                                                                                   |

**Qui peut remplacer `web/` à partir de la 0.2.0** (le bouton « Mettre à jour ») : la mise à jour
n'écrit que `server/`, `web/`, `runtime/` et `template/`, après avoir vérifié la signature Ed25519
de la version, sans retour en arrière. Donc **qui détient la clé de signature des versions**, par
le bouton, et **qui lance la commande d'installation** sur ton PC (comme en 0.1). Pas Claude, ni
ses commandes, ni ses pages, ni une autre page web, ni quelqu'un sur le réseau. Le coffre
n'ajoute personne ; ce qui change, c'est le délai : une version publiée t'arrive au prochain clic,
plus au prochain `install`. Selon l'endroit où vit la clé :

- **Clé dans les secrets GitHub** : qui prend le compte GitHub ou ses Actions peut publier un
  `web/` qui garde le code ou le token à ton prochain déverrouillage.
- **Clé hors ligne, sur la machine de Kev** : seulement qui prend cette machine.

En 0.1, la même personne pouvait déjà lire le token à ton prochain collage : la confiance repose
au même endroit.

**Pas livré** : Argon2id rendrait chaque essai hors ligne bien plus coûteux que PBKDF2, mais il
n'est pas dans WebCrypto ; il faut une version WebAssembly vérifiée, une dépendance de plus.

## Technique

Les mesures refaites après le changement, avec leurs commandes : [SECURITY.md § Technical](SECURITY.md#technical--the-measures-re-run-after-the-change).

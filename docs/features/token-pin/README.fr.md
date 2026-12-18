> English : [README.md](README.md)

# Le token et son code

## En bref

![Le code ouvre la clé, la clé ouvre le token scellé, le token part dans la mémoire du serveur ; le cœur n'atteint jamais le navigateur](schema.png)

Le studio a besoin de ton token Claude (`claude setup-token`). Le serveur le garde en mémoire
seulement : un redémarrage l'oublie. Après l'avoir collé, tu peux le garder **dans ce
navigateur, chiffré derrière un code à 6 chiffres** (ou une phrase de passe) : au démarrage
suivant, « Déverrouiller le studio » demande le code à la place. 5 codes faux l'effacent.

## Comment ça s'emboîte

**Coller, puis garder.** Paramètres › Token prend le token collé comme avant. Une fois accepté
par le serveur, la même fenêtre demande « Garder ton accès dans ce navigateur ? » : un code tapé
deux fois, ou « Phrase de passe plutôt qu'un code » (4 mots ou plus). « Pas cette fois » ne garde
rien.

**Démarrage.** Quand le serveur n'a pas de token et que ce navigateur en garde un, la page ouvre
« Déverrouiller le studio » : 6 cases, les six chiffres valident seuls. La page déchiffre le
token et l'envoie au serveur exactement comme un token collé ; rien n'a changé côté serveur.

**Codes faux.** Chaque code faux dit combien d'essais restent. Le cinquième efface le token gardé
et ouvre Paramètres › Token pour le recoller. « Code oublié ? Recolle ton accès. » y mène
directement ; un nouveau token gardé remplace l'ancien, « Pas cette fois » l'efface.

**Paramètres › Token** affiche ensuite « Ton accès est gardé dans ce navigateur », avec
« Changer le code » (le code actuel d'abord : un faux coûte un essai) et « Oublier ».
Un token que Claude n'accepte plus est effacé après le déverrouillage, avec la raison.

Les écrans disent « ton accès à Claude », jamais « token ». Qui peut lire quoi, et ce que ça
n'arrête pas : [SECURITY.fr.md](SECURITY.fr.md).

## Technique

Le détail des fichiers, du chiffrement et des tests est dans [README.md § Technical](README.md#technical) ;
les données gardées dans [DATA.md](DATA.md).

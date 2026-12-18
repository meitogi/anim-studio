> English : [README.md](README.md)

# Token — les tests (`test/token-pin/`)

Ces tests protègent le token de Claude Code : vérifié sans fuir, donné au seul processus de
Claude Code, et gardé dans le navigateur derrière un code à 6 chiffres ou une phrase secrète. Deux
fichiers unitaires font tourner les contrôles du serveur et le coffre sur le WebCrypto de Node ; un
fichier d'écran pilote la vraie page dans jsdom. Aucun vrai token, aucun réseau.

Page de la fonctionnalité : [token-pin](../../features/token-pin/README.fr.md) · Le cahier : [README.fr.md](../README.fr.md)

- [token.fr.md](token.fr.md) — `test/token-pin/token.test.mjs` : unitaire, les contrôles du token
  côté serveur et l'environnement du processus enfant ; 4 tests.
- [unlock-dom.fr.md](unlock-dom.fr.md) — `test/token-pin/unlock-dom.test.mjs` : écran dans jsdom,
  les écrans « Garder », « Déverrouiller le studio » et Paramètres › Token ; 12 tests.
- [vault.fr.md](vault.fr.md) — `test/token-pin/vault.test.mjs` : unitaire, le coffre qui scelle le
  token derrière le code ; 12 tests.

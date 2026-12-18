> English : [README.md](README.md)

# Skills (`skills`)

![Du modèle à l'onglet Skills](schema.png)

Un skill est une recette que Claude suit (`/planifier-video`, `motion-design`). Les skills sont
de simples fichiers dans `work/.claude/skills/`, sur ton PC. L'onglet **Skills** les liste, les
ouvre dans l'éditeur, et te prévient quand une mise à jour du studio apporte une nouvelle
version d'un skill que tu as modifié.

## Comment ça s'imbrique

Ta version est gardée, tu compares, puis tu prends la nouvelle ou tu l'ignores.

- **Où ils sont.** Un dossier par skill dans `work/.claude/skills/<nom>/`, son `SKILL.md`
  d'abord. L'onglet lit et écrit ces mêmes fichiers : une modification faite dans l'onglet,
  dans Fichiers, par Claude ou sur ton PC est la même. Rien n'est copié ailleurs.
- **La liste.** Chaque skill montre son nom, sa description au survol, et un état :
  « d'origine », « modifié par toi », « ajouté », « nouvelle version disponible ».
- **Enregistrer.** L'éditeur est celui de Fichiers, avec sa vérification de conflit. Claude
  Code voit le skill enregistré au prochain message de chaque session, quelques secondes après
  l'enregistrement (mesuré : environ 4 s). Un skill déjà suivi plus haut dans une conversation
  y garde aussi son ancien texte : redemande-le.
- **Une mise à jour du studio.** À chaque démarrage, le studio copie son modèle dans `work/`
  fichier par fichier. Un fichier que personne n'a touché est remplacé. Un fichier que tu as
  modifié reste tel quel ; la nouvelle version est posée à côté, dans
  `work/.anim-studio/new/`, et l'onglet affiche l'avis : **Comparer**, **Prendre la nouvelle**
  (la tienne part dans `work/.anim-studio/old/<moment>/`, rien ne se perd), **Ignorer** (la
  tienne reste ; cette version n'est plus proposée, la suivante le sera).
- **Version d'origine.** Pour un fichier livré par le studio que tu as modifié : comparer avec
  celle du studio et y revenir, la tienne mise de côté de la même façon.
- **+ Nouveau skill.** Un nom (minuscules, chiffres, tirets) donne un dossier et un `SKILL.md`
  tiré d'un petit modèle.
- **Les pages.** Une page faite par Claude peut lire la liste, jamais écrire.

## Technique

<details>
<summary>Fichiers, fonctions, formats, tests</summary>

Les fichiers, les routes et les tests : [README.md § Technical](README.md#technical) ; les
données : [DATA.md](DATA.md).

Le cahier de tests, chaque test expliqué (pourquoi, ce qu'il vérifie, ses limites) : [tests/skills/](../../tests/skills/README.fr.md)

</details>

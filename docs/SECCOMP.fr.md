[English](SECCOMP.md) · Français

# Le profil seccomp du conteneur de l'app

`seccomp.json` (à la racine du repo, utilisé par `compose.yaml` sous la forme
`seccomp=./seccomp.json`) est le profil seccomp par défaut de Docker plus deux
règles. Il remplace `seccomp=unconfined`.

## Pourquoi ajouter quoi que ce soit

Claude Code lance chaque commande qu'on lui donne dans un sandbox bubblewrap
(`CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1`) : ses propres user et PID namespaces et
un `/proc` neuf, si bien que le token présent dans l'environnement du
processus `claude` n'est pas visible de ces commandes. Le conteneur n'a
aucune capability, et le profil par défaut de Docker n'autorise la création
de namespaces, `mount`, `umount2` et `pivot_root` qu'aux conteneurs qui
détiennent `CAP_SYS_ADMIN`. Avec le profil par défaut, bubblewrap s'arrête à
sa première étape et aucune commande ne tourne.

## Base

`test/fixtures/seccomp-default-v27.5.1.json` est
`profiles/seccomp/default.json` de moby `v27.5.1` (commit `4c9b3b0`), la
version de Docker Engine du daemon dind sur lequel ces images sont construites
et lancées. `test/shared/seccomp.test.mjs` vérifie que `seccomp.json` est égal à ce
fichier plus les deux règles ci-dessous, et rien d'autre.

## Ce qui est ajouté

Les deux règles ne s'appliquent qu'à un conteneur sans `CAP_SYS_ADMIN`
(celui-ci).

1. `clone` et `unshare` avec `CLONE_NEWUSER`, `CLONE_NEWPID` et
   `CLONE_NEWNS`. Le profil par défaut autorise déjà `clone` sans aucun flag
   de namespace ; la règle ajoutée laisse passer ces trois-là et rien
   d'autre : `CLONE_NEWNET`, `CLONE_NEWIPC`, `CLONE_NEWUTS` et
   `CLONE_NEWCGROUP` restent refusés (le masque d'argument `0x4E000000` doit
   valoir zéro). `clone3` continue de renvoyer `ENOSYS`, donc la libc se
   rabat sur `clone`.
2. `mount`, `umount2` et `pivot_root` : bubblewrap s'en sert pour construire
   l'arborescence de fichiers du sandbox dans ses nouveaux user et mount
   namespaces.

Chacun des cinq syscalls a été retiré à tour de rôle, et le sandbox a échoué
sans lui (`bwrap: unshare user ns`, `No permissions to create a new
namespace`, `Failed to make / slave`, `pivot_root`, `unmount old root`).

## Ce que cela ouvre, et ce que cela n'ouvre pas

- Un simple shell dans le conteneur peut désormais créer un user namespace
  (`unshare -U`) et, à l'intérieur, faire des montages dans son propre mount
  namespace. C'est ce que fait bubblewrap ; cela élargit la surface du noyau
  atteignable depuis le conteneur (les chemins de code des user namespaces).
  Hors d'un user namespace, `mount` reste refusé par le noyau (aucune
  capability).
- Les commandes lancées par Claude ne le peuvent pas : le
  `--disable-userns` de bubblewrap fait échouer `unshare -U` dans le sandbox.
- Toujours refusés par le profil, comme avec le profil par défaut de Docker :
  `keyctl`, `add_key`, `request_key`, `bpf`, `setns`, la nouvelle API de
  montage (`fsopen`, `open_tree`, `move_mount`, …), les namespaces network,
  IPC, UTS et cgroup, et tout ce que le profil par défaut refuse par
  ailleurs.

## `systempaths=unconfined` reste

Docker masque des parties de `/proc` (`/proc/kcore`, `/proc/keys`,
`/proc/sys`, …) avec des montages par-dessus. Le noyau refuse de monter un
`/proc` neuf tant que de telles parties masquées existent (`bwrap: Can't
mount proc on /proc: Operation not permitted`), et le sandbox env-scrub de
Claude Code demande toujours un `/proc` neuf —
`sandbox.enableWeakerNestedSandbox` (qui bind le `/proc` existant à la place)
ne s'applique pas à lui. Sans les masques, un processus d'uid 1000 sans
capability ne peut toujours pas lire `/proc/kcore`, écrire dans
`/proc/sysrq-trigger` ni écrire dans `/proc/sys`.

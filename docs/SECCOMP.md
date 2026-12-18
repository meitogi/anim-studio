# The app container's seccomp profile

`seccomp.json` (repo root, used by `compose.yaml` as
`seccomp=./seccomp.json`) is Docker's default seccomp profile plus two rules.
It replaces `seccomp=unconfined`.

## Why anything is added

Claude Code runs every command it is given in a bubblewrap sandbox
(`CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1`) : its own user and PID namespaces and
a fresh `/proc`, so the token in the `claude` process's environment is not
visible to those commands. The container has no capabilities, and Docker's
default profile allows namespace creation, `mount`, `umount2` and
`pivot_root` only to containers holding `CAP_SYS_ADMIN`. Under the default
profile bubblewrap stops at its first step and no command runs.

## Base

`test/fixtures/seccomp-default-v27.5.1.json` is
`profiles/seccomp/default.json` from moby `v27.5.1` (commit `4c9b3b0`), the
Docker Engine version of the dind daemon these images are built and run on.
`test/shared/seccomp.test.mjs` checks that `seccomp.json` equals that file plus the
two rules below and nothing else.

## What is added

Both rules apply only to a container without `CAP_SYS_ADMIN` (this one).

1. `clone` and `unshare` with `CLONE_NEWUSER`, `CLONE_NEWPID` and
   `CLONE_NEWNS`. The default profile already allows `clone` without any
   namespace flag ; the added rule lets these three through and nothing
   else : `CLONE_NEWNET`, `CLONE_NEWIPC`, `CLONE_NEWUTS` and
   `CLONE_NEWCGROUP` stay refused (argument mask `0x4E000000` must be zero).
   `clone3` keeps returning `ENOSYS`, so libc falls back to `clone`.
2. `mount`, `umount2` and `pivot_root` : bubblewrap builds the sandbox's
   file tree with them inside its new user and mount namespaces.

Each of the five syscalls was removed in turn and the sandbox failed
without it (`bwrap: unshare user ns`, `No permissions to create a new
namespace`, `Failed to make / slave`, `pivot_root`, `unmount old root`).

## What this opens, and what it does not

- A plain shell in the container can now create a user namespace
  (`unshare -U`) and, inside it, mount in its own mount namespace. That is
  what bubblewrap does ; it widens the kernel surface reachable from the
  container (user-namespace code paths). Outside a user namespace `mount`
  is still refused by the kernel (no capability).
- Commands run by Claude cannot do it : bubblewrap's `--disable-userns`
  makes `unshare -U` fail inside the sandbox.
- Still refused by the profile, as under Docker's default : `keyctl`,
  `add_key`, `request_key`, `bpf`, `setns`, the new mount API (`fsopen`,
  `open_tree`, `move_mount`, …), network, IPC,
  UTS and cgroup namespaces, and everything else the default refuses.

## `systempaths=unconfined` stays

Docker hides parts of `/proc` (`/proc/kcore`, `/proc/keys`, `/proc/sys`, …)
with mounts on top of it. The kernel refuses to mount a fresh `/proc` while
such hidden parts exist (`bwrap: Can't mount proc on /proc: Operation not
permitted`), and Claude Code's env-scrub sandbox always asks for a fresh
`/proc` — `sandbox.enableWeakerNestedSandbox` (which binds the existing
`/proc` instead) does not apply to it. Without the masks, a uid-1000 process
with no capabilities still cannot read `/proc/kcore`, write
`/proc/sysrq-trigger` or write `/proc/sys`.

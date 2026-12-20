> Français : [seccomp.fr.md](seccomp.fr.md)

# `test/shared/seccomp.test.mjs`

The app container runs with Docker's own syscall filter, opened only as far as Claude's command sandbox needs. Chapter : [README.md](README.md)

## `test/shared/seccomp.test.mjs`

Text check : `seccomp.json` at the repo root, the pinned Docker default `test/fixtures/seccomp-default-v27.5.1.json`, and `compose.yaml`.

### `seccomp : the fixture is the pinned Docker default profile`

The comparison below means something only if the base it compares with is Docker's real profile.

<details><summary>Checks, data, limits</summary>

- **Checks** — the fixture's sha256 is `9c1025c8…cae9c76`, the hash of moby/moby v27.5.1's `default.json`.
- **Data** — `test/fixtures/seccomp-default-v27.5.1.json`.
- **Limits** — that the hash is upstream's is taken from the comment ; a newer Docker default is not followed.
</details>

### `seccomp : the profile is Docker's default plus only the listed additions`

Any syscall opened beyond the two reviewed rules would widen what code in the container can do.

<details><summary>Checks, data, limits</summary>

- **Checks** — `seccomp.json` without its last two rules equals the fixture, every key included ; those two rules are exactly : `clone` and `unshare` allowed when no CGROUP, UTS, IPC or NET namespace flag is asked (mask `0x4E000000`, `SCMP_CMP_MASKED_EQ` 0), unless the process has `CAP_SYS_ADMIN`, not on s390 ; `mount`, `umount2`, `pivot_root` allowed, unless `CAP_SYS_ADMIN` ; each with its `anim-studio:` comment.
- **Data** — `seccomp.json`, the fixture, the two rules written in the test.
- **Limits** — the additions must be the last two entries ; their comments are compared word for word.
</details>

### `seccomp : what stays refused is not in any added rule`

States which doors stay shut — keys, BPF, joining another namespace, the new mount API — so no later edit opens one by accident.

<details><summary>Checks, data, limits</summary>

- **Checks** — none of `keyctl`, `add_key`, `request_key`, `bpf`, `setns`, `clone3`, `open_tree`, `move_mount`, `fsopen` is in the added rules ; the clone mask leaves USER, PID and mount namespaces free and holds NET.
- **Data** — the rules `seccomp.json` holds beyond the pinned default profile.
- **Limits** — nine names only ; an added rule that allowed a name outside the list passes.
</details>

### `seccomp : compose.yaml gives the app the profile, never unconfined`

A profile file nobody loads protects nothing ; `seccomp=unconfined` would drop the filter altogether.

<details><summary>Checks, data, limits</summary>

- **Checks** — the `app` service's `security_opt` holds `"seccomp=./seccomp.json"` and `"no-new-privileges:true"` ; the file holds no `seccomp=unconfined`.
- **Data** — `compose.yaml`.
- **Limits** — only the first `security_opt:` line of the `app` slice ; `compose.release.yaml` is tied to it by `test/version/compose-release.test.mjs`.
</details>

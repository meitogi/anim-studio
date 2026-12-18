# Core and app : two parts, two version numbers

> Design, not built yet. French : [README.fr.md](README.fr.md).

## 1. Simple

![What is core, what is the app](boxes.png)

anim-studio is cut in two :

- **anim-studio core** — the engine : Node, Claude Code, ffmpeg, the animation libraries, the
  gateway and Claude's locked settings. Heavy (about 570 MB to download), changes rarely.
- **anim-studio** — the app : the page, its server, the animation runtime, the template. Light
  (0.9 MB), changes at every release.

Each has its own version number. The page shows « anim-studio 0.2.0 » ; core's number shows on
hover. Updating the app is a button in the page : 0.9 MB, no terminal. Updating core stays the
install command, and is rare.

## 2. How it fits

### What an update downloads today (measured)

`node tools/measure/update-download.mjs` reads the published images' manifests on ghcr.io
(compressed sizes : what `docker compose pull` transfers).

| Update (amd64 ; arm64 within 2 %) | App files changed | Downloaded |
|---|---|---|
| 0.1.1 → 0.1.2 | 2 | 568 MB of 658 |
| 0.1.2 → 0.1.3 | **0** | 568 MB of 658 |
| 0.1.3 → 0.1.4 (ffmpeg replaced) | 1 | 477 MB of 567 |

Only the Node base (90 MB) is ever reused. The cause is not the content : the release build starts
from nothing each time, and `npm ci` gives every file the date of the build, so each heavy layer
gets a new identity although its bytes are the same. `bash tools/measure/repro.sh` shows it on the
toolkit layer : 35 068 files, identical content in two builds, two different layer ids ; with every
file set to one fixed date and the layer copied with `COPY --link`, two builds from nothing give
**the same id**.

So today a text fix in the page costs 477 MB and a terminal. The gateway image costs nothing
(same layers at every release).

### The design : a frozen core, and a button

![What the update button does](update-flow.png)

1. **Core is built once per core version**, as its own image (`anim-studio-core:1.0.0`, and the
   gateway at the same number). A release that does not change core does not rebuild it.
2. **The released image is core plus the app** in one thin layer on top
   (`anim-studio:0.2.0`, `FROM` core by digest). A fresh install, or the install command re-run,
   gets a studio that works with no further download.
3. **From 0.2.0 on, the app also travels alone** : a signed archive of `server/ web/ runtime/
   template/` (0.9 MB) attached to the GitHub Release. The « Mettre à jour » button asks the
   gateway to fetch it, check its signature and write it into a volume. Claude's container mounts
   that volume read-only, restarts, and runs the newest app it finds — the one in its image or
   the one in the volume.

| Change | Today | With this design | Gesture |
|---|---|---|---|
| `web/` or `server/` edit | 477 MB | **0.9 MB** | 2 clicks, no terminal |
| SDK / Claude Code bump | 477 MB | 227 MB (estimated : that layer alone) | install command |
| toolkit change | 477 MB | 122 MB (estimated) | install command |
| new `node:26-slim` base | 567 MB | about 130 MB (estimated : base + apt) | install command |
| 0.1.4 → 0.2.0 | — | about 480 MB, once | install command, as today |

« Estimated » : the layer sizes are measured, and the mechanism (independent layers that keep
their id) is measured on the toolkit layer only.

### Who can replace the code the browser runs

The page's code (`web/`) and the server that holds the token (`server/`) become replaceable by
the update path. What that path accepts, and from whom :

| Who | Can replace the app ? | Why |
|---|---|---|
| The holder of the release signing key | yes | the gateway installs only an archive signed by it |
| Whoever runs the install command on the PC | yes | as in 0.1 : a new image |
| Claude, its tools, its commands | **no** | the volume is read-only in its container ; the gateway is out of its reach |
| A web page open in the same browser | **no** | the request carries no content, and the gateway checks its origin |
| Someone on the network path | **no** | signature checked before anything is written |

`bash tools/measure/ro-volume.sh` runs the 0.1.4 image with compose's options and tries to write
into a read-only volume — as the server, then from new user and mount namespaces with every
capability (write, remount read-write, bind elsewhere and remount) : all refused, the file
unchanged ; the control (mounting a tmpfs in that namespace) succeeds.

Compared with 0.1 : the same party as today decides what code runs (whoever publishes the
release), but a published update now reaches a user at their next click instead of their next
install command. Nobody inside the containers gains anything.

The update request needs no secret : the caller chooses nothing. The gateway takes the archive
from one fixed address, refuses a version older than the running one, and refuses an app that
asks for a core it does not have (the page then shows the install command).

### The two numbers

- **App** : `version` in `package.json`, as today. Tag `vX.Y.Z`.
- **Core** : `core/VERSION`, one line, starting at `1.0.0`. Major : an app written for the
  previous core may not run (Node major, SDK break, a tool removed). Minor : something added
  (SDK bump, a library). Patch : a rebuild (base image, security fixes).
- The app says which core it needs (`"core": "^1.0.0"` in `package.json`).
- The gateway carries core's number : it is part of core. The page's « two containers from
  different releases » note becomes « engine and gateway at different core versions ».

### The toolkit and packs

The toolkit stays in core for 0.2.0, as its own independent layer : changing it re-downloads
122 MB, not the rest. Optional packs fit the same shape as the app volume : a second volume, with
its own list of what is installed. The difference : Claude installs packs itself, so that volume
is writable from its container — which is safe because animations run on the preview's origin
(another port), not the page's.

### The tree

One folder is added, `core/` (the version, the launcher, the update key). `server/ web/ runtime/
template/ gateway/` stay where they are : moving them changes every path in the tests and docs and
buys nothing the split needs.

## 3. Technical

### Files

| Path | Role |
|---|---|
| `core/VERSION` | core's semver |
| `core/launch.mjs` | the container's command : picks the newest valid app (image or volume), runs its `server/server.mjs`, exits when the volume's pointer changes ; falls back to the previous app when a new one dies at start |
| `core/update.pub` | Ed25519 public key, baked in both images |
| `gateway/update.mjs` | `GET /_gateway/update` (what is available), `POST /_gateway/update` (fetch, verify, write) |
| `Dockerfile` | stages `deps`, `ffmpeg`, `toolkit` copied with `COPY --link` and fixed dates → target `core` ; then `FROM ${CORE} AS app` with the four app folders |
| `compose.release.yaml` | volume `app-code` : read-write in the gateway, read-only in app ; gateway image at core's number |

### The volume

```
app-code/
  current            the version to run, one line
  0.2.1/             server/ web/ runtime/ template/ package.json
  0.2.0/             the previous one, kept for the fallback
```

Mounted at `/opt/anim-studio/apps` in the app container, so `import 'ws'` from
`apps/0.2.1/server/` resolves to core's `/opt/anim-studio/node_modules` by Node's own lookup.
`server/terminal.mjs` reads xterm from `ROOT/node_modules` : it needs core's root instead.
`template/toolkit/package.json` describes what core installed : the launcher refuses an app whose
copy differs from core's.

### The release

- Signed manifest `app.json` (`version`, `core`, `size`, `sha256`) + `app.json.sig`, and the
  archive, as assets of the GitHub Release. The gateway reads
  `releases/latest/download/app.json` : a release counts once it is published, not while a draft.
- `image.yml` on tag `vX.Y.Z` : builds core only when `anim-studio-core:<core/VERSION>` is not
  in the registry yet ; builds the app image on it ; checks every core layer is unchanged in the
  result ; builds, signs and attaches the archive to a draft Release.
- A test fails when a core input (Dockerfile's core stages, the dependencies, the toolkit's
  manifest, `gateway/`, `seccomp.json`) changed and `core/VERSION` did not.
- The gateway fetches from github.com itself : nothing is added to the allowlist Claude's
  container goes through.

### Options weighed

| | MB per app update | Terminal | Why not alone |
|---|---|---|---|
| Reproducible layers, one image | about 1 | yes | holds only while every build stays reproducible ; one miss costs every user 477 MB, silently |
| Two images, app `FROM` core | about 1 | yes | no button : a container cannot pull an image |
| App archive only, image without app | 0.9 | no | a fresh install needs a second download before it works ; nothing to fall back on |
| **Frozen core + app in the image + archive** | 0.9 | no | — |

### Not measured

- The layer ids of a full core built the new way (only the toolkit layer was built).
- amd64 builds (the measures on images ran on arm64 ; the registry numbers cover both).
- The restart time of the app container after an update.

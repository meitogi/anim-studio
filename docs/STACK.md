# anim-studio — stack

anim-studio runs Claude Code in a container and drives it from a local web
page, to make 2D/3D animations and export them as video. Everything runs on
the person's machine under Docker : two containers, two folders next to the
compose file, and a browser tab.

This page lists each piece, the version the repository pins, why it was
chosen and what it gives. Versions are read from [`package.json`](../package.json),
[`package-lock.json`](../package-lock.json), the [`Dockerfile`](../Dockerfile),
[`gateway/Dockerfile`](../gateway/Dockerfile) and
[`template/toolkit/package.json`](../template/toolkit/package.json) ; update
this page when they change.

The `.excalidraw` sources of the three pictures are next to them in
[`diagrams/`](diagrams/) ; open one in excalidraw.com to edit it.

## The two containers

![The two containers, their networks, the browser's three origins and the two bind folders](diagrams/architecture.png)

- **gateway** is the only container on both networks. It publishes the three
  ports on `127.0.0.1` (24300-24302 on the host by default, 26300-26302
  inside, the numbers used below) : `26300` (the studio page) and `26301` (the preview
  origin) are reverse-proxied to the `app` container (HTTP and WebSocket) ;
  `26302` (the « Sites autorisés » network page) is served by the gateway
  itself. On the internal network only, it listens on `3128` : a CONNECT proxy
  that forwards port 443 to the hosts of
  [`gateway/allowlist.txt`](../gateway/allowlist.txt) plus the hosts added on
  the network page (kept in the `gateway-data` volume), and refuses private
  addresses.
- **app** holds the page's server, the Agent SDK, Claude Code and the Vite
  preview (a process of its own, sandboxed : it runs what Claude writes in
  `/work`, and the server holds the token). It is on the `internal: true` network only : its one way out is
  the gateway's proxy (`HTTPS_PROXY=http://gateway:3128`). It runs as uid
  1000 with no capabilities, `no-new-privileges`, a read-only root and a
  2 GB tmpfs on `/tmp`.
- **Folders** : `work/` is bind-mounted at `/work` (the person's animations,
  exports, pages, projects… and Claude's working directory) ; `claude/` at
  `/home/node/.claude` (Claude's home : history, memory, the person's own
  `CLAUDE.md`, settings).
- **Three origins** in the browser : the page (`26300`), the preview
  (`26301`, where Claude's JavaScript runs, in an iframe of the page, so it
  cannot call the page's `/api`), and the network page (`26302`, which the
  app container cannot reach).

## The token

![The token's path, from the page to the claude process](diagrams/token-path.png)

The Claude Code token (`claude setup-token`) is pasted in the page, sent once
with `POST /api/token` (Origin and Host checked by
[`server/origin.mjs`](../server/origin.mjs)) and kept by
[`server/token.mjs`](../server/token.mjs) in the server's memory only : never
written to disk, never in the server's own environment, never logged. It is
re-pasted after a restart.
[`server/chat.mjs`](../server/chat.mjs) (`childEnv`) puts it in the env of the
`claude` process only, as `CLAUDE_CODE_OAUTH_TOKEN`, together with
`CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1` ; the Terminal tab
([`server/terminal.mjs`](../server/terminal.mjs)) does the same. With the
scrub on, Claude Code runs every command it is given in a bubblewrap sandbox
(own user and PID namespaces, fresh `/proc`), so those commands do not see the
token.

## From a chat message to a video

![A chat turn to an animation on screen and an export](diagrams/chat-to-export.png)

The page sends the message over the `/ws` WebSocket ; the server feeds it to
the Agent SDK's `query()` ; Claude (through the gateway to
`api.anthropic.com`) writes the animation in `/work/animations/<name>/` ; the
Vite preview server on `26301` serves it to an iframe of the page. To export,
the page's queue loads the animation in a hidden preview frame, asks each
frame with `postMessage` (`anim:seek` → an `ImageBitmap`), encodes with
WebCodecs and muxes with mediabunny — all in the browser. « Exporter » then
streams the file with `POST /api/exports/<file>` to
[`server/gallery.mjs`](../server/gallery.mjs), which writes
`/work/exports/<file>` (a `.part` file renamed when complete) ; « Exporter et
télécharger » downloads it from the browser instead and writes nothing in
`/work`.

## Pieces

### Docker and Docker Compose

- **Version** : not pinned. [`install.ps1`](../install.ps1) asks for Docker
  Desktop installed and running ; [`compose.yaml`](../compose.yaml) (dev
  build) and [`compose.release.yaml`](../compose.release.yaml) (images from
  `ghcr.io`) describe the same two services.
- **Why** : the person runs Windows or macOS ; Docker Desktop is the one
  install that gives a Linux kernel, private networks and per-container
  limits on both.
- **Gain** : the isolation (internal network, no capabilities, read-only
  root, seccomp profile) is declared in one file and is the same on every
  machine. One `docker compose up -d` starts everything ; a release is two
  images pulled from `ghcr.io/meitogi/` (built for amd64 and arm64 by
  [`.github/workflows/`](../.github/workflows/)).

### Base image and Node.js

- **Version** : `node:26-slim` for both images (tag, no digest) ;
  `package.json` declares `"engines": { "node": ">=24" }`.
- **Why** : the server, the gateway and the toolkit are all JavaScript ; the
  slim Debian image is the smallest official one that still has `apt` for
  bubblewrap. The app image adds `bubblewrap`, `ca-certificates`, `curl`,
  `git`, `procps`, `socat`, `fontconfig` and the DejaVu fonts from Debian
  (not pinned) ; ffmpeg itself is a pinned build (see below).
- **Gain** : one runtime for every part, and Node's built-in proxy support
  (`NODE_USE_ENV_PROXY=1`) so the server's own `fetch` (token checks) goes
  through the gateway like the rest. `node-pty` is compiled in a separate
  build stage, so the final image carries no compiler.

### Claude Agent SDK

- **Version** : `@anthropic-ai/claude-agent-sdk` `0.3.337` (package.json and
  lock).
- **Why** : it runs Claude Code as a child process and streams its events to
  the server : partial messages, tool calls, `canUseTool` for
  AskUserQuestion and plan approval, `interrupt()` for Stop, `resume` for a
  past session.
- **Gain** : the page gets the full Claude Code agent (tools, skills, memory,
  sessions in `~/.claude/projects/`) without reimplementing it ; the token
  goes only into that child's `env`.

### Claude Code CLI

- **Version** : the native binary the SDK ships as its platform package
  (`@anthropic-ai/claude-agent-sdk-linux-x64` / `-linux-arm64`, `0.3.337` in
  the lock), linked as `claude` on the `PATH`. The Dockerfile's comment names
  it Claude Code `2.1.337` ; the lockfile does not record the CLI version
  itself.
- **Why** : the one the SDK was built against, so the chat and the Terminal
  tab run the same `claude`. `DISABLE_AUTOUPDATER=1` keeps it at that version.
- **Gain** : no separate install, and policy settings in
  `/etc/claude-code/managed-settings.json` (exact-path `Edit` denies on
  settings, agents, MCP files and Claude's home except `memory/`, managed
  hooks only) that hold whatever the permission mode.

### bubblewrap sandbox and seccomp profile

- **Version** : `bubblewrap` from Debian (not pinned) ;
  [`seccomp.json`](../seccomp.json) is Docker's default profile from moby
  `v27.5.1` plus two rules — see [SECCOMP.md](SECCOMP.md).
- **Why** : with `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1` Claude Code runs each
  command in a bubblewrap sandbox. Under Docker's default profile a container
  without `CAP_SYS_ADMIN` cannot create the namespaces bubblewrap needs ; the
  added rules allow `clone` / `unshare` with user, PID and mount namespaces
  only, and `mount`, `umount2`, `pivot_root`. `systempaths=unconfined` lets
  the kernel mount a fresh `/proc` there.
- **Gain** : the token in the `claude` process's environment is not visible
  to the commands it runs (`env`, `/proc/*/environ`), while the container
  keeps no capabilities and a profile close to Docker's default instead of
  `seccomp=unconfined`. `init: true` reaps the sandbox's leftover processes.

### Gateway

- **Version** : `node:26-slim` and [`gateway/gateway.mjs`](../gateway/gateway.mjs)
  with zero npm dependencies ; the network page is
  [`gateway/network.html`](../gateway/network.html), `network.js`,
  `network.css`.
- **Why** : the security boundary is one small file using only Node's
  `http`, `net` and `dns`, with nothing third-party in it. The proxy sees
  host names only (TLS is not intercepted), so a host is allowed whole or not
  at all, and each line of the allowlist says why it is there.
- **Gain** : the app container has no route out except the allowlist ;
  refused hosts are listed on the network page with « Allow » (this session
  or always) ; the network page lives on its own port, bound where the app
  container cannot reach it, so Claude cannot add hosts for itself.

### Vite

- **Version** : `vite` `8.4.1` (app package.json, and the same in the
  toolkit).
- **Why** : [`server/gallery.mjs`](../server/gallery.mjs) runs it in
  middleware mode on `26301`, in the preview's own process
  ([`server/preview.mjs`](../server/preview.mjs)), to serve `/work` (the only writes on that
  origin are the pages' file API, each page inside its own
  `/work/pages/<name>/`), resolving bare
  imports up the folder tree (an animation's own `node_modules`, then the
  toolkit in `/node_modules`) and reloading when Claude edits a file.
  Claude also checks that an animation builds with `npx vite build` and
  [`runtime/vite.config.mjs`](../runtime/vite.config.mjs).
- **Gain** : an animation is plain ES modules with `import { gsap } from
  'gsap'`, no bundling step and no copy of the libraries in `/work`.

### mediabunny

- **Version** : `mediabunny` `1.66.5`.
- **Why** : the export encodes in the browser with WebCodecs (H.264 for MP4,
  VP9 with alpha for WebM) ; mediabunny muxes the encoded frames into the
  file. Its browser build and worker are served by the server under
  `/vendor/` (no CDN).
- **Gain** : nothing is encoded on the server, transparent WebM works, and
  the result is a normal file to download or to save in `/work/exports/`.

### xterm.js and node-pty

- **Version** : `@xterm/xterm` `6.0.0`, `@xterm/addon-fit` `0.11.0`,
  `node-pty` `1.1.0` (the only package allowed to run install scripts,
  `allowScripts`).
- **Why** : the Terminal tab runs the interactive `claude` (or
  `--resume <id>`) in a pseudo-terminal, shown in the page over
  `/ws/terminal`. Only `claude` is spawned, never a plain shell, since the
  process holds the token.
- **Gain** : the person gets Claude Code's own terminal UI in the page, for
  anything the chat does not cover ; xterm is served from the app's
  `node_modules`, no CDN.

### ws

- **Version** : `ws` `8.23.1`.
- **Why** : the WebSocket server for the chat (`/ws`) and the terminal
  (`/ws/terminal`), on the page's own HTTP server, with an Origin check at
  the upgrade and a 1 MB message limit.
- **Gain** : one connection carries the streamed reply, tool chips,
  questions and queued messages, shared by every open tab.

### jsdom (tests only)

- **Version** : `jsdom` `31.0.1` (devDependency).
- **Why** : the tests (`npm test`, Node's built-in `node --test`) load the
  page's modules, such as `web/preview.js` and the activity view, in a DOM
  without a browser.
- **Gain** : the page's logic is tested in the same run as the server and
  the gateway, with no browser to install.

### Runtimes

- **Version** : versioned by their first line — `anim-runtime 5`
  ([`runtime/anim-runtime.js`](../runtime/anim-runtime.js)), `pages-runtime 3`
  ([`runtime/pages-runtime.js`](../runtime/pages-runtime.js)). Written for
  anim-studio, no dependency.
- **Why** : `anim-runtime.js` is the bridge between an animation and the
  page : `register({ params, build, duration, fps, … })`, and the
  `postMessage` protocol (`anim:info`, `anim:seek` → `anim:frame` with an
  `ImageBitmap`, `anim:play`, `anim:pause`) used by the preview and the
  export. `pages-runtime.js` gives a page (`/work/pages/<name>/`) file access
  in its own folder and the studio's features through the page bridge.
- **Gain** : any animation that registers a seekable timeline can be
  previewed with live settings and exported frame by frame. Both files are
  served from the image at `/anim-runtime.js` and `/pages-runtime.js`, not
  kept in `/work`.

### Animation toolkit

Installed once in the image under `/node_modules` (an ancestor of every
`/work` folder, so bare imports resolve with nothing in `/work`), from
[`template/toolkit/package.json`](../template/toolkit/package.json) and its
lockfile. It gives Claude a known set of libraries without network access
for the common cases ; `registry.npmjs.org` stays allowed for anything else.

| Use | Packages (version) |
|---|---|
| Timelines and easing | `gsap` 3.15.1, `bezier-easing` 3.2.0 |
| 3D | `three` 0.187.0, `postprocessing` 6.39.6, `troika-three-text` 0.54.0 |
| 2D WebGL | `pixi.js` 8.23.0, `pixi-filters` 6.1.5 |
| Physics | `matter-js` 0.20.0, `cannon-es` 0.20.0 |
| Data and maps | `d3` 7.9.2, `topojson-client` 3.1.0, `world-atlas` 2.0.2, `papaparse` 5.7.1 |
| Colour, noise, transitions | `culori` 4.0.2, `simplex-noise` 4.0.3, `gl-transitions` 3.7.0 |
| Text and vector | `opentype.js` 2.0.0, `lottie-web` 5.13.0 |
| Icons | `lucide-static` 1.88.0, `@tabler/icons` 3.55.0, `simple-icons` 16.40.0 |
| Fonts (`@fontsource`) | `inter`, `montserrat`, `poppins`, `bebas-neue`, `oswald`, `playfair-display`, `roboto-mono`, `permanent-marker`, `noto-sans` 5.3.1 ; `noto-color-emoji` 5.3.4 |
| Build / preview | `vite` 8.4.1 |

Why these libraries, what each costs, which ones the examples use, and the alternatives :
[LIBRARIES.md](LIBRARIES.md).

### ffmpeg

- **Version** : 9.1 (release branch, `n9.1-7-gb19b76de55`), GPL build with
  shared libraries from [BtbN/FFmpeg-Builds](https://github.com/BtbN/FFmpeg-Builds)
  — the month-end autobuild of 2026-11-30, one file per architecture (amd64,
  arm64), each pinned by its sha256 in the Dockerfile. `ffmpeg` and `ffprobe`
  in `/usr/local/bin`, their `libav*` in `/usr/local/lib`.
- **Why not Debian's package** : it pulls LLVM, Mesa, speech synthesis and
  more along (about 400 MB) ; this build is about 160 MB and has every
  encoder, decoder and filter the recipes use (libx264, AAC, libvpx-vp9 with
  alpha, overlay, delogo, boxblur, colorkey, chromakey, concat). Debian's
  `fontconfig` and DejaVu fonts, which its package brought along, are still
  installed : `drawtext` and `subtitles` find a font without a `fontfile`.
- **Why** : Claude's recipes for « replace this in my video » on fixed
  regions and intervals : overlay, delogo / boxblur, inserting a segment,
  keying.
- **Gain** : video edits on the person's own files, inside the container.
  Moving-object removal or tracking is out of scope.

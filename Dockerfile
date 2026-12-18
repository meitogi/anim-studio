# anim-studio : two images from this file (docs/features/core-split/README.md).
#   target core — « anim-studio core », the engine : Node, Claude Code and the
#     Agent SDK, node-pty, ffmpeg, the animation toolkit, Claude's locked
#     settings and the launcher (core/). Its version is core/VERSION ; it is
#     built once per core version. Every heavy layer is made in its own stage,
#     each file set to one fixed date, and copied with --link : rebuilt from
#     nothing, it gives the same layers (`SOURCE_DATE_EPOCH` alone did not),
#     all but the system packages' (apt, 40 MB), which date their files.
#   target app (the default) — core plus the app (server, web, template,
#     runtime, package.json) in one thin layer. CI passes CORE=<the published
#     core>@sha256:… ; without it, the core stage below.
# Runs as uid 1000 on an internal-only network ; its one way out is the
# gateway's CONNECT proxy.

ARG CORE=core
# The one date every copied file carries (2026-11-23).
ARG FIXED_TIME=1795392000

# Terminal tab : node-pty is a native module, compiled in this stage only, so
# the final image carries no compiler. Optional deps (the SDK's platform
# binaries) are not needed to build it.
FROM node:26-slim AS pty-build
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 make g++ \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --omit=optional \
 && node -e "require('node-pty').spawn('/bin/true', [], {})"

# ffmpeg / ffprobe : BtbN's FFmpeg-Builds, release line 9.1, GPL, shared
# libraries (ffmpeg and ffprobe share libav* instead of each carrying them) —
# Debian's package drags LLVM, Mesa and speech synthesis along (~400 MB, this
# is ~160 MB). The month-end autobuilds are the ones kept on GitHub ; each
# file is pinned by its sha256. Binaries go to /usr/local/bin, libraries to
# /usr/local/lib (their RPATH is $ORIGIN/../lib) ; ffplay and the headers stay
# out.
FROM node:26-slim AS ffmpeg
ARG TARGETARCH
ARG FIXED_TIME
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl xz-utils \
 && rm -rf /var/lib/apt/lists/*
RUN set -e; \
    base=https://github.com/BtbN/FFmpeg-Builds/releases/download/autobuild-2026-11-30-12-45; \
    case "${TARGETARCH:-$(dpkg --print-architecture)}" in \
      amd64) f=ffmpeg-n9.1-7-gb19b76de55-linux64-gpl-shared-9.1 sum=85073619134aceab23f39b27e60fc7fed27a59e15b40ad12555b172bf4b595a5 ;; \
      arm64) f=ffmpeg-n9.1-7-gb19b76de55-linuxarm64-gpl-shared-9.1 sum=f7eafbd3f87f37ebf07e4185c1e69132476eb9f9640d36873f999307ad0be32a ;; \
      *) echo "no ffmpeg build for this architecture" >&2; exit 1 ;; \
    esac; \
    curl -fsSL -o /tmp/ffmpeg.tar.xz "$base/$f.tar.xz"; \
    echo "$sum  /tmp/ffmpeg.tar.xz" | sha256sum -c -; \
    tar -xJf /tmp/ffmpeg.tar.xz -C /tmp; \
    mkdir -p /out/bin /out/lib /out/share/doc/ffmpeg; \
    cp "/tmp/$f/bin/ffmpeg" "/tmp/$f/bin/ffprobe" /out/bin/; \
    cp -P "/tmp/$f"/lib/*.so* /out/lib/; \
    cp "/tmp/$f/LICENSE.txt" /out/share/doc/ffmpeg/; \
    /out/bin/ffmpeg -hide_banner -version | head -1; \
    mkdir -p /layer/usr && mv /out /layer/usr/local; \
    find /layer -exec touch -h -d "@$FIXED_TIME" {} +

# Node dependencies (the Agent SDK with Claude Code's native binary as an
# optional dependency, xterm, mediabunny, node-pty, vite, ws). npm's hidden
# lockfile goes : it names the app's version, which is not core's business.
FROM node:26-slim AS deps
ARG FIXED_TIME
WORKDIR /opt/anim-studio
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts \
 && rm -rf node_modules/node-pty/prebuilds node_modules/.package-lock.json
# Terminal tab : node-pty's compiled addon, from the build stage. node-pty
# loads build/Release first ; its prebuilds/ (macOS and Windows only) are
# removed above. `claude` on the PATH : the SDK's binary for this platform.
COPY --from=pty-build /build/node_modules/node-pty/build/Release ./node_modules/node-pty/build/Release
RUN node -e "require('/opt/anim-studio/node_modules/node-pty')" \
 && mkdir -p /out/usr/local/bin \
 && for d in node_modules/@anthropic-ai/claude-agent-sdk-linux-*; do \
      case "$d" in *musl) ;; *) ln -s "/opt/anim-studio/$d/claude" /out/usr/local/bin/claude ;; esac; \
    done \
 && /out/usr/local/bin/claude --version \
 && mkdir -p /layer/opt/anim-studio && mv node_modules /layer/opt/anim-studio/ \
 && find /layer /out -exec touch -h -d "@$FIXED_TIME" {} +

# Animation toolkit (vite, gsap, three, pixi.js, fonts, icons…) : installed
# in /node_modules — an ancestor of every /work folder, so Node and Vite
# resolve bare imports from /work/animations/<name>/ there (after the
# animation's own node_modules), with nothing in /work. Its .bin is on the
# PATH (npx vite).
FROM node:26-slim AS toolkit
ARG FIXED_TIME
COPY template/toolkit/package.json template/toolkit/package-lock.json /toolkit/
RUN cd /toolkit && npm ci && mv node_modules /node_modules \
 && find /node_modules -exec touch -h -d "@$FIXED_TIME" {} +

# The small files : Claude Code's settings, the toolkit's manifest (the
# launcher refuses an app whose copy differs), core/ (VERSION, the launcher,
# the update key), `claude` on the PATH, and the folders the app user owns
# (/packs : the pack store's volume takes its owner from it).
FROM node:26-slim AS extras
ARG FIXED_TIME
# Claude Code settings for every session, at policy level (outside /work,
# read-only) : npm's cache and logs go to /tmp, since Claude's commands
# cannot write in ~ (read-only root) — `npm install` in an animation's
# folder works with them. /work/package.json stays read-only for those
# commands whatever the settings : the env scrub's sandbox forces it.
# Claude may write its skills (/work/.claude/skills/) with Write / Edit, but
# not what would run code outside its sandbox, where the token is readable :
# settings files (hooks, permissions), MCP servers (.mcp.json, .claude.json),
# agent definitions. Deny rules hold whatever the permission mode and before
# canUseTool ; hooks from anywhere but this file are ignored (a skill's own
# front-matter hooks included).
# Claude's home (/home/node/.claude, the install folder's claude/) : every
# name Claude Code 2.1.337 uses there (read in the CLI, and seen in a used
# home) is denied by its exact path — settings, history, skills, plugins,
# shell snapshots… and the person's own CLAUDE.md — except memory/, where
# auto-memory writes (autoMemoryDirectory). A name a later CLI adds is not
# covered until it is listed here. Commands cannot write anywhere in it :
# the sandbox closes the whole config dir.
COPY <<'EOF' /out/etc/claude-code/managed-settings.json
{
  "env": {
    "npm_config_cache": "/tmp/npm-cache",
    "npm_config_logs_dir": "/tmp/npm-logs",
    "npm_config_update_notifier": "false"
  },
  "allowManagedHooksOnly": true,
  "autoMemoryDirectory": "/home/node/.claude/memory",
  "permissions": {
    "deny": [
      "Edit(//work/.claude/settings*.json)",
      "Edit(//work/.claude/agents/**)",
      "Edit(//work/.mcp.json)",
      "Edit(//home/node/.claude/settings.json)",
      "Edit(//home/node/.claude/settings.local.json)",
      "Edit(//home/node/.claude/.claude.json)",
      "Edit(//home/node/.claude/.config.json)",
      "Edit(//home/node/.claude/.credentials.json)",
      "Edit(//home/node/.claude/CLAUDE.md)",
      "Edit(//home/node/.claude/keybindings.json)",
      "Edit(//home/node/.claude/remote-settings.json)",
      "Edit(//home/node/.claude/mcp-needs-auth-cache.json)",
      "Edit(//home/node/.claude/hfi-auth.json)",
      "Edit(//home/node/.claude/daemon.json)",
      "Edit(//home/node/.claude/loop.md)",
      "Edit(//home/node/.claude/history.jsonl)",
      "Edit(//home/node/.claude/policy-limits.json)",
      "Edit(//home/node/.claude/policy-limits.json.signature.json)",
      "Edit(//home/node/.claude/policy-limits.json.stamp.json)",
      "Edit(//home/node/.claude/remote-settings.json.synced-at)",
      "Edit(//home/node/.claude/daemon.status.json)",
      "Edit(//home/node/.claude/daemon.scheduled.status.json)",
      "Edit(//home/node/.claude/daemon.log)",
      "Edit(//home/node/.claude/.update.lock)",
      "Edit(//home/node/.claude/.last-update-result.json)",
      "Edit(//home/node/.claude/.deep-link-register-failed)",
      "Edit(//home/node/.claude/.last-cleanup)",
      "Edit(//home/node/.claude/agents/**)",
      "Edit(//home/node/.claude/agent-memory/**)",
      "Edit(//home/node/.claude/commands/**)",
      "Edit(//home/node/.claude/skills/**)",
      "Edit(//home/node/.claude/rules/**)",
      "Edit(//home/node/.claude/output-styles/**)",
      "Edit(//home/node/.claude/plugins/**)",
      "Edit(//home/node/.claude/cowork_plugins/**)",
      "Edit(//home/node/.claude/hooks/**)",
      "Edit(//home/node/.claude/workflows/**)",
      "Edit(//home/node/.claude/dev-mods/**)",
      "Edit(//home/node/.claude/themes/**)",
      "Edit(//home/node/.claude/projects/**)",
      "Edit(//home/node/.claude/shell-snapshots/**)",
      "Edit(//home/node/.claude/session-env/**)",
      "Edit(//home/node/.claude/file-history/**)",
      "Edit(//home/node/.claude/backups/**)",
      "Edit(//home/node/.claude/ide/**)",
      "Edit(//home/node/.claude/local/**)",
      "Edit(//home/node/.claude/chrome/**)",
      "Edit(//home/node/.claude/cache/**)",
      "Edit(//home/node/.claude/state/**)",
      "Edit(//home/node/.claude/daemon/**)",
      "Edit(//home/node/.claude/statsig/**)",
      "Edit(//home/node/.claude/todos/**)",
      "Edit(//home/node/.claude/plans/**)",
      "Edit(//home/node/.claude/tasks/**)",
      "Edit(//home/node/.claude/teams/**)",
      "Edit(//home/node/.claude/jobs/**)",
      "Edit(//home/node/.claude/sessions/**)",
      "Edit(//home/node/.claude/remote-control/**)",
      "Edit(//home/node/.claude/ccr/**)",
      "Edit(//home/node/.claude/debug/**)",
      "Edit(//home/node/.claude/telemetry/**)",
      "Edit(//home/node/.claude/.cc-writes/**)",
      "Edit(//home/node/.claude/bridge-spawn/**)",
      "Edit(//home/node/.claude/child-logs/**)",
      "Edit(//home/node/.claude/rm-guard/**)",
      "Edit(//home/node/.claude/ssh/**)",
      "Edit(//home/node/.claude/seed-admin/**)",
      "Edit(//home/node/.claude/usage-data/**)",
      "Edit(//home/node/.claude/startup-perf/**)",
      "Edit(//home/node/.claude/mcp-discovery-cache/**)",
      "Edit(//home/node/.claude/feedback/**)",
      "Edit(//home/node/.claude/feedback-bundles/**)",
      "Edit(//home/node/.claude/dump-prompts/**)",
      "Edit(//home/node/.claude/uploads/**)",
      "Edit(//home/node/.claude/traces/**)",
      "Edit(//home/node/.claude/shares/**)"
    ]
  }
}
EOF

COPY template/toolkit/package.json template/toolkit/package-lock.json /out/opt/anim-studio/toolkit/
COPY core /out/opt/anim-studio/core
COPY --from=deps /out/ /out/
RUN mkdir -p /out/home/node/.claude /out/work /out/opt/anim-studio/apps /out/packs \
 && chown 1000:1000 /out/home/node /out/home/node/.claude /out/work /out/opt/anim-studio/apps /out/packs \
 && find /out -exec touch -h -d "@$FIXED_TIME" {} +

FROM node:26-slim AS core
# fontconfig and the DejaVu fonts : ffmpeg's drawtext / subtitles without a
# fontfile, and fc-list.
RUN apt-get update \
 && apt-get install -y --no-install-recommends bubblewrap ca-certificates curl git procps socat \
      fontconfig fonts-dejavu-core fonts-dejavu-mono \
 && rm -rf /var/lib/apt/lists/*
# Copied to / : a layer copied elsewhere carries the parent folders with the
# build's date, which gave each build a new layer.
COPY --link --from=deps /layer/ /
COPY --link --from=ffmpeg /layer/ /
COPY --link --from=toolkit /node_modules /node_modules
COPY --link --from=extras /out/ /
USER node

ENV NODE_ENV=production \
    HOME=/home/node \
    CLAUDE_CONFIG_DIR=/home/node/.claude \
    HTTPS_PROXY=http://gateway:3128 \
    HTTP_PROXY=http://gateway:3128 \
    https_proxy=http://gateway:3128 \
    http_proxy=http://gateway:3128 \
    NO_PROXY=localhost,127.0.0.1 \
    no_proxy=localhost,127.0.0.1 \
    NODE_USE_ENV_PROXY=1 \
    PATH=$PATH:/node_modules/.bin \
    DISABLE_AUTOUPDATER=1 \
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1

WORKDIR /work
EXPOSE 26300 26301
# The launcher runs the newest valid app : this image's, or one the update
# button wrote into the app-code volume (/opt/anim-studio/apps, read-only here).
CMD ["node", "/opt/anim-studio/core/launch.mjs"]

# The app : one thin layer over core, the same files with the same dates.
FROM node:26-slim AS app-files
ARG FIXED_TIME
COPY package.json /out/package.json
COPY server /out/server
COPY web /out/web
COPY template /out/template
COPY runtime /out/runtime
RUN find /out -exec touch -h -d "@$FIXED_TIME" {} +

FROM ${CORE} AS app
COPY --link --from=app-files /out/ /opt/anim-studio/

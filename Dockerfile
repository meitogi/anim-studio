# anim-studio app : the page's server, the Agent SDK and Claude Code.
# Runs as uid 1000 on an internal-only network ; its one way out is the
# gateway's CONNECT proxy.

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

FROM node:26-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends bubblewrap ca-certificates curl git procps socat \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /opt/anim-studio
COPY package.json package-lock.json ./
# The SDK ships Claude Code's native binary for this platform as an optional
# dependency ; it is also exposed as `claude` on the PATH.
RUN npm ci --omit=dev --ignore-scripts \
 && npm cache clean --force \
 && for d in node_modules/@anthropic-ai/claude-agent-sdk-linux-*; do \
      case "$d" in *musl) ;; *) ln -s "/opt/anim-studio/$d/claude" /usr/local/bin/claude ;; esac; \
    done \
 && claude --version

# Terminal tab : node-pty's compiled addon, from the build stage.
COPY --from=pty-build /build/node_modules/node-pty/build/Release ./node_modules/node-pty/build/Release
RUN node -e "require('/opt/anim-studio/node_modules/node-pty')"

# ffmpeg / ffprobe : Claude's « replace this in my video » recipes (fixed
# regions and intervals : overlay, delogo/boxblur, insert a segment, keying).
RUN apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg \
 && rm -rf /var/lib/apt/lists/* \
 && ffmpeg -hide_banner -version | head -1

# Animation toolkit (vite, gsap, three, pixi.js, fonts, icons…) : installed
# once here, in /node_modules — an ancestor of every /work folder, so Node and
# Vite resolve bare imports from /work/animations/<name>/ there (after the
# animation's own node_modules), with nothing in /work. Its .bin is on the
# PATH (npx vite).
COPY template/toolkit/package.json template/toolkit/package-lock.json ./toolkit/
RUN cd toolkit && npm ci && npm cache clean --force && mv node_modules /node_modules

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
COPY <<'EOF' /etc/claude-code/managed-settings.json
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

COPY server ./server
COPY web ./web
COPY template ./template
COPY runtime ./runtime

RUN mkdir -p /home/node/.claude /work && chown node:node /home/node/.claude /work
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
CMD ["node", "/opt/anim-studio/server/server.mjs"]

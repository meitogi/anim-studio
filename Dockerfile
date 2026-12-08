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
# once here, copied into /work/node_modules by the server at boot.
COPY template/toolkit/package.json template/toolkit/package-lock.json ./toolkit/
RUN cd toolkit && npm ci && npm cache clean --force

# Claude Code settings for every session, at policy level (outside /work,
# read-only) : npm's cache and logs go to /tmp, since Claude's commands
# cannot write in ~ (read-only root) — `npm install` in an animation's
# folder works with them. /work/package.json stays read-only for those
# commands whatever the settings : the env scrub's sandbox forces it.
# Claude may write its skills (/work/.claude/skills/) with Write / Edit, but
# not what would run code outside its sandbox, where the token is readable :
# settings files (hooks, permissions), MCP servers (.mcp.json, ~/.claude),
# agent definitions. Deny rules hold whatever the permission mode and before
# canUseTool ; hooks from anywhere but this file are ignored (a skill's own
# front-matter hooks included).
COPY <<'EOF' /etc/claude-code/managed-settings.json
{
  "env": {
    "npm_config_cache": "/tmp/npm-cache",
    "npm_config_logs_dir": "/tmp/npm-logs",
    "npm_config_update_notifier": "false"
  },
  "allowManagedHooksOnly": true,
  "permissions": {
    "deny": [
      "Edit(//work/.claude/settings*.json)",
      "Edit(//work/.claude/agents/**)",
      "Edit(//work/.mcp.json)",
      "Edit(//home/node/.claude/**)"
    ]
  }
}
EOF

COPY server ./server
COPY web ./web
COPY template ./template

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
    DISABLE_AUTOUPDATER=1 \
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1

WORKDIR /work
EXPOSE 26300 26301
CMD ["node", "/opt/anim-studio/server/server.mjs"]

# anim-studio app : the page's server, the Agent SDK and Claude Code.
# Runs as uid 1000 on an internal-only network ; its one way out is the
# gateway's CONNECT proxy.
FROM node:26-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends bubblewrap ca-certificates curl git procps socat \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /opt/anim-studio
COPY package.json package-lock.json ./
# The SDK ships Claude Code's native binary for this platform as an optional
# dependency ; it is also exposed as `claude` on the PATH.
RUN npm ci --omit=dev \
 && npm cache clean --force \
 && for d in node_modules/@anthropic-ai/claude-agent-sdk-linux-*; do \
      case "$d" in *musl) ;; *) ln -s "/opt/anim-studio/$d/claude" /usr/local/bin/claude ;; esac; \
    done \
 && claude --version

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

# anim-studio gateway : reverse proxy, egress allowlist, Network page, and
# the app update (update.mjs). Part of anim-studio core : published at core's
# version. Zero npm dependencies — node itself is the whole runtime.
FROM node:26-slim
WORKDIR /opt/gateway
COPY gateway.mjs update.mjs allowlist.txt network.html network.js network.css ./
# core/ from compose's `repo` build context, at /opt/core as in the repo
# (one level up) : VERSION, the release key (update.pub) and the archive
# reader the update uses.
# One COPY : a wildcard that matches nothing fails alone, so the optional key rides with the rest.
COPY --from=repo core/VERSION core/semver.mjs core/tar.mjs core/update.pu[b] /opt/core/
# /app-code : the app-code volume, owned by the gateway's user.
RUN mkdir -p /data /app-code && chown node:node /data /app-code
USER node
ENV GATEWAY_DATA=/data
EXPOSE 26300 26301 26302 3128
CMD ["node", "gateway.mjs"]

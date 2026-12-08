# anim-studio gateway : reverse proxy, egress allowlist, Network page.
# Zero npm dependencies — node itself is the whole runtime.
FROM node:26-slim
WORKDIR /opt/gateway
COPY gateway.mjs allowlist.txt network.html network.js network.css ./
# Release version : the repo's package.json, from compose's `repo` build
# context ; gateway.mjs reads it one level up and answers /_gateway/version.
COPY --from=repo package.json /opt/package.json
RUN mkdir -p /data && chown node:node /data
USER node
ENV GATEWAY_DATA=/data
EXPOSE 26300 26301 26302 3128
CMD ["node", "gateway.mjs"]

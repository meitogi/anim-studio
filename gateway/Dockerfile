# anim-studio gateway : reverse proxy, egress allowlist, Network page.
# Zero npm dependencies — node itself is the whole runtime.
FROM node:26-slim
WORKDIR /opt/gateway
COPY gateway.mjs allowlist.txt network.html network.js network.css ./
RUN mkdir -p /data && chown node:node /data
USER node
ENV GATEWAY_DATA=/data
EXPOSE 26300 26301 26302 3128
CMD ["node", "gateway.mjs"]

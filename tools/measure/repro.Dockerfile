# Measurement only (tools/measure/repro.sh) : is a heavy layer the same bytes when rebuilt from
# nothing ? The toolkit is installed in its own stage and copied with --link, so its layer does not
# depend on the layers under it. FIXED_TIME=<epoch seconds> gives every file that one date.
FROM node:26-slim AS toolkit
ARG FIXED_TIME=
COPY template/toolkit/package.json template/toolkit/package-lock.json /toolkit/
RUN cd /toolkit && npm ci && npm cache clean --force && mv node_modules /node_modules \
 && if [ -n "$FIXED_TIME" ]; then find /node_modules -exec touch -h -d "@$FIXED_TIME" {} +; fi

FROM node:26-slim
COPY --link --from=toolkit /node_modules /node_modules

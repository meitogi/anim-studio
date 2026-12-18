#!/usr/bin/env bash
# Builds anim-studio core twice from nothing (target core, --no-cache) with a
# throwaway BuildKit builder of the same kind as CI's (docker-container),
# pushes both to a throwaway local registry and prints their layer digests :
# the same list twice means a core rebuild gives users nothing to download.
# Then builds the app on the first core by digest, twice — the tree as it is,
# and with a changed app file — and checks with scripts/core-layers.mjs that
# both app images keep core's layers.
#   bash tools/measure/core-repro.sh            (from the app root ; one platform, this machine's)
#   KEEP=1 bash tools/measure/core-repro.sh     keeps the registry (port 26319) and the builder
# Everything it creates is named lane-core-repro* and removed at the end (unless KEEP=1).
set -eu
port=${REGISTRY_PORT:-26319}
reg="localhost:$port"
name=lane-core-repro
work="$(mktemp -d)"
cleanup() {
	if [ -z "${KEEP:-}" ]; then
		echo '[cleanup] removing the builder, the registry and its volume…'
		docker buildx rm "$name" > /dev/null 2>&1 || true
		docker rm -f "$name-registry" > /dev/null 2>&1 || true
		docker volume rm "$name-registry" > /dev/null 2>&1 || true
	fi
	rm -rf "$work"
}
trap cleanup EXIT

echo "[1/7] registry on $reg and a docker-container builder…"
docker run -d --name "$name-registry" -p "127.0.0.1:$port:5000" -v "$name-registry:/var/lib/registry" registry:2 > /dev/null
printf '[registry."%s"]\n  http = true\n  insecure = true\n' "$reg" > "$work/buildkitd.toml"
# A fresh builder for each build from nothing, removed after it : no cache crosses, and the
# disk holds one build's state at a time.
builder() {
	docker buildx rm "$name" > /dev/null 2>&1 || true
	docker buildx create --name "$name" --driver docker-container --driver-opt network=host --buildkitd-config "$work/buildkitd.toml" > /dev/null
	docker buildx inspect --bootstrap "$name" > /dev/null
}

# The registry listens on the docker host : read it from there (a curl container), or from here.
raw() { docker run --rm --network host curlimages/curl:8.11.1 -s -H 'Accept: application/vnd.oci.image.manifest.v1+json, application/vnd.oci.image.index.v1+json' "http://$reg/v2/${1%%:*}/manifests/${1##*:}"; }
layers() { raw "${1#$reg/}" | node -e "const m=JSON.parse(require('fs').readFileSync(0,'utf8'));for(const l of m.layers)console.log(l.digest, (l.size/1e6).toFixed(1)+' MB')"; }
digest() { r="${1#$reg/}"; docker run --rm --network host curlimages/curl:8.11.1 -sI -H 'Accept: application/vnd.oci.image.manifest.v1+json, application/vnd.oci.image.index.v1+json' "http://$reg/v2/${r%%:*}/manifests/${r##*:}" | tr -d '\r' | awk -F': ' 'tolower($1) == "docker-content-digest" { print $2 }'; }

for n in 1 2; do
	echo "[$((n + 1))/7] core build $n/2 from nothing (several minutes : npm ci, ffmpeg, the toolkit)…"
	start=$(date +%s)
	builder
	docker buildx build --builder "$name" --no-cache --target core --provenance=false --sbom=false \
		-t "$reg/anim-studio-core:repro$n" --push . > "$work/core$n.log" 2>&1 || { tail -30 "$work/core$n.log"; exit 1; }
	echo "      done in $(($(date +%s) - start)) s"
	layers "$reg/anim-studio-core:repro$n" > "$work/layers$n.txt"
done
echo '[4/7] core layers, build 1 | build 2 :'
paste -d ' ' "$work/layers1.txt" "$work/layers2.txt" | awk '{ s = ($1 == $4) ? "same" : "DIFFERENT"; print "  " s "  " $2 " " $3 "  " $1 }'
if cmp -s "$work/layers1.txt" "$work/layers2.txt"; then echo '      every layer identical'; else echo '      some layers differ (above)'; fi

# scripts/core-layers.mjs as CI runs it (docker buildx imagetools), from the docker host's network.
check() { docker run --rm --network host -v "$PWD:$PWD" -w "$PWD" --entrypoint sh docker:27-dind -c "apk add -q --no-cache nodejs > /dev/null && node scripts/core-layers.mjs $1 $2"; }
builder
core="$reg/anim-studio-core@$(digest "$reg/anim-studio-core:repro1")"
echo "[5/7] app on $core…"
docker buildx build --builder "$name" --target app --build-arg "CORE=$core" --provenance=false --sbom=false \
	-t "$reg/anim-studio:repro-a" --push . > "$work/app-a.log" 2>&1 || { tail -30 "$work/app-a.log"; exit 1; }
check "$core" "$reg/anim-studio:repro-a"

echo '[6/7] the same app with one web/ file changed (an app-only release)…'
mkdir "$work/tree"
tar --exclude=./node_modules --exclude=./.git -cf - . | tar -xf - -C "$work/tree"
printf '\n/* an app-only change */\n' >> "$work/tree/web/style.css"
docker buildx build --builder "$name" --target app --build-arg "CORE=$core" --provenance=false --sbom=false \
	-t "$reg/anim-studio:repro-b" --push "$work/tree" > "$work/app-b.log" 2>&1 || { tail -30 "$work/app-b.log"; exit 1; }
check "$core" "$reg/anim-studio:repro-b"

echo '[7/7] the two apps differ only in their top layer :'
layers "$reg/anim-studio:repro-a" | tail -1 | sed 's/^/  a /'
layers "$reg/anim-studio:repro-b" | tail -1 | sed 's/^/  b /'

#!/usr/bin/env bash
# Builds the toolkit layer twice from nothing (--no-cache), as today (`plain`) then with every file
# set to one fixed date (`fixed`), and prints the layer's id each time : two equal ids mean a
# rebuild gives users nothing to download again.
#   bash tools/measure/repro.sh        (from the app root ; local images lane-repro:* are removed at the end)
set -eu
for mode in plain fixed; do
	arg='FIXED_TIME='
	if [ "$mode" = fixed ]; then arg='FIXED_TIME=1795392000'; fi
	for n in 1 2; do
		echo "[$mode $n/2] building the toolkit layer from nothing…"
		docker buildx build --no-cache -q -f tools/measure/repro.Dockerfile --build-arg "$arg" -t "lane-repro:$mode$n" --load . > /dev/null
		echo "[$mode $n/2] toolkit layer $(docker image inspect "lane-repro:$mode$n" --format '{{range .RootFS.Layers}}{{println .}}{{end}}' | grep . | tail -n 1)"
		sleep 2
	done
done
docker image rm -f lane-repro:plain1 lane-repro:plain2 lane-repro:fixed1 lane-repro:fixed2 > /dev/null

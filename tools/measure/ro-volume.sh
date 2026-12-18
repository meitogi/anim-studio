#!/usr/bin/env bash
# Can anything in the app container write into a volume mounted read-only — the place an app
# bundle would live ? Runs the app image with the options of compose.yaml (uid 1000, no
# capabilities, read-only root, the seccomp profile) and tries, as the server would and from new
# user and mount namespaces with every capability inside (more than the bubblewrap sandbox of
# Claude's commands keeps) : a plain write, then remounts read-write. mount(2) is called directly
# (perl) : the `mount` command uses the newer mount calls, which the seccomp profile refuses
# whatever the target. The control line proves the namespace can mount at all ; every other line
# must say « refused ».
#   bash tools/measure/ro-volume.sh [image]     (default : anim-studio-app:latest ; the volume is removed at the end)
set -u
image="${1:-anim-studio-app:latest}"
volume=lane-measure-app-code
app=/opt/anim-studio/app
docker volume create "$volume" > /dev/null
docker run --rm -v "$volume:/v" --user 0 "$image" sh -c 'echo "console.log(1)" > /v/app.js && chown -R 1000:1000 /v'
# mount(2) : syscall 40 on arm64, 165 on x86-64. Flags : 32 MS_REMOUNT, 4096 MS_BIND.
mount2='my $n = `uname -m` =~ /x86_64/ ? 165 : 40; my ($src, $dir, $type, $flags) = @ARGV; exit(syscall($n, $src, $dir, $type, $flags + 0, 0) == 0 ? 0 : 1)'
try() {
	if docker run --rm --user 1000 --cap-drop ALL --read-only --tmpfs /tmp:exec \
		--security-opt no-new-privileges:true --security-opt seccomp=seccomp.json --security-opt systempaths=unconfined \
		-v "$volume:$app:ro" -e "MOUNT2=$mount2" "$image" sh -c "$2" > /dev/null 2>&1
	then echo "DONE     $1"
	else echo "refused  $1"
	fi
}
ns='unshare --user --map-root-user --mount'
try 'control — namespace, root inside : mount a tmpfs and write in it (expected : DONE)' "$ns sh -c 'mkdir /tmp/y && perl -e \"\$MOUNT2\" none /tmp/y tmpfs 0 && echo x > /tmp/y/x'"
try 'server process : write a file' "echo x >> $app/app.js"
try 'namespace, root inside : write a file' "$ns sh -c 'echo x >> $app/app.js'"
try 'namespace, root inside : remount read-write, then write' "$ns sh -c 'perl -e \"\$MOUNT2\" none $app none 32; echo x >> $app/app.js'"
try 'namespace, root inside : remount the bind read-write, then write' "$ns sh -c 'perl -e \"\$MOUNT2\" none $app none 4128; echo x >> $app/app.js'"
try 'namespace, root inside : bind it elsewhere, remount that read-write, then write' "$ns sh -c 'mkdir /tmp/z && perl -e \"\$MOUNT2\" $app /tmp/z none 4096 && perl -e \"\$MOUNT2\" none /tmp/z none 4128; echo x >> /tmp/z/app.js'"
echo "control  $(docker run --rm -v "$volume:/v:ro" "$image" cat /v/app.js) (the file, as first written)"
docker volume rm "$volume" > /dev/null

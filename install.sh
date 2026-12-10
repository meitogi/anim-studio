#!/usr/bin/env bash
# anim-studio : installe ou met à jour, puis ouvre la page (macOS, Linux).
#
#   curl -fsSL https://raw.githubusercontent.com/meitogi/anim-studio/main/install.sh | bash
#
# Ce que fait ce script, et rien d'autre :
#   1. vérifie que Docker est installé et démarré ;
#   2. crée le dossier anim-studio dans ton dossier personnel, avec work/ (tes fichiers)
#      et claude/ (la mémoire de Claude) — s'ils existent déjà, il n'y touche pas ;
#   3. y télécharge compose.yaml et seccomp.json depuis ce dépôt (remplacés à chaque fois) ;
#   4. télécharge les deux images (docker compose pull) et les démarre (docker compose up -d) ;
#   5. attend que la page réponde, puis l'ouvre dans ton navigateur.
# Le relancer = mettre à jour : mêmes étapes, work/ et claude/ restent tels quels.
# bash 3.2 (celui de macOS) ou plus récent.

install_anim_studio() {
	local raw='https://raw.githubusercontent.com/meitogi/anim-studio/main'
	local dir="$HOME/anim-studio"
	local compose="$dir/compose.yaml"
	local port=24300
	if [ -n "${ANIM_STUDIO_PORTS:-}" ]; then port="${ANIM_STUDIO_PORTS%%-*}"; fi
	local page="http://127.0.0.1:$port"

	if ! command -v docker > /dev/null 2>&1; then
		echo "Docker n'est pas installé. Installe Docker Desktop (macOS) ou Docker Engine (Linux), démarre-le, puis relance cette commande :" >&2
		echo '  https://docs.docker.com/get-started/get-docker/' >&2
		return 1
	fi
	if ! docker info > /dev/null 2>&1; then
		echo "Docker ne répond pas. Démarre Docker Desktop (ou le service docker sous Linux), puis relance cette commande." >&2
		echo "Sous Linux, ton utilisateur doit aussi pouvoir lancer docker sans sudo (groupe docker)." >&2
		return 1
	fi
	if ! docker compose version > /dev/null 2>&1; then
		echo "La commande « docker compose » manque : installe le plugin Docker Compose, puis relance cette commande." >&2
		return 1
	fi

	echo "Dossier : $dir"
	mkdir -p "$dir/work" "$dir/claude" || return 1
	# Sous Linux, les dossiers sont montés tels quels : le studio y écrit en tant qu'uid 1000.
	if [ "$(uname -s)" = Linux ] && [ "$(id -u)" != 1000 ]; then
		echo "Attention : ton uid est $(id -u), le studio écrit dans work/ et claude/ en tant qu'uid 1000. Si la page dit qu'elle ne peut pas écrire :" >&2
		echo "  sudo chown -R 1000:1000 \"$dir/work\" \"$dir/claude\"" >&2
	fi

	echo 'Téléchargement de compose.yaml et seccomp.json…'
	if ! curl -fsSL "$raw/compose.release.yaml" -o "$compose" || ! curl -fsSL "$raw/seccomp.json" -o "$dir/seccomp.json"; then
		echo 'Téléchargement impossible (voir ci-dessus).' >&2
		return 1
	fi

	echo 'Téléchargement des images (la première fois : quelques minutes)…'
	if ! docker compose -f "$compose" pull; then echo 'docker compose pull a échoué (voir ci-dessus).' >&2; return 1; fi
	if ! docker compose -f "$compose" up -d; then echo 'docker compose up a échoué (voir ci-dessus).' >&2; return 1; fi

	echo "Attente de la page $page…"
	local waited=0
	while [ "$waited" -lt 60 ]; do
		if curl -fs -o /dev/null --max-time 2 "$page"; then
			echo "anim-studio tourne : $page"
			echo "Dossier du studio : $dir (tes fichiers dans work/, la mémoire de Claude dans claude/)"
			if [ "$(uname -s)" = Darwin ]; then echo "Pour l'ouvrir dans le Finder :"; echo '  open ~/anim-studio'
			else echo "Pour l'ouvrir :"; echo '  xdg-open ~/anim-studio'
			fi
			if command -v open > /dev/null 2>&1; then open "$page"
			elif command -v xdg-open > /dev/null 2>&1; then xdg-open "$page" > /dev/null 2>&1
			fi
			return 0
		fi
		sleep 2
		waited=$((waited + 2))
		if [ $((waited % 10)) -eq 0 ]; then echo "  … toujours en attente ($waited s)"; fi
	done
	echo "La page ne répond pas après 60 s. Regarde les journaux :" >&2
	echo "  docker compose -f \"$compose\" logs --tail 100" >&2
	return 1
}

install_anim_studio

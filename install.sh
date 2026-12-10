#!/usr/bin/env bash
# anim-studio : installe ou met à jour, puis ouvre la page (macOS, Linux).
#
#   curl -fsSL https://raw.githubusercontent.com/meitogi/anim-studio/main/install.sh | bash
#
# Ce que fait ce script, et rien d'autre :
#   1. vérifie que Docker est installé et démarré ;
#   2. demande où installer le studio (Entrée = anim-studio dans le dossier où tu es),
#      sauf s'il est déjà installé (Docker connaît le dossier de ses conteneurs) ou si
#      ANIM_STUDIO_DIR=/chemin est mis devant bash ; un studio retenu mais déplacé est
#      cherché et proposé ; y crée work/ (tes fichiers)
#      et claude/ (la mémoire de Claude) — s'ils existent déjà, il n'y touche pas ;
#   3. y télécharge compose.yaml et seccomp.json depuis ce dépôt (remplacés à chaque fois) ;
#   4. télécharge les deux images (docker compose pull) et les démarre (docker compose up -d) ;
#   5. attend que la page réponde, puis l'ouvre dans ton navigateur.
# Le relancer = mettre à jour : mêmes étapes, work/ et claude/ restent tels quels.
# bash 3.2 (celui de macOS) ou plus récent.

install_anim_studio() {
	local raw='https://raw.githubusercontent.com/meitogi/anim-studio/main'
	local dir='' answer=''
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

	# Le dossier : ANIM_STUDIO_DIR, sinon celui d'une installation existante (mise à jour),
	# sinon la réponse à la question. Le script est lu depuis un tube : la réponse vient de /dev/tty.
	if [ -n "${ANIM_STUDIO_DIR:-}" ]; then
		answer="$ANIM_STUDIO_DIR"
	else
		# Le studio déjà installé : Docker note le dossier de chaque conteneur de compose.
		local remembered
		remembered="$(docker ps -a --filter "label=com.docker.compose.project=${COMPOSE_PROJECT_NAME:-anim-studio}" --format '{{.Label "com.docker.compose.project.working_dir"}}' 2> /dev/null | head -n 1)"
		if [ -z "$remembered" ] && [ -f "$HOME/anim-studio/compose.yaml" ]; then remembered="$HOME/anim-studio"; fi
		if [ -n "$remembered" ] && [ -f "$remembered/compose.yaml" ]; then
			dir="$remembered"
			echo "Mise à jour du studio dans $dir"
		else
			local tty='' reply=''
			if ( : < /dev/tty ) 2> /dev/null; then tty=1; fi
			if [ -n "$remembered" ]; then
				echo "Le studio retenu ($remembered) est introuvable : déplacé ou supprimé ?"
				# Cherché là où il a pu glisser : un dossier avec compose.yaml et work/.anim-studio (le
				# repère du studio) — le dossier courant lui-même, puis deux niveaux sous le dossier
				# courant, le dossier personnel, le Bureau, Documents et Téléchargements. Jamais ~/Library (macOS demanderait des autorisations), ni les dossiers
				# cachés (le * ne les prend pas), ni node_modules. Les trouvés vont dans "$@".
				if [ -n "$tty" ]; then
					local base a b f known
					if [ -f "$PWD/compose.yaml" ] && [ -d "$PWD/work/.anim-studio" ]; then set -- "$PWD"; fi
					for base in "$PWD" "$HOME" "$HOME/Desktop" "$HOME/Documents" "$HOME/Downloads"; do
						for a in "$base"/*/; do
							case "$a" in "$HOME/Library/" | */node_modules/) continue ;; esac
							for b in "$a" "$a"*/; do
								case "$b" in */node_modules/ | *.photoslibrary/) continue ;; esac
								b="${b%/}"
								if [ -f "$b/compose.yaml" ] && [ -d "$b/work/.anim-studio" ]; then
									known=''
									for f in "$@"; do if [ "$f" = "$b" ]; then known=1; fi; done
									if [ -z "$known" ]; then set -- "$@" "$b"; fi
								fi
							done
						done
					done
					if [ $# -eq 1 ]; then
						printf "Trouvé : %s — c'est ton studio ? [O/n] " "$1"
						read -r reply < /dev/tty
						case "$reply" in '' | [OoYy]*) dir="$1" ;; esac
					elif [ $# -gt 1 ]; then
						echo 'Studios trouvés :'
						a=0
						for f in "$@"; do a=$((a + 1)); echo "  $a) $f"; done
						printf 'Lequel est le tien ? [numéro, Entrée = aucun] '
						read -r reply < /dev/tty
						a=0
						for f in "$@"; do a=$((a + 1)); if [ "$reply" = "$a" ]; then dir="$f"; fi; done
					fi
					if [ -n "$dir" ]; then echo "Mise à jour du studio dans $dir"; fi
				fi
			fi
			if [ -z "$dir" ]; then
				local default="$PWD/anim-studio"
				if [ "$PWD" = / ] || [ ! -w "$PWD" ]; then default="$HOME/anim-studio"; fi
				# Lancée depuis l'intérieur d'un studio : c'est lui.
				if [ -f "$PWD/compose.yaml" ] && [ -d "$PWD/work/.anim-studio" ]; then default="$PWD"; fi
				if [ -n "$tty" ]; then
					if [ -n "$remembered" ]; then echo "Si tu l'as déplacé, tape son nouveau chemin pour le retrouver."; fi
					printf 'Où installer le studio ? [Entrée = %s] ' "$default"
					read -r answer < /dev/tty
				fi
				if [ -z "$answer" ]; then answer="$default"; fi
			fi
		fi
	fi
	if [ -z "$dir" ]; then
		case "$answer" in
			'~') dir="$HOME" ;;
			'~/'*) dir="$HOME/${answer#'~/'}" ;;
			/*) dir="$answer" ;;
			*) dir="$PWD/$answer" ;;
		esac
		# Sans les .. d'un chemin relatif (un dossier neuf : après sa création, plus bas).
		if [ -d "$dir" ]; then dir="$(cd "$dir" && pwd)"; fi
		# Un dossier qui a déjà compose.yaml est un studio : mis à jour sur place, work/ et claude/ tels quels.
		if [ -f "$dir/compose.yaml" ]; then echo "Mise à jour du studio dans $dir"
		else echo "Installation du studio dans $dir"
		fi
	fi
	local compose="$dir/compose.yaml"

	mkdir -p "$dir/work" "$dir/claude" || return 1
	dir="$(cd "$dir" && pwd)" && compose="$dir/compose.yaml" || return 1
	# Le dossier tel qu'on le tape dans un terminal : entre guillemets s'il a des espaces.
	local shown="$dir"
	case "$dir" in *[!A-Za-z0-9_./~@%+=:,-]*) shown="\"$dir\"" ;; esac
	# .env, lu par docker compose à côté de compose.yaml : la page y apprend où est le studio
	# (Aide › « Lancer / mettre à jour »). Les autres lignes de .env restent.
	{
		if [ -f "$dir/.env" ]; then grep -v '^ANIM_STUDIO_DIR=' "$dir/.env"; fi
		printf "ANIM_STUDIO_DIR='%s'\n" "$dir"
	} > "$dir/.env.tmp" && mv "$dir/.env.tmp" "$dir/.env" || return 1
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
	# La 0.1.2 notait le dossier dans ~/.anim-studio : Docker le sait déjà, le fichier part.
	if [ -f "$HOME/.anim-studio" ]; then rm -f "$HOME/.anim-studio"; fi

	echo "Attente de la page $page…"
	local waited=0
	while [ "$waited" -lt 60 ]; do
		if curl -fs -o /dev/null --max-time 2 "$page"; then
			echo "anim-studio tourne : $page"
			echo "Dossier du studio : $dir (tes fichiers dans work/, la mémoire de Claude dans claude/)"
			if [ "$(uname -s)" = Darwin ]; then echo "Pour l'ouvrir dans le Finder :"; echo "  open $shown"
			else echo "Pour l'ouvrir :"; echo "  xdg-open $shown"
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

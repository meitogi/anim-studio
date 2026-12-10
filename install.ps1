# anim-studio : installe ou met à jour, puis ouvre la page.
#
#   irm https://raw.githubusercontent.com/meitogi/anim-studio/main/install.ps1 | iex
#
# Ce que fait ce script, et rien d'autre :
#   1. vérifie que Docker Desktop est installé et démarré ;
#   2. crée le dossier anim-studio dans ton dossier personnel, avec work\ (tes fichiers)
#      et claude\ (la mémoire de Claude) — s'ils existent déjà, il n'y touche pas ;
#   3. y télécharge compose.yaml et seccomp.json depuis ce dépôt (remplacés à chaque fois) ;
#   4. télécharge les deux images (docker compose pull) et les démarre (docker compose up -d) ;
#   5. attend que la page réponde, puis l'ouvre dans ton navigateur.
# Le relancer = mettre à jour : mêmes étapes, work\ et claude\ restent tels quels.
# Windows PowerShell 5.1 ou PowerShell 7.

function Install-AnimStudio {
	$ProgressPreference = 'SilentlyContinue'  # sans ça, les téléchargements de PowerShell 5.1 rampent
	$dir = Join-Path $HOME 'anim-studio'
	$compose = Join-Path $dir 'compose.yaml'
	$port = 24300
	if ($env:ANIM_STUDIO_PORTS) { $port = [int]($env:ANIM_STUDIO_PORTS -split '-')[0] }
	$page = "http://127.0.0.1:$port"

	if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
		Write-Host "Docker n'est pas installé. Installe Docker Desktop, démarre-le, puis relance cette commande :" -ForegroundColor Red
		Write-Host '  https://docs.docker.com/desktop/setup/install/windows-install/'
		return
	}
	docker info *> $null
	if ($LASTEXITCODE -ne 0) {
		Write-Host "Docker Desktop n'est pas démarré. Lance-le, attends qu'il indique « Engine running », puis relance cette commande." -ForegroundColor Red
		return
	}

	Write-Host "Dossier : $dir"
	New-Item -ItemType Directory -Force -Path (Join-Path $dir 'work'), (Join-Path $dir 'claude') | Out-Null

	Write-Host 'Téléchargement de compose.yaml et seccomp.json…'
	try {
		Invoke-WebRequest -UseBasicParsing -Uri 'https://raw.githubusercontent.com/meitogi/anim-studio/main/compose.release.yaml' -OutFile $compose
		Invoke-WebRequest -UseBasicParsing -Uri 'https://raw.githubusercontent.com/meitogi/anim-studio/main/seccomp.json' -OutFile (Join-Path $dir 'seccomp.json')
	} catch {
		Write-Host "Téléchargement impossible : $($_.Exception.Message)" -ForegroundColor Red
		return
	}

	Write-Host 'Téléchargement des images (la première fois : quelques minutes)…'
	docker compose -f $compose pull
	if ($LASTEXITCODE -ne 0) { Write-Host 'docker compose pull a échoué (voir ci-dessus).' -ForegroundColor Red; return }
	docker compose -f $compose up -d
	if ($LASTEXITCODE -ne 0) { Write-Host 'docker compose up a échoué (voir ci-dessus).' -ForegroundColor Red; return }

	Write-Host "Attente de la page $page…"
	$start = Get-Date
	$tries = 0
	while (((Get-Date) - $start).TotalSeconds -lt 60) {
		try {
			Invoke-WebRequest -UseBasicParsing -Uri $page -TimeoutSec 2 | Out-Null
			Write-Host "anim-studio tourne : $page" -ForegroundColor Green
			Write-Host "Dossier du studio : $dir (tes fichiers dans work\, la mémoire de Claude dans claude\)"
			Write-Host 'Pour l''ouvrir dans l''Explorateur :'
			Write-Host '  explorer "$HOME\anim-studio"'
			Start-Process $page
			return
		} catch {
			$tries++
			if ($tries % 5 -eq 0) { Write-Host ("  … toujours en attente ({0} s)" -f [int]((Get-Date) - $start).TotalSeconds) }
			Start-Sleep -Seconds 2
		}
	}
	Write-Host "La page ne répond pas après 60 s. Regarde les journaux :" -ForegroundColor Red
	Write-Host "  docker compose -f `"$compose`" logs --tail 100"
}

Install-AnimStudio

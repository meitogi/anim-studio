# anim-studio : installe ou met à jour, puis ouvre la page.
#
#   irm https://raw.githubusercontent.com/meitogi/anim-studio/main/install.ps1 | iex
#
# Ce que fait ce script, et rien d'autre :
#   1. vérifie que Docker Desktop est installé et démarré ;
#   2. demande où installer le studio (Entrée = anim-studio dans le dossier où tu es),
#      sauf s'il est déjà installé (Docker connaît le dossier de ses conteneurs) ou si
#      $env:ANIM_STUDIO_DIR est rempli ; un studio retenu mais déplacé est
#      cherché et proposé ; y crée work\ (tes fichiers)
#      et claude\ (la mémoire de Claude) — s'ils existent déjà, il n'y touche pas ;
#   3. y télécharge compose.yaml et seccomp.json depuis ce dépôt (remplacés à chaque fois) ;
#   4. télécharge les deux images (docker compose pull) et les démarre (docker compose up -d) ;
#   5. attend que la page réponde, puis l'ouvre dans ton navigateur.
# Le relancer = mettre à jour : mêmes étapes, work\ et claude\ restent tels quels.
# Windows PowerShell 5.1 ou PowerShell 7.

function Install-AnimStudio {
	$ProgressPreference = 'SilentlyContinue'  # sans ça, les téléchargements de PowerShell 5.1 rampent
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

	# Le dossier : ANIM_STUDIO_DIR, sinon celui d'une installation existante (mise à jour),
	# sinon la réponse à la question. Fichiers lus et écrits en UTF-8 (un nom comme Kévin).
	$here = (Get-Location -PSProvider FileSystem).ProviderPath
	$dir = $null
	$answer = $env:ANIM_STUDIO_DIR
	if (-not $answer) {
		# Le studio déjà installé : Docker note le dossier de chaque conteneur de compose
		# (lu en JSON : PowerShell 5.1 abîme les guillemets d'un --format passé à docker).
		$remembered = $null
		$project = 'anim-studio'
		if ($env:COMPOSE_PROJECT_NAME) { $project = $env:COMPOSE_PROJECT_NAME }
		$ids = @(docker ps -aq --filter "label=com.docker.compose.project=$project" 2> $null)
		if ($ids.Count -and $ids[0]) {
			$labels = (docker inspect --format '{{json .Config.Labels}}' $ids[0] 2> $null | Out-String) | ConvertFrom-Json
			$remembered = $labels.'com.docker.compose.project.working_dir'
		}
		if (-not $remembered -and (Test-Path -LiteralPath (Join-Path $HOME 'anim-studio\compose.yaml'))) { $remembered = Join-Path $HOME 'anim-studio' }
		if ($remembered -and (Test-Path -LiteralPath (Join-Path $remembered 'compose.yaml'))) {
			$dir = $remembered
			Write-Host "Mise à jour du studio dans $dir"
		} else {
			if ($remembered) {
				Write-Host "Le studio retenu ($remembered) est introuvable : déplacé ou supprimé ?"
				# Cherché là où il a pu glisser : un dossier avec compose.yaml et work\.anim-studio (le
				# repère du studio) — le dossier courant lui-même, puis deux niveaux sous le dossier
				# courant, le dossier personnel, le Bureau, Documents, Téléchargements et OneDrive. Ni dossiers cachés (AppData) ni node_modules.
				$roots = @($here, $HOME, (Join-Path $HOME 'Desktop'), (Join-Path $HOME 'Documents'), (Join-Path $HOME 'Downloads'))
				if ($env:OneDrive) { $roots += $env:OneDrive, (Join-Path $env:OneDrive 'Documents'), (Join-Path $env:OneDrive 'Desktop') }
				$found = @()
				if ((Test-Path -LiteralPath (Join-Path $here 'compose.yaml')) -and (Test-Path -LiteralPath (Join-Path $here 'work\.anim-studio'))) { $found += $here }
				foreach ($root in $roots) {
					foreach ($a in @(Get-ChildItem -LiteralPath $root -Directory -ErrorAction SilentlyContinue | Where-Object { $_.Name -notmatch '^(\.|node_modules$)' })) {
						foreach ($b in @($a) + @(Get-ChildItem -LiteralPath $a.FullName -Directory -ErrorAction SilentlyContinue | Where-Object { $_.Name -notmatch '^(\.|node_modules$)' })) {
							$path = $b.FullName
							if ((Test-Path -LiteralPath (Join-Path $path 'compose.yaml')) -and (Test-Path -LiteralPath (Join-Path $path 'work\.anim-studio')) -and ($found -notcontains $path)) { $found += $path }
						}
					}
				}
				if ($found.Count -eq 1) {
					$reply = Read-Host "Trouvé : $($found[0]) — c'est ton studio ? [O/n]"
					if (-not $reply -or $reply -match '^[OoYy]') { $dir = $found[0] }
				} elseif ($found.Count -gt 1) {
					Write-Host 'Studios trouvés :'
					for ($i = 0; $i -lt $found.Count; $i++) { Write-Host ("  {0}) {1}" -f ($i + 1), $found[$i]) }
					$reply = Read-Host 'Lequel est le tien ? [numéro, Entrée = aucun]'
					$n = 0
					if ([int]::TryParse($reply, [ref]$n) -and $n -ge 1 -and $n -le $found.Count) { $dir = $found[$n - 1] }
				}
				if ($dir) { Write-Host "Mise à jour du studio dans $dir" }
			}
			if (-not $dir) {
				if ($remembered) { Write-Host "Si tu l'as déplacé, tape son nouveau chemin pour le retrouver." }
				# Un PowerShell administrateur démarre dans C:\Windows\System32 : pas là.
				$default = Join-Path $here 'anim-studio'
				$writable = $true
				try { [IO.File]::Create((Join-Path $here ".anim-studio-$PID"), 1, [IO.FileOptions]::DeleteOnClose).Dispose() } catch { $writable = $false }
				if (-not $writable -or ($env:SystemRoot -and $here.StartsWith($env:SystemRoot, [StringComparison]::OrdinalIgnoreCase))) { $default = Join-Path $HOME 'anim-studio' }
				# Lancée depuis l'intérieur d'un studio : c'est lui.
				if ((Test-Path -LiteralPath (Join-Path $here 'compose.yaml')) -and (Test-Path -LiteralPath (Join-Path $here 'work\.anim-studio'))) { $default = $here }
				$answer = Read-Host "Où installer le studio ? [Entrée = $default]"
				if (-not $answer) { $answer = $default }
			}
		}
	}
	if (-not $dir) {
		# « Copier en tant que chemin » de l'Explorateur met des guillemets autour.
		$answer = $answer.Trim().Trim('"')
		if ($answer -eq '~') { $answer = $HOME }
		elseif ($answer -match '^~[\\/]') { $answer = Join-Path $HOME $answer.Substring(2) }
		elseif (-not [IO.Path]::IsPathRooted($answer)) { $answer = Join-Path $here $answer }
		$dir = [IO.Path]::GetFullPath($answer)
		# Un dossier qui a déjà compose.yaml est un studio : mis à jour sur place, work\ et claude\ tels quels.
		if (Test-Path -LiteralPath (Join-Path $dir 'compose.yaml')) { Write-Host "Mise à jour du studio dans $dir" }
		else { Write-Host "Installation du studio dans $dir" }
	}
	$compose = Join-Path $dir 'compose.yaml'

	New-Item -ItemType Directory -Force -Path (Join-Path $dir 'work'), (Join-Path $dir 'claude') | Out-Null
	# .env, lu par docker compose à côté de compose.yaml : la page y apprend où est le studio
	# (Aide › « Lancer / mettre à jour »). Les autres lignes de .env restent.
	$envFile = Join-Path $dir '.env'
	$lines = @()
	if (Test-Path -LiteralPath $envFile) { $lines = @([IO.File]::ReadAllLines($envFile) | Where-Object { $_ -notmatch '^ANIM_STUDIO_DIR=' }) }
	$lines += "ANIM_STUDIO_DIR='$dir'"
	[IO.File]::WriteAllLines($envFile, [string[]]$lines)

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
	# La 0.1.2 notait le dossier dans $HOME\.anim-studio : Docker le sait déjà, le fichier part.
	$oldMemo = Join-Path $HOME '.anim-studio'
	if (Test-Path -LiteralPath $oldMemo -PathType Leaf) { Remove-Item -LiteralPath $oldMemo -Force }

	Write-Host "Attente de la page $page…"
	$start = Get-Date
	$tries = 0
	while (((Get-Date) - $start).TotalSeconds -lt 60) {
		try {
			Invoke-WebRequest -UseBasicParsing -Uri $page -TimeoutSec 2 | Out-Null
			Write-Host "anim-studio tourne : $page" -ForegroundColor Green
			Write-Host "Dossier du studio : $dir (tes fichiers dans work\, la mémoire de Claude dans claude\)"
			Write-Host 'Pour l''ouvrir dans l''Explorateur :'
			Write-Host "  explorer `"$dir`""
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

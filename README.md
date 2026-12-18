English · [Français](README.fr.md)

# anim-studio

anim-studio runs Claude Code in an isolated Docker container and drives it
from a web page on your own computer. You describe an animation in the chat
(a title, a lower third, an infographic, a 3D molecule…) ; Claude writes it as
a small web page, the studio plays it next to the chat, and you export it as
an MP4 or a transparent WebM to put in your video editor. It is meant for
personal use, with your own Claude subscription and your own token.

![The studio : the chat on the left, an animation playing in Aperçu on the right](docs/images/studio.png)

The studio's interface is in French. Examples of prompts to try first :
[docs/EXAMPLES.md](docs/EXAMPLES.md).
A fresh studio already holds thirteen showcase animations and the conversations
that made them, in the project « Exemples » (readable without a token,
deletable).

## Requirements

- **Docker, installed and started** :
  - Windows 10 or 11 : Docker Desktop (its window says « Engine running ») ;
  - macOS : Docker Desktop ;
  - Linux : Docker Engine with the Compose plugin (`docker compose version`
    answers), usable without `sudo` (your user in the `docker` group).

  Another runtime that provides the `docker` and `docker compose` commands
  (OrbStack or Colima on macOS, for instance) may work too, but it has not
  been tested.
- **A Claude subscription** (Pro or Max) and a **Claude Code token**, made
  once with `claude setup-token` on any computer where Claude Code is
  installed. The token starts with `sk-ant-oat01-` and lasts about a year.
- A recent Chrome or Edge. Export uses the browser's video encoder
  (WebCodecs).

## Install

Windows, in PowerShell :

```powershell
irm https://raw.githubusercontent.com/meitogi/anim-studio/main/install.ps1 | iex
```

macOS or Linux, in a terminal :

```sh
curl -fsSL https://raw.githubusercontent.com/meitogi/anim-studio/main/install.sh | bash
```

The script first asks where to put the studio :

```
Où installer le studio ? [Entrée = /Users/you/Documents/anim-studio]
```

Enter keeps the default, `anim-studio` in the folder you ran the line from
(your home folder instead when that folder is `C:\Windows\System32` — where
an administrator PowerShell starts — `/`, or a folder you cannot write in).
Anything else you type is the studio's folder itself (`~` is your home
folder, a relative path starts from the current folder ; created if
missing). With no terminal to ask in, the default is taken. To skip the
question, set the folder before the line : `$env:ANIM_STUDIO_DIR="D:\Studio"`
first in PowerShell, `| ANIM_STUDIO_DIR=/path/to/studio bash` on macOS and
Linux.

It then checks that Docker answers, creates `work` (your animations, exports,
pages, uploads) and `claude` (Claude's memory and sessions) in that folder,
downloads `compose.yaml` and `seccomp.json` there, pulls the two images,
starts them and opens the page. The first time takes a few minutes (the
images are downloaded). Nothing is written outside that folder : Docker
itself records where its containers come from, and the updates ask it. At the
end it prints the
folder and the command that opens it : `explorer "<folder>"` on Windows,
`open <folder>` in the macOS Finder (Linux : `xdg-open <folder>`).

On Linux, the studio writes in `work` and `claude` as uid 1000. If your uid
is another one (`id -u`), the script says so and gives the `chown` line to
run.

### Advanced : without the script

Docker already set up the way you like, or you would rather not run a
script : the same steps by hand (macOS or
Linux ; on Windows, the same files in `$HOME\anim-studio`) :

```sh
mkdir -p ~/anim-studio/work ~/anim-studio/claude
cd ~/anim-studio
curl -fsSL -o compose.yaml https://raw.githubusercontent.com/meitogi/anim-studio/main/compose.release.yaml
curl -fsSL -o seccomp.json https://raw.githubusercontent.com/meitogi/anim-studio/main/seccomp.json
docker compose pull
docker compose up -d
```

Then open `http://127.0.0.1:24300`. Both files must stay next to each other,
with `work` and `claude` : `compose.yaml` names them by relative path.
`ANIM_STUDIO_VERSION=0.1.0` before `docker compose` pins a version instead of
the latest.

## First run

The page opens on `http://127.0.0.1:24300` with the token window :

![The token window at first start : the command to run, then the field to paste the token in](docs/images/first-run.png)

1. Run `claude setup-token` (the window has a Copy button), sign in in the
   page it opens, copy the token it shows.
2. Paste it in the field and press « Valider ». The badge at the top right
   turns green and shows how long the token is still valid.

The token is kept in memory only : after an update or a restart of the
containers, the window asks for it again. « Plus tard » closes the window ;
the badge « Pas de token » opens it again.

Then write in the chat what you want, or click « Nouvelle session » and try
prompt 0 of [the examples](docs/EXAMPLES.md), which plans a whole video.

## Update

The same line as the install :

```powershell
irm https://raw.githubusercontent.com/meitogi/anim-studio/main/install.ps1 | iex
```

```sh
curl -fsSL https://raw.githubusercontent.com/meitogi/anim-studio/main/install.sh | bash
```

The script asks nothing this time : it asks Docker where the studio's
containers come from, and says `Mise à jour du studio dans <folder>`, wherever
you run the line from (an install in `anim-studio` in your home folder is
found too). `ANIM_STUDIO_DIR` set before the line still wins. To start a new
studio elsewhere, stop the old one first (`down`, below) : with no containers
left, the script asks again.

Moved, renamed or deleted the studio's folder ? The studio does not start
any more (Docker is told never to recreate `work` and `claude` empty), and
the page says so after 30 s, with the folder it expects. Put the folder back,
or run the install line again — from the folder you moved it to, or from
inside it, it is found at once : it says the remembered folder is gone, looks
for the studio (a folder with `compose.yaml` and `work/.anim-studio` : the
current folder itself, then two levels under the current folder, your home
folder, Desktop, Documents, Downloads — and OneDrive on Windows), asks `Trouvé : <folder> — c'est ton studio ? [O/n]` (a numbered
list when there are several), else asks the folder question — type the new
path there. The studio found or typed is updated in place, `work` and
`claude` as they are.

Without the script : download `compose.yaml` and `seccomp.json` again as
above, then `docker compose pull` and `docker compose up -d` in the folder.

`work\` and `claude\` are left as they are ; `compose.yaml` and
`seccomp.json` are replaced, the images are pulled again and the containers
recreated. The version is shown under the name at the top left ; when a newer
one exists, a button there says so (the check is made by your browser, from
GitHub's list of tags, never by the containers).

## Stop, logs, console

From any folder, in PowerShell. The commands below use the default folder
`$HOME\anim-studio` ; the page shows them with your studio's folder in Aide ›
« Lancer / mettre à jour », with a Copy button :

| What | Command |
|---|---|
| Open the page | `start http://127.0.0.1:24300` |
| Open the studio's folder (work, claude) | `explorer "$HOME\anim-studio"` |
| Stop | `docker compose -f "$HOME\anim-studio\compose.yaml" down` |
| See the logs | `docker compose -f "$HOME\anim-studio\compose.yaml" logs --tail 100` |
| Claude in a console, if the page no longer works (asks for the token) | `$env:CLAUDE_CODE_OAUTH_TOKEN = Read-Host "Token"; docker compose -f "$HOME\anim-studio\compose.yaml" exec -e CLAUDE_CODE_OAUTH_TOKEN -w /work app claude` |

On macOS or Linux, in a terminal (the same, with `~/anim-studio`) :

| What | Command |
|---|---|
| Open the page | `open http://127.0.0.1:24300` (Linux : `xdg-open`) |
| Open the studio's folder (work, claude) | `open ~/anim-studio` (Linux : `xdg-open`) |
| Stop | `docker compose -f ~/anim-studio/compose.yaml down` |
| See the logs | `docker compose -f ~/anim-studio/compose.yaml logs --tail 100` |
| Claude in a console, if the page no longer works (asks for the token) | `printf 'Token : '; read -rs CLAUDE_CODE_OAUTH_TOKEN; export CLAUDE_CODE_OAUTH_TOKEN; docker compose -f ~/anim-studio/compose.yaml exec -e CLAUDE_CODE_OAUTH_TOKEN -w /work app claude` |

The containers start again by themselves with Docker until you stop
them. `ANIM_STUDIO_PORTS=27000-27002` (set before the install line) moves the
three ports if 24300-24302 are taken.

## The two folders

Both are in the studio's folder, next to `compose.yaml`, and survive
every update and reinstall (nothing deletes them ; remove them yourself to
start from zero).

- **`work\`** is your work, and Claude's working folder (`/work` in the
  container) : `animations\` (one folder per animation), `exports\` (the
  videos you export), `videos\` (video plans, `PLAN.md`), `pages\` (small
  tools Claude made for you), `projects\`, `uploads\` (files dropped in the
  chat), `reference\` (videos to play behind an animation in Aperçu ; a
  folder you create). `work\.claude\` holds the studio's guide for Claude and
  its skills, which the Skills tab reads and edits.
- **`claude\`** is Claude's home (`/home/node/.claude`) : the chat history
  (which lets a session be resumed), Claude's memory (`memory\`), your own
  `CLAUDE.md` (instructions Claude reads in every session — edit it from
  Fichiers › « Claude »). Claude may write only its `memory\` there.

The sites you allowed on the « Sites autorisés » page are kept in a Docker
volume (`gateway-data`), which `down` keeps too.

## The studio, in short

- **Chat** (left) : write, drop or attach files (images, CSV, PDF, video),
  type `@` to name a file or an animation. Claude's questions appear as
  buttons to click. Stop interrupts it. The sessions rail lists the past
  sessions, grouped by **project** (a project has its own `CLAUDE.md`).
  Claude keeps working in a session while you open another one : up to three
  sessions work at once, each marked « en cours » in the rail. A restart of
  the studio stops the sessions Claude was working in ; each keeps what it
  had written, and none shows « en cours » afterwards. The
  context gauge and the usage chips show how full the session is and how much
  of your subscription's limits is used.
- **Panel** (right) : tabs, like an editor — one per animation, folder, page
  or terminal ; « + » opens one, « ⌄ » lists them all, ⤢ puts the panel full
  width.
- **Galerie** : every animation as a still, with search, sort, « Ajouter au
  prompt » and delete.

  ![Galerie, full width](docs/images/gallery.png)

- **Aperçu** (an animation's tab) : play, pause, replay, a timeline to drag,
  image-by-image with the arrow keys ; background (checkerboard, black,
  green, or your reference video) and format (16:9, 9:16, 1:1) ; « Comme la
  vidéo » plays it as the export will be, at its frame rate and with its
  motion blur. **Réglages** : the settings the animation
  declares (texts, colours, durations), changed live, saved with
  « Enregistrer ». **Export** : MP4 (H.264) or WebM (transparent), frame rate,
  motion blur ; exports queue up and land in `work\exports\` (or download
  straight away with « Exporter et télécharger »). « Exports » at the top
  lists them with their progress.
- **Fichiers** : browse, edit and download in `work\` and in Claude's home ;
  upload and `.zip` download only in `work\`.
- **Vidéos** : the plans written by the video planner — each sequence with
  its timecodes and a « Créer cette animation » button that starts a session
  with its prompt.

  ![Vidéos : a plan with its sequences](docs/images/videos-plan.png)

- **Pages** : small web tools Claude made for you (a picker, a checker…), each
  in its own tab.
- **Terminal** : Claude Code itself, in a terminal, on the same sessions as
  the chat.
- **Sites autorisés** (`http://127.0.0.1:24302`) : what Claude tried to reach
  and was refused, with « Autoriser » (for this session or always).
- **Aide** (?) : the install, stop and logs commands, the animation libraries
  installed, useful links. **Paramètres** (⚙) : the token, keyboard shortcuts
  (all can be changed except Alt+← / Alt+→), desktop notifications.
- **Shortcuts** : one key each, outside text fields — `N` new session, `C`
  write, `G` Galerie, `F` Fichiers, `V` Vidéos, `P` Pages, `E` panel wide,
  `X` close the panel, `W` close the tab, `/` search, `H` Aide, `,`
  Paramètres, `?` the list ; in Aperçu `Space` play/pause, `R` replay,
  `Shift+E` export.
- **Back / Forward** : the ← → at the top left (and Alt+← / Alt+→, which
  cannot be changed, and the browser's own history buttons, which a mouse's
  side buttons may drive) walk through where you
  have been, closed tabs included. Every place has its own address, so a
  reload or a bookmark comes back to it.

![The same studio in dark mode, which follows your system's setting](docs/images/studio-dark.png)

## Security

What the studio does to keep your token and your computer out of Claude's
reach, read from the code :

- **The token is held in the server's memory only.** It is never written to
  disk, never put in the server's environment, never logged. It is passed to
  each `claude` process in that process's own environment, and checked
  against Anthropic's API (validity, account) through the gateway.
- **Claude's commands run in a sandbox without the token.** Claude Code runs
  with `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1` : every command it runs (Bash,
  scripts, `npm`) goes through a bubblewrap sandbox with its own user and
  process namespaces and a fresh `/proc`, so the token is neither in the
  command's environment nor readable from Claude's own process. The same
  applies in the Terminal tab, which runs only `claude` (no shell).
- **A custom seccomp profile** allows that sandbox to start without giving
  the container any capability : Docker's default profile, plus only the
  system calls bubblewrap needs. Details : [docs/SECCOMP.md](docs/SECCOMP.md).
- **Two containers, one way out.** `app` (the server, Claude) sits on an
  internal network with no route to the internet ; its only way out is the
  `gateway`'s proxy, which forwards port 443 to a list of allowed hosts
  (Anthropic's API, npm, a few free asset libraries) and refuses private
  addresses. Anything else is refused and shown on the « Sites autorisés »
  page, where you can allow a host that is only missing from the list ; another
  port, a private address and plain HTTP are never allowed. That page is served by the gateway on a port
  Claude cannot reach. Both containers run without capabilities, with a
  read-only root and `no-new-privileges`.
- **Ports on 127.0.0.1 only, with Origin checks.** The ports are published on
  your computer's loopback only. Every request that changes something, and
  the chat's WebSocket, must come from the studio's own page (`Origin`) at a
  loopback address (`Host`) : another website open in your browser cannot
  drive the studio, and DNS rebinding is refused.
- **Claude cannot change its own rules.** Managed settings in the image
  (`/etc/claude-code/managed-settings.json`) set `allowManagedHooksOnly`
  (hooks written by Claude are ignored) and deny Claude's file tools 76 exact
  paths : `work\.claude\settings*.json`, its agents, `.mcp.json`, and every
  file and folder of its home except `memory\` (settings, history, skills,
  plugins, your `CLAUDE.md`…). Without these, a file Claude writes could run
  code outside the sandbox, where the token is readable. A newer Claude Code
  may add names the list does not cover yet : the list and the attack replay
  are checked again at each Claude Code update.
- **The sandbox's empty stub files.** At each session, Claude Code's sandbox
  creates empty files at the top of `work\` (`package-lock.json`,
  `yarn.lock`, `pnpm-lock.yaml`, `bunfig.toml`, `.npmrc`, `.env*`…) and keeps
  them read-only for commands, so a command cannot plant a lockfile or a
  config that another tool would run. The page hides them.
- **Animations and pages run on a separate origin** (port 24301), under a
  content security policy that lets them send nothing out of the browser.
  A page keeps its own files in `work\pages\<name>\`, but through the
  studio it may also write any file of `work\` that is not protected, change
  any animation's Réglages and write in another page's folder ; some of its
  deletions ask you first, a page's `deleteFile()` does not. It cannot touch the
  token, the protected files above or Claude's home.

What it does **not** protect against :

- **What you give Claude, Claude can send out** to an allowed host : a file in
  `work\` or text in the chat can leave through an allowed site (npm, an asset
  library, or a site you allowed). Allow a site only when you need it.
- **Prompt injection** : text in a file you drop or a page Claude reads can
  steer Claude. The sandbox and the allowlist limit the damage ; they do not
  make Claude ignore it.
- **Other programs on your computer** can reach `127.0.0.1:24300` and send
  requests a browser could not (the Origin check stops websites, not local
  programs). Anything already running on your computer is trusted.
- **Pages can read one another.** All animations and pages share the preview
  origin, so a page can script another one, and can write in another one's
  folder.
- **Docker itself** : a flaw in Docker Desktop, WSL or the Linux kernel that
  lets a process leave its container is outside what the studio controls.
  Keep Docker Desktop up to date.
- **The token in the server** : anyone who can run commands in the `app`
  container as its server (not as Claude's commands) can read it — for
  example with `docker exec` on your computer.

### If you think your token leaked

A `claude setup-token` token is valid for one year and lets whoever holds it
use Claude Code on your subscription (your usage limits), not read your
claude.ai conversations. Anthropic offers no way to revoke one token on its
own (2026-12) : on claude.ai, Settings › Account › « Log out of all
sessions » cuts every session and every setup-token token at once ; then
generate a new token and paste it in the page. Keep one token for the studio
only, generated when you paste it, never saved elsewhere, and watch your
usage on claude.ai for consumption you do not recognise.

## Limits

- **Three sessions working at once, at most.** A message that would start a
  fourth waits in the box until one of them ends. Two browser tabs on the
  same session both show it ; a tab on another session sees nothing of it.
- **Sandbox stubs are visible in Explorer.** The page hides the files the
  sandbox leaves at the top of `work\` (by name : a non-empty `package.json`
  there is hidden too), Windows Explorer does not. Leave
  them : they come back at each session.
- **The token is pasted again after each update** (and after each restart of
  the containers or of Docker Desktop), since it is never stored.
- No Remote Control : the local page is the only way to use the studio.
- The interface is in French only.

## Development

Working on the studio itself : [docs/WHERE.md](docs/WHERE.md) says where
everything is and how to run it from the source,
[docs/TESTING.md](docs/TESTING.md) what is tested and what is not, and
[docs/features/](docs/features/README.md) lists the features with their files.
The same features drawn on the studio's screen, a click for each one's page : [the atlas](docs/WHERE.md#by-feature).
The pieces, their versions and why they were chosen :
[docs/STACK.md](docs/STACK.md). The code rules and the gate that checks them :
[docs/dev/rules/](docs/dev/rules/comments.md). Release notes :
[CHANGELOG.md](CHANGELOG.md).

## Licence

[MIT](LICENSE) © 2026 meitogi.

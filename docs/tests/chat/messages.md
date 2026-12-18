> Français : [messages.fr.md](messages.fr.md)

# `test/chat/messages.test.mjs`

The parser behind every reply : the result cards, and the Markdown the chat draws.

Chapter : [README.md](README.md)

## `test/chat/messages.test.mjs`

Unit : `parseMessage()` and `markdown()` of `web/messages.js`, called directly in Node, no DOM ; inputs and expected trees inline.

### `messages : « Animation prête » and « Plan prêt » lines become cards, with their title and name`

The cards are how the person opens what Claude made ; a missed line means no button.

<details><summary>Checks, data, limits</summary>

- **Checks** — the message splits into text, `{type:'animation', title:'Nitrites — molécule', name:'nitrites-molecule'}`, text `Clique sur « Ouvrir à côté ».`, `{type:'plan', title:'Nitrites dans le jambon', topic:'nitrites-jambon'}`.
- **Data** — one inline reply with an animation link and a `PLAN.md` link.
- **Limits** — the parser only ; how the card looks is not checked.
</details>

### `messages : the variants Claude writes — bold label, no trailing slash, index.html, encoded name, final dot`

Claude does not always write the line the same way ; each variant it really writes must still give a card.

<details><summary>Checks, data, limits</summary>

- **Checks** — four spellings each give `[{type:'animation', title:'Sel', name:'sel-5g'}]` : bold label, no final slash, `index.html` with a final dot, lower case with `sel%2D5g`.
- **Data** — four inline lines.
- **Limits** — animations only ; `%2D` is the only encoding tried.
</details>

### `messages : anything else stays text — other links, a card line inside a sentence, a name leaving its folder`

A card must never point outside the animations or be made from a link merely quoted.

<details><summary>Checks, data, limits</summary>

- **Checks** — seven inputs stay one text each : an outside link, a card line inside a sentence, `/animations/../CLAUDE.md`, `/animations/%2e%2e/`, `/animations/a%2Fb/`, `https://evil.example/animations/x/`, a plan link to `notes.md` ; an empty message gives `[]`.
- **Data** — inline strings.
- **Limits** — double encoding (`%252e`) and backslashes are not tried.
</details>

### `messages : a card line inside a code fence stays code — closed or still streaming`

When Claude shows an example card line in code, it must not become a real card, even before the fence closes.

<details><summary>Checks, data, limits</summary>

- **Checks** — a closed fence stays text and the plan line after it is a card `{title:'y', topic:'y'}` ; an open `~~~~md` fence keeps everything one text block, and `markdown()` gives `{type:'code', lang:'md', text:'Animation prête : [x](/animations/x/)\n~~~'}`.
- **Data** — inline strings.
- **Limits** — an open backtick fence is not tried here.
</details>

### `markdown : paragraphs keep their line breaks, a blank line splits them`

Claude's line breaks carry meaning (a list of steps without bullets) ; they must not merge.

<details><summary>Checks, data, limits</summary>

- **Checks** — `ligne 1\nligne 2\n\n  ligne 3` gives two paragraphs, `ligne 1\nligne 2` and `ligne 3`.
- **Data** — one inline string.
- **Limits** — one example.
</details>

### `markdown : headings # to ###, deeper ones shown as ###, closing hashes dropped`

Keeps headings readable in a narrow chat column, and `#tag` out of the headings.

<details><summary>Checks, data, limits</summary>

- **Checks** — `# Un`, `## Deux ##`, `### Trois`, `#### Quatre` give levels 1, 2, 3, 3 with closing `##` dropped ; `#pas un titre` stays a paragraph.
- **Data** — one inline string.
- **Limits** — levels 5 and 6, and headings with emphasis, are not tried.
</details>

### `markdown : fenced code keeps its language and its text verbatim ; unterminated runs to the end`

Code is what people copy and run ; one changed character breaks it.

<details><summary>Checks, data, limits</summary>

- **Checks** — a `js` block keeps its text exactly, stars and backticks included ; a four-backtick fence holds a three-backtick one ; an unclosed `python` block runs to the end, `# pas un titre` inside ; a one-line triple-backtick span is inline code `x`.
- **Data** — inline strings.
- **Limits** — tilde fences are tried in another test only.
</details>

### `markdown : bullet and numbered lists, their items, one nested level, the start number`

Claude's plans and steps are lists ; their numbering and nesting must survive.

<details><summary>Checks, data, limits</summary>

- **Checks** — `-`, `*`, `+` make one list with a nested list under `deux` and a continued item ; `3.` starts an ordered list at 3, with `4)` and a nested `1.` ; `- a` then `1. b` make two lists.
- **Data** — inline strings.
- **Limits** — one nesting level only.
</details>

### `markdown : blockquotes hold blocks, --- *** ___ are rules`

Quotes and separators Claude writes must render, not show as raw symbols.

<details><summary>Checks, data, limits</summary>

- **Checks** — a quote holding a paragraph (bold `Note`, then `suite`) and a list `point`, then three rules.
- **Data** — one inline string.
- **Limits** — no quote inside a quote.
</details>

### `markdown : GFM tables — header, alignment, cells (pipes inside code and escaped kept), short rows padded`

Claude often answers with a table ; a pipe in a cell must not shift the columns.

<details><summary>Checks, data, limits</summary>

- **Checks** — alignment `['left','center','right']` ; cells `N`, bold `bleu`, code `a|b` ; a short row with `\|` gives `O | x` and two empty cells ; a table without outer pipes works ; `pas | une table` then `---` is a paragraph and a rule.
- **Data** — inline strings.
- **Limits** — a row with more cells than the header is not tried.
</details>

### `markdown : inline code, bold, italic, links keep their payload ; links carry the URL as data only`

A link is kept as data, never as a live link, so a reply cannot send the person elsewhere by surprise.

<details><summary>Checks, data, limits</summary>

- **Checks** — code `fichier.js`, strong `gras`, em `italique` and `aussi`, strong-em `les deux`, a link with `url` `https://example.com/a_b?x=1` and its text, the title `titre` dropped ; a link around bold keeps the bold.
- **Data** — inline strings.
- **Limits** — images are not tried.
</details>

### `markdown : what is not Markdown stays as written — snake_case, lone stars, escapes, unclosed code, HTML`

File names and maths are common in replies ; they must not turn into italics, and HTML stays text.

<details><summary>Checks, data, limits</summary>

- **Checks** — each input is one block whose first text is : `mon_fichier_test.js et 5 * 3 * 2` unchanged ; escapes give ``*pas italique* et `pas code` `` ; an unclosed backtick and `**` unchanged ; `[pas un lien] (x) et ` ; the HTML line unchanged.
- **Data** — five inline inputs.
- **Limits** — only the first text node is compared : what follows it in the block (the `x` after `[vide]()`) is not checked.
</details>

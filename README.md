# Buckshot

A personal, single-player interview prep game for electrical engineering: power electronics, PCB design, and hardware systems integration and validation.

- **Classic**: 5, 10 or 20 questions and 3 lives, scored with a speed bonus and a combo multiplier. Lose all 3 lives and it's game over.
- **Endless**: no lives. Questions keep coming and get harder until you end the run.
- **Study**: cheat sheets per topic with KaTeX-rendered formulas.
- **Design interview**: open prompts. Answer, reveal the model answer, then self-grade against a key-point checklist.
- **Question bank**: every question, numbered. Click one to play it; Next steps through the filtered list.
- **Profile**: accuracy by topic, best scores, streaks, weak topics, settings, and export/import of your progress.

The default look is a retro arcade theme: pixel font for headings and the HUD, high-score table, GAME OVER screens, chiptune sounds, and optional CRT scanlines. Question text, formulas and figures stay in a plain, readable font on white cards. Switch to the modern look under **Profile → Settings**, or with the bolt button in the top bar.

Supports multiple-choice (text or image answers), numeric (tolerance, units, SI prefixes) and open questions, with circuit and waveform figures (click to zoom). No login and no backend: progress is stored in your browser's localStorage.

## Run locally

Requires Node 20+.

```bash
npm install
npm run dev            # http://127.0.0.1:5173
```

Other scripts:

| Command | What it does |
|---|---|
| `npm run build` | Production build into `dist/` |
| `npm run preview:pages` | Serve `dist/` at `http://127.0.0.1:4173/EE_Interview_Prep_Site/`, the way GitHub Pages will |
| `npm test` | Unit tests (answer parsing and grading) |
| `npm run e2e` | Browser smoke test of the built site under a subpath (uses your installed Edge or Chrome) |
| `npm run validate` | Check the question bank: schema, unique ids, topic files, images exist |
| `npm run next-id` | Print the next free question id |
| `npm run upload-folder` | Build the clean, batch-split copy for uploading through the GitHub website |
| `npm run import-bank -- <dir> [--fresh]` | Merge in a `questions.json` + `topics.json` + `images/` folder (numbers stay stable; see ADDING_QUESTIONS.md) |

On a corporate network that intercepts TLS, `npm install` may fail with `UNABLE_TO_GET_ISSUER_CERT_LOCALLY`. Tell Node to trust the Windows certificate store first:

```powershell
$env:NODE_OPTIONS="--use-system-ca"
npm install
```

## Adding questions

Content lives in `public/data/` and is separate from the code. See [ADDING_QUESTIONS.md](ADDING_QUESTIONS.md) for the format.

## Deploy to GitHub Pages (upload in the browser, no git needed)

GitHub builds the site for you. `.github/workflows/deploy.yml` runs on every commit to `main`: it installs dependencies with `npm ci` (from `package-lock.json`), checks the question bank, runs the tests, builds, and publishes. The build uses relative paths and hash routing (`#/bank/12`), so any repo name works.

### What to upload

Everything in this folder **except** `node_modules/`, `dist/`, `.git/`, `test-results/` and `tsconfig.tsbuildinfo` (those are generated). That is:

```
.github/            (contains workflows/deploy.yml - required)
public/             (the question bank, cheat sheets and images)
scripts/
src/
.gitattributes
.gitignore
ADDING_QUESTIONS.md
README.md
index.html
package.json
package-lock.json   (required: the workflow's npm ci needs it)
tsconfig.json
vite.config.ts
```

The browser upload takes at most 100 files at a time, and there are about 170 (110 of them images), so it goes in three batches. `npm run upload-folder` builds a clean, ready-split copy in `EE_Interview_Prep_Site_upload`, next to this folder. Re-run it after any change; it replaces the old copy.

| Folder | Contents |
|---|---|
| `1-images-a` | `public/data/images/`, first half |
| `2-images-b` | `public/data/images/`, second half |
| `3-site` | everything else, including `.github/` |

The site batch goes last so the deploy only runs once everything is there.

### Steps

1. Go to <https://github.com/new>. Name the repo (for example `buckshot`), make it **Public** (free accounts need that for Pages), leave every "Add ..." box unticked, and click **Create repository**.
2. On the empty repo page, click **uploading an existing file**. Open `EE_Interview_Prep_Site_upload\1-images-a` in File Explorer, select everything inside it (Ctrl+A), and drag it onto the page. Wait for the files to finish listing, then click **Commit changes**.
3. Click **Add file → Upload files** and do the same with everything inside `2-images-b`.
4. Open **Settings → Pages**. Under **Build and deployment → Source**, choose **GitHub Actions**.
5. Click **Add file → Upload files** and drag in everything inside `3-site`, then **Commit changes**.
6. Check that the repo now shows a `.github` folder. Depending on the browser and OS, drag-and-drop sometimes skips folders that start with a dot. If it's missing:
   1. Click **Add file → Create new file**.
   2. Type the name `.github/workflows/deploy.yml`. Each `/` turns into a folder as you type.
   3. Paste in the contents of `.github/workflows/deploy.yml` from this folder (open it in Notepad), then **Commit changes**.
   4. Also check that `.gitignore` and `.gitattributes` made it; re-create them the same way if not. The site works without them, but they keep generated folders out and line endings consistent.
7. Open the **Actions** tab and wait for **Deploy to GitHub Pages** to go green (about a minute or two). If it failed with a Pages error because step 4 hadn't been done yet, do step 4, open the run, and click **Re-run all jobs**.
8. The live URL is `https://<your-username>.github.io/<repo-name>/`. It's also shown at the top of **Settings → Pages** ("Your site is live at ..."), and on the finished run's `deploy` step in **Actions**.

Every later commit to `main`, including edits made in the browser, redeploys automatically. If a question file is broken, the run turns red at **Check question bank**. The error names the file and question, and the live site stays on the last good version.

## Adding a question in the browser

1. If it has a figure, open `public/data/images/` in the repo. Click **Add file → Upload files**, drop the image in (SVG or PNG, with a descriptive name like `flyback-rcd-clamp.svg`), and commit.
2. Open `public/data/questions/<topic>.json` (for example `dc-dc-converters.json`) and click the pencil icon to edit.
3. Add your question as a new `{ ... }` entry before the final `]`. Put a comma after the previous entry's closing `}`.
   - Use the next free id. That's one more than the highest `#` on the site's Question bank page. The last deploy log also prints it under **Check question bank** ("Next free id: N").
   - Refer to the image by file name only: `"image": "flyback-rcd-clamp.svg"`.
   - The fields and copy-paste examples for each question type are in [ADDING_QUESTIONS.md](ADDING_QUESTIONS.md).
4. Click **Commit changes**, then watch the **Actions** tab. Green means it's live a minute later. Red means the log says what to fix. The usual causes are a missing comma, a duplicate id, or an image name that doesn't match the upload.

If you edit in the browser, the GitHub copy becomes the newest one. Download it (**Code → Download ZIP**) before making local changes, so you don't upload an older copy over it later.

## Project layout

```
public/data/          question bank, topics, cheat sheets, images (content only)
src/lib/              data loading, grading, localStorage progress, sound
src/components/       question card, KaTeX rendering, zoomable figures, filters
src/pages/            one file per screen
scripts/              validate, import, next-id, subpath server, browser smoke test
```

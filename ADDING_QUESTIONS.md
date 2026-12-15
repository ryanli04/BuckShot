# Adding questions

All content lives in `public/data/`. No code changes are needed to add questions.

```
public/data/
  topics.json               list of topics (id + display name), in display order
  questions/<topic-id>.json one array of questions per topic
  cheatsheets.json          Study-mode cheat sheets
  images/                   circuit and waveform figures (SVG or PNG)
```

## Steps

1. Run `npm run next-id` to get the next free id (say `399`).
2. Append the question to the end of `public/data/questions/<topic-id>.json`. The topic must already exist in `topics.json`. To add a new topic, add `{ "id": "my-topic", "name": "My Topic" }` to `topics.json` and create `questions/my-topic.json` containing `[]`.
3. Put any figures in `public/data/images/` and reference them by filename.
4. Run `npm run validate`. Fix anything it reports as `ERROR`.
5. Check it in the app with `npm run dev`, then open `#/bank/399`.

## Ids are permanent

`id` is a positive integer that is unique across all topic files. It is also the question's number in the app (`#399`) and the key for saved progress. Never renumber or reuse ids. If you delete a question, leave its number unused.

## Fields

| Field | Required | Notes |
|---|---|---|
| `id` | yes | Integer, from `npm run next-id` |
| `topic` | yes | A topic id from `topics.json`; must match the file name |
| `subtopic` | no | Short label, e.g. `"Buck"` |
| `difficulty` | yes | `1` easy, `2` medium, `3` hard |
| `type` | yes | `"mcq"`, `"numeric"` or `"open"` |
| `prompt` | yes | The question text (see Formatting) |
| `choices` | mcq | Array of answer strings |
| `choiceImages` | no | Image filenames parallel to `choices`; use `null` for a text-only choice |
| `answerIndex` | mcq | 0-based index of the correct choice |
| `answer` | numeric | Number, expressed in `units` |
| `tolerance` | no | Number = relative (`0.05` is ±5%), `"5%"` = relative, `"±0.1"` = absolute. Default ±2% |
| `units` | no | Shown next to the input, e.g. `"V"`, `"mA"`, `"kΩ"`, `"°C"`. `answer` is in these units; with `"kΩ"` the player can type `4.7`, `4.7k` or `4700 Ω` |
| `explanation` | yes | Worked solution, or the model answer for open questions |
| `keyPoints` | open | Checklist used to self-grade open questions |
| `commonMistake` | no | One or two sentences on the usual trap, shown after answering in a "Common mistake" box under the explanation. Supports the same math and formatting. Name the specific wrong answer and why it's wrong, and leave the field out when there's no real trap (an empty string fails validation; over 400 characters warns) |
| `image` | no | Figure shown under the prompt (click to zoom) |
| `source` | no | Where the question came from. `user-pdf` shows as "Asked in a real interview", `web` as "Common interview topic", `original` is hidden, anything else is shown as written. `ohmwork` fails validation (its content isn't licensed for reuse) |
| `sourceId` | no | Original id from an imported bank; set by `import-bank`, don't edit |

## Formatting

- Math: `$...$` inline and `$$...$$` display, rendered with KaTeX. In JSON every backslash must be doubled: `"$V_{out} = D\\,V_{in}$"`.
- `**bold**` and `` `code` `` work, and `\n` is a line break.
- Code blocks: put a fence on its own line, as in ` ```python `, then the code, then ` ``` `. Add `numbered` (` ```python numbered `) for line numbers on "which line has the bug" questions. Blocks use a monospace font, keep indentation, scroll sideways on narrow screens and get light Python highlighting. Code is never parsed as math or lists. They work in prompts, choices, explanations, model answers and cheat-sheet notes. Keep snippets under about 15 lines and 60 characters wide so they read on a phone. In JSON, newlines are `\n`; validate fails on an unclosed fence.
- A numeric `tolerance` of `"±0"` means the answer must be exact (counts, line numbers); the card says "Exact answer".

## Figures

- SVG is preferred. Black lines on a transparent background are fine: the app always draws figures on a white card in both themes.
- Use descriptive file names, e.g. `buck-ccm-il.svg` or `q42-flyback.png`.
- If you paste a screenshot into chat, save it as PNG in `images/`.

## Examples

Numeric with a circuit image:

```json
{
  "id": 399,
  "topic": "dc-dc-converters",
  "subtopic": "Buck",
  "difficulty": 1,
  "type": "numeric",
  "prompt": "The buck shown steps $12\\,\\text{V}$ to $3.3\\,\\text{V}$. What is $D$?",
  "image": "buck-converter.svg",
  "answer": 0.275,
  "tolerance": 0.02,
  "explanation": "$D = V_{out}/V_{in} = 3.3/12 = 0.275$.",
  "commonMistake": "Inverting the ratio: $V_{in}/V_{out}$ is the boost relation, and $D$ can never exceed 1.",
  "source": "Buck converter basics"
}
```

"Which waveform does this circuit produce?" (image answers):

```json
{
  "id": 400,
  "topic": "dc-dc-converters",
  "difficulty": 1,
  "type": "mcq",
  "prompt": "Which is the inductor current of this buck in CCM?",
  "image": "buck-converter.svg",
  "choices": ["", "", "", ""],
  "choiceImages": ["wave-square-il.svg", "wave-buck-dcm-il.svg", "wave-buck-il.svg", "wave-buck-ic.svg"],
  "answerIndex": 2,
  "explanation": "A triangle riding on the DC load current that never reaches zero."
}
```

"These waveforms come from which circuit?" uses a waveform `image` with circuit `choiceImages`, plus captions in `choices`. See questions 314-316 in `questions/dc-dc-converters.json`.

Open (design interview):

```json
{
  "id": 401,
  "topic": "measurement-validation",
  "difficulty": 2,
  "type": "open",
  "prompt": "How would you validate a new 5 V rail across temperature?",
  "explanation": "Model answer here...",
  "keyPoints": ["Defines pass/fail limits", "Sweeps load and Vin", "Uses a thermal chamber", "Measures ripple correctly"]
}
```

## Importing a bank folder

The files in `public/data/` are the source of truth. To bring in questions generated elsewhere, run:

```bash
npm run import-bank -- <dir>
npm run validate
```

This reads `<dir>/questions.json`, `<dir>/topics.json` and `<dir>/images/`.

- **Merge (default).** Each incoming question's original id (for example `"sipi-020"`) is stored as `sourceId`. If a question with that `sourceId` already exists, it is updated in place and keeps its number. New questions get the next free number. Questions that only exist in `public/data/` are never touched. Matched records are replaced whole, so a question that changes type (e.g. MCQ to numeric) keeps no stale `choices`. Images no question references any more are deleted. Re-importing the same folder twice changes nothing, so it is safe for addenda. The one exception to whole-record replacement is `commonMistake` (also accepted as `common_mistake`): an incoming note replaces the existing one, but an incoming entry without a note keeps the existing note.
- **`--fresh`.** Wipes `questions/`, `images/`, `topics.json` and `cheatsheets.json`, then numbers from 1. Only use this to start over; it renumbers everything and breaks saved progress.

`topics.json` may list `{ id, name }` entries, or cheat-sheet entries `{ topic, summary, formulas: [{ name, latex, notes }], concepts: [...] }`. The latter also regenerate that topic's sheet in `cheatsheets.json`. A topic given by display name (e.g. `"DC-DC Converters"`) gets a slug id (`dc-dc-converters`).

Open questions may put the model answer in `answer` (a string) and extra interview context in `explanation`; both are shown after the reveal.

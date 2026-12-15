// Import a question bank folder (questions.json + topics.json + images/) into public/data/.
//
//   npm run import-bank -- <bank-dir>           merge (default): safe for addenda and re-imports
//   npm run import-bank -- <bank-dir> --fresh   wipe the current bank and number from 1
//
// Merge mode matches incoming questions to existing ones by their original id (`sourceId`): matches
// are updated in place and keep their number, new ones get the next free number, and questions
// that only exist in public/data are left alone. Images are copied (same name overwrites), and
// images no question references afterwards are deleted. An incoming `commonMistake` (or
// `common_mistake`) replaces the existing note; entries without one keep the existing note.
//
// Accepted input shapes:
//   questions.json  [{ id, topic, ... }]   topic may be a display name ("DC-DC Converters") or an id
//   topics.json     [{ id, name }] or [{ topic, summary, formulas: [{ name, latex, notes }], concepts: [] }]
import fs from 'node:fs';
import path from 'node:path';
import { DATA, IMG, QDIR, loadQuestionFiles, loadTopics, mergeQuestion, readJson, writeJson } from './bank-lib.mjs';

const args = process.argv.slice(2);
const fresh = args.includes('--fresh');
const src = args.find((a) => !a.startsWith('--'));
if (!src) { console.error('Usage: npm run import-bank -- <bank-dir> [--fresh]'); process.exit(1); }

const qFile = path.join(src, 'questions.json');
if (!fs.existsSync(qFile)) { console.error(`No questions.json in ${src}`); process.exit(1); }
const unwrap = (v, k) => (Array.isArray(v) ? v : v?.[k] ?? []);
const incomingRaw = unwrap(readJson(qFile), 'questions');
const tFile = path.join(src, 'topics.json');
const incomingTopics = fs.existsSync(tFile) ? unwrap(readJson(tFile), 'topics') : [];

const slug = (s) =>
  String(s).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ---- topics ----
const topics = fresh ? [] : loadTopics();
const topicById = new Map(topics.map((t) => [t.id, t]));
const idForTopic = new Map(topics.flatMap((t) => [[t.id, t.id], [t.name, t.id]]));
const ensureTopic = (key, extra = {}) => {
  if (idForTopic.has(key)) {
    const t = topicById.get(idForTopic.get(key));
    Object.assign(t, extra);
    return t.id;
  }
  const id = slug(key);
  const t = { id, name: key, ...extra };
  topics.push(t); topicById.set(id, t); idForTopic.set(key, id); idForTopic.set(id, id);
  return id;
};

const csFile = path.join(DATA, 'cheatsheets.json');
const sheets = fresh || !fs.existsSync(csFile) ? [] : readJson(csFile);
const upsertSheet = (sheet) => {
  const i = sheets.findIndex((s) => s.topic === sheet.topic);
  if (i >= 0) sheets[i] = sheet; else sheets.push(sheet);
};

for (const t of incomingTopics) {
  if (typeof t === 'string') { ensureTopic(t); continue; }
  const name = t.name ?? t.topic ?? t.id;
  const id = ensureTopic(t.id ?? name, t.summary ? { description: t.summary } : {});
  if (t.id && t.name) topicById.get(id).name = t.name;
  if (Array.isArray(t.formulas) || Array.isArray(t.concepts)) {
    const sections = [];
    if (t.formulas?.length) {
      sections.push({
        heading: t.formulas.some((f) => f.latex) ? 'Key formulas' : 'Key snippets',
        items: t.formulas.map((f) => ({
          label: f.name ?? '',
          ...(f.latex ? { tex: f.latex } : {}),
          ...(f.notes ? { note: f.notes } : {}),
        })),
      });
    }
    if (t.concepts?.length) sections.push({ heading: 'Concepts to know cold', items: [], bullets: t.concepts });
    upsertSheet({ topic: id, title: topicById.get(id).name, ...(t.summary ? { blurb: t.summary } : {}), sections });
  }
}

// ---- questions ----
const existing = fresh ? [] : loadQuestionFiles().flatMap((f) => f.questions);
const bySource = new Map(existing.filter((q) => q.sourceId).map((q) => [q.sourceId, q]));
let next = Math.max(0, ...existing.map((q) => q.id).filter(Number.isInteger)) + 1;
let added = 0, updated = 0;
const merged = new Map(existing.map((q) => [q.id, q]));

for (const raw of incomingRaw) {
  const sourceId = String(raw.id);
  const topic = ensureTopic(raw.topic);
  const prev = bySource.get(sourceId);
  const id = prev ? prev.id : next++;
  merged.set(id, mergeQuestion(prev, raw, { id, topic, sourceId }));
  if (prev) updated++; else added++;
}

const byTopic = new Map(topics.map((t) => [t.id, []]));
for (const q of [...merged.values()].sort((a, b) => a.id - b.id)) {
  if (!byTopic.has(q.topic)) byTopic.set(q.topic, []);
  byTopic.get(q.topic).push(q);
}

if (fresh) {
  for (const dir of [QDIR, IMG]) if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true });
}
fs.mkdirSync(QDIR, { recursive: true });
fs.mkdirSync(IMG, { recursive: true });
for (const [topic, qs] of byTopic) writeJson(path.join(QDIR, `${topic}.json`), qs);
writeJson(path.join(DATA, 'topics.json'), topics);
writeJson(csFile, sheets);

const imgSrc = path.join(src, 'images');
let copied = 0;
if (fs.existsSync(imgSrc)) {
  for (const f of fs.readdirSync(imgSrc)) {
    const p = path.join(imgSrc, f);
    if (fs.statSync(p).isFile()) { fs.copyFileSync(p, path.join(IMG, f)); copied++; }
  }
}

// Questions are never deleted, but images that no question references any more are (e.g. a PNG
// that a re-import replaced with an SVG), so stale files don't ship.
const referenced = new Set(
  [...merged.values()].flatMap((q) => [q.image, ...(q.choiceImages ?? [])])
    .filter((n) => typeof n === 'string' && n && !/^(https?:|data:)/.test(n))
    .map((n) => n.replace(/^\.?\//, '').replace(/^images\//, '')),
);
const pruned = fs.readdirSync(IMG).filter((f) => !f.startsWith('.') && !referenced.has(f));
pruned.forEach((f) => fs.rmSync(path.join(IMG, f)));

console.log(`${fresh ? 'Fresh import' : 'Merged'}: ${added} added, ${updated} updated, ${merged.size} total in ${byTopic.size} topics; ${sheets.length} cheat sheets; ${copied} images copied.`);
if (pruned.length) console.log(`Removed ${pruned.length} unreferenced image(s): ${pruned.join(', ')}`);
console.log('Now run: npm run validate');

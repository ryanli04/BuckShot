import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DATA = path.join(ROOT, 'public', 'data');
export const QDIR = path.join(DATA, 'questions');
export const IMG = path.join(DATA, 'images');

export const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
export const writeJson = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 2) + '\n');

export function loadTopics() {
  const f = path.join(DATA, 'topics.json');
  return fs.existsSync(f) ? readJson(f) : [];
}

/** Returns [{ file, questions }] for every questions/*.json. */
export function loadQuestionFiles() {
  const out = [];
  if (fs.existsSync(QDIR)) {
    for (const name of fs.readdirSync(QDIR).filter((n) => n.endsWith('.json')).sort()) {
      const file = path.join(QDIR, name);
      const raw = readJson(file);
      out.push({ file, questions: Array.isArray(raw) ? raw : raw.questions ?? [] });
    }
  }
  return out;
}

export const COMMON_MISTAKE_MAX = 400;

/**
 * Builds the stored question for an incoming bank entry. Accepts `commonMistake` or `common_mistake`
 * (blank values are dropped); when the incoming entry has none, an existing note on `prev` is kept.
 */
export function mergeQuestion(prev, raw, { id, topic, sourceId }) {
  const { id: _drop, common_mistake, commonMistake, ...rest } = raw;
  const incoming = [commonMistake, common_mistake].find((v) => typeof v === 'string' && v.trim());
  const note = incoming?.trim() ?? prev?.commonMistake;
  return { id, ...rest, ...(note ? { commonMistake: note } : {}), topic, sourceId };
}

export function nextId() {
  const ids = loadQuestionFiles().flatMap((f) => f.questions.map((q) => q.id)).filter(Number.isInteger);
  return ids.length ? Math.max(...ids) + 1 : 1;
}

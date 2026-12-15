// Validates public/data: schema, unique integer ids, topic files, and that every referenced image exists.
// Usage: npm run validate
import fs from 'node:fs';
import path from 'node:path';
import { COMMON_MISTAKE_MAX, DATA, IMG, ROOT, loadQuestionFiles, loadTopics, nextId, readJson } from './bank-lib.mjs';

const errors = [];
const warnings = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);
const warn = (where, msg) => warnings.push(`${where}: ${msg}`);

const topics = loadTopics();
const topicIds = new Set();
topics.forEach((t, i) => {
  const id = typeof t === 'string' ? t : t?.id;
  if (!id || typeof id !== 'string') err('topics.json', `entry ${i} has no string id`);
  else if (topicIds.has(id)) err('topics.json', `duplicate topic id "${id}"`);
  else topicIds.add(id);
});

for (const id of topicIds) {
  if (!fs.existsSync(path.join(DATA, 'questions', `${id}.json`))) err('topics.json', `topic "${id}" has no questions/${id}.json (create it with [] if empty)`);
}

const TYPES = new Set(['mcq', 'numeric', 'open']);
// Ohmwork's license excludes its educational content, so its questions can't ship.
const BLOCKED_SOURCES = ['ohmwork'];
const ids = new Map();
const usedImages = new Set();
let count = 0;

const checkImage = (where, name) => {
  if (typeof name !== 'string' || !name) return err(where, 'image filename must be a non-empty string');
  if (/^(https?:|data:)/.test(name)) return;
  const rel = name.replace(/^\.?\//, '').replace(/^images\//, '');
  usedImages.add(rel);
  if (!fs.existsSync(path.join(IMG, rel))) err(where, `image "${name}" not found in public/data/images/`);
};

for (const { file, questions } of loadQuestionFiles()) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  const fileTopic = path.basename(file, '.json');
  if (rel.includes('/questions/') && !topicIds.has(fileTopic)) err(rel, `file name "${fileTopic}" is not a topic id in topics.json`);

  questions.forEach((q, i) => {
    count++;
    const where = `${rel} [${i}] id=${q?.id}`;
    if (!q || typeof q !== 'object') return err(where, 'not an object');

    if (!Number.isInteger(q.id) || q.id < 1) err(where, 'id must be a positive integer');
    else if (ids.has(q.id)) err(where, `duplicate id (also in ${ids.get(q.id)})`);
    else ids.set(q.id, rel);

    if (!topicIds.has(q.topic)) err(where, `topic "${q.topic}" not in topics.json`);
    else if (rel.includes('/questions/') && q.topic !== fileTopic) warn(where, `topic "${q.topic}" lives in ${fileTopic}.json`);
    if (![1, 2, 3].includes(q.difficulty)) err(where, 'difficulty must be 1, 2 or 3');
    if (!TYPES.has(q.type)) err(where, `type must be mcq | numeric | open (got "${q.type}")`);
    if (typeof q.prompt !== 'string' || !q.prompt.trim()) err(where, 'prompt is required');
    const hasModelAnswer = q.type === 'open' && typeof q.answer === 'string' && q.answer.trim();
    if (typeof q.explanation !== 'string' || (!q.explanation.trim() && !hasModelAnswer)) err(where, 'explanation is required (open questions may use a string `answer` instead)');
    if (q.subtopic !== undefined && typeof q.subtopic !== 'string') err(where, 'subtopic must be a string');
    if (q.source !== undefined && typeof q.source !== 'string') err(where, 'source must be a string');
    else if (BLOCKED_SOURCES.some((b) => q.source?.toLowerCase().includes(b))) err(where, `source "${q.source}" is not licensed for reuse; rewrite the question as an original`);
    if (q.keyPoints !== undefined && (!Array.isArray(q.keyPoints) || q.keyPoints.some((k) => typeof k !== 'string'))) err(where, 'keyPoints must be an array of strings');
    if (q.commonMistake !== undefined) {
      if (typeof q.commonMistake !== 'string') err(where, 'commonMistake must be a string');
      else if (!q.commonMistake.trim()) err(where, 'commonMistake is empty; omit the field instead');
      else if (q.commonMistake.length > COMMON_MISTAKE_MAX) warn(where, `commonMistake is ${q.commonMistake.length} chars; keep it under ${COMMON_MISTAKE_MAX}`);
    }
    for (const [field, v] of Object.entries({ prompt: q.prompt, explanation: q.explanation, answer: q.answer, commonMistake: q.commonMistake, ...Object.fromEntries((q.choices ?? []).map((c, k) => [`choices[${k}]`, c])) })) {
      if (typeof v === 'string' && (v.match(/```/g)?.length ?? 0) % 2) err(where, `${field} has an unclosed \`\`\` code fence`);
    }
    if (q.common_mistake !== undefined) err(where, 'use camelCase `commonMistake`, not `common_mistake`');
    if (q.image !== undefined) checkImage(where, q.image);

    if (q.type === 'mcq') {
      const n = Math.max(q.choices?.length ?? 0, q.choiceImages?.length ?? 0);
      if (!Array.isArray(q.choices) && !Array.isArray(q.choiceImages)) err(where, 'mcq needs choices and/or choiceImages');
      if (n < 2) err(where, 'mcq needs at least 2 choices');
      if (q.choices && q.choiceImages && q.choices.length !== q.choiceImages.length) err(where, 'choices and choiceImages must have the same length');
      if (!Number.isInteger(q.answerIndex) || q.answerIndex < 0 || q.answerIndex >= n) err(where, `answerIndex must be 0..${n - 1}`);
      (q.choiceImages ?? []).forEach((c, k) => { if (c !== null && c !== '') checkImage(`${where} choiceImages[${k}]`, c); });
      for (let k = 0; k < n; k++) {
        const hasText = typeof q.choices?.[k] === 'string' && q.choices[k].trim();
        const hasImg = q.choiceImages?.[k];
        if (!hasText && !hasImg) err(where, `choice ${k} has neither text nor image`);
      }
    }
    if (q.type === 'numeric') {
      const a = typeof q.answer === 'string' ? parseFloat(q.answer) : q.answer;
      if (typeof a !== 'number' || Number.isNaN(a)) err(where, 'numeric needs a numeric answer');
      if (q.tolerance !== undefined && !['number', 'string'].includes(typeof q.tolerance)) err(where, 'tolerance must be a number (relative, 0.05 = 5%) or a string like "5%" / "±0.1"');
      if (typeof q.tolerance === 'number' && (q.tolerance < 0 || q.tolerance > 1)) warn(where, `tolerance ${q.tolerance} is relative; did you mean "±${q.tolerance}" (absolute)?`);
    }
    if (q.type === 'open' && !q.keyPoints?.length) warn(where, 'open question has no keyPoints checklist');
  });
}

const cs = path.join(DATA, 'cheatsheets.json');
if (fs.existsSync(cs)) {
  try {
    const sheets = readJson(cs);
    sheets.forEach((s, i) => {
      if (!s.topic || !s.title || !Array.isArray(s.sections)) err('cheatsheets.json', `sheet ${i} needs topic, title, sections[]`);
      else if (!topicIds.has(s.topic)) warn('cheatsheets.json', `sheet "${s.topic}" not in topics.json`);
    });
  } catch (e) { err('cheatsheets.json', e.message); }
}

if (fs.existsSync(IMG)) {
  for (const f of fs.readdirSync(IMG)) if (!usedImages.has(f) && !f.startsWith('.')) warn('images/', `${f} is not referenced by any question`);
}

warnings.forEach((w) => console.warn(`warn  ${w}`));
errors.forEach((e) => console.error(`ERROR ${e}`));
console.log(`\n${count} questions, ${topicIds.size} topics, ${errors.length} errors, ${warnings.length} warnings. Next free id: ${nextId()}`);
process.exit(errors.length ? 1 : 0);

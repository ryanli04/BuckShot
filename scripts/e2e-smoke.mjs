// Browser smoke test against the built site served under a Pages-style subpath.
// Uses an installed Edge or Chrome via playwright-core (no browser download).
// Questions are picked from the real bank in public/data, so it keeps working as content changes.
//   npm run build && npm run e2e [-- --shots <dir>]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { DATA, IMG, ROOT, loadQuestionFiles, readJson } from './bank-lib.mjs';

const BASE = '/EE_Interview_Prep_Site/';
const PORT = 4174;
const HOST = '127.0.0.1';
const URL = `http://${HOST}:${PORT}${BASE}`;
const shotsIdx = process.argv.indexOf('--shots');
const SHOTS = shotsIdx > 0 ? process.argv[shotsIdx + 1] : path.join(ROOT, 'test-results');
fs.mkdirSync(SHOTS, { recursive: true });

const bank = loadQuestionFiles().flatMap((f) => f.questions).sort((a, b) => a.id - b.id);
const sheets = readJson(path.join(DATA, 'cheatsheets.json'));
const pick = (name, fn) => {
  const q = bank.find(fn);
  if (!q) throw new Error(`bank has no question for: ${name}`);
  return q;
};
const circuitToWave = pick('figure + image choices', (q) => q.type === 'mcq' && q.image && q.choiceImages?.length);
const waveChoice = pick('image choices (second)', (q) => q.type === 'mcq' && q.choiceImages?.length && q.id !== circuitToWave.id);
const prefixed = pick('numeric in kΩ', (q) => q.type === 'numeric' && q.units === 'kΩ');
const absTol = pick('numeric with ±0.5', (q) => q.type === 'numeric' && q.tolerance === '±0.5');
const mvQ = pick('numeric in mV', (q) => q.type === 'numeric' && q.units === 'mV');
const openQ = pick('open with figure + keyPoints', (q) => q.type === 'open' && q.keyPoints?.length && q.image);
const textMcq = pick('text mcq', (q) => q.type === 'mcq' && !q.choiceImages && q.choices?.length === 4);
const first = bank[0].id;
const second = bank[1].id;

const server = spawn(process.execPath, ['scripts/serve-subpath.mjs', '--base', BASE, '--port', String(PORT), '--host', HOST], { cwd: ROOT, stdio: 'pipe' });
await new Promise((r) => server.stdout.once('data', r));

let browser;
for (const channel of ['msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel }); break; } catch { /* try next */ }
}
if (!browser) throw new Error('Could not launch Edge or Chrome');

const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
const problems = [];
page.on('console', (m) => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });
page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
page.on('response', (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
page.on('request', (r) => {
  const u = new globalThis.URL(r.url());
  if (/^https?:$/.test(u.protocol) && u.hostname !== HOST) problems.push(`external request: ${r.url()}`);
});
const fontOf = (sel) => page.locator(sel).first().evaluate((el) => getComputedStyle(el).fontFamily);

let passed = 0;
const step = async (name, fn) => {
  try { await fn(); passed++; console.log(`ok   ${name}`); }
  catch (e) {
    problems.push(`${name}: ${e.message.split('\n')[0]}`);
    console.log(`FAIL ${name}: ${e.message.split('\n').slice(0, 4).join(' | ')}`);
    await page.screenshot({ path: path.join(SHOTS, `fail-${name.replace(/\W+/g, '-')}.png`), fullPage: true }).catch(() => {});
  }
};
const expect = (cond, msg) => { if (!cond) throw new Error(msg); };
const shot = async (name, opts = {}) => {
  await page.waitForTimeout(450);
  // sticky header gets stamped mid-page in full-page captures
  if (opts.fullPage) await page.addStyleTag({ content: '.topbar{position:static!important}' });
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), ...opts });
};
const go = async (hash) => {
  await page.goto(`${URL}#${hash}`);
  await page.waitForLoadState('networkidle');
  await page.waitForSelector('main .page:not(:has(> p.muted:only-child))');
};
const answerNumeric = async (value) => {
  await page.locator('.numeric-field input').fill(String(value));
  await page.keyboard.press('Enter');
};
page.setDefaultTimeout(8000);

await step(`home loads under subpath with ${bank.length} questions`, async () => {
  await go('/');
  await page.waitForSelector('.mode-card');
  const n = await page.locator('.stats-strip > div').first().locator('b').innerText();
  expect(parseInt(n, 10) === bank.length, `question count is ${n}`);
  await shot('home');
});

await step('arcade look is the default, pixel font is bundled', async () => {
  const ds = await page.evaluate(() => ({ ...document.documentElement.dataset }));
  expect(ds.style === 'arcade' && ds.crt === 'true', `dataset ${JSON.stringify(ds)}`);
  await page.waitForSelector('.insert-coin');
  const loaded = await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('12px "Press Start 2P"'); });
  expect(loaded, 'Press Start 2P not loaded');
  expect((await fontOf('h1')).includes('Press Start 2P'), 'heading not in pixel font');
  expect((await fontOf('.lede')).includes('Press Start 2P') === false, 'body copy is in pixel font');
});

await step(`all ${fs.readdirSync(IMG).length} images decode in the browser`, async () => {
  const files = fs.readdirSync(IMG);
  const broken = await page.evaluate(async ({ files, base }) => {
    const bad = [];
    await Promise.all(files.map((f) => new Promise((res) => {
      const img = new Image();
      img.onload = () => { if (!img.naturalWidth) bad.push(f); res(); };
      img.onerror = () => { bad.push(f); res(); };
      img.src = `${base}data/images/${f}`;
    })));
    return bad;
  }, { files, base: BASE });
  expect(broken.length === 0, `broken images: ${broken.join(', ')}`);
});

await step('bank list numbered and filterable', async () => {
  await go('/bank');
  await page.waitForSelector('.bank-row');
  const rows = await page.locator('.bank-row').count();
  expect(rows === bank.length, `rows ${rows} vs ${bank.length}`);
  await page.locator('.tchip', { hasText: 'DC-DC' }).click();
  const filtered = await page.locator('.bank-row').count();
  expect(filtered < rows && filtered > 0, `filter gave ${filtered}/${rows}`);
  await shot('bank');
  await page.locator('.bank-row').first().click();
  await page.waitForSelector('.qcard');
  expect((await page.locator('.hud').innerText()).includes('(filtered)'), 'next does not follow filtered list');
});

await step(`figure + image-choice MCQ (#${circuitToWave.id}): zoom, grid, correct answer`, async () => {
  await go(`/bank/${circuitToWave.id}`);
  await page.waitForSelector('.choices-grid .choice-img');
  expect(await page.locator('.choices-grid .choice-img').count() === circuitToWave.choiceImages.length, 'wrong number of image choices');
  const bg = await page.locator('.qimage .paper').evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg === 'rgb(255, 255, 255)', `figure backing is ${bg}`);
  const fig = await page.locator('.qimage img').evaluate((el) => el.getBoundingClientRect().width);
  expect(fig >= 400, `figure only ${fig}px wide`);
  await page.locator('.qimage .paper-zoom').click();
  await page.waitForSelector('.lightbox');
  await shot('zoom');
  await page.keyboard.press('Escape');
  expect(await page.locator('.lightbox').count() === 0, 'lightbox did not close on Esc');
  await page.locator('.ichoice .zoom-btn').first().click();
  await page.waitForSelector('.lightbox');
  await page.locator('.lightbox-close').click();
  await shot('image-mcq', { fullPage: true });
  await page.keyboard.press('abcdefgh'[circuitToWave.answerIndex]);
  await page.waitForSelector('.verdict.right');
  for (const sel of ['.qprompt', '.choice', '.explain .rich, .explain p, .explain']) {
    expect(!(await fontOf(sel)).includes('Press Start 2P'), `${sel} uses the pixel font`);
  }
  await shot('image-mcq-answered', { fullPage: true });
});

await step(`text MCQ (#${textMcq.id}) with keyboard`, async () => {
  await go(`/bank/${textMcq.id}`);
  await page.keyboard.press(String(textMcq.answerIndex + 1));
  await page.waitForSelector('.verdict.right');
});

const retyped = bank.find((q) => q.sourceId === 'dcdc-066' && q.type === 'mcq');
await step(`progress saved while #${retyped?.id} was numeric still loads and grades it as MCQ`, async () => {
  expect(retyped, 'dcdc-066 is not an MCQ');
  await go('/');
  await page.evaluate((id) => {
    const p = JSON.parse(localStorage.getItem('buckshot:v1') ?? '{"attempts":{}}');
    p.attempts[String(id)] = { seen: 2, correct: 0, last: false, lastAt: Date.now() - 86400000 };
    localStorage.setItem('buckshot:v1', JSON.stringify(p));
  }, retyped.id);
  await page.reload();
  await go(`/bank/${retyped.id}`);
  await page.waitForSelector('.qcard');
  expect((await page.locator('.numeric-field').count()) === 0, 'numeric input still shown');
  await page.keyboard.press(String(retyped.answerIndex + 1));
  await page.waitForSelector('.verdict.right');
  const a = await page.evaluate((id) => JSON.parse(localStorage.getItem('buckshot:v1')).attempts[String(id)], retyped.id);
  expect(a.seen === 3 && a.correct === 1 && a.last === true, `attempt not updated: ${JSON.stringify(a)}`);
});

await step(`numeric in kΩ (#${prefixed.id}) accepts SI-prefixed input`, async () => {
  await go(`/bank/${prefixed.id}`);
  await answerNumeric(`${prefixed.answer}k`);
  await page.waitForSelector('.verdict.right');
  await shot('numeric', { fullPage: true });
});

await step(`numeric ±0.5 absolute tolerance (#${absTol.id})`, async () => {
  await go(`/bank/${absTol.id}`);
  expect((await page.locator('.hint').innerText()).includes('±0.5'), 'tolerance label missing');
  await answerNumeric(absTol.answer + 0.4);
  await page.waitForSelector('.verdict.right');
  await go(`/bank/${absTol.id}`);
  await page.reload();
  await page.waitForSelector('.numeric-field input');
  await answerNumeric(absTol.answer + 1);
  await page.waitForSelector('.verdict.wrong');
});

await step(`numeric wrong answer shows units (#${mvQ.id})`, async () => {
  await go(`/bank/${mvQ.id}`);
  await answerNumeric(mvQ.answer * 10 + 1);
  await page.waitForSelector('.verdict.wrong');
  expect((await page.locator('.verdict .answer').innerText()).includes('mV'), 'answer missing units');
});

const mistakeQ = bank.find((q) => q.commonMistake && q.type === 'numeric');
const noMistakeQ = bank.find((q) => !q.commonMistake && q.type === 'numeric' && q.id !== mistakeQ?.id);
await step(`common mistake callout under the explanation (#${mistakeQ?.id}), both themes, absent when unset`, async () => {
  expect(mistakeQ && noMistakeQ, 'bank has no numeric question with (and without) commonMistake');
  await go(`/bank/${mistakeQ.id}`);
  expect(await page.locator('.mistake').count() === 0, 'callout visible before answering');
  await answerNumeric(mistakeQ.answer);
  await page.waitForSelector('.verdict.right');
  const box = page.locator('.feedback .explain + .mistake, .feedback .keypoints + .mistake');
  expect(await box.count() === 1, 'callout not directly under the explanation');
  expect(/common mistake/i.test(await box.locator('h5').innerText()), 'callout heading missing');
  expect(!(await fontOf('.mistake .rich, .mistake > span')).includes('Press Start 2P'), 'callout body uses the pixel font');
  if (/\$/.test(mistakeQ.commonMistake)) expect(await box.locator('.katex').count() > 0, 'callout math not rendered');
  await shot('common-mistake', { fullPage: true });
  await page.locator('button[aria-label="Toggle theme"]').click();
  expect(await page.evaluate(() => document.documentElement.dataset.theme) === 'light', 'theme not light');
  const light = await box.evaluate((el) => ({ bg: getComputedStyle(el).backgroundColor, fg: getComputedStyle(el).color }));
  expect(light.bg !== light.fg, `light callout unreadable ${JSON.stringify(light)}`);
  await shot('common-mistake-light', { fullPage: true });
  await page.locator('button[aria-label="Toggle theme"]').click();
  await go(`/bank/${noMistakeQ.id}`);
  await answerNumeric(noMistakeQ.answer);
  await page.waitForSelector('.feedback');
  expect(await page.locator('.mistake').count() === 0, `#${noMistakeQ.id} shows a callout without commonMistake`);
});

await step(`open question in bank (#${openQ.id}): model answer + keyPoints`, async () => {
  await go(`/bank/${openQ.id}`);
  await page.locator('button', { hasText: 'Reveal model answer' }).click();
  expect(await page.locator('.checklist label').count() === openQ.keyPoints.length, 'keyPoints mismatch');
  const txt = await page.locator('.explain').first().innerText();
  const model = typeof openQ.answer === 'string' ? openQ.answer : openQ.explanation;
  expect(txt.includes(model.slice(0, 40)), 'model answer not shown');
  await page.locator('.checklist input').first().check();
  await shot('open-question', { fullPage: true });
  await page.locator('button', { hasText: 'I nailed it' }).click();
  await page.waitForSelector('.verdict.right');
});

await step('bank Next steps to the following number', async () => {
  await go(`/bank/${first}`);
  const q = bank[0];
  if (q.type === 'mcq') await page.locator('.choice').first().click();
  else if (q.type === 'numeric') await answerNumeric(q.answer);
  else { await page.locator('button', { hasText: 'Reveal' }).click(); await page.locator('button', { hasText: 'Needs work' }).click(); }
  await page.locator('.btn-next').click();
  await page.waitForURL(new RegExp(`#/bank/${second}$`));
});

const answerCurrent = async (right) => {
  await page.waitForSelector('.qcard');
  const num = parseInt((await page.locator('.qcard .qnum').innerText()).replace('#', ''), 10);
  const q = bank.find((x) => x.id === num);
  if (q.type === 'mcq') {
    const n = await page.locator('.choices .choice').count();
    await page.keyboard.press(String((right ? q.answerIndex : (q.answerIndex + 1) % n) + 1));
  } else await answerNumeric(right ? q.answer : q.answer * 10 + 7);
  await page.waitForSelector(right ? '.verdict.right' : '.verdict.wrong');
};
const livesOn = () => page.locator('.hud .lives svg:has(rect[fill="var(--copper)"])').count();

await step('classic: 3 lives in the HUD, finishing the run is PERFECT!', async () => {
  await go('/play/classic');
  expect((await page.locator('.page-head').innerText()).includes('3 lives'), 'setup copy does not mention 3 lives');
  await page.locator('.segmented button', { hasText: '5' }).first().click();
  await page.locator('.btn-primary', { hasText: 'Start' }).click();
  await page.waitForSelector('.qcard');
  expect(await page.locator('.hud .lives svg').count() === 3, 'classic HUD does not show 3 lives');
  for (let k = 0; k < 5; k++) {
    await answerCurrent(true);
    if (k === 1) { await page.evaluate(() => window.scrollTo(0, 0)); await shot('classic-run'); }
    await page.locator('.btn-next').click();
  }
  await page.waitForSelector('.big-score');
  expect((await page.locator('.game-over').innerText()).toUpperCase() === 'PERFECT!', 'no PERFECT! banner after 5/5');
  expect(await page.locator('.hiscore-table li.me').count() === 1, 'run not highlighted in high scores');
  await shot('classic-results');
});

await step('classic: a miss costs a life but the run can still clear', async () => {
  await go('/');
  await go('/play/classic');
  await page.locator('.segmented button', { hasText: '5' }).first().click();
  await page.locator('.btn-primary', { hasText: 'Start' }).click();
  await answerCurrent(false);
  expect(await livesOn() === 2, 'wrong answer did not cost a life');
  await page.locator('.btn-next').click();
  for (let k = 1; k < 5; k++) { await answerCurrent(true); await page.locator('.btn-next').click(); }
  await page.waitForSelector('.big-score');
  expect((await page.locator('.game-over').innerText()).toUpperCase() === 'STAGE CLEAR', 'no STAGE CLEAR after 4/5');
});

await step('classic: losing all 3 lives is GAME OVER', async () => {
  await go('/');
  await go('/play/classic');
  await page.locator('.segmented button', { hasText: '10' }).first().click();
  await page.locator('.btn-primary', { hasText: 'Start' }).click();
  for (let k = 0; k < 3; k++) {
    await answerCurrent(false);
    if (k === 2) expect(/see results/i.test(await page.locator('.btn-next').innerText()), 'last life lost but Next not "See results"');
    await page.locator('.btn-next').click();
  }
  await page.waitForSelector('.big-score');
  expect((await page.locator('.game-over').innerText()).toUpperCase() === 'GAME OVER', 'no GAME OVER after 3 misses');
  expect((await page.locator('.results-stats').innerText()).includes('0/3'), 'lives left not shown as 0/3');
  await shot('classic-game-over');
});

await step('endless: no lives, runs until End run, then results + high scores', async () => {
  await go('/play/endless');
  await page.locator('.btn-primary', { hasText: 'Start' }).click();
  await page.waitForSelector('.qcard');
  expect(await page.locator('.hud .lives').count() === 0, 'endless HUD shows lives');
  const total = 12;
  for (let k = 0; k < total; k++) {
    await answerCurrent(k < 4);
    await page.locator('.btn-next').click();
  }
  await page.waitForSelector('.qcard');
  expect(await page.locator('.big-score').count() === 0, 'endless ended on its own after misses');
  expect((await page.locator('.hud .answered').innerText()).startsWith(String(total)), 'answered counter wrong');
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('endless-run');
  await page.locator('.hud .end-run').click();
  await page.waitForSelector('.big-score');
  const stats = await page.locator('.results-stats').innerText();
  expect(/answered/i.test(stats) && /best streak/i.test(stats) && stats.includes(String(total)), `endless results stats: ${stats}`);
  expect((await page.locator('.game-over').innerText()).toUpperCase() === 'FINAL SCORE', 'no FINAL SCORE banner');
  expect(await page.locator('.hiscore-table li.me').count() === 1, 'endless run not on the high-score table');
  await shot('endless-results');
});

await step(`all ${sheets.length} cheat sheets render KaTeX without errors`, async () => {
  let total = 0;
  for (const s of sheets) {
    await go(`/study/${s.topic}`);
    await page.waitForSelector('.sheet-section');
    const errs = await page.locator('.katex-error').count();
    expect(errs === 0, `${errs} KaTeX errors on ${s.topic}`);
    if (s === sheets[0]) expect(!(await fontOf('.formula-tex .katex')).includes('Press Start 2P'), 'KaTeX uses the pixel font');
    total += await page.locator('.formula-tex .katex').count();
  }
  const expected = sheets.reduce((n, s) => n + s.sections.reduce((m, x) => m + x.items.filter((i) => i.tex).length, 0), 0);
  expect(total === expected, `rendered ${total} of ${expected} formulas`);
  await go(`/study/${sheets.find((s) => s.topic === 'dc-dc-converters')?.topic ?? sheets[0].topic}`);
  await shot('study', { fullPage: true });
  await go('/study');
  await shot('study-index');
});

await step('design interview self-grade', async () => {
  await go('/design');
  await page.locator('textarea').fill('Small hot loop, input cap close to FETs, Kelvin feedback.');
  await page.locator('button', { hasText: 'Reveal model answer' }).click();
  await page.locator('.checklist input').first().check();
  await page.locator('.checklist input').nth(1).check();
  await shot('design', { fullPage: true });
  await page.locator('button', { hasText: 'Lock in' }).click();
  await page.waitForSelector('.reveal .verdict');
});

await step('profile shows stats and survives reload', async () => {
  await go('/profile');
  const txt = await page.locator('.stats-strip').innerText();
  expect(/\d+%/.test(txt), 'no accuracy shown');
  await page.reload();
  await page.waitForSelector('.topic-bar');
  const saved = await page.evaluate(() => localStorage.getItem('buckshot:v1'));
  expect(saved && JSON.parse(saved).runs.length >= 2, 'runs not persisted');
});

await step('player name: Player/P1 by default, custom name drives avatar + high-score initials', async () => {
  await go('/');
  expect((await page.locator('.hiscore-table .hiscore-name').first().innerText()) === 'P1', 'default high-score initials not P1');
  await go('/profile');
  expect((await page.locator('.profile-head h1').innerText()) === 'Player', 'default name is not Player');
  expect((await page.locator('.avatar').innerText()) === 'P1', 'default avatar is not P1');
  expect(!/ryan|\bamd\b/i.test(await page.locator('body').innerText()), 'page still mentions Ryan/AMD');
  await page.locator('.name-input').fill('Ada Lovelace');
  await page.reload();
  await page.waitForSelector('.topic-bar');
  expect((await page.locator('.name-input').inputValue()) === 'Ada Lovelace', 'name not persisted');
  expect((await page.locator('.profile-head h1').innerText()) === 'Ada Lovelace', 'heading not updated');
  expect((await page.locator('.avatar').innerText()) === 'AL', 'avatar initials not AL');
  await shot('profile', { fullPage: true });
  await go('/');
  expect((await page.locator('.hiscore-table .hiscore-name').first().innerText()) === 'ADL', 'high-score initials not ADL');
  await go('/profile');
  await page.locator('.name-input').fill('');
  expect((await page.locator('.avatar').innerText()) === 'P1', 'clearing name did not fall back to P1');
});

await step('no personal names in visible copy', async () => {
  for (const path of ['/', '/about', '/bank/7']) {
    await go(path);
    expect(!/ryan|\bamd\b/i.test(await page.locator('body').innerText()), `${path} mentions Ryan/AMD`);
  }
});

await step(`light theme keeps image choices on white (#${waveChoice.id})`, async () => {
  await go(`/bank/${waveChoice.id}`);
  await page.locator('button[aria-label="Toggle theme"]').click();
  expect(await page.evaluate(() => document.documentElement.dataset.theme) === 'light', 'theme not light');
  const bg = await page.locator('.choice-img .paper').first().evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg === 'rgb(255, 255, 255)', `choice backing is ${bg}`);
  await shot('light-waveform-mcq', { fullPage: true });
  await page.locator('button[aria-label="Toggle theme"]').click();
});

await step('reduced motion stops the blinking', async () => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await go('/');
  const anim = await page.locator('.insert-coin').evaluate((el) => getComputedStyle(el).animationName);
  expect(anim === 'none', `insert-coin still animates: ${anim}`);
  await page.emulateMedia({ reducedMotion: null });
});

await step('settings: CRT toggle, modern look selectable and persisted', async () => {
  await go('/profile');
  await page.locator('.settings .toggle', { hasText: 'CRT' }).locator('input').uncheck();
  expect(await page.evaluate(() => document.documentElement.dataset.crt) === 'false', 'CRT did not turn off');
  expect(await page.locator('.crt-glass').evaluate((el) => getComputedStyle(el).display) === 'none', 'scanlines still shown');
  await page.locator('.settings .toggle', { hasText: 'CRT' }).locator('input').check();
  await page.locator('.settings .segmented button', { hasText: 'Modern' }).click();
  await page.reload();
  await page.waitForSelector('.settings');
  expect(await page.evaluate(() => document.documentElement.dataset.style) === 'modern', 'modern look not persisted');
  await go('/');
  expect(!(await fontOf('h1')).includes('Press Start 2P'), 'modern look still uses the pixel font');
  expect(await page.locator('.insert-coin').count() === 0, 'arcade hero shown in modern look');
  await shot('modern-home');
  await page.locator('button[aria-label="Toggle arcade look"]').click();
  expect(await page.evaluate(() => document.documentElement.dataset.style) === 'arcade', 'top-bar toggle did not switch back');
});

await step('mobile layout', async () => {
  await page.setViewportSize({ width: 390, height: 844 });
  await go(`/bank/${circuitToWave.id}`);
  await shot('mobile-image-mcq', { fullPage: true });
});

const fenced = (s) => [...(s ?? '').matchAll(/```[^\n]*\n([\s\S]*?)```/g)].flatMap((m) => m[1].split('\n'));
const codeQ = bank.filter((q) => q.type === 'mcq' && /```python/.test(q.prompt))
  .sort((a, b) => Math.max(...fenced(b.prompt).map((l) => l.length)) - Math.max(...fenced(a.prompt).map((l) => l.length)))[0];
await step(`code blocks (#${codeQ?.id}): monospace, indentation kept, scroll inside the card on mobile, both themes`, async () => {
  expect(codeQ, 'no MCQ with a python code block');
  await go(`/bank/${codeQ.id}`);
  const pre = page.locator('.qprompt pre.code-block').first();
  await pre.waitFor();
  const info = await pre.evaluate((el) => {
    const cs = getComputedStyle(el);
    return { font: cs.fontFamily, ws: cs.whiteSpace, ox: cs.overflowX, lig: cs.fontVariantLigatures, text: el.textContent, sw: el.scrollWidth, cw: el.clientWidth };
  });
  expect(info.lig === 'none', `code ligatures are ${info.lig}`);
  expect(/mono|consolas|cascadia/i.test(info.font) && !info.font.includes('Press Start 2P'), `code font is ${info.font}`);
  expect(info.ws === 'pre' && info.ox === 'auto', `white-space ${info.ws}, overflow-x ${info.ox}`);
  expect(info.text.includes(fenced(codeQ.prompt).find((l) => /^\s{4}\S/.test(l)) ?? '\n'), 'indentation not preserved');
  expect(info.sw > info.cw, `long code line does not scroll (${info.sw} <= ${info.cw})`);
  const pageW = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(pageW <= 390, `page overflows sideways (${pageW}px)`);
  expect(await page.locator('.qprompt .tok-kw, .qprompt .tok-str, .qprompt .tok-fn').count() > 0, 'no syntax highlighting');
  await shot('mobile-code', { fullPage: true });
  await page.locator('button[aria-label="Toggle theme"]').click();
  const light = await pre.evaluate((el) => ({ bg: getComputedStyle(el).backgroundColor, fg: getComputedStyle(el).color }));
  expect(light.bg !== light.fg && light.bg !== 'rgba(0, 0, 0, 0)', `light code block ${JSON.stringify(light)}`);
  await shot('mobile-code-light', { fullPage: true });
  await page.locator('button[aria-label="Toggle theme"]').click();
  const pySheet = sheets.find((s) => s.sections.some((x) => x.items.some((i) => i.note?.includes('```'))));
  expect(pySheet, 'no cheat sheet with code snippets');
  await go(`/study/${pySheet.topic}`);
  const want = pySheet.sections.reduce((n, x) => n + x.items.filter((i) => i.note?.includes('```')).length, 0);
  expect(await page.locator('.formula-note pre.code-block').count() === want, 'cheat-sheet snippets not rendered as code');
});

await browser.close();
server.kill();
console.log(`\n${passed} steps passed, ${problems.length} problems`);
problems.forEach((p) => console.log(`  - ${p}`));
process.exit(problems.length ? 1 : 0);

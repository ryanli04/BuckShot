// Builds a clean copy of the repo for uploading through the GitHub web UI, split into batches
// because the browser upload accepts at most 100 files at a time.
// Usage: npm run upload-folder [-- --out <dir>]   (default: ../EE_Interview_Prep_Site_upload)
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './bank-lib.mjs';

const LIMIT = 100;
const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', 'test-results', '.vite']);
const SKIP_FILE = /(\.tsbuildinfo|\.log|\.DS_Store)$/;
const IMAGES = 'public/data/images/';

const i = process.argv.indexOf('--out');
const out = path.resolve(i > 0 ? process.argv[i + 1] : path.join(ROOT, '..', `${path.basename(ROOT)}_upload`));
if (out === ROOT || out.startsWith(ROOT + path.sep)) throw new Error('Output folder must be outside the project');

const files = [];
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, e.name);
    const rel = path.relative(ROOT, abs).replace(/\\/g, '/');
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(abs); }
    else if (!SKIP_FILE.test(e.name)) files.push(rel);
  }
};
walk(ROOT);

const images = files.filter((f) => f.startsWith(IMAGES)).sort();
const site = files.filter((f) => !f.startsWith(IMAGES)).sort();
if (site.length > LIMIT) throw new Error(`site batch has ${site.length} files, over the ${LIMIT}-file upload limit`);
for (const need of ['.github/workflows/deploy.yml', 'package-lock.json', 'package.json']) {
  if (!site.includes(need)) throw new Error(`missing ${need}`);
}

const nImg = Math.ceil(images.length / LIMIT);
const per = Math.ceil(images.length / Math.max(1, nImg));
const batches = [];
for (let k = 0; k < nImg; k++) batches.push({ name: `${k + 1}-images-${'abcdefghij'[k]}`, files: images.slice(k * per, (k + 1) * per) });
batches.push({ name: `${nImg + 1}-site`, files: site });

fs.rmSync(out, { recursive: true, force: true });
for (const b of batches) {
  for (const f of b.files) {
    const dest = path.join(out, b.name, f);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(path.join(ROOT, f), dest);
  }
}
console.log(`Upload folder: ${out}`);
for (const b of batches) console.log(`  ${b.name}: ${b.files.length} files`);
console.log('Upload the batches in that order (see README, "Deploy to GitHub Pages").');

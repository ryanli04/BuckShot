// Serves dist/ under a subpath, the way GitHub Pages serves a project site at /<repo>/.
// Usage: npm run preview:pages [-- --base /my-repo/ --port 4173 --host 127.0.0.1]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './bank-lib.mjs';

const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : def;
};
const base = `/${arg('base', '/EE_Interview_Prep_Site/').replace(/^\/|\/$/g, '')}/`;
const port = Number(arg('port', 4173));
// Loopback only: binding all interfaces triggers the Windows Firewall prompt.
const host = arg('host', '127.0.0.1');
const dist = path.join(ROOT, 'dist');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf' };

http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (url === base.slice(0, -1)) { res.writeHead(301, { Location: base }); return res.end(); }
  if (!url.startsWith(base)) { res.writeHead(404); return res.end(`Not found. The site is at ${base}`); }
  let file = path.join(dist, url.slice(base.length));
  if (!file.startsWith(dist)) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) { res.writeHead(404); return res.end('404'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(port, host, () => console.log(`Serving dist/ at http://${host}:${port}${base}`));

// Servidor local que imita a publicação: o site numa subpasta (padrão /ravena/), 404 próprio.
// Uso: node scripts/servir.mjs [porta]
// GitHub Pages: SITE_BASE=/Site-Ravena/ OUT_DIR=dist node scripts/servir.mjs 4610
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raiz = path.resolve(app, process.env.OUT_DIR || '../ravena');
const BASE = process.env.SITE_BASE || '/ravena/';
const porta = Number(process.argv[2] || 4610);
const tipos = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', avif: 'image/avif', webp: 'image/webp', woff2: 'font/woff2', bin: 'application/octet-stream', json: 'application/json', mjs: 'text/javascript', txt: 'text/plain', mp4: 'video/mp4', webm: 'video/webm' };
http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/' || url === BASE.slice(0, -1)) { res.writeHead(301, { Location: BASE }); return res.end(); }
  if (!url.startsWith(BASE)) { res.writeHead(404); return res.end('fora da subpasta'); }
  let f = path.join(raiz, url.slice(BASE.length));
  if (!f.startsWith(raiz)) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { res.writeHead(404, { 'content-type': tipos.html }); return res.end(fs.readFileSync(path.join(raiz, '404.html'))); }
  res.writeHead(200, { 'content-type': tipos[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(f).pipe(res);
}).listen(porta, () => console.log(`http://localhost:${porta}${BASE}`));

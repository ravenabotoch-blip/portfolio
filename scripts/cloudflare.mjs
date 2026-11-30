// Depois do build com SITE_BASE=/ OUT_DIR=dist: junta o painel (admin/) e os arquivos do
// Cloudflare Pages (_headers, robots.txt) na pasta publicada. A API do painel fica em functions/.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(raiz, 'dist');
if (!fs.existsSync(path.join(dist, 'index.html'))) { console.error('[cloudflare] rode o build antes (dist/ vazio).'); process.exit(1); }
fs.cpSync(path.join(raiz, 'admin'), path.join(dist, 'admin'), { recursive: true });
for (const f of fs.readdirSync(path.join(raiz, 'cloudflare'))) fs.copyFileSync(path.join(raiz, 'cloudflare', f), path.join(dist, f));
console.log('[cloudflare] painel e _headers prontos em dist/');

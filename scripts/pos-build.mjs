// Pós-build (roda depois de `astro build`, saída em ../ravena):
// 1. Confere que nenhum link/asset aponta para a raiz do domínio fora de /ravena/.
// 2. Declara no index.html (via <link rel="alternate">, que o navegador não baixa) os
//    arquivos carregados só em tempo de execução — chunks JS, nuvens de pontos, árvore,
//    flores, vídeos — para que a publicação por página leve todos eles junto.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Alvo padrão: subpasta /ravena/ do awesomic.app. GitHub Pages: SITE_BASE=/<repositório>/ OUT_DIR=dist.
// Cloudflare: SITE_BASE=/ OUT_DIR=dist.
const saida = path.resolve(raiz, process.env.OUT_DIR || '../ravena');
const BASE = process.env.SITE_BASE || '/ravena/';
const B = BASE.replace(/[/.*+?^${}()|[\]\\-]/g, '\\$&'); // BASE escapado para regex
// Só o awesomic.app publica página por página (saída padrão ../ravena); nos outros hosts a pasta inteira vai junto.
const porPagina = !process.env.OUT_DIR;
const disco = (url) => path.join(saida, url.slice(BASE.length));
const listar = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.name.startsWith('.') || (d === saida && ['admin', 'functions'].includes(e.name)) ? [] : e.isDirectory() ? listar(path.join(d, e.name)) : [path.join(d, e.name)]));
const arquivos = listar(saida).map((f) => BASE + path.relative(saida, f).split(path.sep).join('/'));
const htmls = arquivos.filter((f) => f.endsWith('.html'));

const erros = [];
const referenciados = new Set();
for (const h of htmls) {
  const html = fs.readFileSync(disco(h), 'utf8');
  for (const m of html.matchAll(/(?:href|src|poster|content|data-src|data-svg)="([^"]+)"/g)) {
    const u = m[1];
    if (u.startsWith('/') && !u.startsWith('//')) { if (!u.startsWith(BASE)) erros.push(`${h}: ${u}`); referenciados.add(u.split(/[?#]/)[0]); }
  }
  for (const m of html.matchAll(/srcset="([^"]+)"/g)) m[1].split(',').forEach((p) => { const u = p.trim().split(/\s+/)[0]; if (u.startsWith('/')) { if (!u.startsWith(BASE)) erros.push(`${h}: ${u}`); referenciados.add(u); } });
  for (const m of html.matchAll(/url\((['"]?)(\/[^)'"]+)\1\)/g)) { if (!m[2].startsWith(BASE)) erros.push(`${h}: url(${m[2]})`); }
}
for (const js of BASE === '/' ? [] : arquivos.filter((f) => f.endsWith('.js'))) {
  const src = fs.readFileSync(disco(js), 'utf8');
  for (const m of src.matchAll(/["'`](\/[A-Za-z_][\w-]*\/[\w./-]+\.(?:bin|svg|png|jpg|avif|webp|mp4|webm|json|woff2|js))["'`]/g)) if (!m[1].startsWith(BASE)) erros.push(`${js}: ${m[1]}`);
}
if (erros.length) { console.error(`[pos-build] URLs fora de ${BASE}:\n  ` + erros.join('\n  ')); process.exit(1); }

// Versão de publicação: o host guarda arquivos (inclusive erros 404) por 4 h no navegador.
// Cada build ganha links novos (?v=...), então ninguém fica preso a uma cópia velha.
const VERSAO = Date.now().toString(36);
const versionar = (html) => html
  // os módulos JS em _astro/ já têm hash no nome e não podem ganhar ?v= (o módulo seria carregado duas vezes)
  .replace(new RegExp(`((?:href|src|data-arvore|poster)=")(${B}(?!_astro\\/)[^"?#]+\\.[a-z0-9]{2,5})(")`, 'g'), `$1$2?v=${VERSAO}$3`)
  .replace(/(srcset=")([^"]+)(")/g, (_, a, lista, c) => a + lista.split(',').map((it) => it.trim().replace(new RegExp(`^(${B}[^\\s?]+\\.[a-z0-9]{2,5})`), `$1?v=${VERSAO}`)).join(', ') + c)
  .replace(new RegExp(`url\\((['"]?)(${B}[^)'"?]+)\\1\\)`, 'g'), `url($1$2?v=${VERSAO}$1)`)
  .replace('<html ', `<html data-v="${VERSAO}" `);
// Módulos JS: um import map aponta cada arquivo de _astro/ para a versão ?v= desta publicação.
// Assim o navegador nunca reaproveita uma cópia velha (ou um erro guardado), e cada módulo
// continua carregando uma vez só (as importações internas passam pelo mesmo mapa).
const modulos = arquivos.filter((f) => f.startsWith(BASE + '_astro/') && f.endsWith('.js'));
const mapa = JSON.stringify({ imports: Object.fromEntries(modulos.map((m) => [m, `${m}?v=${VERSAO}`])) });
const comMapa = (html) => html.replace(new RegExp(`<script type="module" src="(${B}_astro\\/[^"?]+\\.js)"><\\/script>`, 'g'),
  (_, src) => `<script type="importmap">${mapa}</script><script type="module">import "${src}";</script>`);
for (const h of htmls) {
  const f = disco(h);
  fs.writeFileSync(f, comMapa(fs.readFileSync(f, 'utf8')));
  fs.writeFileSync(f, versionar(fs.readFileSync(f, 'utf8').replace(/<!--runtime-assets-->[\s\S]*?<!--\/runtime-assets-->/, '')));
}

const tipo = (f) => ({ js: 'text/javascript', css: 'text/css', bin: 'application/octet-stream', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', avif: 'image/avif', webp: 'image/webp', mp4: 'video/mp4', webm: 'video/webm', woff2: 'font/woff2', txt: 'text/plain', json: 'application/json' })[f.split('.').pop()] || 'application/octet-stream';
const faltando = !porPagina ? [] : arquivos.filter((f) => !f.endsWith('.html') && !f.endsWith('somic.site.json'));
const indice = path.join(saida, 'index.html');
let html = fs.readFileSync(indice, 'utf8').replace(/<!--runtime-assets-->[\s\S]*?<!--\/runtime-assets-->/, '');
const links = faltando.length === 0 ? '' : faltando.map((f) => `<link rel="alternate" type="${tipo(f)}" href="${f}">`).join('');
if (links) html = html.replace('</head>', `<!--runtime-assets-->${links}<!--/runtime-assets--></head>`);
fs.writeFileSync(indice, html);
const total = arquivos.reduce((s, f) => s + fs.statSync(disco(f)).size, 0);
console.log(`[pos-build] versão ${VERSAO} · ${arquivos.length} arquivos (${(total / 1024 / 1024).toFixed(2)} MB) · ${faltando.length} declarados para a publicação · nenhuma URL fora de ${BASE}`);

// Placeholder procedural de public/ilustracoes/arvore.svg
// Árvore de copa larga e raízes aparentes, desenhada só com linhas de contorno
// (curvas de nível) — traço verde #5FA777, sem preenchimento, 16:9.
//
// Como funciona: um esqueleto de galhos por ramificação recursiva vira um campo de
// distância (madeira) e um campo de "morros" (copa). As curvas de nível dos dois campos,
// extraídas por marching squares, formam o desenho. Os galhos principais terminam nos
// 7 marcadores definidos em src/content/site.json (focos.itens[].marcador).
//
// Só roda se o arquivo não existir (o asset final nunca é sobrescrito). --force regenera.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const destino = path.join(raiz, 'public/ilustracoes/arvore.svg');
const force = process.argv.includes('--force');
if (fs.existsSync(destino) && !force) { console.log('[arvore] arvore.svg já existe — mantido.'); process.exit(0); }

const site = JSON.parse(fs.readFileSync(path.join(raiz, 'src/content/site.json'), 'utf8'));
const W = 1600, H = 900;
const marcadores = site.focos.itens.map((f) => [f.marcador.x * W, f.marcador.y * H]);

function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const r = rng(2025);
const rand = (a, b) => a + (b - a) * r();

// ---------- ruído de gradiente 2D ----------
const perm = new Uint8Array(512); { const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) perm[i] = p[i & 255]; }
const grad = (h, x, y) => { const a = (h / 256) * Math.PI * 2; return Math.cos(a) * x + Math.sin(a) * y; };
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
function ruido(x, y) {
  const X = Math.floor(x) & 255, Y = Math.floor(y) & 255; x -= Math.floor(x); y -= Math.floor(y);
  const u = fade(x), v = fade(y);
  const aa = perm[perm[X] + Y], ab = perm[perm[X] + Y + 1], ba = perm[perm[X + 1] + Y], bb = perm[perm[X + 1] + Y + 1];
  const l1 = grad(aa, x, y) + u * (grad(ba, x - 1, y) - grad(aa, x, y));
  const l2 = grad(ab, x, y - 1) + u * (grad(bb, x - 1, y - 1) - grad(ab, x, y - 1));
  return l1 + v * (l2 - l1);
}

// ---------- esqueleto ----------
const segs = []; // {ax,ay,bx,by,r0,r1}
const pontas = []; // pontas de galhos para a copa
function curva(p0, p1, p2, r0, r1, passos = 10) {
  let prev = p0;
  for (let i = 1; i <= passos; i++) {
    const t = i / passos, it = 1 - t;
    const x = it * it * p0[0] + 2 * it * t * p1[0] + t * t * p2[0];
    const y = it * it * p0[1] + 2 * it * t * p1[1] + t * t * p2[1];
    const ra = r0 + (r1 - r0) * ((i - 1) / passos), rb = r0 + (r1 - r0) * t;
    segs.push({ ax: prev[0], ay: prev[1], bx: x, by: y, r0: ra, r1: rb });
    prev = [x, y];
  }
}
const TETO = 118, LADO = 150;
function galho(p, ang, len, rad, prof) {
  let fim = [p[0] + Math.sin(ang) * len, p[1] - Math.cos(ang) * len];
  // mantém a copa dentro do quadro: galhos não passam do teto nem das laterais
  if (fim[1] < TETO) { const k = (p[1] - TETO) / Math.max(1, p[1] - fim[1]); fim = [p[0] + (fim[0] - p[0]) * Math.max(0.2, k), Math.max(TETO, fim[1])]; len *= Math.max(0.2, k); }
  fim[0] = Math.min(W - LADO, Math.max(LADO, fim[0]));
  const meio = [(p[0] + fim[0]) / 2 + Math.cos(ang) * len * rand(-0.18, 0.18), (p[1] + fim[1]) / 2 + Math.sin(ang) * len * rand(-0.12, 0.12)];
  const rf = Math.max(2.3, rad * 0.62);
  curva(p, meio, fim, rad, rf, 6);
  if (prof <= 0 || len < 26) { pontas.push([fim[0], fim[1], Math.min(rand(34, 58), fim[1] - 52)]); return; }
  const filhos = r() < 0.35 ? 3 : 2;
  for (let k = 0; k < filhos; k++) {
    const desvio = (k - (filhos - 1) / 2) * rand(0.42, 0.62) + rand(-0.12, 0.12);
    galho(fim, ang + desvio * 0.9 - Math.sin(ang) * 0.08, len * rand(0.62, 0.76), rf * 0.86, prof - 1);
  }
}

const chao = 760;
const base = [800, chao + 8], forquilha = [794, 548];
// tronco levemente sinuoso
curva(base, [812, 660], forquilha, 34, 22, 14);
// galhos principais: da parte alta do tronco até cada marcador
marcadores.forEach(([mx, my], i) => {
  const t = 0.15 + (i % 3) * 0.18;
  const ini = [forquilha[0] + (mx - 800) * 0.02, forquilha[1] + 40 * t];
  const ctrl = [ini[0] + (mx - ini[0]) * 0.35, ini[1] + (my - ini[1]) * 0.85 - 30];
  const espessura = 15 - Math.abs(mx - 800) / 160;
  curva(ini, ctrl, [mx, my], espessura, 5.5, 14);
  // ramos secundários saindo do galho principal e da ponta
  const ang = Math.atan2(mx - ini[0], -(my - ini[1]));
  for (let k = 0; k < 2; k++) {
    const u = 0.55 + k * 0.22;
    const px = (1 - u) * (1 - u) * ini[0] + 2 * (1 - u) * u * ctrl[0] + u * u * mx;
    const py = (1 - u) * (1 - u) * ini[1] + 2 * (1 - u) * u * ctrl[1] + u * u * my;
    galho([px, py], ang + (k ? -0.7 : 0.75) + rand(-0.15, 0.15), rand(70, 120), 6, 2);
  }
  galho([mx, my], ang + rand(-0.35, 0.35), rand(60, 95), 5, 2);
});
// raízes aparentes
const raizes = [[-1.92, 230, 19], [-1.5, 150, 15], [1.45, 160, 15], [1.9, 250, 18], [-2.4, 120, 11], [2.42, 130, 11]];
function raizRec(p, ang, len, rad, prof) {
  const fim = [p[0] + Math.sin(ang) * len, p[1] - Math.cos(ang) * len];
  const meio = [(p[0] + fim[0]) / 2, (p[1] + fim[1]) / 2 - len * 0.12];
  curva(p, meio, fim, rad, Math.max(2.6, rad * 0.45), 8);
  if (prof > 0) { raizRec(fim, ang + rand(-0.35, 0.15), len * 0.6, Math.max(2.6, rad * 0.45), prof - 1); if (r() < 0.45) raizRec(fim, ang + rand(0.2, 0.5), len * 0.45, Math.max(2.6, rad * 0.4), prof - 1); }
}
raizes.forEach(([a, l, rr]) => raizRec([800 + Math.sin(a) * 20, chao - 4], a, l, rr, 1));

// ---------- copa: morros nas pontas, nos marcadores e preenchendo uma elipse larga ----------
const morros = [];
pontas.forEach(([x, y, R]) => morros.push([x, y, R]));
marcadores.forEach(([x, y]) => morros.push([x, y, Math.min(84, y - 50)]));
for (let k = 0; k < 34; k++) {
  const a = r() * Math.PI * 2, d = Math.sqrt(r());
  const x = 800 + Math.cos(a) * d * 500, y = 340 + Math.sin(a) * d * 140;
  morros.push([x, y, Math.min(rand(64, 100), y - 56)]);
}

const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
function campoMadeira(x, y) {
  let v = -1e9;
  for (const s of segs) {
    const m = Math.max(s.r0, s.r1) + 30;
    if (x < Math.min(s.ax, s.bx) - m || x > Math.max(s.ax, s.bx) + m || y < Math.min(s.ay, s.by) - m || y > Math.max(s.ay, s.by) + m) continue;
    const dx = s.bx - s.ax, dy = s.by - s.ay, l2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (y - s.ay) * dy) / l2));
    const d = Math.hypot(x - (s.ax + dx * t), y - (s.ay + dy * t));
    v = smax(v, s.r0 + (s.r1 - s.r0) * t - d, 7);
  }
  return v + ruido(x / 60, y / 60) * 0.5;
}
function campoCopa(x, y) {
  let v = -1e9;
  for (const [cx, cy, R] of morros) {
    if (Math.abs(x - cx) > R + 60 || Math.abs(y - cy) > R + 60) continue;
    v = smax(v, R - Math.hypot(x - cx, y - cy), 46);
  }
  return v + ruido(x / 110, y / 110) * 16 + ruido(x / 34 + 9, y / 34) * 4.5;
}

// ---------- marching squares ----------
const passo = 2.5, nx = Math.ceil(W / passo) + 1, ny = Math.ceil(H / passo) + 1;
const gradeM = new Float32Array(nx * ny), gradeC = new Float32Array(nx * ny);
for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = i * passo, y = j * passo; gradeM[j * nx + i] = campoMadeira(x, y); gradeC[j * nx + i] = campoCopa(x, y); }

function contornos(grade, nivel, mascara) {
  const segsOut = [];
  const P = (i, j) => grade[j * nx + i];
  const interp = (x1, y1, v1, x2, y2, v2) => { const t = (nivel - v1) / (v2 - v1 || 1e-9); return [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t]; };
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    if (mascara && !mascara(i, j)) continue;
    const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1);
    const idx = (a > nivel ? 8 : 0) | (b > nivel ? 4 : 0) | (c > nivel ? 2 : 0) | (d > nivel ? 1 : 0);
    if (idx === 0 || idx === 15) continue;
    const x = i * passo, y = j * passo;
    const top = () => interp(x, y, a, x + passo, y, b), right = () => interp(x + passo, y, b, x + passo, y + passo, c);
    const bottom = () => interp(x, y + passo, d, x + passo, y + passo, c), left = () => interp(x, y, a, x, y + passo, d);
    const add = (p, q) => segsOut.push([p, q]);
    switch (idx) {
      case 1: case 14: add(left(), bottom()); break;
      case 2: case 13: add(bottom(), right()); break;
      case 3: case 12: add(left(), right()); break;
      case 4: case 11: add(top(), right()); break;
      case 6: case 9: add(top(), bottom()); break;
      case 7: case 8: add(left(), top()); break;
      case 5: add(left(), top()); add(bottom(), right()); break;
      case 10: add(top(), right()); add(left(), bottom()); break;
    }
  }
  // encadeia segmentos em polilinhas
  const chave = (p) => `${Math.round(p[0] * 100)},${Math.round(p[1] * 100)}`;
  const mapa = new Map();
  segsOut.forEach((s, k) => { for (const e of [0, 1]) { const ch = chave(s[e]); if (!mapa.has(ch)) mapa.set(ch, []); mapa.get(ch).push([k, e]); } });
  const usado = new Uint8Array(segsOut.length), linhas = [];
  for (let k = 0; k < segsOut.length; k++) {
    if (usado[k]) continue; usado[k] = 1;
    const linha = [segsOut[k][0], segsOut[k][1]];
    for (const dir of [1, 0]) {
      let ponta = dir ? linha[linha.length - 1] : linha[0];
      for (;;) {
        const viz = (mapa.get(chave(ponta)) || []).find(([s]) => !usado[s]);
        if (!viz) break;
        usado[viz[0]] = 1; const outro = segsOut[viz[0]][1 - viz[1]];
        if (dir) linha.push(outro); else linha.unshift(outro);
        ponta = outro;
      }
    }
    linhas.push(linha);
  }
  return linhas;
}
function rdp(pts, eps) {
  if (pts.length < 3) return pts;
  const ini = pts[0], fim = pts[pts.length - 1];
  if (Math.hypot(ini[0] - fim[0], ini[1] - fim[1]) < 0.5) {
    // laço fechado: divide no ponto mais distante do início
    let k = 1, dm = 0;
    for (let i = 1; i < pts.length - 1; i++) { const d = Math.hypot(pts[i][0] - ini[0], pts[i][1] - ini[1]); if (d > dm) { dm = d; k = i; } }
    return [...rdpAberto(pts.slice(0, k + 1), eps).slice(0, -1), ...rdpAberto(pts.slice(k), eps)];
  }
  return rdpAberto(pts, eps);
}
function rdpAberto(pts, eps) {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts[pts.length - 1]];
  let dmax = 0, idx = 0;
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1e-9;
  for (let i = 1; i < pts.length - 1; i++) { const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + b[0] * a[1] - b[1] * a[0]) / L; if (d > dmax) { dmax = d; idx = i; } }
  if (dmax > eps) return [...rdpAberto(pts.slice(0, idx + 1), eps).slice(0, -1), ...rdpAberto(pts.slice(idx), eps)];
  return [a, b];
}
function comprimento(l) { let s = 0; for (let i = 1; i < l.length; i++) s += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); return s; }
// suaviza a polilinha em curvas (Catmull-Rom → Bézier)
function caminho(l) {
  const f = (n) => { const v = Math.round(n * 10) / 10; return (v < 0 ? '' : ' ') + v.toString().replace(/^(-?)0\./, '$1.'); };
  const pts = l.map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  if (pts.length < 3) return d + `l${f(pts[1][0] - pts[0][0])}${f(pts[1][1] - pts[0][1])}`.replace('l ', 'l');
  d += 'c';
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1 = [(p2[0] - p0[0]) / 6, (p2[1] - p0[1]) / 6], c2 = [p2[0] - p1[0] - (p3[0] - p1[0]) / 6, p2[1] - p1[1] - (p3[1] - p1[1]) / 6];
    d += `${f(c1[0])}${f(c1[1])}${f(c2[0])}${f(c2[1])}${f(p2[0] - p1[0])}${f(p2[1] - p1[1])}`;
  }
  return d.replace('c ', 'c');
}

const caminhos = [];
// copa: curvas de nível
const niveisCopa = [2, 11, 21, 32, 44, 57, 71, 86, 102];
niveisCopa.forEach((n) => contornos(gradeC, n).forEach((l) => { if (comprimento(l) > 18) caminhos.push({ l: rdp(l, 1.1), tipo: 'copa' }); }));
// madeira: linhas paralelas; somem dentro da copa densa
const niveisMadeira = [1.4, 7.5, 13.5, 19.5, 25.5];
const mascara = (i, j) => gradeC[j * nx + i] < 4;
niveisMadeira.forEach((n) => contornos(gradeM, n, mascara).forEach((l) => { if (comprimento(l) > 14) caminhos.push({ l: rdp(l, 0.7), tipo: 'madeira' }); }));
// chão: algumas linhas de terreno
for (let k = 0; k < 4; k++) {
  const y0 = chao + 14 + k * 17, x0 = 800 - (520 - k * 90), x1 = 800 + (540 - k * 85);
  const l = []; for (let x = x0; x <= x1; x += 12) l.push([x, y0 + ruido(x / 120, k * 3.1) * 9 + Math.sin(x / 260) * 3]);
  caminhos.push({ l: rdp(l, 0.6), tipo: 'chao' });
}

// ordem de desenho: da raiz à copa (de baixo para cima)
caminhos.forEach((c) => { c.y = c.l.reduce((s, p) => s + p[1], 0) / c.l.length; });
caminhos.sort((a, b) => b.y - a.y);

const corpo = caminhos.map((c) => `<path class="t-${c.tipo}" d="${caminho(c.l)}"/>`).join('\n');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" fill="none" stroke="#5FA777" stroke-width="1" stroke-linecap="round" stroke-linejoin="round">
<!-- PLACEHOLDER procedural (scripts/arvore.mjs). Substitua por arvore.svg final: mesmo viewBox 1600x900, traço único, sem preenchimento. -->
${corpo}
</svg>
`;
fs.writeFileSync(destino, svg);
console.log(`[arvore] ${caminhos.length} caminhos · ${(svg.length / 1024).toFixed(0)} KB → public/ilustracoes/arvore.svg`);

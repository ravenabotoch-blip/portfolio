// Prepara as nuvens de pontos das partículas.
//
// Fonte (troca dos assets finais): src/gl/alvos/figura.bin e src/gl/alvos/flor.bin
//   — Float32, xyz, qualquer quantidade de pontos, qualquer escala.
//   Se um arquivo não existir, este script gera o placeholder procedural no mesmo caminho.
//
// Saída (lida pelo site em tempo de execução): public/gl/{alvo}-{80k,30k,12k}.bin
//   — Int16 quantizado (x,y,z / ESCALA * 32767), pontos embaralhados, normalizados.
//   Também gera public/ilustracoes/figura-pontilhada.svg (versão sem WebGL).
//
// Uso: node scripts/alvos.mjs [--force]   (--force regenera os placeholders)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dirFonte = path.join(raiz, 'src/gl/alvos');
const dirSaida = path.join(raiz, 'public/gl');
const force = process.argv.includes('--force');
const TOTAL = 80000;
const TIERS = { '80k': 80000, '30k': 30000, '12k': 12000 };
const ESCALA = 2.5; // |coordenada| máxima após normalização (mesmo valor em src/gl/cena.ts)

fs.mkdirSync(dirFonte, { recursive: true });
fs.mkdirSync(dirSaida, { recursive: true });

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const gauss = (r) => { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

// ---------- Busto procedural: cabeça (elipsoide) + pescoço + ombros/tronco ----------
function gerarFigura(n) {
  const r = rng(7);
  const out = new Float32Array(n * 3);
  // perfil do tronco: meia-largura w(y) e meia-profundidade d(y)
  const larg = (y) => {
    // pescoço (y≈0.2) → trapézio inclinado → ombro arredondado (y≈-0.16) → tronco que afina
    if (y > 0.2) return 0.15;
    if (y > -0.16) { const t = (0.2 - y) / 0.36; return 0.15 + 0.66 * Math.sin(t * Math.PI / 2); }
    return lerp(0.81, 0.72, Math.min(1, (-0.16 - y) / 1.0));
  };
  const prof = (y) => (y > 0.2 ? 0.15 : y > -0.16 ? lerp(0.15, 0.36, (0.2 - y) / 0.36) : 0.38);
  const inclinacao = 0.13, aceno = 0.1; // cabeça levemente inclinada, como quem escuta
  let i = 0;
  const put = (x, y, z) => { out[i++] = x; out[i++] = y; out[i++] = z; };
  while (i < n * 3) {
    const k = r();
    if (k < 0.3) {
      // cabeça: pontos na superfície do elipsoide + leve volume
      let x = gauss(r), y = gauss(r), z = gauss(r); const m = Math.hypot(x, y, z) || 1;
      const s = 1 - Math.pow(r(), 3) * 0.18;
      x = (x / m) * 0.33 * s; y = (y / m) * 0.42 * s; z = (z / m) * 0.37 * s;
      // aceno (rotação em x) e inclinação lateral (rotação em z)
      const y1 = y * Math.cos(aceno) - z * Math.sin(aceno), z1 = y * Math.sin(aceno) + z * Math.cos(aceno);
      const x2 = x * Math.cos(inclinacao) - y1 * Math.sin(inclinacao), y2 = x * Math.sin(inclinacao) + y1 * Math.cos(inclinacao);
      put(x2 - 0.03, y2 + 0.66, z1 + 0.04);
    } else if (k < 0.35) {
      const y = lerp(0.1, 0.34, r()), th = r() * Math.PI * 2, s = 1 - Math.pow(r(), 3) * 0.2;
      put(Math.cos(th) * 0.135 * s - 0.01, y, Math.sin(th) * 0.13 * s + 0.02);
    } else {
      // tronco: amostragem por área (aceita proporcional à circunferência), rarefeito embaixo
      const y = lerp(-1.15, 0.2, r());
      const w = larg(y), d = prof(y);
      if (r() > (w + d) / 1.2) continue;
      if (y < -0.7 && r() > smooth(-1.15, -0.7, y)) continue; // dissolve na base
      const th = r() * Math.PI * 2;
      // superelipse: ombros mais "cheios"
      const c = Math.cos(th), sn = Math.sin(th);
      const e = 0.8, cx = Math.sign(c) * Math.pow(Math.abs(c), e), sz = Math.sign(sn) * Math.pow(Math.abs(sn), e);
      const s = 1 - Math.pow(r(), 4) * 0.16;
      // ombros arredondados: cai um pouco nas pontas
      const queda = y > -0.3 ? 0.08 * Math.pow(Math.abs(cx), 4) : 0;
      put(cx * w * s, y - queda, sz * d * s + (y > -0.2 ? 0.02 : 0));
    }
  }
  return out;
}

// ---------- Flor procedural: de frente para a câmera (eixo +z), pétalas em concha, miolo, caule e folha ----------
function gerarFlor(n) {
  const r = rng(11);
  const out = new Float32Array(n * 3);
  let i = 0;
  const put = (x, y, z) => { out[i++] = x; out[i++] = y; out[i++] = z; };
  const C = [0, 0.42, 0]; // centro da flor
  const tilt = 0.32, ct = Math.cos(tilt), st = Math.sin(tilt); // olha levemente para cima
  const flor = (x, y, z) => { const y1 = y * ct - z * st, z1 = y * st + z * ct; put(x + C[0], y1 + C[1], z1 + C[2]); };
  const camadas = [
    { qt: 6, L: 0.92, W: 0.5, gira: 0, z0: 0.0, concha: 0.34, peso: 0.6 },
    { qt: 6, L: 0.6, W: 0.36, gira: 0.5, z0: 0.08, concha: 0.42, peso: 0.4 },
  ];
  while (i < n * 3) {
    const k = r();
    if (k < 0.7) {
      const cam = r() < camadas[0].peso ? camadas[0] : camadas[1];
      const p = Math.floor(r() * cam.qt);
      const ang = ((p + cam.gira) / cam.qt) * Math.PI * 2 + 0.3;
      const u = Math.sqrt(r()); // densidade uniforme na área da pétala
      const larg = cam.W * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.04)), 0.75) * (0.55 + 0.45 * u);
      // contorno da pétala mais denso (traço), miolo da pétala mais leve
      let v = (r() * 2 - 1);
      if (r() < 0.35) v = Math.sign(v) * (0.92 + r() * 0.08);
      v *= larg * 0.5;
      const raio = 0.14 + u * cam.L;
      const z = cam.z0 + cam.concha * u * u - Math.abs(v) * 0.25 + 0.025 * Math.sin(u * 8 + p * 1.7);
      const ca = Math.cos(ang), sa = Math.sin(ang);
      flor(ca * raio - sa * v, sa * raio + ca * v, z + (r() - 0.5) * 0.012);
    } else if (k < 0.82) {
      // miolo: disco + estames voltados para a câmera
      if (r() < 0.55) { const a = r() * Math.PI * 2, rr = Math.sqrt(r()) * 0.16; flor(Math.cos(a) * rr, Math.sin(a) * rr, 0.12 + (0.16 - rr) * 0.4); }
      else { const a = r() * Math.PI * 2, t = r(), rr = 0.05 + t * 0.15; flor(Math.cos(a) * rr, Math.sin(a) * rr, 0.14 + t * 0.26); }
    } else if (k < 0.93) {
      // caule curvo descendo por trás da flor
      const t = r(); const y = lerp(0.3, -1.3, t), x = 0.1 * Math.sin(t * 2.6), z = -0.12;
      const a = r() * Math.PI * 2, rr = 0.028;
      put(x + Math.cos(a) * rr, y, z + Math.sin(a) * rr);
    } else {
      // duas folhas presas ao caule
      const lado = r() < 0.5 ? 1 : -1, u = r(), w = (r() * 2 - 1) * 0.15 * Math.sin(Math.PI * u);
      const by = lado > 0 ? -0.62 : -0.9, bx = 0.1 * Math.sin(((0.3 - by) / 1.6) * 2.6);
      put(bx + lado * u * 0.6, by + u * 0.26 - u * u * 0.12 + w, -0.12 + w * 0.6);
    }
  }
  return out;
}

function normalizar(pts) {
  const n = pts.length / 3;
  let min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { const v = pts[i * 3 + c]; if (v < min[c]) min[c] = v; if (v > max[c]) max[c] = v; }
  const centro = [0, 1, 2].map((c) => (min[c] + max[c]) / 2);
  const alt = max[1] - min[1];
  const escala = 2.3 / alt; // altura final ≈ 2.3 unidades
  const out = new Float32Array(pts.length);
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) out[i * 3 + c] = (pts[i * 3 + c] - centro[c]) * escala;
  return out;
}

function reamostrarEmbaralhar(pts, total, seed) {
  const n = pts.length / 3, r = rng(seed);
  const idx = new Uint32Array(total);
  for (let i = 0; i < total; i++) idx[i] = i < n ? i : Math.floor(r() * n);
  for (let i = total - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = idx[i]; idx[i] = idx[j]; idx[j] = t; }
  const out = new Float32Array(total * 3);
  for (let i = 0; i < total; i++) {
    const j = idx[i], dup = i >= n ? 0.006 : 0;
    for (let c = 0; c < 3; c++) out[i * 3 + c] = pts[j * 3 + c] + (dup ? (r() - 0.5) * dup : 0);
  }
  return out;
}

function quantizar(pts, qt) {
  const q = new Int16Array(qt * 3);
  for (let i = 0; i < qt * 3; i++) q[i] = Math.max(-32767, Math.min(32767, Math.round((pts[i] / ESCALA) * 32767)));
  return Buffer.from(q.buffer);
}

function figuraPontilhada(pts) {
  // projeção frontal, só pontos da frente; 3 camadas de opacidade por profundidade
  const n = pts.length / 3, camadas = [[], [], []];
  const W = 600, H = 640, s = 260, cx = W / 2, cy = H / 2 - 10;
  let usados = 0;
  for (let i = 0; i < n && usados < 2600; i++) {
    const x = pts[i * 3], y = pts[i * 3 + 1], z = pts[i * 3 + 2];
    if (z < -0.05) continue;
    const c = z > 0.28 ? 0 : z > 0.12 ? 1 : 2;
    camadas[c].push(`M${(cx + x * s).toFixed(1)} ${(cy - y * s).toFixed(1)}h0`);
    usados++;
  }
  const op = [1, 0.72, 0.45];
  const paths = camadas.map((c, k) => `<path opacity="${op[k]}" d="${c.join('')}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" fill="none" stroke="#9A86D1" stroke-width="3.4" stroke-linecap="round">${paths}</svg>\n`;
}

const alvos = { figura: gerarFigura, flor: gerarFlor };
const relatorio = [];
for (const [nome, gerar] of Object.entries(alvos)) {
  const fonte = path.join(dirFonte, `${nome}.bin`);
  let placeholder = false;
  if (!fs.existsSync(fonte) || force) {
    const pts = gerar(TOTAL);
    fs.writeFileSync(fonte, Buffer.from(pts.buffer));
    fs.writeFileSync(path.join(dirFonte, `${nome}.placeholder`), 'Gerado por scripts/alvos.mjs. Apague este arquivo e o .bin ao colocar o asset final.\n');
    placeholder = true;
  } else if (fs.existsSync(path.join(dirFonte, `${nome}.placeholder`))) placeholder = true;
  const buf = fs.readFileSync(fonte);
  const bruto = new Float32Array(buf.buffer, buf.byteOffset, Math.floor(buf.byteLength / 12) * 3);
  const pts = reamostrarEmbaralhar(normalizar(bruto), TOTAL, nome === 'figura' ? 3 : 5);
  for (const [tier, qt] of Object.entries(TIERS)) fs.writeFileSync(path.join(dirSaida, `${nome}-${tier}.bin`), quantizar(pts, qt));
  if (nome === 'figura') fs.writeFileSync(path.join(raiz, 'public/ilustracoes/figura-pontilhada.svg'), figuraPontilhada(pts));
  relatorio.push(`${nome}: ${bruto.length / 3} pontos na fonte${placeholder ? ' (placeholder procedural)' : ''}`);
}
console.log('[alvos]', relatorio.join(' · '));

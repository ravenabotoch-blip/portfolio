// Gera public/og.png (1200x630) a partir do próprio site: figura de partículas + frase principal.
// Precisa do site rodando (node scripts/servir.mjs). Uso: node scripts/og.mjs [url]
import { chromium } from 'playwright';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = JSON.parse(fs.readFileSync(path.join(raiz, 'src/content/site.json'), 'utf8'));
const url = process.argv[2] || 'http://localhost:4610/ravena/?tier=medio';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })).newPage();
await p.goto(url);
await p.waitForFunction(() => document.documentElement.classList.contains('revelado'), null, { timeout: 15000 });
await p.waitForTimeout(1500);
const y = await p.evaluate(() => { const s = document.querySelector('#manifesto').closest('.pin-spacer'); return s.getBoundingClientRect().top + scrollY + innerHeight * 0.75; });
for (let k = 1; k <= 12; k++) { await p.evaluate((v) => window.scrollTo(0, v), (y * k) / 12); await p.waitForTimeout(80); }
await p.waitForTimeout(6000);
const [a, bb] = site.hero.titulo.split('*');
await p.addStyleTag({ content: `.manifesto__fixo > *, .moldura, .moldura__lado, .moldura__indicador, .cursor { visibility: hidden !important; }
  .og { position: fixed; left: 72px; top: 0; bottom: 0; width: 560px; z-index: 300; display: grid; align-content: center; gap: 28px; font-family: Fraunces, serif; color: #1B2140; }
  .og h1 { font-size: 74px; line-height: .95; letter-spacing: -.035em; font-weight: 330; margin: 0; font-variation-settings: 'opsz' 144; }
  .og em { font-style: italic; font-weight: 280; color: #4C3A7D; }
  .og p { font-family: 'Geist Mono', monospace; font-size: 15px; letter-spacing: .12em; text-transform: uppercase; margin: 0; }` });
await p.evaluate(([a, bb, id]) => { const d = document.createElement('div'); d.className = 'og'; d.innerHTML = `<h1>${a}<em>${bb}</em></h1><p>${id}</p>`; document.body.appendChild(d); }, [a, bb, `${site.identidade.nome} · ${site.identidade.profissao} · ${site.identidade.crp}`]);
await p.waitForTimeout(500);
const png = await p.screenshot();
await sharp(png).png({ compressionLevel: 9, palette: true, quality: 90 }).toFile(path.join(raiz, 'public/og.png'));
console.log('[og] → public/og.png');
await b.close();

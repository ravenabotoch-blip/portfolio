// Gera public/mapa/estatico.webp — a imagem do mesmo mapa, mostrada até o MapLibre carregar.
// Precisa do site rodando (node scripts/servir.mjs) e de internet para os tiles do OpenFreeMap.
// Uso: node scripts/mapa-estatico.mjs [url]
import { chromium } from 'playwright';
import sharp from 'sharp';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const url = process.argv[2] || 'http://localhost:4610/ravena/';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.6, reducedMotion: 'reduce' })).newPage();
await p.goto(url);
await p.evaluate(() => document.getElementById('onde').scrollIntoView());
await p.waitForSelector('.mapa__gl.pronto', { timeout: 60000 });
await p.addStyleTag({ content: '.maplibregl-marker,.maplibregl-ctrl,.mapa__coord,.mapa__pino,.mapa__ativar,.moldura,.moldura__indicador,.moldura__lado,.whats-fixo{display:none!important}.mapa{border-radius:0!important;box-shadow:none!important}' });
await p.waitForTimeout(2500);
const png = await p.locator('.mapa').screenshot();
const saida = path.join(raiz, 'public/mapa/estatico.webp');
await sharp(png).resize({ width: 1200, height: 900, fit: 'cover' }).webp({ quality: 78 }).toFile(saida);
console.log('[mapa] →', path.relative(raiz, saida));
await b.close();

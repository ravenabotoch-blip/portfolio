// QA: percorre a página rolando de verdade e fotografa pontos-chave (com WebGL por SwiftShader).
// Uso: node scripts/qa-scroll.mjs <saida> <desk|cel> [paradas separadas por vírgula, em px ou #id+offset]
import { chromium } from 'playwright';
const [saida, disp = 'desk', paradasArg] = process.argv.slice(2);
const vp = disp === 'cel' ? { width: 390, height: 844 } : { width: 1440, height: 900 };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, isMobile: disp === 'cel', hasTouch: disp === 'cel' });
const page = await ctx.newPage();
const erros = [];
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) erros.push(`${m.type()}: ${m.text().slice(0, 300)}`); });
page.on('pageerror', (e) => erros.push(`pageerror: ${e.message}`));
page.on('requestfailed', (r) => erros.push(`falhou: ${r.url()} ${r.failure()?.errorText}`));
const t0 = Date.now();
await page.goto('http://localhost:4610/ravena/' + (process.env.QS ?? ''), { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(700);
await page.screenshot({ path: `${saida}/${disp}-00-loader.png` });
await page.waitForFunction(() => document.documentElement.classList.contains('revelado'), null, { timeout: 8000 }).catch(() => erros.push('loader não terminou em 8 s'));
console.log('revelado em', Date.now() - t0, 'ms', 'tier', await page.evaluate(() => document.documentElement.dataset.tier));
await page.waitForTimeout(2600);
await page.screenshot({ path: `${saida}/${disp}-01-hero.png` });
const paradas = (paradasArg ?? '').split(',').filter(Boolean);
let i = 2;
for (const p of paradas) {
  let y;
  if (p.startsWith('#')) { const [id, off] = p.includes('+') ? p.split('+') : p.includes('-') ? [p.split('-')[0], '-' + p.split('-').slice(1).join('-')] : [p, '0']; y = await page.evaluate(([s, o]) => { const el = document.querySelector(s); const pin = el.closest('.pin-spacer') || el; return pin.getBoundingClientRect().top + scrollY + Number(o || 0); }, [id, off]); }
  else y = Number(p);
  // rola em passos pequenos (como uma pessoa) para os scrubs acompanharem
  const atual = await page.evaluate(() => scrollY);
  const passos = Math.max(1, Math.round(Math.abs(y - atual) / 300));
  for (let k = 1; k <= passos; k++) { await page.evaluate((v) => window.scrollTo(0, v), atual + ((y - atual) * k) / passos); await page.waitForTimeout(60); }
  await page.waitForTimeout(2200);
  await page.screenshot({ path: `${saida}/${disp}-${String(i++).padStart(2, '0')}-${p.replace(/[^a-z0-9]+/gi, '_')}.png` });
}
console.log(erros.length ? erros.join('\n') : 'sem erros no console');
await browser.close();

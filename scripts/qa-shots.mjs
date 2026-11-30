// QA: capturas de tela de página inteira (desktop e celular), com e sem JS / movimento reduzido.
// Uso: node scripts/qa-shots.mjs <saida> [modo: js|nojs|reduzido] [url]
import { chromium } from 'playwright';
const [saida = '.', modo = 'js', url = 'http://localhost:4610/ravena/'] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [nome, vp, mobile] of [['desk', { width: 1440, height: 900 }, false], ['cel', { width: 390, height: 844 }, true]]) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile, javaScriptEnabled: modo !== 'nojs', reducedMotion: modo === 'reduzido' ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  const erros = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') erros.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => erros.push(`pageerror: ${e.message}`));
  page.on('requestfailed', (r) => erros.push(`falhou: ${r.url()} ${r.failure()?.errorText}`));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(modo === 'js' ? 3500 : 500);
  await page.screenshot({ path: `${saida}/${modo}-${nome}-topo.png` });
  const altura = await page.evaluate(() => document.documentElement.scrollHeight);
  if (modo !== 'js') await page.screenshot({ path: `${saida}/${modo}-${nome}-inteira.png`, fullPage: true });
  console.log(nome, 'altura', altura, erros.length ? '\n  ' + erros.join('\n  ') : 'sem erros');
  await ctx.close();
}
await browser.close();

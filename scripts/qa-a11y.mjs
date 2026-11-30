// Acessibilidade automática (axe-core) com e sem movimento reduzido, desktop e celular.
import { chromium } from 'playwright';
import fs from 'node:fs';
const axe = fs.readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8');
const b = await chromium.launch();
for (const [nome, opt] of [['desk-animado', { viewport: { width: 1440, height: 900 } }], ['desk-reduzido', { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }], ['cel-reduzido', { viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', isMobile: true, hasTouch: true }]]) {
  for (const pag of ['', 'privacidade/', '404.html']) {
    const p = await (await b.newContext(opt)).newPage();
    await p.goto('http://localhost:4610/ravena/' + pag + (nome.includes('animado') && !pag ? '?tier=basico' : '')); await p.waitForTimeout(nome.includes('animado') ? 4500 : 800);
    await p.addScriptTag({ content: axe });
    const r = await p.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] })).violations.map((v) => `${v.impact} ${v.id}: ${v.nodes.length}× — ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`));
    console.log(`[${nome}] /ravena/${pag}: ${r.length ? '\n  ' + r.join('\n  ') : 'sem violações'}`);
  }
}
await b.close();

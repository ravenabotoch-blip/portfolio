// QA dos critérios de aceite que dá para checar automaticamente.
import { chromium } from 'playwright';
import fs from 'node:fs';
const saida = process.argv[2];
const site = JSON.parse(fs.readFileSync(new URL('../src/content/site.json', import.meta.url)));
const URL0 = process.env.QA_URL || 'http://localhost:4610/ravena/';
const BASE0 = new URL(URL0).pathname;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ok = (c, m) => console.log(`${c ? '✔' : '✘'} ${m}`);

// 1. CTAs e mensagens
{
  const p = await (await b.newContext({ javaScriptEnabled: false })).newPage();
  await p.goto(URL0);
  const links = await p.$$eval('a[href^="https://wa.me/"]', (as) => as.map((a) => ({ secao: a.dataset.whats, href: a.getAttribute('href'), txt: a.textContent.trim().replace(/\s+/g, ' ') })));
  const msg = (h) => decodeURIComponent((h.split('?text=')[1] ?? ''));
  const esperado = (secao) => {
    if (!secao) return null;
    if (secao.startsWith('focos:')) return site.mensagens.foco.replace('{foco}', secao.slice(6).toLocaleLowerCase('pt-BR'));
    return { hero: site.mensagens.padrao, moldura: site.mensagens.padrao, 'rodape-fixo': site.mensagens.padrao, menu: site.mensagens.padrao, 'como-funciona': site.mensagens.comoFunciona, 'mapa:presencial': site.mensagens.presencial, 'mapa:online': site.mensagens.online, fechamento: site.mensagens.fechamento, 'fechamento:numero': '' }[secao];
  };
  let erros = 0;
  for (const l of links) { const e = esperado(l.secao); if (e === undefined || msg(l.href) !== e || !l.href.startsWith('https://wa.me/5585991436581')) { erros++; console.log('   ', l.secao, '→', msg(l.href)); } }
  ok(erros === 0, `${links.length} links de WhatsApp, todos com a mensagem certa da seção`);
  ok((await p.$$('form, input, textarea')).length === 0, 'nenhum formulário');
  const heroTxt = await p.textContent('#inicio'), rodTxt = await p.textContent('.rodape');
  ok(heroTxt.includes('Ravena Otoch') && heroTxt.includes('CRP 11/24997'), 'nome completo e CRP no hero');
  ok(rodTxt.includes('Ravena Otoch') && rodTxt.includes('CRP 11/24997'), 'nome completo e CRP no rodapé');
  ok(rodTxt.includes('188'), 'aviso de crise (CVV 188) no rodapé');
  const raiz = await p.$$eval('[href],[src],[srcset]', (els, base) => els.flatMap((e) => ['href', 'src', 'srcset'].map((k) => e.getAttribute(k)).filter(Boolean)).filter((u) => u.startsWith('/') && !u.startsWith(base)), BASE0);
  ok(raiz.length === 0, `nenhuma URL fora de ${BASE0} no HTML`);
  const sitemaps = ['privacidade/', 'nao-existe'];
  for (const s of sitemaps) { const r = await p.goto(URL0 + s); ok(s === 'nao-existe' ? r.status() === 404 && (await p.textContent('h1')).includes('não existe') : r.ok(), `${BASE0}${s} → ${r.status()}`); }
  await p.goto(URL0 + 'privacidade/'); await p.screenshot({ path: `${saida}/pag-privacidade.png` });
  await p.goto(URL0 + 'nao-existe'); await p.screenshot({ path: `${saida}/pag-404.png` });
  await p.goto(URL0); await p.screenshot({ path: `${saida}/nojs-topo.png` });
}
// 2. Movimento reduzido: sem loading, figura estática, árvore desenhada
{
  const p = await (await b.newContext({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } })).newPage();
  const t = Date.now(); await p.goto(URL0); await p.waitForTimeout(800);
  const vis = await p.evaluate(() => getComputedStyle(document.querySelector('.loader')).display);
  ok(vis === 'none', `movimento reduzido: sem loading (${Date.now() - t} ms)`);
  ok(await p.evaluate(() => !document.querySelector('canvas.gl.pronto')), 'movimento reduzido: sem WebGL (figura pontilhada estática)');
  await p.evaluate(() => document.getElementById('manifesto').scrollIntoView()); await p.waitForTimeout(400);
  await p.screenshot({ path: `${saida}/reduzido-manifesto.png` });
  await p.evaluate(() => document.getElementById('focos').scrollIntoView()); await p.waitForTimeout(800);
  await p.screenshot({ path: `${saida}/reduzido-focos.png` });
}
// 3. Interações (desktop): menu, foco, dúvidas, teclado
{
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage(); await p.goto(URL0 + '?tier=basico');
  await p.waitForFunction(() => document.documentElement.classList.contains('revelado'), null, { timeout: 9000 });
  await p.keyboard.press('Tab');
  ok((await p.evaluate(() => document.activeElement.className)).includes('pular'), 'Tab: primeiro foco é "pular para o conteúdo"');
  await p.click('[data-menu-abrir]'); await p.waitForTimeout(1500);
  await p.screenshot({ path: `${saida}/int-menu.png` });
  ok(await p.evaluate(() => !document.querySelector('[data-menu]').hidden && document.activeElement.matches('[data-menu-fechar]')), 'menu abre e leva o foco ao botão Fechar');
  await p.keyboard.press('Escape'); await p.waitForTimeout(1000);
  ok(await p.evaluate(() => document.querySelector('[data-menu]').hidden), 'Esc fecha o menu');
  await p.click('[data-menu-abrir]'); await p.waitForTimeout(1300);
  await p.click('.menu__nav a[data-ancora="focos"]'); await p.waitForTimeout(3500);
  ok(await p.evaluate(() => Math.abs(document.getElementById('focos').getBoundingClientRect().top) < 200 || document.querySelector('.focos__fixo').getBoundingClientRect().top < 200), 'âncora do menu leva até Focos');
  await p.evaluate(() => { const st = [...document.querySelectorAll('.pin-spacer')].map((e) => e.getBoundingClientRect().top + scrollY); window.scrollTo(0, st[1] + innerHeight * 1.4); });
  await p.waitForTimeout(2500);
  await p.click('[data-foco="0"]'); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => document.querySelector('[data-foco="0"]').getAttribute('aria-expanded') === 'true' && !document.getElementById('foco-0').hidden), 'foco abre com aria-expanded e painel visível');
  await p.screenshot({ path: `${saida}/int-foco.png` });
  await p.evaluate(() => document.getElementById('duvidas').scrollIntoView()); await p.waitForTimeout(1200);
  await p.click('[data-pergunta] summary'); await p.waitForTimeout(1400);
  ok(await p.evaluate(() => document.querySelector('[data-pergunta]').open), 'dúvida abre');
  await p.screenshot({ path: `${saida}/int-duvida.png` });
}
// 4. Celular: menu
{
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
  await p.goto(URL0 + '?tier=basico');
  await p.waitForFunction(() => document.documentElement.classList.contains('revelado'), null, { timeout: 9000 });
  await p.click('[data-menu-abrir]'); await p.waitForTimeout(1600);
  await p.screenshot({ path: `${saida}/int-menu-cel.png` });
  // segunda visita na mesma sessão: transição curta
  const t = Date.now(); await p.goto(URL0 + '?tier=basico');
  await p.waitForFunction(() => document.documentElement.classList.contains('revelado'), null, { timeout: 9000 });
  ok(await p.evaluate(() => document.documentElement.classList.contains('loader-curto')), `2ª visita na sessão: loading curto (${Date.now() - t} ms até revelar)`);
}
await b.close();

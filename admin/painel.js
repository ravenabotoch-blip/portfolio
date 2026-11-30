// Painel do site da Ravena — tudo em JavaScript puro, sem dependências.
import { ESQUEMA, ler, formatarTelefone, usuarioInstagram, emailValido, alertasDe } from './esquema.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clone = (o) => JSON.parse(JSON.stringify(o));
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const RASCUNHO = 'painel-ravena-rascunho';
const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Cria elementos: h('p', { class: 'x', onclick }, 'texto', filho) */
function h(tag, attrs = {}, ...filhos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const f of filhos.flat()) if (f != null && f !== false) el.append(f instanceof Node ? f : document.createTextNode(String(f)));
  return el;
}
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const enfase = (t) => esc(t).replace(/\*([^*]+)\*/g, '<em>$1</em>');

// ---------------- estado ----------------
let original = null;   // valores como estão no site
let valores = null;    // valores sendo editados
let versao = null;     // versão do conteúdo (para não sobrescrever mudanças de outro lugar)
let foto = null;       // { base64, url } quando a Ravena escolheu uma foto nova
let secaoAtual = ESQUEMA[0].id;
let errosServidor = {}; // caminho → mensagem
let idCampo = 0;

// ---------------- API ----------------
async function api(rota, { metodo = 'GET', corpo, silencioso } = {}) {
  let r;
  try {
    r = await fetch(`/api/${rota}`, {
      method: metodo, credentials: 'same-origin',
      headers: { 'x-painel': '1', ...(corpo ? { 'content-type': 'application/json' } : {}) },
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
  } catch { const e = new Error('Sem conexão com a internet. Confira o Wi-Fi ou os dados e tente de novo.'); e.rede = true; throw e; }
  const d = await r.json().catch(() => ({ erro: 'O servidor não respondeu direito. Tente de novo em instantes.' }));
  if (r.status === 401 && d.sessao === false) { if (!silencioso) mostrarEntrar('Sua sessão terminou. Entre de novo. Suas alterações continuam guardadas.'); const e = new Error(d.erro); e.sessao = true; throw e; }
  if (!r.ok) { const e = new Error(d.erro || 'Algo deu errado.'); e.status = r.status; e.dados = d; throw e; }
  return d;
}

// ---------------- aviso rápido ----------------
let tAviso;
function avisar(texto, ms = 4200) {
  const el = $('#aviso');
  el.textContent = texto;
  el.classList.add('aviso--visivel');
  clearTimeout(tAviso);
  tAviso = setTimeout(() => el.classList.remove('aviso--visivel'), ms);
}

// ---------------- entrar / sair ----------------
function mostrarEntrar(msg) {
  $('#painel').hidden = true;
  $('#entrar').hidden = false;
  const e = $('#entrar-erro');
  e.hidden = !msg; e.textContent = msg || '';
  setTimeout(() => $('#senha').focus(), 50);
}
$('#ver-senha').addEventListener('click', (ev) => {
  const s = $('#senha'); const ver = s.type === 'password';
  s.type = ver ? 'text' : 'password';
  ev.currentTarget.setAttribute('aria-pressed', String(ver));
  ev.currentTarget.textContent = ver ? 'Esconder' : 'Mostrar';
});
$('#form-entrar').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const senha = $('#senha').value;
  const erroEl = $('#entrar-erro');
  if (!senha) { erroEl.hidden = false; erroEl.textContent = 'Digite a sua senha.'; $('#senha').setAttribute('aria-invalid', 'true'); return; }
  const b = $('#botao-entrar'); b.disabled = true; b.textContent = 'Entrando…';
  try {
    await api('entrar', { metodo: 'POST', corpo: { senha } });
    $('#senha').value = ''; $('#senha').removeAttribute('aria-invalid'); erroEl.hidden = true;
    await abrirPainel();
  } catch (e) {
    if (!e.sessao) { erroEl.hidden = false; erroEl.textContent = e.message; $('#senha').setAttribute('aria-invalid', 'true'); $('#senha').select(); }
  } finally { b.disabled = false; b.textContent = 'Entrar'; }
});
$('#sair').addEventListener('click', async () => {
  if (temAlteracoes() && !confirm('Você tem alterações não publicadas. Elas ficam guardadas neste aparelho. Sair mesmo assim?')) return;
  await api('sair', { metodo: 'POST' }).catch(() => {});
  mostrarEntrar();
});

// ---------------- carregar ----------------
async function abrirPainel() {
  $('#entrar').hidden = true;
  $('#painel').hidden = false;
  const d = await api('conteudo');
  original = d.valores; versao = d.versao;
  valores = clone(original);
  // recupera o rascunho deste aparelho, se for da mesma versão do site
  try {
    const r = JSON.parse(localStorage.getItem(RASCUNHO) || 'null');
    if (r && r.versao === versao && !igual(r.valores, original)) { valores = { ...clone(original), ...r.valores }; avisar('Recuperei as alterações que você ainda não tinha publicado.'); }
    else if (r && r.versao !== versao) { localStorage.removeItem(RASCUNHO); if (!igual(r.valores, original)) avisar('O site mudou desde o seu último rascunho. Abri a versão mais nova.', 6000); }
  } catch { /* rascunho ilegível: ignora */ }
  const hash = location.hash.slice(1);
  if (ESQUEMA.some((s) => s.id === hash)) secaoAtual = hash;
  montarNav();
  mostrarSecao(secaoAtual, false);
  atualizarEstado();
  verificarStatus();
}

// ---------------- navegação ----------------
function montarNav() {
  const ol = $('#lista-secoes'); ol.textContent = '';
  for (const s of ESQUEMA) {
    ol.append(h('li', {}, h('button', { type: 'button', 'data-secao': s.id, onclick: () => mostrarSecao(s.id) },
      h('span', { class: 'icone', 'aria-hidden': 'true' }, s.icone), s.titulo, h('span', { class: 'marcado', hidden: true, title: 'Tem alterações' }), h('span', { class: 'so-leitor marcado-texto', hidden: true }, ' (alterada)'))));
  }
}
function mostrarSecao(id, focar = true) {
  secaoAtual = id;
  history.replaceState(null, '', `#${id}`);
  for (const b of $$('#lista-secoes button')) b.setAttribute('aria-current', String(b.dataset.secao === id));
  $(`#lista-secoes button[data-secao="${id}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduzido ? 'auto' : 'smooth' });
  const s = ESQUEMA.find((x) => x.id === id);
  const main = $('#conteudo'); main.textContent = '';
  if (id === ESQUEMA[0].id && !localStorage.getItem('painel-dica-vista')) main.append(dica());
  main.append(h('div', { class: 'cabeca' }, h('h2', { id: 'titulo-secao' }, s.titulo), h('p', {}, s.intro)));
  if (s.aviso) main.append(h('div', { class: 'alerta aviso-secao' }, s.aviso));
  if (s.foto) main.append(campoFoto());
  for (const c of s.campos) main.append(renderCampo(c));
  const i = ESQUEMA.indexOf(s);
  main.append(h('div', { class: 'proxima' },
    i > 0 ? h('button', { class: 'botao', type: 'button', onclick: () => mostrarSecao(ESQUEMA[i - 1].id) }, `← ${ESQUEMA[i - 1].titulo}`) : h('span'),
    i < ESQUEMA.length - 1 ? h('button', { class: 'botao', type: 'button', onclick: () => mostrarSecao(ESQUEMA[i + 1].id) }, `${ESQUEMA[i + 1].titulo} →`) : h('span')));
  main.append(h('div', { class: 'rodape-cel so-celular' },
    h('button', { class: 'link-botao', type: 'button', onclick: () => abrirDialogo('historico') }, 'Versões anteriores'),
    h('button', { class: 'link-botao', type: 'button', onclick: () => abrirDialogo('ajuda') }, 'Ajuda'),
    h('button', { class: 'link-botao', type: 'button', onclick: () => $('#sair').click() }, 'Sair')));
  atualizarMarcas();
  if (focar) { window.scrollTo({ top: 0, behavior: 'auto' }); $('#titulo-secao').setAttribute('tabindex', '-1'); $('#titulo-secao').focus({ preventScroll: true }); }
}
function dica() {
  const el = h('div', { class: 'dica', role: 'note' },
    h('b', {}, 'Bem-vinda ao seu painel'),
    h('ol', {}, h('li', {}, 'Escolha uma seção e edite os textos.'), h('li', {}, 'Nada vai para o site até você tocar em Publicar.'), h('li', {}, 'O site atualiza sozinho em 1 a 2 minutos, e dá para voltar a uma versão anterior quando quiser.')),
    h('button', { class: 'botao botao--icone', type: 'button', 'aria-label': 'Fechar dica', onclick: () => { localStorage.setItem('painel-dica-vista', '1'); el.remove(); } }, '×'));
  return el;
}

// ---------------- campos ----------------
const chaveValor = (c) => c.caminho;
const valorDe = (c) => valores[chaveValor(c)];
const setValor = (c, v) => { valores[chaveValor(c)] = v; atualizarEstado(); };

function contador(el, max) {
  const n = el.value.length;
  const c = el.closest('.campo')?.querySelector(':scope > .campo__pe .contador');
  if (!c || !max) return;
  c.textContent = `${n}/${max}`;
  c.className = 'contador' + (n > max ? ' contador--passou' : n > max * 0.8 ? ' contador--perto' : '');
  c.hidden = n < max * 0.6;
  el.setAttribute('aria-invalid', String(n > max + 10));
}
function blocoAlertas(texto) {
  const msgs = alertasDe(texto);
  return msgs.map((m) => h('div', { class: 'alerta' }, m));
}

/** Um campo de texto (input ou textarea) com rótulo, ajuda, contador, prévia do destaque e alertas. */
function caixaTexto({ rotulo, ajuda, tipo, max, destaque, valor, aoMudar, alterado, rotuloOculto, erro }) {
  const id = `c${++idCampo}`;
  const idAjuda = ajuda ? `${id}-ajuda` : null;
  const attrs = { class: 'entrada', id, 'aria-describedby': [idAjuda, `${id}-pe`].filter(Boolean).join(' ') };
  const el = tipo === 'texto' ? h('input', { ...attrs, type: 'text', value: valor ?? '' }) : h('textarea', { ...attrs, rows: Math.min(8, Math.max(3, Math.ceil((valor || '').length / 70))) });
  if (tipo !== 'texto') el.value = valor ?? '';
  const previa = h('span', { class: 'previa' });
  const alertas = h('div', { class: 'lista', 'aria-live': 'polite' });
  const pe = h('div', { class: 'campo__pe', id: `${id}-pe` }, previa, h('span', { class: 'contador', hidden: true }));
  const erroEl = h('div', { class: 'alerta alerta--erro', role: 'alert', hidden: !erro }, erro || '');
  const campo = h('div', { class: 'campo' + (alterado ? ' campo--alterado' : '') },
    h('label', { class: 'campo__rotulo' + (rotuloOculto ? ' so-leitor' : ''), for: id }, rotulo),
    ajuda ? h('p', { class: 'campo__ajuda', id: idAjuda }, ajuda) : null,
    el, pe, erroEl, alertas);
  const mostrarPrevia = () => {
    previa.innerHTML = destaque && el.value.includes('*') ? `Fica assim: <span>${enfase(el.value)}</span>` : '';
  };
  const atualizar = () => {
    contador(el, max); mostrarPrevia();
    alertas.replaceChildren(...blocoAlertas(el.value));
    erroEl.hidden = true;
  };
  el.addEventListener('input', () => { aoMudar(el.value); atualizar(); });
  if (destaque) {
    const b = h('button', { class: 'link-botao', type: 'button', title: 'Selecione uma palavra e toque aqui' }, '✦ Destacar palavra selecionada');
    b.addEventListener('mousedown', (e) => e.preventDefault()); // não perde a seleção
    b.addEventListener('click', () => {
      const { selectionStart: a, selectionEnd: z, value: v } = el;
      if (a === z) { avisar('Primeiro selecione a palavra que quer destacar.'); el.focus(); return; }
      el.value = v.slice(0, a) + '*' + v.slice(a, z).replace(/\*/g, '') + '*' + v.slice(z);
      el.dispatchEvent(new Event('input')); el.focus(); el.setSelectionRange(z + 2, z + 2);
    });
    pe.prepend(b);
  }
  queueMicrotask(atualizar);
  return campo;
}

function renderCampo(c) {
  const alterado = () => !igual(valorDe(c), original[c.caminho]);
  let el;
  switch (c.tipo) {
    case 'texto': case 'textoLongo':
      el = caixaTexto({ ...c, valor: valorDe(c), alterado: alterado(), erro: errosServidor[c.caminho], aoMudar: (v) => setValor(c, v) });
      break;
    case 'paragrafos': el = renderParagrafos(c); break;
    case 'grupo': el = renderGrupo(c); break;
    case 'telefone': case 'instagram': case 'email': el = renderContato(c, alterado()); break;
    case 'coordenadas': el = renderCoordenadas(c, alterado()); break;
  }
  el.dataset.caminho = c.caminho;
  return el;
}
function rerender(c, focarSeletor) {
  const velho = $(`[data-caminho="${CSS.escape(c.caminho)}"]`);
  const novo = renderCampo(c);
  velho.replaceWith(novo);
  if (focarSeletor) (novo.querySelector(focarSeletor) || novo.querySelector('textarea, input'))?.focus();
}

function botoesItem(c, lista, i, { podeRemover, rotuloItem }) {
  if (c.fixo) return null;
  const mover = (d) => { const l = clone(lista); [l[i], l[i + d]] = [l[i + d], l[i]]; setValor(c, l); rerender(c, `[data-i="${i + d}"] [data-mover="${d}"]`); };
  return h('div', { class: 'item__acoes' },
    h('button', { class: 'botao botao--icone', type: 'button', 'data-mover': '-1', 'aria-label': `Subir ${rotuloItem}`, title: 'Subir', disabled: i === 0, onclick: () => mover(-1) }, '↑'),
    h('button', { class: 'botao botao--icone', type: 'button', 'data-mover': '1', 'aria-label': `Descer ${rotuloItem}`, title: 'Descer', disabled: i === lista.length - 1, onclick: () => mover(1) }, '↓'),
    h('button', { class: 'botao botao--icone botao--perigo', type: 'button', 'aria-label': `Remover ${rotuloItem}`, title: 'Remover', disabled: !podeRemover, onclick: () => {
      const tem = Object.values(typeof lista[i] === 'string' ? { t: lista[i] } : lista[i]).some((v) => String(v).trim());
      if (tem && !confirm(`Remover ${rotuloItem}?`)) return;
      const l = clone(lista); l.splice(i, 1); setValor(c, l); rerender(c); avisar(`${rotuloItem[0].toUpperCase() + rotuloItem.slice(1)} removido. Se foi sem querer, toque em "Desfazer tudo" ou não publique.`);
    } }, '×'));
}

function renderParagrafos(c) {
  const lista = valorDe(c);
  const podeRemover = !c.fixo && lista.length > (c.min ?? 1);
  const wrap = h('div', { class: 'campo' + (!igual(lista, original[c.caminho]) ? ' campo--alterado' : '') },
    h('div', { class: 'campo__rotulo', id: `r-${c.caminho}` }, c.rotulo),
    c.ajuda ? h('p', { class: 'campo__ajuda' }, c.ajuda) : null);
  const ul = h('div', { class: 'lista', role: 'group', 'aria-labelledby': `r-${c.caminho}` });
  lista.forEach((t, i) => {
    const cx = caixaTexto({ rotulo: `${c.rotulo} — ${i + 1}`, rotuloOculto: true, tipo: (c.maxTexto ?? 200) > 80 ? 'textoLongo' : 'texto', max: c.maxTexto, destaque: c.destaque, valor: t,
      aoMudar: (v) => { const l = clone(valorDe(c)); l[i] = v; setValor(c, l); } });
    ul.append(h('div', { class: 'paragrafo', 'data-i': i }, cx, botoesItem(c, lista, i, { podeRemover, rotuloItem: `o item ${i + 1}` })));
  });
  wrap.append(ul);
  if (!c.fixo && lista.length < c.max) wrap.append(h('button', { class: 'botao botao--mini adicionar', type: 'button', onclick: () => { setValor(c, [...clone(valorDe(c)), '']); rerender(c, `[data-i="${lista.length}"] textarea, [data-i="${lista.length}"] input`); } }, '+ Adicionar'));
  if (errosServidor[c.caminho]) wrap.append(h('div', { class: 'alerta alerta--erro', role: 'alert' }, errosServidor[c.caminho]));
  return wrap;
}

function renderGrupo(c) {
  const lista = valorDe(c);
  const orig = original[c.caminho];
  const podeRemover = !c.fixo && lista.length > (c.min ?? 1);
  const wrap = h('div', { class: 'campo' }, h('div', { class: 'campo__rotulo', id: `r-${c.caminho}` }, c.rotulo), c.ajuda ? h('p', { class: 'campo__ajuda' }, c.ajuda) : null);
  const ul = h('div', { class: 'lista', role: 'group', 'aria-labelledby': `r-${c.caminho}` });
  lista.forEach((it, i) => {
    const titulo = h('b', {}, String(it[c.tituloItem] || '').replace(/\*/g, '') || `${c.nomeItem} novo`);
    const mudou = !orig || !igual(it, orig[i]);
    const card = h('div', { class: 'item' + (mudou ? ' item--alterado' : ''), 'data-i': i },
      h('div', { class: 'item__topo' }, h('span', { class: 'item__titulo' }, h('span', { class: 'campo__ajuda' }, `${c.nomeItem} ${i + 1}`), titulo), botoesItem(c, lista, i, { podeRemover, rotuloItem: `${c.nomeItem.toLowerCase()} ${i + 1}` })));
    for (const sc of c.subcampos) {
      card.append(caixaTexto({ ...sc, valor: it[sc.chave], aoMudar: (v) => {
        const l = clone(valorDe(c)); l[i][sc.chave] = v; setValor(c, l);
        if (sc.chave === c.tituloItem) titulo.textContent = v.replace(/\*/g, '') || `${c.nomeItem} novo`;
        card.classList.toggle('item--alterado', !orig || !igual(l[i], orig[i]));
      } }));
    }
    ul.append(card);
  });
  wrap.append(ul);
  if (!c.fixo && lista.length < c.max) wrap.append(h('button', { class: 'botao botao--mini adicionar', type: 'button', onclick: () => { setValor(c, [...clone(valorDe(c)), clone(c.novo)]); rerender(c, `[data-i="${lista.length}"] input`); } }, `+ Adicionar ${c.nomeItem.toLowerCase()}`));
  if (errosServidor[c.caminho]) wrap.append(h('div', { class: 'alerta alerta--erro', role: 'alert' }, errosServidor[c.caminho]));
  return wrap;
}

function renderContato(c, alterado) {
  const id = `c${++idCampo}`;
  const valor = valorDe(c) ?? '';
  const tipoInput = { telefone: 'tel', instagram: 'text', email: 'email' }[c.tipo];
  const input = h('input', { class: 'entrada', id, type: tipoInput, value: c.tipo === 'instagram' ? valor.replace(/^@/, '') : valor, autocomplete: 'off', inputmode: c.tipo === 'telefone' ? 'tel' : null, 'aria-describedby': `${id}-a ${id}-r` });
  const resultado = h('div', { id: `${id}-r`, 'aria-live': 'polite' });
  const conferir = (mostrarErro) => {
    const v = input.value;
    let ok, msg;
    if (c.tipo === 'telefone') { const f = formatarTelefone(v); ok = !!f; msg = ok ? `Os botões do site vão abrir o WhatsApp ${f}.` : 'Digite o número com DDD, por exemplo (85) 9 9143-6581.'; }
    if (c.tipo === 'instagram') { const u = usuarioInstagram(v); ok = !!u; msg = ok ? `Link: instagram.com/${u.slice(1)}` : 'Use só letras, números, ponto e sublinhado.'; }
    if (c.tipo === 'email') { ok = emailValido(v); msg = ok ? '' : 'Confira o e-mail, por exemplo nome@gmail.com.'; }
    input.setAttribute('aria-invalid', String(!ok && mostrarErro));
    resultado.replaceChildren(...(msg && (ok || mostrarErro) ? [h('div', { class: `alerta ${ok ? 'alerta--ok' : 'alerta--erro'}` }, msg)] : []));
    return ok;
  };
  input.addEventListener('input', () => { setValor(c, c.tipo === 'instagram' ? '@' + input.value.trim().replace(/^@/, '') : input.value); conferir(false); });
  input.addEventListener('blur', () => {
    if (c.tipo === 'telefone') { const f = formatarTelefone(input.value); if (f && f !== input.value) { input.value = f; setValor(c, f); } }
    conferir(true);
  });
  queueMicrotask(() => conferir(!!errosServidor[c.caminho]));
  const caixa = c.tipo === 'instagram' ? h('div', { class: 'prefixo' }, h('span', { 'aria-hidden': 'true' }, '@'), input) : input;
  return h('div', { class: 'campo' + (alterado ? ' campo--alterado' : '') },
    h('label', { class: 'campo__rotulo', for: id }, c.rotulo),
    c.ajuda ? h('p', { class: 'campo__ajuda', id: `${id}-a` }, c.ajuda) : null,
    caixa, resultado);
}

function renderCoordenadas(c, alterado) {
  const v = valorDe(c);
  const local = () => ({ endereco: valores['onde.locais.0.endereco'], cidade: valores['onde.locais.0.cidade'] });
  const info = h('p', { class: 'campo__ajuda' }, `Hoje a flor do mapa está em ${v.lat.toFixed(5)}, ${v.lng.toFixed(5)}. `,
    h('a', { href: `https://www.openstreetmap.org/?mlat=${v.lat}&mlon=${v.lng}#map=18/${v.lat}/${v.lng}`, target: '_blank', rel: 'noopener' }, 'Conferir no mapa ↗'));
  const resultado = h('div', { 'aria-live': 'polite' });
  const botao = h('button', { class: 'botao botao--mini', type: 'button', onclick: async () => {
    const { endereco, cidade } = local();
    botao.disabled = true; botao.textContent = 'Procurando…';
    try {
      const q = `${endereco}, ${cidade}, Brasil`;
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=br&accept-language=pt-BR&q=${encodeURIComponent(q)}`);
      const [achado] = await r.json();
      if (!achado) { resultado.replaceChildren(h('div', { class: 'alerta alerta--erro' }, 'Não encontrei esse endereço no mapa. Confira a rua, o número e a cidade.')); return; }
      setValor(c, { lat: +(+achado.lat).toFixed(7), lng: +(+achado.lon).toFixed(7) });
      rerender(c);
      $(`[data-caminho="${CSS.escape(c.caminho)}"] [aria-live]`).replaceChildren(h('div', { class: 'alerta alerta--ok' }, `Encontrei: ${achado.display_name}. Confira no link acima se a flor ficou no lugar certo.`));
    } catch { resultado.replaceChildren(h('div', { class: 'alerta alerta--erro' }, 'Não consegui procurar agora. Confira a internet e tente de novo.')); }
    finally { botao.disabled = false; botao.textContent = 'Encontrar no mapa pelo endereço'; }
  } }, 'Encontrar no mapa pelo endereço');
  return h('div', { class: 'campo' + (alterado ? ' campo--alterado' : '') },
    h('div', { class: 'campo__rotulo' }, c.rotulo), h('p', { class: 'campo__ajuda' }, c.ajuda), info, h('div', {}, botao), resultado);
}

function campoFoto() {
  const img = h('img', { src: foto?.url || '/fotos/ravena-640.jpg', alt: 'Sua foto como aparece no site' });
  const input = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/heic', class: 'so-leitor', id: 'arquivo-foto', tabindex: '-1' });
  const msg = h('div', { 'aria-live': 'polite' });
  const manter = h('button', { class: 'link-botao', type: 'button', hidden: !foto, onclick: () => { foto = null; img.src = '/fotos/ravena-640.jpg'; manter.hidden = true; msg.replaceChildren(); atualizarEstado(); } }, 'Manter a foto atual');
  input.addEventListener('change', async () => {
    const arq = input.files?.[0]; input.value = '';
    if (!arq) return;
    msg.replaceChildren(h('p', {}, 'Preparando a foto…'));
    try {
      const bmp = await createImageBitmap(arq);
      if (bmp.width < 600 || bmp.height < 750) { msg.replaceChildren(h('div', { class: 'alerta alerta--erro' }, 'Essa foto é pequena demais e ficaria borrada. Use uma com pelo menos 600 × 750 pixels.')); return; }
      const escala = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
      const cv = h('canvas', { width: Math.round(bmp.width * escala), height: Math.round(bmp.height * escala) });
      cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
      const blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.88));
      const base64 = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(',')[1]); fr.readAsDataURL(blob); });
      if (foto?.url) URL.revokeObjectURL(foto.url);
      foto = { base64, url: URL.createObjectURL(blob) };
      img.src = foto.url; manter.hidden = false;
      msg.replaceChildren(h('div', { class: 'alerta alerta--ok' }, 'Foto nova pronta. Ela vai para o site quando você publicar. Se mudou a foto, atualize também a "Descrição da foto" abaixo.'));
      atualizarEstado();
    } catch { msg.replaceChildren(h('div', { class: 'alerta alerta--erro' }, 'Não consegui abrir essa imagem. Tente uma foto em JPG ou PNG.')); }
  });
  return h('div', { class: 'foto' + (foto ? ' campo--alterado' : '') },
    h('div', { class: 'foto__moldura' }, img),
    h('div', { class: 'foto__info' },
      h('b', {}, 'Sua foto'),
      h('p', {}, 'Aparece em formato retrato, recortada a partir do topo. Prefira uma foto vertical, com o rosto na parte de cima.'),
      input, h('label', { class: 'botao botao--mini', for: 'arquivo-foto', role: 'button', tabindex: '0', onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } } }, 'Trocar foto'),
      manter, msg));
}

// ---------------- estado geral ----------------
function secoesAlteradas() {
  const lista = ESQUEMA.filter((s) => s.campos.some((c) => !igual(valores[c.caminho], original[c.caminho])) || (s.foto && foto)).map((s) => s.titulo);
  return lista;
}
const temAlteracoes = () => valores && (secoesAlteradas().length > 0);
function atualizarMarcas() {
  const alteradas = new Set(ESQUEMA.filter((s) => s.campos.some((c) => !igual(valores[c.caminho], original[c.caminho])) || (s.foto && foto)).map((s) => s.id));
  for (const b of $$('#lista-secoes button')) {
    const on = alteradas.has(b.dataset.secao);
    b.querySelector('.marcado').hidden = !on; b.querySelector('.marcado-texto').hidden = !on;
  }
  for (const el of $$('#conteudo [data-caminho]')) {
    const c = ESQUEMA.flatMap((s) => s.campos).find((x) => x.caminho === el.dataset.caminho);
    if (c && c.tipo !== 'grupo') el.classList.toggle('campo--alterado', !igual(valores[c.caminho], original[c.caminho]));
  }
}
function guardarRascunho() {
  try { if (valores && secoesAlteradas().length) localStorage.setItem(RASCUNHO, JSON.stringify({ versao, valores, quando: Date.now() })); else localStorage.removeItem(RASCUNHO); } catch { /* armazenamento cheio ou modo privado */ }
}
addEventListener('pagehide', guardarRascunho);
function atualizarEstado() {
  atualizarMarcas();
  const secs = secoesAlteradas();
  const n = secs.length;
  const t = $('#barra-texto');
  if (!n) t.innerHTML = 'Tudo o que está aqui já está no site.';
  else t.innerHTML = `${n === 1 ? 'Alterações' : 'Alterações'} em <b>${esc(juntar(secs))}</b><small>Ainda não publicadas · rascunho guardado neste aparelho</small>`;
  $('#publicar').disabled = !n;
  $('#descartar').hidden = !n;
  guardarRascunho();
}
const juntar = (l) => (l.length <= 1 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`);

$('#descartar').addEventListener('click', () => {
  if (!confirm('Desfazer todas as alterações que ainda não foram publicadas?')) return;
  valores = clone(original); foto = null; errosServidor = {};
  localStorage.removeItem(RASCUNHO);
  mostrarSecao(secaoAtual, false); atualizarEstado();
  avisar('Pronto, voltou a ficar igual ao site.');
});
addEventListener('beforeunload', (e) => { if (foto) { e.preventDefault(); e.returnValue = ''; } });

// ---------------- diálogos ----------------
for (const b of $$('[data-abre]')) b.addEventListener('click', () => abrirDialogo(b.dataset.abre));
for (const d of $$('dialog')) {
  d.addEventListener('click', (e) => { if (e.target === d && !d.dataset.travado) d.close(); }); // toque fora fecha
  d.addEventListener('cancel', (e) => { if (d.dataset.travado) e.preventDefault(); });
  for (const b of $$('[data-fecha]', d)) b.addEventListener('click', () => d.close());
}
function abrirDialogo(nome) {
  const d = $(`#dlg-${nome}`);
  if (nome === 'historico') carregarHistorico();
  d.showModal();
}

// ---------------- publicar ----------------
$('#publicar').addEventListener('click', () => {
  const secs = secoesAlteradas();
  $('#pub-lista').replaceChildren(...secs.map((s) => h('li', {}, s)));
  const alertas = [...new Set(Object.entries(valores).flatMap(([k, v]) => (igual(v, original[k]) ? [] : alertasDe(JSON.stringify(v)))))];
  $('#pub-alertas').replaceChildren(...(alertas.length ? [h('div', { class: 'alerta', style: 'margin-bottom:14px' }, h('span', {}, h('b', {}, 'Antes de publicar, confira: '), alertas.join(' ')))] : []));
  $('#pub-confirmar').hidden = false; $('#pub-progresso').hidden = true;
  $('#dlg-publicar').showModal();
  $('#pub-ir').focus();
});
$('#pub-ir').addEventListener('click', () => publicar(() => api('publicar', { metodo: 'POST', corpo: { valores, versao, foto: foto?.base64 } })));

function passo(nome, estado) { const li = $(`#pub-passos [data-passo="${nome}"]`); li.dataset.estado = estado; li.querySelector('.marca-passo').textContent = estado === 'feito' ? '✓' : estado === 'erro' ? '!' : ''; }

async function publicar(acao, { aposSalvar } = {}) {
  const dlg = $('#dlg-publicar');
  if (!dlg.open) dlg.showModal();
  $('#pub-confirmar').hidden = true; $('#pub-progresso').hidden = false;
  $('#pub-titulo-2').textContent = 'Publicando…';
  $('#pub-erro').hidden = true; $('#pub-ver').hidden = true;
  for (const p of ['salvar', 'montar', 'pronto']) passo(p, '');
  passo('salvar', 'agora');
  dlg.dataset.travado = '1'; $('#pub-fechar').disabled = true;
  let res;
  try {
    res = await acao();
  } catch (e) {
    delete dlg.dataset.travado; $('#pub-fechar').disabled = false;
    if (e.sessao) { dlg.close(); return; }
    passo('salvar', 'erro');
    $('#pub-titulo-2').textContent = 'Não deu para publicar';
    const erro = $('#pub-erro'); erro.hidden = false;
    if (e.status === 422 && e.dados?.erros) {
      erro.replaceChildren(h('div', {}, h('b', {}, 'Alguns campos precisam de ajuste:'), h('ul', { style: 'margin:6px 0 0;padding-left:1.1em' }, ...e.dados.erros.map((m) => h('li', {}, m)))));
    } else if (e.status === 409) {
      erro.replaceChildren(h('div', {}, e.message + ' ', h('button', { class: 'link-botao', type: 'button', onclick: () => { localStorage.removeItem(RASCUNHO); location.reload(); } }, 'Abrir a versão mais nova'), ' (suas alterações daqui serão perdidas).'));
    } else erro.textContent = e.message + (e.rede ? '' : ' Suas alterações continuam aqui.');
    return;
  }
  delete dlg.dataset.travado; $('#pub-fechar').disabled = false;
  passo('salvar', 'feito'); passo('montar', 'agora');
  // o que acabou de ser publicado vira o "original"
  versao = res.versao;
  if (aposSalvar) await aposSalvar(res); else { original = clone(valores); foto = null; errosServidor = {}; localStorage.removeItem(RASCUNHO); mostrarSecao(secaoAtual, false); atualizarEstado(); }
  acompanhar(res.commit);
}

let tStatus;
async function acompanhar(commit) {
  clearTimeout(tStatus);
  mostrarEstado('publicando');
  const inicio = Date.now();
  const tique = async () => {
    let s;
    try { s = await api(`status?commit=${commit}`); } catch { s = { estado: 'publicando' }; }
    if (s.estado === 'no-ar') {
      passo('montar', 'feito'); passo('pronto', 'feito');
      $('#pub-titulo-2').textContent = 'Pronto, já está no site!'; $('#pub-ver').hidden = false;
      mostrarEstado('no-ar', s.fim);
      if (!$('#dlg-publicar').open) avisar('Pronto! Suas alterações já estão no site.', 6000);
      return;
    }
    if (s.estado === 'erro') {
      passo('montar', 'erro'); $('#pub-titulo-2').textContent = 'O site não conseguiu atualizar';
      const e = $('#pub-erro'); e.hidden = false; e.textContent = 'Suas alterações foram salvas, mas o site não conseguiu atualizar. O site continua no ar com a versão anterior. Avise o Lucas.';
      mostrarEstado('erro');
      return;
    }
    if (Date.now() - inicio > 12 * 60 * 1000) { mostrarEstado('publicando'); return; }
    tStatus = setTimeout(tique, 5000);
  };
  tStatus = setTimeout(tique, 4000);
}
function mostrarEstado(estado, quando) {
  const el = $('#estado-site');
  const hora = quando ? new Date(quando).toLocaleString('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
  const txt = { 'no-ar': `Site no ar${hora ? ` · atualizado em ${hora}` : ''}`, publicando: 'Atualizando o site…', erro: 'A última atualização falhou', 'na-fila': 'Atualizando o site…' }[estado] || '';
  el.replaceChildren(h('span', { class: `ponto ${estado === 'erro' ? 'ponto--erro' : estado === 'no-ar' ? '' : 'ponto--publicando'}`, 'aria-hidden': 'true' }), txt);
}
async function verificarStatus() {
  try {
    const s = await api('status');
    mostrarEstado(s.estado, s.fim);
    if (s.estado === 'publicando') { const v = await api('historico'); if (v.versoes[0]) acompanhar(v.versoes[0].sha); }
  } catch { /* sem status: tudo bem */ }
}

// ---------------- versões ----------------
async function carregarHistorico() {
  const ul = $('#hist-lista');
  ul.replaceChildren(h('li', {}, 'Carregando…'));
  let d;
  try { d = await api('historico'); } catch (e) { ul.replaceChildren(h('li', {}, e.message)); return; }
  const fmt = (t) => new Date(t).toLocaleString('pt-BR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  ul.replaceChildren(...d.versoes.map((v, i) => {
    const desc = v.painel ? v.mensagem.replace(/^Painel:\s*/, '').replace(/^voltou/, 'Voltou') : 'Ajuste feito pelo Lucas';
    const texto = h('div', { class: 'v-texto' }, h('b', {}, fmt(v.data)), h('small', {}, v.painel && !/^Voltou/.test(desc) ? `Mudou: ${desc}` : desc));
    if (i === 0) return h('li', {}, texto, h('span', { class: 'atual' }, 'No site agora'));
    const b = h('button', { class: 'botao botao--mini', type: 'button' }, 'Voltar para esta');
    let armado = false;
    b.addEventListener('click', () => {
      if (!armado) { armado = true; b.textContent = 'Toque de novo para confirmar'; b.classList.add('botao--escuro'); setTimeout(() => { armado = false; b.textContent = 'Voltar para esta'; b.classList.remove('botao--escuro'); }, 4500); return; }
      $('#dlg-historico').close();
      publicar(() => api('restaurar', { metodo: 'POST', corpo: { sha: v.sha } }), {
        aposSalvar: async () => {
          const c = await api('conteudo');
          original = c.valores; versao = c.versao; valores = clone(original); foto = null; errosServidor = {};
          localStorage.removeItem(RASCUNHO); mostrarSecao(secaoAtual, false); atualizarEstado();
        },
      });
    });
    return h('li', {}, texto, b);
  }));
  $('#hist-aviso')?.remove();
  if (temAlteracoes()) ul.before(h('div', { class: 'alerta', id: 'hist-aviso', style: 'margin-bottom:10px' }, 'Voltar para uma versão anterior desfaz as alterações que você ainda não publicou.'));
}

// ---------------- início ----------------
(async () => {
  try { const s = await api('sessao'); if (s.ok) await abrirPainel(); else mostrarEntrar(); }
  catch (e) { mostrarEntrar(e.sessao || e.status === 401 ? '' : e.message); }
})();

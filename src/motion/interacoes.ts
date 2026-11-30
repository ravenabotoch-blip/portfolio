// Interações que funcionam com ou sem animação: menu, focos, dúvidas, métrica, cursor, ímã, som.
import { gsap } from 'gsap';
import { florPath } from './loader';

const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s);
const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => Array.from(r.querySelectorAll<T>(s));

/** Evento whatsapp_click com a seção de origem (Plausible, sem cookies, se configurado). */
export function metricas() {
  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLElement>('[data-whats]');
    if (!a) return;
    const secao = a.dataset.whats ?? 'desconhecida';
    const w = window as unknown as { plausible?: (ev: string, o?: object) => void };
    w.plausible?.('whatsapp_click', { props: { secao } });
    document.dispatchEvent(new CustomEvent('whatsapp_click', { detail: { secao } }));
  });
}

export function menu(reduzido: boolean, aoAbrir?: (aberto: boolean) => void) {
  const painel = $('[data-menu]'), abrir = $<HTMLAnchorElement>('[data-menu-abrir]'), fechar = $('[data-menu-fechar]');
  if (!painel || !abrir || !fechar) return { fechar: () => {} };
  abrir.setAttribute('role', 'button');
  let aberto = false, ultimoFoco: HTMLElement | null = null;
  const anim = { r: 0 };
  const origem = () => { const b = abrir.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };
  const recortar = () => { const [x, y] = origem(); painel.style.clipPath = `path("${florPath(x, y, anim.r, anim.r / 900)}")`; };
  const definir = (v: boolean) => {
    if (v === aberto) return;
    aberto = v;
    abrir.setAttribute('aria-expanded', String(v));
    document.dispatchEvent(new CustomEvent('menu', { detail: v }));
    aoAbrir?.(v);
    const fim = Math.hypot(innerWidth, innerHeight) * 1.25;
    gsap.killTweensOf(anim);
    if (v) {
      ultimoFoco = document.activeElement as HTMLElement;
      painel.hidden = false;
      document.documentElement.classList.add('menu-aberto', 'tema-noite-menu');
      if (reduzido) { painel.style.clipPath = ''; } else {
        anim.r = 0; recortar();
        gsap.to(anim, { r: fim, duration: 1.1, ease: 'expo.inOut', onUpdate: recortar, onComplete: () => { painel.style.clipPath = ''; } });
        gsap.fromTo($$('.menu__nav li', painel), { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 1.1, ease: 'expo.out', stagger: 0.06, delay: 0.35 });
      }
      requestAnimationFrame(() => fechar.focus());
    } else {
      const terminar = () => { painel.hidden = true; painel.style.clipPath = ''; document.documentElement.classList.remove('menu-aberto', 'tema-noite-menu'); };
      if (reduzido) terminar();
      else { anim.r = fim; gsap.to(anim, { r: 0, duration: 0.8, ease: 'expo.inOut', onUpdate: recortar, onComplete: terminar }); }
      ultimoFoco?.focus?.({ preventScroll: true });
    }
  };
  abrir.addEventListener('click', (e) => { e.preventDefault(); definir(!aberto); });
  fechar.addEventListener('click', () => definir(false));
  painel.addEventListener('click', (e) => { if ((e.target as Element).closest('a[href*="#"]')) definir(false); });
  document.addEventListener('keydown', (e) => {
    if (!aberto) return;
    if (e.key === 'Escape') { e.preventDefault(); definir(false); }
    if (e.key === 'Tab') {
      // mantém o foco dentro do menu
      const foc = $$<HTMLElement>('a[href], button:not([disabled])', painel);
      const i = foc.indexOf(document.activeElement as HTMLElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); foc[foc.length - 1].focus(); }
      else if (!e.shiftKey && i === foc.length - 1) { e.preventDefault(); foc[0].focus(); }
    }
  });
  return { fechar: () => definir(false) };
}

/** Sete focos: o "+" floresce o galho e abre o texto; os outros esmaecem. */
export function focos(reduzido: boolean) {
  const palco = $('[data-focos]');
  if (!palco) return;
  const itens = $$('.foco', palco);
  const marcadores = $$('[data-marcador]', palco);
  itens.forEach((li) => { const p = $('.foco__painel', li); if (p) p.hidden = true; });
  let atual = -1;
  const abrir = (i: number) => {
    const novo = atual === i ? -1 : i;
    itens.forEach((li, k) => {
      const ativo = k === novo, botao = $('.foco__botao', li)!, painel = $('.foco__painel', li)!;
      botao.setAttribute('aria-expanded', String(ativo));
      li.classList.toggle('foco--aberto', ativo);
      marcadores[k]?.classList.toggle('aberto', ativo);
      if (ativo) {
        painel.hidden = false;
        if (!reduzido) gsap.fromTo(painel, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.9, ease: 'expo.out' });
      } else if (!painel.hidden) {
        if (reduzido) painel.hidden = true;
        else gsap.to(painel, { opacity: 0, duration: 0.3, ease: 'power2.out', onComplete: () => { if (!li.classList.contains('foco--aberto')) painel.hidden = true; } });
      }
    });
    palco.classList.toggle('focos--ativo', novo >= 0);
    atual = novo;
  };
  itens.forEach((li, i) => $('.foco__botao', li)?.addEventListener('click', () => abrir(i)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && atual >= 0) { const b = $('.foco__botao', itens[atual]); abrir(atual); b?.focus(); } });
  document.addEventListener('click', (e) => { if (atual >= 0 && matchMedia('(min-width: 900px)').matches && !(e.target as Element).closest('.foco')) abrir(atual); });
}

/** Dúvidas: <details> nativo, com abertura suave. */
export function duvidas(reduzido: boolean) {
  if (reduzido) return;
  $$<HTMLDetailsElement>('[data-pergunta]').forEach((d) => {
    const resumo = $('summary', d)!, resp = $('.pergunta__resp', d)!;
    resumo.addEventListener('click', (e) => {
      e.preventDefault();
      if (d.open) gsap.to(resp, { height: 0, duration: 0.6, ease: 'power3.inOut', onComplete: () => { d.open = false; gsap.set(resp, { clearProps: 'height' }); } });
      else { d.open = true; gsap.fromTo(resp, { height: 0 }, { height: 'auto', duration: 0.9, ease: 'expo.out', clearProps: 'height' }); gsap.fromTo($('p', resp), { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, ease: 'expo.out' }); }
    });
  });
}

/** Cursor (só desktop): ponto que cresce sobre links e vira "+" sobre os marcadores da árvore. */
export function cursor() {
  if (!matchMedia('(pointer: fine) and (hover: hover)').matches) return;
  const el = $('.cursor');
  if (!el) return;
  document.documentElement.classList.add('cursor-on');
  const xTo = gsap.quickTo(el, 'x', { duration: 0.18, ease: 'power3' }), yTo = gsap.quickTo(el, 'y', { duration: 0.18, ease: 'power3' });
  addEventListener('pointermove', (e) => {
    xTo(e.clientX); yTo(e.clientY);
    const alvo = e.target as Element;
    const mais = !!alvo.closest?.('.foco__botao');
    el.classList.toggle('cursor--mais', mais);
    el.classList.toggle('cursor--link', !mais && !!alvo.closest?.('a, button, summary, .maplibregl-canvas'));
  }, { passive: true });
  document.addEventListener('pointerleave', () => gsap.to(el, { opacity: 0, duration: 0.3 }));
  document.addEventListener('pointerenter', () => gsap.to(el, { opacity: 1, duration: 0.3 }));
}

/** Botões de WhatsApp magnéticos no desktop. */
export function ima() {
  if (!matchMedia('(pointer: fine) and (hover: hover)').matches) return;
  $$('[data-magnetico]').forEach((b) => {
    const xTo = gsap.quickTo(b, 'x', { duration: 0.8, ease: 'power3' }), yTo = gsap.quickTo(b, 'y', { duration: 0.8, ease: 'power3' });
    b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); xTo((e.clientX - r.left - r.width / 2) * 0.22); yTo((e.clientY - r.top - r.height / 2) * 0.3); });
    b.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
  });
}

/** Som ambiente de jardim, opcional e desligado por padrão (Web Audio, gerado na hora). */
export function som() {
  const botao = $<HTMLButtonElement>('[data-som]');
  const AC = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!botao || !AC) return;
  botao.hidden = false;
  let ctx: AudioContext | null = null, mestre: GainNode | null = null, ligado = false;
  const montar = () => {
    ctx = new AC();
    mestre = ctx.createGain(); mestre.gain.value = 0; mestre.connect(ctx.destination);
    // brisa: ruído marrom filtrado, com variação lenta
    const tam = ctx.sampleRate * 4, buf = ctx.createBuffer(1, tam, ctx.sampleRate), d = buf.getChannelData(0);
    let ult = 0; for (let i = 0; i < tam; i++) { const b = Math.random() * 2 - 1; ult = (ult + 0.02 * b) / 1.02; d[i] = ult * 3.2; }
    const ruido = ctx.createBufferSource(); ruido.buffer = buf; ruido.loop = true;
    const filtro = ctx.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = 520; filtro.Q.value = 0.4;
    const gR = ctx.createGain(); gR.gain.value = 0.32;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07; const lfoG = ctx.createGain(); lfoG.gain.value = 220; lfo.connect(lfoG).connect(filtro.frequency);
    ruido.connect(filtro).connect(gR).connect(mestre); ruido.start(); lfo.start();
    // acorde suave (Ré maior com nona), respirando
    [146.83, 220, 277.18, 329.63].forEach((f, i) => {
      const o = ctx!.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      const g = ctx!.createGain(); g.gain.value = 0;
      const l = ctx!.createOscillator(); l.frequency.value = 0.05 + i * 0.013; const lg = ctx!.createGain(); lg.gain.value = 0.012;
      const off = ctx!.createConstantSource(); off.offset.value = 0.014;
      l.connect(lg).connect(g.gain); off.connect(g.gain);
      o.connect(g).connect(mestre!); o.start(); l.start(); off.start();
    });
  };
  botao.addEventListener('click', async () => {
    if (!ctx) montar();
    ligado = !ligado;
    botao.setAttribute('aria-pressed', String(ligado));
    if (ligado) await ctx!.resume();
    const agora = ctx!.currentTime;
    mestre!.gain.cancelScheduledValues(agora);
    mestre!.gain.setTargetAtTime(ligado ? 0.55 : 0, agora, ligado ? 1.2 : 0.4);
  });
  document.addEventListener('visibilitychange', () => { if (ctx && ligado) (document.hidden ? ctx.suspend() : ctx.resume()); });
}

/** Vídeos das flores abrindo (quando existirem): tocam uma vez ao entrar na tela; nunca com movimento reduzido. */
export function videosFlores(reduzido: boolean) {
  const vs = Array.from(document.querySelectorAll<HTMLVideoElement>('[data-flor-video]'));
  if (!vs.length) return;
  if (reduzido) { vs.forEach((v) => { v.preload = 'metadata'; v.addEventListener('loadedmetadata', () => { v.currentTime = Math.max(0, v.duration - 0.05); }, { once: true }); v.load(); }); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    const v = e.target as HTMLVideoElement;
    if (e.isIntersecting) { if (v.preload === 'none') { v.preload = 'auto'; v.load(); } if (!v.ended) v.play().catch(() => {}); } else v.pause();
  }), { threshold: 0.35, rootMargin: '0px 0px -10% 0px' });
  vs.forEach((v) => io.observe(v));
}

// Coreografia do scroll: indicador de seção, cor do ato, manifesto (três verbos + figura),
// máscara de pétala do Sobre, árvore dos focos, caule do Como funciona, flores e fechamento.
// Tudo com scrub (reversível); nenhuma seção fixada impede seguir rolando.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { estadoGL } from '../gl/estado';

const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s);
const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => Array.from(r.querySelectorAll<T>(s));
const desk = () => matchMedia('(min-width: 900px)').matches;
const cores: Record<string, string> = { ceu: '#A9C4EC', lavanda: '#9A86D1', folha: '#5FA777', petala: '#EE9DB0', alvorada: '#F29A5C' };

export function indicadorEAtos() {
  const html = document.documentElement;
  const num = $('[data-indicador-num]'), nome = $('[data-indicador-nome]');
  const fundo = $('.fundo')!;
  $$('section[data-secao]').forEach((sec) => {
    ScrollTrigger.create({
      trigger: sec, start: 'top 55%', end: 'bottom 55%',
      onToggle: (st) => {
        if (!st.isActive) return;
        if (num) num.textContent = sec.dataset.secao ?? '';
        if (nome) nome.textContent = sec.dataset.nome ?? '';
        fundo.style.setProperty('--cor-ato', cores[sec.dataset.cor ?? 'ceu']);
        html.classList.toggle('tema-noite', sec.dataset.tema === 'noite');
      },
    });
  });
}

export function manifesto(comGL: boolean) {
  const sec = $('#manifesto');
  if (!sec) return;
  sec.classList.add('manifesto--anima');
  const verbos = $$('.verbo', sec), atos = $$('[data-ato]', sec);
  const limiares = [0.1, 0.43, 0.76];
  const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  ScrollTrigger.create({
    trigger: sec, start: 'top top', end: () => `+=${innerHeight * (desk() ? 2.6 : 2.2)}`, pin: true, anticipatePin: 1, scrub: true, refreshPriority: 2,
    onUpdate: (st) => {
      const p = st.progress;
      verbos.forEach((v, i) => v.classList.toggle('aceso', p > limiares[i]));
      atos.forEach((v, i) => v.classList.toggle('aceso', p > limiares[i]));
      if (!comGL) return;
      estadoGL.figura = ss(0.02, 0.34, p);
      estadoGL.rot = ss(0.34, 0.74, p) * Math.PI * 2;
      estadoGL.luz = ss(0.4, 0.58, p);
      estadoGL.flor = ss(0.68, 0.96, p);
    },
  });
}

export function visibilidadeGL() {
  // a cena só roda quando hero, manifesto ou fechamento estão na tela
  const flags = { topo: true, fim: false };
  const aplicar = () => { estadoGL.ativo = flags.topo || flags.fim; };
  ScrollTrigger.create({ trigger: '#inicio', endTrigger: '#sobre', start: 'top bottom', end: 'top top', onToggle: (st) => { flags.topo = st.isActive; aplicar(); } });
  ScrollTrigger.create({ trigger: '#contato', start: 'top bottom', end: 'bottom top', onToggle: (st) => { flags.fim = st.isActive; aplicar(); } });
}

export function sobre() {
  const fig = $('[data-sobre-foto]');
  if (!fig) return;
  const petala = $<SVGPathElement>('[data-petala]', fig);
  const img = $('.sobre__mascara picture, .sobre__mascara .sobre__foto-vazia', fig);
  const tl = gsap.timeline({ scrollTrigger: { trigger: fig, start: 'top 88%', end: 'center 52%', scrub: 1.2 } });
  if (petala) tl.fromTo(petala, { scale: 0.42, rotation: -10, svgOrigin: '0.5 0.92' }, { scale: 1, rotation: 0, svgOrigin: '0.5 0.92', ease: 'none' }, 0);
  if (img) tl.fromTo(img, { scale: 1.22 }, { scale: 1, ease: 'none' }, 0);
  $$('.sobre__flores--tras .sf', fig).forEach((f, i) => tl.fromTo(f, { '--abrir': 0, y: 50 }, { '--abrir': 1, y: 0, ease: 'none' }, 0.12 + i * 0.1));
  $$('.sobre__flores--frente .sf', fig).forEach((f, i) => {
    tl.fromTo(f, { '--abrir': 0 }, { '--abrir': 1, ease: 'none' }, 0.3 + i * 0.12);
    gsap.fromTo(f, { y: 80 }, { y: -60, ease: 'none', scrollTrigger: { trigger: fig, start: 'top bottom', end: 'bottom top', scrub: true } });
  });
  const thor = $$('.thor path');
  if (thor.length) gsap.fromTo(thor, { drawSVG: '0%' }, { drawSVG: '100%', duration: 2.4, ease: 'power2.inOut', stagger: 0.4, scrollTrigger: { trigger: '.sobre__pessoal', start: 'top 85%', toggleActions: 'play none none reverse' } });
}

export function arvore() {
  const palco = $('[data-focos]');
  const cont = $('.focos__arvore');
  const fixo = $('.focos__fixo');
  if (!palco || !cont || !fixo) return;
  const marcadores = $$('.foco__botao .foco__mais, .marcador', palco);
  const nomes = $$('.foco__nome', palco);
  let tl: gsap.core.Timeline | null = null;
  const prog = { v: 0 };
  // o pin existe desde o início (posições certas para as seções seguintes); o desenho chega depois
  const fixar = desk() && innerHeight >= 620;
  ScrollTrigger.create({
    trigger: fixar ? fixo : cont, start: fixar ? () => `top ${Math.max(0, Math.min(innerHeight - fixo.offsetHeight, 70))}px` : 'top 82%', end: fixar ? () => `+=${Math.round(innerHeight * 1.3)}` : 'bottom 62%',
    pin: fixar, anticipatePin: 1, refreshPriority: 1,
    onUpdate: (st) => gsap.to(prog, { v: st.progress, duration: 0.9, ease: 'power2.out', overwrite: true, onUpdate: () => tl?.progress(prog.v) }),
  });
  gsap.set(marcadores, { scale: 0, opacity: 0 });
  if (desk()) gsap.set(nomes, { opacity: 0 });
  const montar = async () => {
    try {
      const txt = await (await fetch(cont.dataset.arvore!)).text();
      const doc = new DOMParser().parseFromString(txt, 'image/svg+xml');
      const svg = doc.documentElement as unknown as SVGSVGElement;
      if (svg.nodeName !== 'svg') throw new Error('svg inválido');
      svg.classList.add('arvore'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      const img = cont.querySelector('img');
      const novo = document.importNode(svg, true);
      cont.insertBefore(novo, img);
      img?.remove();
      animar(novo);
    } catch { gsap.set(marcadores, { scale: 1, opacity: 1 }); gsap.set(nomes, { opacity: 1 }); }
  };
  const animar = (svg: SVGSVGElement) => {
    const vb = svg.viewBox.baseVal; const H = vb && vb.height ? vb.height : 900, Y0 = vb ? vb.y : 0;
    const paths = $$<SVGGeometryElement>('path, polyline, line, circle, ellipse', svg);
    // da raiz à copa: cada traço começa conforme a sua altura (de baixo para cima)
    const info = paths.map((p) => { let y = 0.5; try { const b = p.getBBox(); y = (b.y + b.height * 0.6 - Y0) / H; } catch {} return { p, y }; });
    tl = gsap.timeline({ paused: true });
    info.forEach(({ p, y }) => tl!.fromTo(p, { drawSVG: '0%' }, { drawSVG: '100%', duration: 1.2, ease: 'none' }, (1 - Math.min(1, Math.max(0, y))) * 4.2));
    tl.fromTo(marcadores, { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, stagger: 0.32, ease: 'back.out(1.4)' }, '>-0.6');
    if (desk()) tl.fromTo(nomes, { opacity: 0, x: -8 }, { opacity: 1, x: 0, duration: 0.5, stagger: 0.32 }, '<0.1');
    tl.progress(prog.v);
  };
  const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { io.disconnect(); montar(); } }, { rootMargin: '150% 0px' });
  io.observe(palco);
}

export function flores() {
  // abordagem: uma flor por princípio, abrindo com o scroll
  $$('.principio').forEach((li) => {
    const f = $('.principio__flor', li);
    if (!f || f.tagName === 'VIDEO') return;
    const haste = $$('.flor__haste, .flor__folha', f);
    const tl = gsap.timeline({ scrollTrigger: { trigger: li, start: 'top 92%', end: 'top 45%', scrub: 1 } });
    if (haste.length) tl.fromTo(haste, { drawSVG: '0%' }, { drawSVG: '100%', ease: 'none', stagger: 0.15 }, 0);
    tl.fromTo(f, { '--abrir': 0 }, { '--abrir': 1, ease: 'none' }, 0.3);
  });
  // menu, focos e mapa usam transições de CSS; online abre ao entrar
  const online = $('.online__flor');
  if (online) gsap.fromTo(online, { '--abrir': 0 }, { '--abrir': 1, ease: 'none', scrollTrigger: { trigger: online, start: 'top 95%', end: 'top 55%', scrub: 1 } });
}

export function caule() {
  const cont = $('[data-caule]');
  if (!cont) return;
  const svg = $<SVGSVGElement>('svg.caule', cont)!, haste = $<SVGPathElement>('.caule__haste', svg)!, g = $<SVGGElement>('.caule__folhas', svg)!;
  const nos = $$('.passo__no', cont);
  let st: ScrollTrigger | null = null;
  const desenhar = () => {
    const r = cont.getBoundingClientRect();
    const pts = nos.map((n) => { const b = n.getBoundingClientRect(); return [b.left + b.width / 2 - r.left, b.top + b.height / 2 - r.top]; });
    if (!pts.length) return;
    svg.setAttribute('viewBox', `0 0 ${r.width.toFixed(0)} ${r.height.toFixed(0)}`);
    const x = pts[0][0];
    let d = `M${x} 0`;
    const todos = [[x, 0], ...pts, [x, r.height]];
    for (let i = 1; i < todos.length; i++) {
      const [x0, y0] = todos[i - 1], [x1, y1] = todos[i], dy = y1 - y0, lado = i % 2 ? 1 : -1;
      d += `C${(x0 + 16 * lado).toFixed(1)} ${(y0 + dy * 0.35).toFixed(1)} ${(x1 - 16 * lado).toFixed(1)} ${(y1 - dy * 0.35).toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`;
    }
    haste.setAttribute('d', d);
    g.innerHTML = pts.map(([px, py], i) => {
      const s = i % 2 ? -1 : 1;
      return `<path data-folha="${i}" d="M${px} ${py}c${10 * s} -16 ${30 * s} -20 ${44 * s} -12c${-12 * s} 12 ${-30 * s} 16 ${-44 * s} 12z" style="transform-box:fill-box;transform-origin:${s > 0 ? '0% 100%' : '100% 100%'}"/>`;
    }).join('');
    const total = haste.getTotalLength();
    st?.kill();
    const tl = gsap.timeline();
    tl.fromTo(haste, { drawSVG: '0%' }, { drawSVG: '100%', ease: 'none', duration: 1 }, 0);
    const folhas = $$<SVGPathElement>('[data-folha]', g);
    pts.forEach(([, py], i) => {
      // a folha brota quando o caule chega no nó
      const frac = Math.min(0.98, (py + 6) / Math.max(1, r.height)) * (total / total);
      tl.fromTo(folhas[i], { scale: 0 }, { scale: 1, duration: 0.12, ease: 'power2.out' }, frac);
      tl.fromTo(nos[i], { backgroundColor: 'rgba(245,241,234,1)' }, { backgroundColor: 'rgba(95,167,119,1)', duration: 0.06 }, frac);
    });
    st = ScrollTrigger.create({ trigger: cont, start: 'top 72%', end: 'bottom 62%', scrub: 1, animation: tl });
  };
  desenhar();
  let t = 0;
  ScrollTrigger.addEventListener('refreshInit', () => { clearTimeout(t); });
  // só a largura importa (no celular, a barra do navegador muda a altura a todo scroll)
  let largura = innerWidth;
  addEventListener('resize', () => { if (innerWidth === largura) return; largura = innerWidth; clearTimeout(t); t = window.setTimeout(() => { desenhar(); ScrollTrigger.refresh(); }, 250); });
}

export function fechamento() {
  const sec = $('#contato');
  if (!sec) return;
  const fundo = $('.fundo')!;
  const noite = (v: boolean) => fundo.style.setProperty('--fundo-cor', v ? '#131A36' : '#F5F1EA');
  ScrollTrigger.create({ trigger: sec, start: 'top bottom', onEnter: () => noite(true), onLeaveBack: () => noite(false), onRefresh: (st) => noite(st.progress > 0 || scrollY >= st.start) });
  // o indicador de seção sai de cena no rodapé (não cobre o aviso de crise)
  ScrollTrigger.create({ trigger: '.rodape', start: 'top bottom', onToggle: (st) => document.documentElement.classList.toggle('no-rodape', st.isActive) });
  ScrollTrigger.create({ trigger: sec, start: 'top 85%', end: 'top 15%', scrub: true, onUpdate: (st) => { estadoGL.polen = st.progress; } });
  gsap.fromTo(sec, { '--sol-y': '42%', '--sol-s': 0.6, '--sol-o': 0.2 }, { '--sol-y': '0%', '--sol-s': 1, '--sol-o': 0.9, ease: 'none', scrollTrigger: { trigger: sec, start: 'top 70%', end: 'center 60%', scrub: 1.4 } });
  const jardim = $$('.jardim__flor', sec);
  gsap.set(jardim, { '--abrir': 0 });
  const hastes = $$('.jardim__flor .flor__haste, .jardim__flor .flor__folha', sec);
  const tl = gsap.timeline({ scrollTrigger: { trigger: '.jardim', start: 'top 98%', end: 'bottom 90%', scrub: 1.2 } });
  tl.fromTo(hastes, { drawSVG: '0%' }, { drawSVG: '100%', ease: 'none', stagger: 0.02 }, 0);
  tl.to(jardim, { '--abrir': 1, ease: 'none', stagger: 0.04 }, 0.25);
  const video = $<HTMLVideoElement>('[data-video-amanhecer]');
  if (video) ScrollTrigger.create({ trigger: sec, start: 'top 80%', end: 'bottom top', onToggle: (st) => (st.isActive ? video.play().catch(() => {}) : video.pause()) });
}

export function ctaFixo() {
  const el = $('[data-whats-fixo]');
  if (!el) return;
  const flags = { depois: false, fim: false, menu: false };
  const aplicar = () => el.classList.toggle('visivel', flags.depois && !flags.fim && !flags.menu);
  ScrollTrigger.create({ trigger: '#manifesto', start: 'top 70%', end: 'max', onToggle: (st) => { flags.depois = st.isActive; aplicar(); } });
  ScrollTrigger.create({ trigger: '.fechamento__cta', start: 'top bottom', end: 'max', onToggle: (st) => { flags.fim = st.isActive; aplicar(); } });
  document.addEventListener('menu', (e) => { flags.menu = (e as CustomEvent).detail; aplicar(); });
}

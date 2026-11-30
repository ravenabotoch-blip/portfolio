// Ponto de entrada do movimento. O HTML já chega completo e utilizável; aqui o movimento
// entra por cima. Three.js e MapLibre vêm por importação dinâmica (não bloqueiam a 1ª pintura).
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { detectarTier } from './tiers';
import { iniciarLenis, ancoras } from './lenis';
import { textosPorLinha, entradaHero } from './texto';
import { iniciarLoader } from './loader';
import { indicadorEAtos, manifesto, visibilidadeGL, sobre, arvore, flores, caule, fechamento, ctaFixo } from './scroll';
import { metricas, menu, focos, duvidas, cursor, ima, som, videosFlores } from './interacoes';
import { iniciarMapa } from './mapa';
import { estadoGL } from '../gl/estado';

const html = document.documentElement;
const reduzido = html.classList.contains('reduzido');
html.classList.add('motion-ok');
gsap.registerPlugin(ScrollTrigger, SplitText, DrawSVGPlugin);
gsap.defaults({ ease: 'power3.out', duration: 1.2 });
const BASE = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`;

// ---------- o que funciona sempre (inclusive com movimento reduzido) ----------
metricas();
focos(reduzido);
duvidas(reduzido);
iniciarMapa(reduzido);
som();
videosFlores(reduzido);

if (reduzido) {
  // versão estática completa: sem loading, sem scroll suave, figura parada, árvore desenhada
  menu(true);
  ancoras(null);
  html.classList.add('revelado', 'sem-gl');
  indicadorEAtos();
  ctaFixoSimples();
} else {
  const tier = detectarTier();
  const lenis = iniciarLenis();
  const m = menu(false, (aberto) => (aberto ? lenis.stop() : lenis.start()));
  ancoras(lenis, () => m.fechar());
  lenis.stop();

  // etapas reais do loading: fontes + cena WebGL (com os alvos) — com teto de tempo
  const fontes = document.fonts?.ready ?? Promise.resolve();
  const canvas = document.querySelector<HTMLCanvasElement>('[data-gl]');
  // a cena 3D não segura mais o loading: carrega quando o navegador fica livre e aparece com fade
  const iniciarGL = () => {
    if (!tier.webgl || !canvas) { html.classList.add('sem-gl'); return; }
    import('../gl/cena').then(({ iniciarCena }) => iniciarCena(canvas, tier, estadoGL, BASE)).catch(() => html.classList.add('sem-gl'));
  };
  const ocioso = (window as unknown as { requestIdleCallback?: (f: () => void, o?: object) => void }).requestIdleCallback;
  if (ocioso) ocioso(iniciarGL, { timeout: 1200 }); else setTimeout(iniciarGL, 300);

  // entradas de texto e coreografia do scroll
  // só o que está na primeira tela entra antes do loading terminar; o resto monta depois, com o navegador livre
  manifesto(tier.webgl);
  visibilidadeGL();
  ctaFixo();
  cursor();
  ima();
  let montado = false;
  const montarResto = () => {
    if (montado) return; montado = true;
    textosPorLinha();
    sobre();
    arvore();
    flores();
    caule();
    fechamento();
    indicadorEAtos();
    ScrollTrigger.sort();
    ScrollTrigger.refresh();
  };
  // se a pessoa rolar antes, monta na hora
  addEventListener('scroll', montarResto, { once: true, passive: true });

  iniciarLoader([fontes]).then(() => {
    estadoGL.liberado = true;
    entradaHero(html.classList.contains('loader-curto') ? 0.05 : 0.25);
    lenis.start();
    ScrollTrigger.refresh();
    const depois = () => { montarResto(); if (location.hash) { const alvo = document.getElementById(location.hash.slice(1)); if (alvo) lenis.scrollTo(alvo, { immediate: true }); } };
    if (location.hash) depois();
    else if (ocioso) ocioso(depois, { timeout: 1500 }); else setTimeout(depois, 600);
  });
}

addEventListener('scroll', () => html.classList.toggle('rolou', scrollY > innerHeight * 0.6), { passive: true });

function ctaFixoSimples() {
  const el = document.querySelector('[data-whats-fixo]');
  const man = document.getElementById('manifesto'), fim = document.querySelector('.fechamento__cta');
  if (!el || !man || !fim) return;
  const avaliar = () => {
    const depois = man.getBoundingClientRect().top < innerHeight * 0.7;
    const final = fim.getBoundingClientRect().top < innerHeight;
    el.classList.toggle('visivel', depois && !final && !html.classList.contains('menu-aberto'));
  };
  addEventListener('scroll', avaliar, { passive: true });
  document.addEventListener('menu', avaliar);
  avaliar();
}

// Rolagem suave (só roda do mouse/trackpad; toque fica nativo), integrada ao ScrollTrigger.
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

export function iniciarLenis(): Lenis {
  const lenis = new Lenis({ duration: 1.3, easing: (t) => 1 - Math.pow(1 - t, 4), smoothWheel: true, syncTouch: false, anchors: false });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  return lenis;
}

/** Âncoras internas: rola com calma e leva o foco para a seção (leitor de tela). */
export function ancoras(lenis: Lenis | null, aoNavegar?: () => void) {
  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[href*="#"]');
    if (!a || a.target === '_blank' || a.hasAttribute('data-menu-abrir')) return;
    const url = new URL(a.href, location.href);
    if (url.pathname !== location.pathname || !url.hash) return;
    const alvo = document.getElementById(decodeURIComponent(url.hash.slice(1)));
    if (!alvo) return;
    e.preventDefault();
    aoNavegar?.();
    const focar = () => { alvo.setAttribute('tabindex', '-1'); alvo.focus({ preventScroll: true }); };
    if (lenis) lenis.scrollTo(alvo, { offset: 0, duration: 1.6, onComplete: focar });
    else { alvo.scrollIntoView({ behavior: 'auto' }); focar(); }
    history.replaceState(null, '', url.hash);
  });
}

// Textos que entram por linha (SplitText com máscara). Reversível: volta ao subir.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

export function textosPorLinha() {
  const dividir = (el: HTMLElement) => SplitText.create(el, {
    type: 'lines', mask: 'lines', linesClass: 'linha', autoSplit: true, aria: 'none',
    onSplit(self) {
      return gsap.from(self.lines, {
        yPercent: 108, duration: 1.4, ease: 'expo.out', stagger: 0.09,
        scrollTrigger: { trigger: el, start: 'top 88%', toggleActions: 'play none none reverse' },
      });
    },
  });
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); dividir(e.target as HTMLElement); } }), { rootMargin: '0px 0px 60% 0px' });
  document.querySelectorAll<HTMLElement>('[data-linhas]').forEach((el) => io.observe(el));
  // linhas da formação e elementos soltos
  gsap.utils.toArray<HTMLElement>('[data-entra-scroll]').forEach((el) => {
    gsap.from(el, { y: 36, opacity: 0, duration: 1.3, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%', toggleActions: 'play none none reverse' } });
  });
}

/** Entrada do hero depois do loading: título sobe linha por linha. */
export function entradaHero(atraso = 0) {
  const titulo = document.querySelector<HTMLElement>('[data-titulo-hero]');
  const tl = gsap.timeline({ delay: atraso });
  if (titulo) {
    // sobe sem desmontar o texto (o título já foi pintado por baixo do loading: LCP cedo)
    tl.from(titulo, { y: 70, duration: 1.7, ease: 'expo.out', clearProps: 'transform' }, 0);
  }
  tl.from('[data-entra]', { y: 28, opacity: 0, duration: 1.4, ease: 'power3.out', stagger: 0.1, clearProps: 'all' }, 0.35);
  tl.from('.moldura, .moldura__lado, .moldura__indicador', { opacity: 0, duration: 1.2, ease: 'power2.out', clearProps: 'opacity' }, 0.2);
  return tl;
}

export function prepararHero() {
  // esconde antes do primeiro quadro para a entrada não piscar
  gsap.set('[data-titulo-hero]', { autoAlpha: 1 });
}

export { ScrollTrigger };

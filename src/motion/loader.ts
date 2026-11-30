// Loading: contador 0–100 com progresso real; um botão de flor se desenha e abre.
// Mínimo 1,2 s, máximo 3 s. Na mesma sessão, transição curta (0,4 s).
import { gsap } from 'gsap';

const florPath = (cx: number, cy: number, R: number, giro: number) => {
  // flor de 6 pétalas arredondadas (contorno polar) — vira o "furo" que revela o hero
  const n = 180; let d = '';
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = R * (0.74 + 0.26 * Math.pow(Math.abs(Math.cos(3 * (a + giro))), 0.7));
    d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`;
  }
  return d + 'Z';
};
export { florPath };

export function iniciarLoader(etapas: Promise<unknown>[]): Promise<void> {
  const html = document.documentElement;
  const el = document.querySelector<HTMLElement>('.loader');
  if (!el || !(html.classList.contains('loader-completo') || html.classList.contains('loader-curto'))) {
    html.classList.add('revelado');
    return Promise.resolve();
  }
  const curto = html.classList.contains('loader-curto');
  const svg = el.querySelector<SVGElement>('.loader__flor')!;
  const contador = el.querySelector<HTMLElement>('[data-contador]')!;
  // tempos contados desde o início da navegação: tudo termina antes de 3 s
  const inicio = 0;
  const MIN = curto ? 0 : 1200, MAX_CONTADOR = curto ? 150 : 1750;

  let real = 0; const total = etapas.length || 1;
  etapas.forEach((p) => p.then(() => { real += 1 / total; }, () => { real += 1 / total; }));
  const prog = { v: 0 };

  return new Promise((resolve) => {
    const revelar = () => {
      gsap.ticker.remove(tick);
      contador.textContent = '100';
      const w = innerWidth, h = innerHeight, cx = w / 2, cy = h / 2 - (curto ? 0 : 30);
      const fim = Math.hypot(w, h) * 0.75;
      const furo = { r: 0, giro: 0 };
      const tl = gsap.timeline({ onComplete: () => { el.classList.add('fim'); html.classList.add('revelado'); el.style.clipPath = ''; } });
      if (!curto) tl.to(svg, { '--abrir': 1, duration: 0.5, ease: 'expo.out' });
      tl.to(furo, {
        r: fim, giro: 0.5, duration: curto ? 0.4 : 0.7, ease: curto ? 'power2.inOut' : 'expo.in',
        onStart: () => resolve(),
        onUpdate: () => { el.style.clipPath = `path(evenodd, "M0 0H${w}V${h}H0Z ${florPath(cx, cy, furo.r, furo.giro)}")`; },
      }, curto ? 0 : 0.22);
      tl.to(el.querySelector('.loader__centro'), { opacity: 0, scale: 1.4, duration: 0.6, ease: 'power2.in' }, curto ? 0 : 0.5);
    };
    const tick = () => {
      const t = performance.now() - inicio;
      // o contador nunca passa do progresso real nem do tempo mínimo
      const teto = Math.min(real, MIN ? t / MIN : 1);
      prog.v += (teto - prog.v) * 0.09;
      if (t > MAX_CONTADOR) prog.v = 1; // passou do limite: completa (a cena entra quando estiver pronta)
      const v = Math.min(100, Math.round(prog.v * 100));
      contador.textContent = String(v);
      svg.style.setProperty('--p', String(Math.min(1, prog.v * 1.05)));
      if (v >= 100 || (prog.v > 0.995 && t >= MIN)) revelar();
    };
    if (performance.now() > MAX_CONTADOR + 400) revelar(); else gsap.ticker.add(tick);
  });
}

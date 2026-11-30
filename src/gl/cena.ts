// Cena única de pontos (Three.js puro + shaders próprios), num canvas fixo atrás do conteúdo.
// Compartilhada por hero, manifesto e fechamento. Pausa fora da tela e com a aba em segundo plano.
import { WebGLRenderer, Scene, PerspectiveCamera, BufferGeometry, BufferAttribute, ShaderMaterial, Points, Color, NormalBlending } from 'three';
import vert from './particulas.vert?raw';
import frag from './particulas.frag?raw';
import type { EstadoGL } from './estado';
import { rebaixar, type Tier } from '../motion/tiers';

const ESCALA_ALVO = 2.5; // mesmo valor de scripts/alvos.mjs
const cor = (h: string) => new Color(h);

function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export interface Cena { pronta: Promise<void>; alvosProntos: Promise<void>; destruir(): void }

export function iniciarCena(canvas: HTMLCanvasElement, tierInicial: Tier, estado: EstadoGL, base: string): Cena {
  let tier = tierInicial;
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'high-performance', premultipliedAlpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(tier.dpr);
  const cena = new Scene();
  const camera = new PerspectiveCamera(35, 1, 0.1, 50);
  camera.position.set(0, 0, 6);

  const N = tier.particulas;
  const geo = new BufferGeometry();
  const disperso = new Float32Array(N * 3);
  const aleat = new Float32Array(N * 4);
  let aspectoDisperso = 0;
  const preencherDisperso = (aspecto: number) => {
    const r = rng(42), altura = 4.6, largura = altura * Math.max(aspecto, 0.5) * 1.18;
    for (let i = 0; i < N; i++) {
      disperso[i * 3] = (r() - 0.5) * largura;
      disperso[i * 3 + 1] = (r() - 0.5) * altura;
      disperso[i * 3 + 2] = (r() - 0.5) * 3.4 - 0.6;
    }
    aspectoDisperso = aspecto;
  };
  const r2 = rng(7);
  for (let i = 0; i < N; i++) { aleat[i * 4] = r2(); aleat[i * 4 + 1] = r2() * 6.283; aleat[i * 4 + 2] = r2(); aleat[i * 4 + 3] = r2(); }
  preencherDisperso(innerWidth / innerHeight);
  const posAttr = new BufferAttribute(disperso, 3);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('aAleat', new BufferAttribute(aleat, 4));
  // até os alvos chegarem, figura e flor apontam para o próprio disperso
  geo.setAttribute('aFigura', new BufferAttribute(new Int16Array(N * 3), 3, true));
  geo.setAttribute('aFlor', new BufferAttribute(new Int16Array(N * 3), 3, true));
  geo.setDrawRange(0, N);

  const u = {
    uTempo: { value: 0 }, uFigura: { value: 0 }, uFlor: { value: 0 }, uPolen: { value: 0 }, uRot: { value: 0 }, uLuz: { value: 0 },
    uRespira: { value: 0.5 }, uPonteiro: { value: [0, 0, 0] as number[] }, uAspecto: { value: 1 }, uTamanho: { value: 14 },
    uDesloc: { value: [1.15, 0, 0] as number[] }, uEscala: { value: 1 }, uEscalaAlvo: { value: ESCALA_ALVO }, uFracao: { value: Math.min(1, (innerWidth < 900 ? 5000 : 14000) / N) },
    uCorDisperso: { value: cor('#A9C4EC') }, uCorDisperso2: { value: cor('#9A86D1') }, uCorFigura: { value: cor('#9A86D1') },
    uCorFolha: { value: cor('#5FA777') }, uCorFlor: { value: cor('#EE9DB0') }, uCorMiolo: { value: cor('#F29A5C') },
    uCorPolen: { value: cor('#F29A5C') }, uCorLuz: { value: cor('#F7C9A4') },
  };
  const mat = new ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: u, transparent: true, depthTest: false, depthWrite: false, blending: NormalBlending });
  const pontos = new Points(geo, mat);
  pontos.frustumCulled = false;
  cena.add(pontos);

  // ---------- tamanho ----------
  const medir = () => {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    u.uAspecto.value = w / h;
    const cel = w < 900;
    estado.layout = cel ? 'cel' : 'desk';
    const visW = 2 * 6 * Math.tan((35 / 2) * Math.PI / 180) * camera.aspect;
    // desktop: figura à direita do texto; celular: no alto, acima do texto
    u.uDesloc.value = cel ? [0, 0.62, 0] : [Math.min(visW * 0.24, 1.9), -0.02, 0];
    u.uEscala.value = cel ? Math.min(0.62, visW / 2.9) : Math.min(1.08, visW / 4.2);
    u.uTamanho.value = (cel ? 15 : 13.5) * tier.dpr * Math.min(1.25, Math.max(0.8, h / 900));
    if (Math.abs(camera.aspect - aspectoDisperso) / aspectoDisperso > 0.25) { preencherDisperso(camera.aspect); posAttr.needsUpdate = true; }
  };
  medir();
  let resizeT = 0;
  addEventListener('resize', () => { clearTimeout(resizeT); resizeT = window.setTimeout(medir, 120); });

  // ---------- ponteiro: os pontos se afastam e voltam devagar ----------
  const alvoP = { x: 0, y: 0, f: 0 }, atualP = { x: 0, y: 0, f: 0 };
  let ultimoToque = 0;
  addEventListener('pointermove', (e) => {
    alvoP.x = (e.clientX / innerWidth) * 2 - 1; alvoP.y = -(e.clientY / innerHeight) * 2 + 1; alvoP.f = 1;
    if (e.pointerType !== 'mouse') ultimoToque = performance.now();
  }, { passive: true });
  addEventListener('pointerdown', (e) => { alvoP.x = (e.clientX / innerWidth) * 2 - 1; alvoP.y = -(e.clientY / innerHeight) * 2 + 1; alvoP.f = 1; ultimoToque = performance.now(); }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { alvoP.f = 0; });

  // ---------- alvos (figura e flor) ----------
  let alvosOk = false;
  const carregar = async (nome: string) => {
    const r = await fetch(`${base}gl/${nome}-${tier.arquivo}.bin`);
    if (!r.ok) throw new Error(`alvo ${nome}: ${r.status}`);
    const buf = await r.arrayBuffer();
    const arr = new Int16Array(buf);
    return arr.length >= N * 3 ? arr.subarray(0, N * 3) : arr;
  };
  const alvosProntos = Promise.all([carregar('figura'), carregar('flor')]).then(([fig, flor]) => {
    geo.setAttribute('aFigura', new BufferAttribute(fig, 3, true));
    geo.setAttribute('aFlor', new BufferAttribute(flor, 3, true));
    alvosOk = true;
  });

  // ---------- laço ----------
  const suave = { figura: 0, flor: 0, rot: 0, luz: 0, polen: 0 };
  let rodando = false, ultimo = performance.now(), t0 = performance.now(), raf = 0;
  let janela = 0, quadros = 0, lentos = 0, primeiroQuadro: () => void;
  const pronta = new Promise<void>((res) => (primeiroQuadro = res));
  let desenhou = false;

  const quadro = (agora: number) => {
    raf = 0;
    if (!rodando) return;
    const dt = Math.min(0.1, (agora - ultimo) / 1000); ultimo = agora;
    const t = (agora - t0) / 1000;
    // interpolação lenta até o alvo do scroll (nada brusco)
    const k = 1 - Math.pow(0.0025, dt);
    const alvoFig = alvosOk ? estado.figura : 0, alvoFlor = alvosOk ? estado.flor : 0;
    suave.figura += (alvoFig - suave.figura) * k;
    suave.flor += (alvoFlor - suave.flor) * k;
    suave.rot += (estado.rot - suave.rot) * k;
    suave.luz += (estado.luz - suave.luz) * k;
    suave.polen += (estado.polen - suave.polen) * k * 0.8;
    // respiração: 4 s de ida, 6 s de volta
    const ciclo = t % 10, resp = ciclo < 4 ? 0.5 - 0.5 * Math.cos((ciclo / 4) * Math.PI) : 0.5 + 0.5 * Math.cos(((ciclo - 4) / 6) * Math.PI);
    // toque: a força some devagar depois que o dedo sai
    if (ultimoToque && agora - ultimoToque > 900) alvoP.f = 0;
    const kp = 1 - Math.pow(0.04, dt), kf = 1 - Math.pow(alvoP.f > atualP.f ? 0.02 : 0.25, dt);
    atualP.x += (alvoP.x - atualP.x) * kp; atualP.y += (alvoP.y - atualP.y) * kp; atualP.f += (alvoP.f - atualP.f) * kf;

    u.uTempo.value = t;
    u.uFigura.value = suave.figura; u.uFlor.value = suave.flor; u.uPolen.value = suave.polen;
    u.uRot.value = suave.rot + Math.sin(t * 0.21) * 0.07 * suave.figura;
    u.uLuz.value = suave.luz; u.uRespira.value = resp;
    u.uPonteiro.value = [atualP.x, atualP.y, atualP.f * (1 - suave.polen * 0.6)];
    renderer.render(cena, camera);
    if (!desenhou) { desenhou = true; canvas.classList.add('pronto'); primeiroQuadro(); }

    // métrica: rebaixa se < 45 fps por 2 s seguidos
    janela += dt; quadros++;
    if (janela >= 1) {
      const fps = quadros / janela; janela = 0; quadros = 0;
      if (t > 4 && fps < 45) { if (++lentos >= 2) { lentos = 0; const novo = rebaixar(tier); if (novo) { tier = novo; renderer.setPixelRatio(tier.dpr); geo.setDrawRange(0, Math.min(N, tier.particulas)); u.uFracao.value = Math.min(1, (innerWidth < 900 ? 5000 : 14000) / Math.min(N, tier.particulas)); medir(); document.documentElement.dataset.tier = tier.nome; } } }
      else lentos = 0;
    }
    raf = requestAnimationFrame(quadro);
  };
  const ligar = () => { if (rodando) return; rodando = true; ultimo = performance.now(); raf = requestAnimationFrame(quadro); };
  const desligar = () => { rodando = false; if (raf) cancelAnimationFrame(raf); raf = 0; };
  const avaliar = () => (estado.ativo && estado.liberado && !document.hidden ? ligar() : desligar());
  document.addEventListener('visibilitychange', avaliar);
  // o scroll muda estado.ativo; conferimos a cada mudança via proxy simples
  let anterior = `${estado.ativo}${estado.liberado}`;
  const vigia = window.setInterval(() => { const k = `${estado.ativo}${estado.liberado}`; if (k !== anterior) { anterior = k; avaliar(); } }, 100);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); desligar(); document.documentElement.classList.add('sem-gl'); });
  document.documentElement.dataset.tier = tier.nome;
  // primeiro quadro sempre (o loading espera por ele); depois só roda quando liberado e visível
  // compila os shaders sem travar a página (KHR_parallel_shader_compile quando existir)
  const comecar = () => { rodando = true; raf = requestAnimationFrame((t) => { quadro(t); if (!(estado.ativo && estado.liberado && !document.hidden)) desligar(); }); };
  renderer.compileAsync(cena, camera).then(comecar, comecar);

  return {
    pronta,
    alvosProntos,
    destruir() { desligar(); clearInterval(vigia); geo.dispose(); mat.dispose(); renderer.dispose(); },
  };
}

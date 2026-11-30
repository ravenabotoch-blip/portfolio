// Decide a qualidade na entrada (memória, núcleos, densidade de tela, toque, economia de dados).
// A cena rebaixa sozinha se a taxa de quadros cair abaixo de 45 por 2 s.
export type NomeTier = 'alto' | 'medio' | 'basico';
export interface Tier { nome: NomeTier; particulas: number; arquivo: '80k' | '30k' | '12k'; dpr: number; webgl: boolean; toque: boolean }

const BASE: Record<NomeTier, Omit<Tier, 'nome' | 'webgl' | 'toque'>> = {
  alto: { particulas: 80000, arquivo: '80k', dpr: 1.5 },
  medio: { particulas: 30000, arquivo: '30k', dpr: 1.5 },
  basico: { particulas: 12000, arquivo: '12k', dpr: 1 },
};

function suportaWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch { return false; }
}

export function detectarTier(): Tier {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } };
  const toque = matchMedia('(pointer: coarse)').matches;
  const mem = nav.deviceMemory; // ausente no Safari/Firefox
  const nucleos = nav.hardwareConcurrency || 4;
  const economia = !!nav.connection?.saveData || /(^|-)2g$/.test(nav.connection?.effectiveType ?? '');
  const forcado = new URLSearchParams(location.search).get('tier') as NomeTier | null;
  let nome: NomeTier;
  if (!toque) nome = (mem ?? 8) >= 4 && nucleos >= 4 ? 'alto' : 'medio';
  else if (mem === undefined) nome = 'medio'; // iPhone/iPad: GPU boa, sem deviceMemory
  else nome = mem >= 4 && nucleos >= 6 ? 'medio' : 'basico';
  if (economia) nome = 'basico';
  if (forcado && forcado in BASE) nome = forcado;
  const t = BASE[nome];
  return { nome, ...t, dpr: Math.min(window.devicePixelRatio || 1, t.dpr), webgl: suportaWebGL(), toque };
}

export function rebaixar(t: Tier): Tier | null {
  if (t.nome === 'alto') return { ...t, nome: 'medio', particulas: 30000, dpr: Math.min(t.dpr, 1.5) };
  if (t.nome === 'medio') return { ...t, nome: 'basico', particulas: 12000, dpr: Math.min(t.dpr, 1) };
  if (t.dpr > 0.75) return { ...t, dpr: 0.75 };
  return null;
}

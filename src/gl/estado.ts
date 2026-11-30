// Estado compartilhado entre o scroll (main bundle) e a cena WebGL (carregada sob demanda).
// O scroll escreve os alvos; a cena interpola devagar até eles a cada quadro.
export const estadoGL = {
  figura: 0, // 0 disperso → 1 figura humana
  flor: 0, // 0 figura → 1 flor
  rot: 0, // rotação da figura (rad)
  luz: 0, // ponto de luz no peito
  polen: 0, // fechamento: partículas viram pólen subindo
  ativo: true, // há seção com WebGL na tela
  liberado: false, // o loading já abriu (antes disso, só o primeiro quadro)
  layout: 'desk' as 'desk' | 'cel',
};
export type EstadoGL = typeof estadoGL;

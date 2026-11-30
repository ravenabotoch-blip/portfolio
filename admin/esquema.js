// O que a Ravena pode editar no painel — e só isso.
// Usado nos dois lados: o painel monta os formulários a partir daqui e o servidor
// (functions/api) só aceita estes campos, com estes limites. O resto do site.json
// (posição dos "+" na árvore, flores, mapa, textos de interface) fica intocado.
//
// Tipos de campo:
//   texto      — uma linha          textoLongo — parágrafo
//   paragrafos — lista de parágrafos (strings)
//   grupo      — lista de itens com subcampos (fixo: quantidade não muda)
//   email, telefone, instagram, coordenadas — com validação própria

export const ESQUEMA = [
  {
    id: 'inicio', titulo: 'Início', icone: '✿',
    intro: 'A primeira coisa que as pessoas leem ao abrir o site.',
    campos: [
      { caminho: 'hero.titulo', tipo: 'texto', rotulo: 'Frase de abertura', max: 60, destaque: true,
        ajuda: 'Aparece grande, logo no início. Curta e acolhedora.' },
      { caminho: 'manifesto.antes', tipo: 'texto', rotulo: 'Começo do manifesto', max: 40,
        ajuda: 'Vem antes dos três verbos. Ex.: "Um espaço para você".' },
      { caminho: 'manifesto.verbos', tipo: 'paragrafos', rotulo: 'Os três verbos do manifesto', min: 3, max: 3, maxTexto: 28, fixo: true,
        ajuda: 'Aparecem um a um enquanto a pessoa rola a página.' },
      { caminho: 'meta.descricao', tipo: 'textoLongo', rotulo: 'Descrição para o Google', max: 200, min: 60,
        ajuda: 'O resuminho que aparece embaixo do link no Google e quando alguém compartilha o site.' },
    ],
  },
  {
    id: 'sobre', titulo: 'Sobre mim', icone: '❀',
    intro: 'Sua apresentação, com a sua foto.',
    foto: true,
    campos: [
      { caminho: 'sobre.saudacao', tipo: 'texto', rotulo: 'Saudação', max: 40, destaque: true },
      { caminho: 'sobre.bio', tipo: 'paragrafos', rotulo: 'Sobre você', min: 1, max: 5, maxTexto: 600,
        ajuda: 'Um parágrafo por caixa. Dá para adicionar, remover e mudar a ordem.' },
      { caminho: 'sobre.bioPessoal', tipo: 'textoLongo', rotulo: 'Fora do consultório', max: 300,
        ajuda: 'O parágrafo mais pessoal, ao lado do Thor.' },
      { caminho: 'sobre.fotoAlt', tipo: 'textoLongo', rotulo: 'Descrição da foto', max: 250,
        ajuda: 'Lida em voz alta para quem não enxerga a tela. Descreva a foto como se contasse para alguém.' },
    ],
  },
  {
    id: 'focos', titulo: 'Focos', icone: '✦',
    intro: 'Os temas que aparecem como "+" na árvore.',
    aviso: 'Os focos ficam presos aos galhos da árvore, por isso dá para mudar o texto, mas não a quantidade.',
    campos: [
      { caminho: 'focos.titulo', tipo: 'texto', rotulo: 'Título da seção', max: 40, destaque: true },
      { caminho: 'focos.itens', tipo: 'grupo', rotulo: 'Focos', fixo: true, nomeItem: 'Foco', tituloItem: 'nome',
        subcampos: [
          { chave: 'nome', tipo: 'texto', rotulo: 'Nome', max: 28, ajuda: 'Também entra na mensagem do WhatsApp: "gostaria de conversar sobre…".' },
          { chave: 'descricao', tipo: 'textoLongo', rotulo: 'Descrição', max: 180 },
        ] },
    ],
  },
  {
    id: 'abordagem', titulo: 'Abordagem', icone: '❁',
    intro: 'Como você trabalha, em palavras simples.',
    campos: [
      { caminho: 'abordagem.titulo', tipo: 'texto', rotulo: 'Título', max: 50, destaque: true },
      { caminho: 'abordagem.texto', tipo: 'textoLongo', rotulo: 'Texto', max: 600 },
      { caminho: 'abordagem.principios', tipo: 'grupo', rotulo: 'Os três princípios (cada um com uma flor)', fixo: true, nomeItem: 'Princípio', tituloItem: 'titulo',
        subcampos: [
          { chave: 'titulo', tipo: 'texto', rotulo: 'Título', max: 40 },
          { chave: 'texto', tipo: 'textoLongo', rotulo: 'Complemento', max: 120 },
        ] },
    ],
  },
  {
    id: 'como-funciona', titulo: 'Como funciona', icone: '❋',
    intro: 'Os três passos até a primeira sessão.',
    campos: [
      { caminho: 'comoFunciona.titulo', tipo: 'texto', rotulo: 'Título', max: 40, destaque: true },
      { caminho: 'comoFunciona.passos', tipo: 'grupo', rotulo: 'Passos', fixo: true, nomeItem: 'Passo', tituloItem: 'titulo',
        subcampos: [
          { chave: 'titulo', tipo: 'texto', rotulo: 'Título', max: 60 },
          { chave: 'texto', tipo: 'textoLongo', rotulo: 'Explicação', max: 160 },
        ] },
    ],
  },
  {
    id: 'formacao', titulo: 'Formação', icone: '✎',
    intro: 'Cursos e especializações.',
    campos: [
      { caminho: 'formacao.itens', tipo: 'grupo', rotulo: 'Cursos', min: 1, max: 6, nomeItem: 'Curso', tituloItem: 'curso',
        novo: { curso: '', instituicao: '', situacao: 'Em andamento' },
        subcampos: [
          { chave: 'curso', tipo: 'texto', rotulo: 'Curso', max: 90 },
          { chave: 'instituicao', tipo: 'texto', rotulo: 'Instituição', max: 60 },
          { chave: 'situacao', tipo: 'texto', rotulo: 'Situação ou ano', max: 20, ajuda: 'Ex.: "Em andamento" ou "2025".' },
        ] },
    ],
  },
  {
    id: 'onde', titulo: 'Onde atendo', icone: '⌂',
    intro: 'Público, formato de atendimento e endereço do consultório.',
    campos: [
      { caminho: 'onde.publico', tipo: 'textoLongo', rotulo: 'Quem você atende', max: 140 },
      { caminho: 'onde.modalidades', tipo: 'texto', rotulo: 'Formatos', max: 40, ajuda: 'Ex.: "Online e presencial".' },
      { caminho: 'onde.locais.0.nome', tipo: 'texto', rotulo: 'Nome do local', max: 60 },
      { caminho: 'onde.locais.0.endereco', tipo: 'texto', rotulo: 'Endereço', max: 90, ajuda: 'Rua, número e bairro.' },
      { caminho: 'onde.locais.0.cidade', tipo: 'texto', rotulo: 'Cidade', max: 40 },
      { caminho: 'onde.locais.0', tipo: 'coordenadas', rotulo: 'Ponto no mapa',
        ajuda: 'Se mudar o endereço, toque em "Encontrar no mapa" para a flor ir para o lugar certo.' },
      { caminho: 'onde.online.titulo', tipo: 'texto', rotulo: 'Título do atendimento online', max: 50, destaque: true },
      { caminho: 'onde.online.texto', tipo: 'textoLongo', rotulo: 'Texto do atendimento online', max: 200 },
    ],
  },
  {
    id: 'duvidas', titulo: 'Dúvidas', icone: '?',
    intro: 'Perguntas que as pessoas costumam ter antes de começar.',
    campos: [
      { caminho: 'duvidas.itens', tipo: 'grupo', rotulo: 'Perguntas', min: 1, max: 10, nomeItem: 'Pergunta', tituloItem: 'pergunta',
        novo: { pergunta: '', resposta: '' },
        subcampos: [
          { chave: 'pergunta', tipo: 'texto', rotulo: 'Pergunta', max: 90 },
          { chave: 'resposta', tipo: 'textoLongo', rotulo: 'Resposta', max: 400 },
        ] },
    ],
  },
  {
    id: 'contato', titulo: 'Contato', icone: '✉',
    intro: 'Seu WhatsApp, redes e as mensagens que já chegam prontas.',
    campos: [
      { caminho: 'contato.whatsapp.exibicao', tipo: 'telefone', rotulo: 'WhatsApp', ajuda: 'Com DDD. Todos os botões do site passam a abrir este número.' },
      { caminho: 'contato.instagram.usuario', tipo: 'instagram', rotulo: 'Instagram', ajuda: 'Só o nome de usuário, com ou sem @.' },
      { caminho: 'contato.email', tipo: 'email', rotulo: 'E-mail' },
      { caminho: 'mensagens.padrao', tipo: 'textoLongo', rotulo: 'Mensagem pronta do WhatsApp', max: 200,
        ajuda: 'O texto que já aparece escrito quando a pessoa toca em "Conversar no WhatsApp". Ela pode mudar antes de enviar.' },
      { caminho: 'mensagens.fechamento', tipo: 'textoLongo', rotulo: 'Mensagem pronta do final da página', max: 200 },
      { caminho: 'cta.principal', tipo: 'texto', rotulo: 'Texto do botão principal', max: 32 },
    ],
  },
  {
    id: 'fechamento', titulo: 'Final da página', icone: '☼',
    intro: 'As duas frases do fechamento, no céu do amanhecer.',
    campos: [
      { caminho: 'fechamento.linhas', tipo: 'paragrafos', rotulo: 'Frases', min: 2, max: 2, maxTexto: 50, fixo: true, destaque: true },
    ],
  },
  {
    id: 'privacidade', titulo: 'Privacidade', icone: '⚘',
    intro: 'A página que explica como o site trata a privacidade de quem visita.',
    campos: [
      { caminho: 'privacidade.paragrafos', tipo: 'paragrafos', rotulo: 'Parágrafos', min: 1, max: 10, maxTexto: 500 },
    ],
  },
];

// ---------- utilitários compartilhados ----------

export const ler = (obj, caminho) => caminho.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
export const gravar = (obj, caminho, valor) => {
  const ks = caminho.split('.');
  const ult = ks.pop();
  const alvo = ks.reduce((o, k) => o[k], obj);
  alvo[ult] = valor;
};

export const soDigitos = (t) => String(t || '').replace(/\D/g, '');
/** "(85) 9 9143-6581" a partir de qualquer forma digitada. Devolve null se não for celular/fixo com DDD. */
export function formatarTelefone(t) {
  let d = soDigitos(t);
  if (d.startsWith('55') && (d.length === 12 || d.length === 13)) d = d.slice(2);
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d[2]} ${d.slice(3, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return null;
}
export const usuarioInstagram = (t) => {
  const u = String(t || '').trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/[/?#].*$/, '').replace(/^@/, '');
  return /^[A-Za-z0-9._]{1,30}$/.test(u) ? '@' + u : null;
};
export const emailValido = (t) => /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(String(t || '').trim());

// Publicidade em Psicologia (Resolução CFP 03/2007 e Código de Ética): sem preço,
// promoção, promessa de resultado ou depoimento. O painel avisa; não bloqueia.
export const ALERTAS_ETICA = [
  { re: /r\$\s?\d|\b\d+\s?reais\b|\bpre[çc]o|\bvalor(es)? (da|das) (sess|consult)/i, msg: 'Parece mencionar preço. A publicidade em Psicologia não pode divulgar valores.' },
  { re: /\bpromo[çc]|\bdesconto|\bgr[aá]tis\b|\bgratuit/i, msg: 'Parece uma promoção ou desconto, que não é permitido na publicidade em Psicologia.' },
  { re: /\bgaranti|\bcura\b|\bcurar\b|\bresultado(s)? (garantid|certo)|\b100\s?%/i, msg: 'Parece prometer resultado. Prefira falar do processo, não do resultado.' },
  { re: /\bdepoimento|\bmeus? pacientes? (diz|fala|cont)|\bpaciente .{0,20}(disse|contou)/i, msg: 'Parece um depoimento de paciente, que não pode ser usado na divulgação.' },
];
export const alertasDe = (texto) => ALERTAS_ETICA.filter((a) => a.re.test(String(texto || ''))).map((a) => a.msg);

/** Todos os campos "simples" (caminho → definição), achatados. */
export const camposPlanos = () => ESQUEMA.flatMap((s) => s.campos.map((c) => ({ ...c, secao: s.id })));

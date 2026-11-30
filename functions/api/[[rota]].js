// API do painel da Ravena (Cloudflare Pages Functions).
//
// Cada "Publicar" vira um commit no GitHub (src/content/site.json e, se mudou, a foto).
// O GitHub Actions monta o site e publica no Cloudflare Pages em ~1–2 minutos.
// Assim toda versão fica guardada e dá para voltar a qualquer uma pelo painel.
//
// Variáveis (Cloudflare Pages → Settings → Variables and Secrets):
//   PAINEL_GITHUB_TOKEN  token fine-grained só deste repositório (Contents: read/write, Actions: read)
//   GITHUB_REPO          "dono/repositorio"
//   GITHUB_BRANCH        opcional, padrão "main"
//   SENHA_HASH           pbkdf2-sha256$<iterações>$<sal b64>$<hash b64>  (gerado por scripts/senha-painel.mjs)
//   SESSAO_SEGREDO       texto aleatório longo (assina o cookie de sessão)
//   GITHUB_API           opcional, só para testes locais

import { ESQUEMA, ler, gravar, formatarTelefone, usuarioInstagram, emailValido, soDigitos } from '../../admin/esquema.js';

const ARQ_CONTEUDO = 'src/content/site.json';
const ARQ_FOTO = 'public/fotos/ravena.jpg';
const COOKIE = 'painel_sessao';
const DIAS_SESSAO = 30;

// ---------------- utilitários ----------------
const json = (dados, status = 200, extra = {}) => new Response(JSON.stringify(dados), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra },
});
const erro = (status, mensagem, extra) => json({ erro: mensagem, ...extra }, status);
const enc = new TextEncoder();
const dec = new TextDecoder();
const b64 = (bytes) => { let s = ''; const u = new Uint8Array(bytes); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const deB64 = (t) => Uint8Array.from(atob(t.replace(/\s/g, '')), (c) => c.charCodeAt(0));
const b64url = (bytes) => b64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const iguais = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------- senha e sessão ----------------
async function conferirSenha(senha, guardado) {
  const [alg, iter, sal, hash] = String(guardado || '').split('$');
  if (alg !== 'pbkdf2-sha256' || !iter || !sal || !hash) throw new Error('SENHA_HASH ausente ou inválido');
  const chave = await crypto.subtle.importKey('raw', enc.encode(senha), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: deB64(sal), iterations: Number(iter) }, chave, 256);
  return iguais(b64(bits), hash);
}
async function assinar(texto, segredo) {
  const k = await crypto.subtle.importKey('raw', enc.encode(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(await crypto.subtle.sign('HMAC', k, enc.encode(texto)));
}
async function novaSessao(env) {
  const exp = Math.floor(Date.now() / 1000) + DIAS_SESSAO * 86400;
  const corpo = `${exp}.${b64url(crypto.getRandomValues(new Uint8Array(12)))}`;
  return `${corpo}.${await assinar(corpo, env.SESSAO_SEGREDO)}`;
}
async function sessaoValida(request, env) {
  const m = (request.headers.get('cookie') || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!m || !env.SESSAO_SEGREDO) return false;
  const [exp, nonce, sig] = m[1].split('.');
  if (!exp || !nonce || !sig || Number(exp) < Date.now() / 1000) return false;
  return iguais(await assinar(`${exp}.${nonce}`, env.SESSAO_SEGREDO), sig);
}
const cookieSessao = (valor, maxAge, seguro) => `${COOKIE}=${valor}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${seguro ? '; Secure' : ''}`;

// ---------------- GitHub ----------------
function github(env) {
  const api = env.GITHUB_API || 'https://api.github.com';
  const repo = env.GITHUB_REPO;
  const branch = env.GITHUB_BRANCH || 'main';
  async function gh(metodo, caminho, corpo) {
    const r = await fetch(`${api}/repos/${repo}${caminho}`, {
      method: metodo,
      headers: {
        authorization: `Bearer ${env.PAINEL_GITHUB_TOKEN}`, accept: 'application/vnd.github+json',
        'user-agent': 'painel-ravena', 'x-github-api-version': '2022-11-28',
        ...(corpo ? { 'content-type': 'application/json' } : {}),
      },
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
    const dados = r.status === 204 ? null : await r.json().catch(() => null);
    if (!r.ok) { const e = new Error(`GitHub ${metodo} ${caminho}: ${r.status} ${dados?.message || ''}`); e.status = r.status; throw e; }
    return dados;
  }
  return {
    branch,
    async lerArquivo(caminho, ref = branch) {
      const d = await gh('GET', `/contents/${caminho}?ref=${encodeURIComponent(ref)}`);
      return { texto: dec.decode(deB64(d.content)), sha: d.sha };
    },
    /** Um commit só com todos os arquivos (um único build). */
    async commit(arquivos, mensagem) {
      for (let tentativa = 0; tentativa < 3; tentativa++) {
        const ref = await gh('GET', `/git/ref/heads/${branch}`);
        const pai = ref.object.sha;
        const base = await gh('GET', `/git/commits/${pai}`);
        const tree = [];
        for (const a of arquivos) {
          const blob = await gh('POST', '/git/blobs', a.bytes ? { content: b64(a.bytes), encoding: 'base64' } : { content: a.texto, encoding: 'utf-8' });
          tree.push({ path: a.caminho, mode: '100644', type: 'blob', sha: blob.sha });
        }
        const arvore = await gh('POST', '/git/trees', { base_tree: base.tree.sha, tree });
        const novo = await gh('POST', '/git/commits', {
          message: mensagem, tree: arvore.sha, parents: [pai],
          author: { name: 'Painel da Ravena', email: 'painel@ravena.invalid', date: new Date().toISOString() },
        });
        try {
          await gh('PATCH', `/git/refs/heads/${branch}`, { sha: novo.sha, force: false });
          return novo.sha;
        } catch (e) { if (e.status !== 422) throw e; await espera(400); } // alguém publicou no meio: refaz em cima
      }
      throw new Error('Não consegui gravar a publicação depois de 3 tentativas.');
    },
    historico: () => gh('GET', `/commits?path=${ARQ_CONTEUDO}&sha=${branch}&per_page=12`),
    execucoes: () => gh('GET', `/actions/runs?branch=${branch}&per_page=10`),
  };
}

// ---------------- conteúdo: o que entra e como é validado ----------------
const limpar = (t, destaque) => {
  let s = String(t ?? '').replace(/[<>]/g, '').replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if (!destaque) s = s.replace(/\*/g, '');
  return s;
};

/** Valores editáveis (caminho → valor) do site.json atual. */
function valoresDe(site) {
  const v = {};
  for (const s of ESQUEMA) for (const c of s.campos) {
    const atual = ler(site, c.caminho);
    if (c.tipo === 'coordenadas') v[c.caminho] = { lat: atual.lat, lng: atual.lng };
    else if (c.tipo === 'grupo') v[c.caminho] = atual.map((it) => Object.fromEntries(c.subcampos.map((sc) => [sc.chave, it[sc.chave] ?? ''])));
    else v[c.caminho] = atual;
  }
  return v;
}

function validarTexto(valor, def, nome, erros, destaque = def.destaque) {
  const t = limpar(valor, destaque);
  const linha = def.tipo === 'texto' ? t.replace(/\n/g, ' ') : t;
  if (!linha) erros.push(`${nome}: não pode ficar vazio.`);
  else if (def.max && linha.length > def.max + 10) erros.push(`${nome}: passou do limite de ${def.max} caracteres.`);
  else if (def.min && linha.length < def.min) erros.push(`${nome}: precisa de pelo menos ${def.min} caracteres.`);
  return linha;
}

/** Aplica os valores recebidos sobre o site.json atual. Só mexe no que o ESQUEMA permite. */
export function aplicar(atual, recebidos) {
  const site = structuredClone(atual);
  const erros = [];
  const alteradas = new Set();
  for (const s of ESQUEMA) for (const c of s.campos) {
    if (!(c.caminho in recebidos)) continue;
    const r = recebidos[c.caminho];
    const antes = JSON.stringify(ler(atual, c.caminho));
    const nome = `${s.titulo} › ${c.rotulo}`;
    switch (c.tipo) {
      case 'texto': case 'textoLongo':
        gravar(site, c.caminho, validarTexto(r, c, nome, erros)); break;
      case 'paragrafos': {
        const lista = Array.isArray(r) ? r : [];
        const qtd = c.fixo ? ler(atual, c.caminho).length : null;
        if (qtd != null && lista.length !== qtd) { erros.push(`${nome}: precisa ter ${qtd} itens.`); break; }
        if (lista.length < (c.min ?? 1) || lista.length > (c.max ?? 20)) { erros.push(`${nome}: entre ${c.min ?? 1} e ${c.max} itens.`); break; }
        gravar(site, c.caminho, lista.map((t, i) => validarTexto(t, { tipo: 'textoLongo', max: c.maxTexto }, `${nome} ${i + 1}`, erros, c.destaque)));
        break;
      }
      case 'grupo': {
        const lista = Array.isArray(r) ? r : [];
        const velhos = ler(atual, c.caminho);
        if (c.fixo && lista.length !== velhos.length) { erros.push(`${nome}: a quantidade não pode mudar.`); break; }
        if (!c.fixo && (lista.length < (c.min ?? 1) || lista.length > (c.max ?? 20))) { erros.push(`${nome}: entre ${c.min ?? 1} e ${c.max} itens.`); break; }
        gravar(site, c.caminho, lista.map((it, i) => {
          // itens fixos guardam o que não é editável (posição na árvore, flor...)
          const base = c.fixo ? structuredClone(velhos[i]) : {};
          for (const sc of c.subcampos) base[sc.chave] = validarTexto(it?.[sc.chave], sc, `${nome} ${i + 1} › ${sc.rotulo}`, erros);
          return base;
        }));
        break;
      }
      case 'telefone': {
        const f = formatarTelefone(r);
        if (!f) { erros.push(`${nome}: confira o número, com DDD.`); break; }
        site.contato.whatsapp.exibicao = f;
        site.contato.whatsapp.numero = '55' + soDigitos(f);
        break;
      }
      case 'instagram': {
        const u = usuarioInstagram(r);
        if (!u) { erros.push(`${nome}: confira o nome de usuário.`); break; }
        site.contato.instagram.usuario = u;
        site.contato.instagram.url = `https://www.instagram.com/${u.slice(1)}/`;
        break;
      }
      case 'email':
        if (!emailValido(r)) { erros.push(`${nome}: confira o e-mail.`); break; }
        gravar(site, c.caminho, String(r).trim()); break;
      case 'coordenadas': {
        const lat = Number(r?.lat), lng = Number(r?.lng);
        // dentro do Brasil
        if (!(lat > -34 && lat < 6 && lng > -74 && lng < -34)) { erros.push(`${nome}: o ponto ficou fora do Brasil.`); break; }
        const local = ler(site, c.caminho);
        if (local.lat !== lat || local.lng !== lng) { local.lat = +lat.toFixed(7); local.lng = +lng.toFixed(7); delete local.coordenadas; }
        break;
      }
    }
    if (JSON.stringify(ler(site, c.caminho)) !== antes) alteradas.add(s.titulo);
  }
  // a busca do Google Maps ("Como chegar") acompanha o endereço
  for (const l of site.onde.locais) l.busca = `${l.nome}, ${l.endereco}, ${l.cidade}`;
  return { site, erros, alteradas: [...alteradas] };
}

// ---------------- rotas ----------------
async function rotas(request, env, rota) {
  const metodo = request.method;
  const seguro = new URL(request.url).protocol === 'https:';

  if (metodo === 'POST') {
    // Proteção contra pedidos vindos de outros sites: só aceita do próprio painel.
    const origem = request.headers.get('origin');
    if (request.headers.get('x-painel') !== '1' || (origem && origem !== new URL(request.url).origin)) return erro(403, 'Pedido recusado.');
  }

  if (rota === 'entrar' && metodo === 'POST') {
    const { senha } = await request.json().catch(() => ({}));
    let ok = false;
    try { ok = typeof senha === 'string' && senha.length <= 200 && await conferirSenha(senha, env.SENHA_HASH); }
    catch (e) { console.error(e); return erro(500, 'O painel ainda não foi configurado. Fale com o Lucas.'); }
    if (!ok) { await espera(1200); return erro(401, 'Senha incorreta. Confira e tente de novo.'); }
    return json({ ok: true }, 200, { 'set-cookie': cookieSessao(await novaSessao(env), DIAS_SESSAO * 86400, seguro) });
  }
  if (rota === 'sair' && metodo === 'POST') return json({ ok: true }, 200, { 'set-cookie': cookieSessao('', 0, seguro) });

  const logada = await sessaoValida(request, env);
  if (rota === 'sessao') return json({ ok: logada });
  if (!logada) return erro(401, 'Sua sessão terminou. Entre de novo.', { sessao: false });

  const gh = github(env);

  if (rota === 'conteudo' && metodo === 'GET') {
    const { texto, sha } = await gh.lerArquivo(ARQ_CONTEUDO);
    return json({ valores: valoresDe(JSON.parse(texto)), versao: sha });
  }

  if (rota === 'publicar' && metodo === 'POST') {
    const corpo = await request.json().catch(() => null);
    if (!corpo || typeof corpo.valores !== 'object') return erro(400, 'Pedido inválido.');
    const { texto, sha } = await gh.lerArquivo(ARQ_CONTEUDO);
    if (corpo.versao !== sha) return erro(409, 'O site foi alterado em outro lugar desde que você abriu o painel.', { conflito: true });
    const { site, erros, alteradas } = aplicar(JSON.parse(texto), corpo.valores);
    if (erros.length) return erro(422, 'Alguns campos precisam de ajuste.', { erros });
    const arquivos = [];
    const novoTexto = JSON.stringify(site, null, 2) + '\n';
    if (novoTexto !== texto) arquivos.push({ caminho: ARQ_CONTEUDO, texto: novoTexto });
    if (corpo.foto) {
      const bytes = deB64(String(corpo.foto));
      if (bytes.length > 8 * 1024 * 1024 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return erro(422, 'A foto precisa ser JPG de até 8 MB.');
      arquivos.push({ caminho: ARQ_FOTO, bytes });
      alteradas.push('Foto');
    }
    if (!arquivos.length) return erro(400, 'Nada mudou.');
    const commit = await gh.commit(arquivos, `Painel: ${alteradas.join(', ')}`);
    const { sha: novaVersao } = await gh.lerArquivo(ARQ_CONTEUDO, commit);
    return json({ ok: true, commit, versao: novaVersao, alteradas });
  }

  if (rota === 'status' && metodo === 'GET') {
    const alvo = new URL(request.url).searchParams.get('commit');
    const { workflow_runs: runs = [] } = await gh.execucoes();
    const run = alvo ? runs.find((r) => r.head_sha === alvo) : runs[0];
    if (!run) return json({ estado: 'na-fila' });
    const estado = run.status !== 'completed' ? 'publicando' : run.conclusion === 'success' ? 'no-ar' : 'erro';
    return json({ estado, desde: run.run_started_at || run.created_at, fim: run.status === 'completed' ? run.updated_at : null });
  }

  if (rota === 'historico' && metodo === 'GET') {
    const lista = await gh.historico();
    return json({ versoes: lista.map((c) => ({ sha: c.sha, data: c.commit.author?.date || c.commit.committer?.date, mensagem: c.commit.message.split('\n')[0], painel: c.commit.author?.name === 'Painel da Ravena' })) });
  }

  if (rota === 'restaurar' && metodo === 'POST') {
    const { sha: alvo } = await request.json().catch(() => ({}));
    if (!/^[0-9a-f]{40}$/.test(String(alvo))) return erro(400, 'Versão inválida.');
    const antiga = await gh.lerArquivo(ARQ_CONTEUDO, alvo);
    const atual = await gh.lerArquivo(ARQ_CONTEUDO);
    if (antiga.texto === atual.texto) return erro(400, 'Essa já é a versão que está no site.');
    // aplica só os campos editáveis da versão antiga sobre a atual (não desfaz mudanças de código)
    const { site, erros } = aplicar(JSON.parse(atual.texto), valoresDe(JSON.parse(antiga.texto)));
    if (erros.length) return erro(422, 'Não deu para voltar a essa versão.', { erros });
    const quando = new Date((await gh.historico()).find((c) => c.sha === alvo)?.commit.author.date || Date.now());
    const commit = await gh.commit([{ caminho: ARQ_CONTEUDO, texto: JSON.stringify(site, null, 2) + '\n' }],
      `Painel: voltou para a versão de ${quando.toLocaleDateString('pt-BR', { timeZone: 'America/Fortaleza' })}`);
    const { sha: versao } = await gh.lerArquivo(ARQ_CONTEUDO, commit);
    return json({ ok: true, commit, versao });
  }

  return erro(404, 'Não encontrado.');
}

export async function onRequest({ request, env, params }) {
  const rota = [].concat(params.rota || []).join('/');
  try { return await rotas(request, env, rota); }
  catch (e) {
    console.error(e);
    if (e.status === 401 || e.status === 403) return erro(502, 'O painel perdeu o acesso ao GitHub. Fale com o Lucas (token vencido?).');
    return erro(502, 'Algo deu errado do nosso lado. Suas alterações continuam aqui; tente de novo em instantes.');
  }
}

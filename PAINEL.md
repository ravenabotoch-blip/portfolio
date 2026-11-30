# Painel da Ravena (`/admin`)

A Ravena entra em `https://<endereço do site>/admin/` com uma senha, edita os textos em
formulários simples e toca em **Publicar no site**. Em 1 a 2 minutos o site está atualizado.
Cada publicação fica guardada e pode ser desfeita em **Versões anteriores**.

## Como funciona por dentro

```
Painel (/admin, HTML+JS puro)
   │  POST /api/publicar  (cookie de sessão, senha conferida por PBKDF2)
   ▼
Cloudflare Pages Function (functions/api/[[rota]].js)
   │  valida só os campos do admin/esquema.js e faz 1 commit no GitHub
   ▼
GitHub (src/content/site.json + public/fotos/ravena.jpg)
   │  push no main dispara .github/workflows/publicar.yml
   ▼
GitHub Actions: npm run build:cloudflare → wrangler pages deploy dist
```

- **O que dá para editar** está todo em `admin/esquema.js` (seções, campos, limites). O servidor
  recusa qualquer outro campo, então posição dos "+" na árvore, flores, mapa e textos de interface
  não mudam pelo painel.
- **Focos**: o texto muda, a quantidade não (cada foco está preso a um galho da árvore).
- **Endereço**: o botão "Encontrar no mapa pelo endereço" usa o OpenStreetMap (Nominatim) e move a
  flor do mapa. A imagem estática do mapa (`public/mapa/estatico.webp`, vista só antes do mapa
  interativo carregar) não é refeita sozinha: rode `npm run mapa` depois de uma mudança de endereço.
- **Ética (CFP)**: o painel avisa quando um texto parece falar de preço, promoção, promessa de
  resultado ou depoimento. Avisa, não bloqueia.
- **Rascunho**: fica no aparelho (localStorage) até publicar. A foto nova não entra no rascunho.
- **Conflito**: se o `site.json` mudou desde que o painel abriu, a publicação é recusada (409)
  em vez de sobrescrever.

## Variáveis

Cloudflare Pages (projeto `ravena-otoch` → Settings → Variables and Secrets, todas como *secret*):

| Nome | O que é |
| --- | --- |
| `PAINEL_GITHUB_TOKEN` | Token *fine-grained* só deste repositório: Contents read/write, Actions read |
| `GITHUB_REPO` | `dono/ravena-otoch-site` |
| `SENHA_HASH` | `PAINEL_SENHA='…' node scripts/senha-painel.mjs` |
| `SESSAO_SEGREDO` | texto aleatório longo (trocar desconecta todo mundo) |

GitHub (repositório → Settings → Secrets and variables → Actions):

| Nome | Tipo | O que é |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | secret | Token com "Cloudflare Pages: Edit" |
| `CLOUDFLARE_ACCOUNT_ID` | secret | ID da conta Cloudflare |
| `SITE_URL` | variable | `https://ravena-otoch.pages.dev` (ou o domínio dela) |
| `CF_PAGES_PROJECT` | variable | opcional, padrão `ravena-otoch` |

**Trocar a senha da Ravena:** gere um novo `SENHA_HASH` e atualize o secret no Cloudflare
(`npx wrangler pages secret put SENHA_HASH --project-name ravena-otoch`).

## Testar localmente

```bash
npm run build:cloudflare
# .dev.vars com as variáveis acima (GITHUB_API aponta para um GitHub falso, se quiser)
npx wrangler@4 pages dev dist
# abra http://localhost:8788/admin/
```

## Dois destinos de build

- `npm run build` → `../ravena/` com base `/ravena/` (o case em lucasdeoliveiracases.awesomic.app).
- `npm run build:cloudflare` → `dist/` com base `/`, painel e `_headers` (o site próprio da Ravena).

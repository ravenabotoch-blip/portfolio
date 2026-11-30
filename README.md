# Ravena Otoch — Psicologia · "Florescer por dentro"

Site de página única (+ `/privacidade` e `404`).

## Publicar no GitHub Pages

O site se publica sozinho em **https://ravenabotoch-blip.github.io/Site-Ravena/** a cada mudança na branch `main`
(fluxo `.github/workflows/github-pages.yml`). O endereço é detectado sozinho: se o repositório mudar de nome
ou ganhar domínio próprio, nada no código precisa mudar.

**Uma vez só, depois de subir os arquivos:**
1. No repositório: **Settings → Pages → Build and deployment → Source: "GitHub Actions"**.
2. Aba **Actions → "Publicar no GitHub Pages" → Run workflow** (ou faça qualquer commit na `main`).
3. Em 2–3 minutos o site está no ar. O link aparece em Settings → Pages e no resumo da execução.

**Mudar textos depois:** edite `src/content/site.json` direto no GitHub (ícone de lápis → "Commit changes").
O site se remonta e publica sozinho em 2–3 minutos.

**Domínio próprio (opcional):** Settings → Pages → Custom domain. O build passa a usar o domínio na raiz sem mudar código.

Testar localmente igual ao GitHub Pages:
```bash
SITE_URL=https://ravenabotoch-blip.github.io SITE_BASE=/Site-Ravena/ OUT_DIR=dist npm run build
SITE_BASE=/Site-Ravena/ OUT_DIR=dist node scripts/servir.mjs 4610   # http://localhost:4610/Site-Ravena/
QA_URL=http://localhost:4610/Site-Ravena/ node scripts/qa-aceite.mjs /tmp/qa
```

## Painel de edição (só no Cloudflare Pages)

O painel `/admin` precisa de um servidor (login e publicação) e **não funciona no GitHub Pages**, que só serve
arquivos estáticos — por isso ele fica fora do build do GitHub Pages. Para usá-lo, publique no Cloudflare Pages
(fluxo opcional `.github/workflows/cloudflare.yml`, hoje só manual). Detalhes: **`PAINEL.md`**.

## Rodar localmente e publicar no case (awesomic.app)

```bash
cd ravena-app
bun install            # ou npm install
npm run dev            # http://localhost:4321/ravena/
npm run build          # gera ../ravena/ (case em lucasdeoliveiracases.awesomic.app/ravena/)
node scripts/servir.mjs 4610   # serve ../ravena em http://localhost:4610/ravena/ (igual ao host)
```

`npm run build` = `assets` (foto, árvore, nuvens de pontos) → `astro build` → `pos-build`
(confere que nenhuma URL sai de `/ravena/` e declara no `index.html` os arquivos que só
o JavaScript carrega, para a publicação levar todos eles).

Publicação no Studio: páginas registradas `/ravena` → `ravena/index.html`,
`/ravena/privacidade` → `ravena/privacidade/index.html`, `/ravena/404` → `ravena/404.html`;
depois "publicar". O site convive com os outros cases do domínio (não usa `publish_root`).

Scripts de apoio (precisam do servidor local rodando):
- `node scripts/mapa-estatico.mjs` — refaz `public/mapa/estatico.webp` (imagem do mapa antes do MapLibre).
- `node scripts/og.mjs` — refaz `public/og.png` a partir do próprio hero.
- `node scripts/qa-aceite.mjs <pasta>`, `qa-a11y.mjs`, `qa-scroll.mjs <pasta> desk|cel "#secao+offset,..."` — testes.
- `?tier=alto|medio|basico` na URL força a qualidade das partículas (diagnóstico).

## Onde editar

- **Todo texto, número de WhatsApp, mensagens, endereço, locais do mapa e posição dos "+" da árvore:** `src/content/site.json`.
- Cores e tipografia: `src/styles/global.css` (`:root`).
- Estrutura: `src/sections/*`, `src/components/*`; movimento: `src/motion/*`; WebGL: `src/gl/*`.

## Placeholders → onde entra cada asset final (sem mudar código; rode `npm run build`)

| Asset final | Caminho | Placeholder atual |
| --- | --- | --- |
| Árvore em contorno | `public/ilustracoes/arvore.svg` (viewBox 1600×900) | Gerada por `scripts/arvore.mjs` (curvas de nível). Ao trocar, ajuste `focos.itens[].marcador` no `site.json`. |
| Flores (camadas) | `public/ilustracoes/flores/{ipe,jasmim,hortensia,mandacaru,margarida}-{fechada,aberta}.png` | Flores paramétricas em SVG (`src/components/Flor.astro`) |
| Figura de partículas | `src/gl/alvos/figura.bin` (Float32 xyz) — apague `figura.placeholder` | Busto procedural (`scripts/alvos.mjs`) |
| Flor de partículas | `src/gl/alvos/flor.bin` (Float32 xyz) — apague `flor.placeholder` | Flor procedural |
| Vídeo do amanhecer | `public/videos/amanhecer.mp4` (+ `.webm`, `amanhecer.jpg` como reserva) | Sol em degradê + pólen WebGL |
| Vídeos das flores abrindo | `public/videos/flor-abrindo-{especie}.mp4/.webm` | Animação SVG das pétalas. Com o vídeo presente, as flores da Abordagem viram vídeo mudo que toca ao entrar na tela (nunca com "reduzir movimento"). |
| Textura de papel | `public/texturas/papel.avif` | `public/texturas/grao.png` (grão gerado) |
| Imagem de compartilhamento | `public/og.png` | Gerada do próprio hero |
| Foto da Ravena | `public/fotos/ravena.jpg` | **Real** (do site atual dela). Versões avif/webp/jpg geradas por `scripts/fotos.mjs`. |

## Itens que dependem da Ravena

- `[A CONFIRMAR]` Duração da sessão — provisório "Cerca de 50 minutos." (`duvidas.itens[3]`).
- `[A CONFIRMAR]` Coordenadas do Espaço Humanize — geocodificadas do OpenStreetMap (−3.7310259, −38.5211763).
- `[RASCUNHO]` Descrições dos 7 focos; texto da Abordagem e os 3 princípios; respostas das Dúvidas.
- `[RASCUNHO]` Linha do bloco online ("Atendimento online por videochamada…") e a página `/privacidade`.
- Métricas: preencher `metricas.plausibleDomain` para ligar o evento `whatsapp_click` (Plausible, sem cookies).
- Ética: validar com a Ravena antes de divulgar (sem preço, promoção, promessa de resultado ou depoimento — o site não tem nenhum).

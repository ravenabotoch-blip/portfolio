import { defineConfig } from 'astro/config';

// Tudo (links, assets, fontes, rotas) parte do caminho-base — nada escapa para a raiz do domínio.
// - GitHub Pages: o workflow (.github/workflows/github-pages.yml) define SITE_URL, SITE_BASE
//   (ex.: /Site-Ravena/) e OUT_DIR=dist sozinho, a partir do endereço do repositório.
// - Padrão sem variáveis: case em https://lucasdeoliveiracases.awesomic.app/ravena/ (saída em ../ravena).
// - Cloudflare Pages + painel: SITE_URL=https://<endereço> SITE_BASE=/ OUT_DIR=dist.
export default defineConfig({
  site: process.env.SITE_URL || 'https://lucasdeoliveiracases.awesomic.app',
  base: process.env.SITE_BASE || '/ravena/',
  trailingSlash: 'ignore',
  outDir: process.env.OUT_DIR || '../ravena',
  build: { format: 'directory', assets: '_astro', inlineStylesheets: 'always' },
  compressHTML: true,
  devToolbar: { enabled: false },
  server: { host: true, port: 4321, allowedHosts: true },
  vite: {
    build: { assetsInlineLimit: 0, chunkSizeWarningLimit: 1200 },
    server: { allowedHosts: true },
  },
});

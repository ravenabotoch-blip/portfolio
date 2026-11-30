// Recorta as fontes para os caracteres que um site em português usa (mantém os eixos variáveis).
// Fonte original: node_modules/@fontsource-variable/* → public/fontes/*.woff2
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const F = path.join(raiz, 'node_modules/@fontsource-variable');
const chars = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => String.fromCodePoint(a + i)).join('');
const texto = chars(0x20, 0x7e) + chars(0xa0, 0xff) + '–—‘’‚“”„…·•→←↓↑×−€';
const fontes = [
  ['fraunces/files/fraunces-latin-opsz-normal.woff2', 'fraunces-opsz.woff2'],
  ['fraunces/files/fraunces-latin-opsz-italic.woff2', 'fraunces-opsz-italic.woff2'],
  ['geist/files/geist-latin-wght-normal.woff2', 'geist.woff2'],
  ['geist-mono/files/geist-mono-latin-wght-normal.woff2', 'geist-mono.woff2'],
];
for (const [de, para] of fontes) {
  const orig = fs.readFileSync(path.join(F, de));
  const out = await subsetFont(orig, texto, { targetFormat: 'woff2', preserveNameIds: [0, 1, 2, 3, 4, 5, 6] });
  fs.writeFileSync(path.join(raiz, 'public/fontes', para), out);
  console.log(`[fontes] ${para}: ${(orig.length / 1024).toFixed(0)} → ${(out.length / 1024).toFixed(0)} KB`);
}

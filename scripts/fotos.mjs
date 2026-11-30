// Gera as versões leves da foto real da Ravena (public/fotos/ravena.jpg).
// Só recorte (tira parte das pernas) e compressão — nada de regenerar ou alterar o rosto.
// Saída: public/fotos/ravena-{640,1080}.{avif,webp,jpg}
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import crypto from 'node:crypto';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fonte = path.join(raiz, 'public/fotos/ravena.jpg');
if (!fs.existsSync(fonte)) { console.warn('[fotos] public/fotos/ravena.jpg não encontrado — a seção Sobre usa o placeholder.'); process.exit(0); }
const meta = await sharp(fonte).metadata();
const recorte = { left: 0, top: 0, width: meta.width, height: Math.round(Math.min(meta.height, meta.width * 1.25)) }; // 4:5
// Regenera quando a foto muda (o painel pode trocar ravena.jpg). Usa o conteúdo, não a data:
// num checkout do Git todas as datas são iguais.
const hash = crypto.createHash('sha1').update(fs.readFileSync(fonte)).digest('hex');
const carimbo = path.join(raiz, 'scripts/fotos.hash');
const mudou = !fs.existsSync(carimbo) || fs.readFileSync(carimbo, 'utf8').trim() !== hash;
for (const w of [640, 1080]) {
  for (const [ext, opt] of [['avif', { quality: 52, effort: 6 }], ['webp', { quality: 76 }], ['jpg', { quality: 80, mozjpeg: true }]]) {
    const out = path.join(raiz, `public/fotos/ravena-${w}.${ext}`);
    if (fs.existsSync(out) && !mudou) continue;
    let img = sharp(fonte).extract(recorte).resize({ width: w });
    img = ext === 'avif' ? img.avif(opt) : ext === 'webp' ? img.webp(opt) : img.jpeg(opt);
    await img.toFile(out);
  }
}
fs.writeFileSync(carimbo, hash + '\n');
console.log('[fotos] versões geradas:', fs.readdirSync(path.join(raiz, 'public/fotos')).filter((f) => f !== 'ravena.jpg').map((f) => `${f} ${(fs.statSync(path.join(raiz, 'public/fotos', f)).size / 1024).toFixed(0)}KB`).join(', '));

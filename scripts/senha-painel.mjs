// Gera o SENHA_HASH do painel a partir de uma senha (lida de PAINEL_SENHA ou do 1º argumento).
// Uso: PAINEL_SENHA='...' node scripts/senha-painel.mjs
// Mesmo formato que functions/api/[[rota]].js confere: pbkdf2-sha256$iter$sal$hash (base64).
import crypto from 'node:crypto';
const senha = process.env.PAINEL_SENHA || process.argv[2];
if (!senha || senha.length < 10) { console.error('Use uma senha com pelo menos 10 caracteres.'); process.exit(1); }
const iter = 100000; // máximo aceito pelo Cloudflare Workers
const sal = crypto.randomBytes(16);
const hash = crypto.pbkdf2Sync(senha, sal, iter, 32, 'sha256');
process.stdout.write(`pbkdf2-sha256$${iter}$${sal.toString('base64')}$${hash.toString('base64')}`);

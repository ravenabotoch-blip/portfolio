import fs from 'node:fs';
import path from 'node:path';
import site from '../content/site.json';

export { site };
export type Site = typeof site;

/** Caminho-base do site (/ravena/). Toda URL interna passa por aqui. */
export const BASE = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`;
export const u = (p = '') => BASE + p.replace(/^\/+/, '');

// O endereço público acompanha onde o site é publicado (awesomic.app/ravena/ ou o domínio próprio).
if (import.meta.env.SITE) site.meta.url = new URL(BASE, import.meta.env.SITE).href;

/** Link do WhatsApp com mensagem pré-preenchida. */
export const whats = (mensagem: string) => `https://wa.me/${site.contato.whatsapp.numero}?text=${encodeURIComponent(mensagem)}`;
export const msgFoco = (nome: string) => site.mensagens.foco.replace('{foco}', nome.toLocaleLowerCase('pt-BR'));

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** "*palavra*" vira <em>palavra</em> (itálico de afeto). */
export const enfase = (t: string) => esc(t).replace(/\*([^*]+)\*/g, '<em>$1</em>');
export const semEnfase = (t: string) => t.replace(/\*/g, '');

/** Confere em tempo de build se um asset final já existe em public/. */
export const existe = (rel: string) => fs.existsSync(path.join(process.cwd(), 'public', rel));

export const googleMaps = (busca: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(busca)}`;
export const numero = (n: number) => String(n).padStart(2, '0');
export const TOTAL_SECOES = 10;

/** Rota no Google Maps a partir de onde a pessoa está até o local. */
export const rota = (busca: string, lat?: number, lng?: number) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(lat != null && lng != null ? `${lat},${lng}` : busca)}`;

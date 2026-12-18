// Wishlist — codec : liste <-> fragment d'URL « 1.<payload> ».
// payload = JSON -> deflate-raw (CompressionStream natif) -> base64url. Zéro dépendance.
import { validateList, ListeError } from './schema.js';

export const VERSION = '1';
export const MAX_PAYLOAD_LENGTH = 40_000; // caractères base64url acceptés dans un lien reçu
export const MAX_DECODED_BYTES = 64 * 1024; // plafond décompressé : protège des bombes de décompression

export { ListeError };

export function isSupported() {
  try {
    if (typeof CompressionStream !== 'function' || typeof DecompressionStream !== 'function') return false;
    new CompressionStream('deflate-raw');
    new DecompressionStream('deflate-raw');
    return true;
  } catch {
    return false;
  }
}

async function readAll(stream, limit) {
  const reader = stream.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel().catch(() => {});
      throw new ListeError('trop-gros', 'Contenu décompressé trop volumineux.');
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) { out.set(c, offset); offset += c.byteLength; }
  return out;
}

async function transform(bytes, stream, limit) {
  const writer = stream.writable.getWriter();
  // Écriture sans attendre : la lecture se fait en parallèle (sinon blocage sur gros volumes).
  const writing = writer.write(bytes).then(() => writer.close()).catch(() => {});
  try {
    return await readAll(stream.readable, limit);
  } finally {
    await writing;
  }
}

export function toBase64Url(bytes) {
  let bin = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromBase64Url(text) {
  if (typeof text !== 'string' || !/^[A-Za-z0-9_-]*$/.test(text)) {
    throw new ListeError('abime', 'Caractères invalides dans le lien.');
  }
  if (text.length % 4 === 1) throw new ListeError('abime', 'Longueur invalide.');
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (text.length % 4)) % 4);
  let bin;
  try { bin = atob(b64); } catch { throw new ListeError('abime', 'Base64 invalide.'); }
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

/** Encode une liste (déjà validée) en fragment « 1.<payload> ». */
export async function encodeList(liste) {
  const clean = validateList(liste);
  const bytes = new TextEncoder().encode(JSON.stringify(clean));
  const packed = await transform(bytes, new CompressionStream('deflate-raw'), Infinity);
  return `${VERSION}.${toBase64Url(packed)}`;
}

/**
 * Décode un fragment (« #1.xxx », « 1.xxx » ou une adresse complète) en liste validée.
 * Lève ListeError avec un code : 'vide', 'version', 'abime', 'trop-gros', 'invalide'.
 */
export async function decodeList(input) {
  let frag = typeof input === 'string' ? input.trim() : '';
  const hashAt = frag.indexOf('#');
  if (hashAt >= 0) frag = frag.slice(hashAt + 1);
  else if (/^https?:\/\//i.test(frag)) frag = ''; // adresse sans « # » : pas de liste
  if (!frag)throw new ListeError('vide', 'Le lien ne contient pas de liste.');

  const m = /^(\d+)\.(.*)$/s.exec(frag);
  if (!m) throw new ListeError('abime', 'Format de lien inconnu.');
  if (m[1] !== VERSION) throw new ListeError('version', 'Ce lien a été créé avec une version plus récente de Wishlist.');
  const payload = m[2];
  if (!payload) throw new ListeError('vide', 'Le lien ne contient pas de liste.');
  if (payload.length > MAX_PAYLOAD_LENGTH) throw new ListeError('trop-gros', 'Lien trop long.');

  const bytes = fromBase64Url(payload);
  let raw;
  try {
    raw = await transform(bytes, new DecompressionStream('deflate-raw'), MAX_DECODED_BYTES);
  } catch (e) {
    if (e instanceof ListeError) throw e;
    throw new ListeError('abime', 'Données compressées invalides.');
  }
  let data;
  try {
    data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw));
  } catch {
    throw new ListeError('abime', 'Contenu illisible.');
  }
  return validateList(data);
}

/** Empreinte courte et stable d'un texte (cyrb53), pour les clés localStorage. */
export function empreinte(text) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

// Wishlist — schéma v1 : limites, validation stricte, analyse des adresses d'images.
// Tout ce qui vient d'un lien est hostile : on ne garde que ce qui est attendu.
import { THEMES } from './themes.js';

export const LIMITS = Object.freeze({
  items: 30,
  texte: 150,
  image: 500,
  titre: 80,
  prenom: 40,
  message: 200,
});

export class ListeError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const isStr = (v) => typeof v === 'string';
const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
  && Object.getPrototypeOf(v) === Object.prototype;

function onlyKeys(obj, allowed) {
  return Object.keys(obj).every((k) => allowed.includes(k));
}

/** Adresse d'image sûre : https uniquement, analysable, longueur bornée. */
export function isSafeImageUrl(value) {
  if (!isStr(value) || value.length === 0 || value.length > LIMITS.image) return false;
  let url;
  try { url = new URL(value); } catch { return false; }
  return url.protocol === 'https:' && url.hostname.length > 0 && !url.username && !url.password;
}

/**
 * Valide un objet décodé depuis un lien. Retourne une copie propre (seulement les clés connues)
 * ou lève ListeError('invalide').
 */
export function validateList(data) {
  const fail = (why) => { throw new ListeError('invalide', `Liste invalide : ${why}.`); };
  if (!isPlainObject(data)) fail('pas un objet');
  if (!onlyKeys(data, ['t', 'ti', 'n', 'm', 'i'])) fail('clé inconnue');
  if (!isStr(data.t) || !Object.hasOwn(THEMES, data.t)) fail('thème inconnu');
  if (!isStr(data.ti) || !data.ti.trim() || data.ti.length > LIMITS.titre) fail('titre');
  if (data.n !== undefined && (!isStr(data.n) || data.n.length > LIMITS.prenom)) fail('prénom');
  if (data.m !== undefined && (!isStr(data.m) || data.m.length > LIMITS.message)) fail('message');
  if (!Array.isArray(data.i) || data.i.length < 1 || data.i.length > LIMITS.items) fail('nombre de cadeaux');

  const out = { t: data.t, ti: data.ti };
  if (data.n && data.n.trim()) out.n = data.n;
  if (data.m && data.m.trim()) out.m = data.m;
  out.i = data.i.map((item) => {
    if (!isPlainObject(item) || !onlyKeys(item, ['x', 'im'])) fail('cadeau mal formé');
    // v1.1 : texte OU image (au moins l'un des deux).
    if (item.x !== undefined && (!isStr(item.x) || !item.x.trim() || item.x.length > LIMITS.texte)) fail('texte d’un cadeau');
    if (item.im !== undefined && !isSafeImageUrl(item.im)) fail('adresse d’image');
    if (item.x === undefined && item.im === undefined) fail('cadeau sans texte ni image');
    const clean = {};
    if (item.x !== undefined) clean.x = item.x;
    if (item.im !== undefined) clean.im = item.im;
    return clean;
  });
  return out;
}

// ---------------------------------------------------------------------------
// Adresses d'images (éditeur)

const TRACKING = /^(utm_[a-z_]+|fbclid|gclid|dclid|gbraid|wbraid|msclkid|yclid|mc_cid|mc_eid|igshid|_hsenc|_hsmi)$/i;

export const AIDE_IMAGE = 'Sur l’image : clic droit (ou appui long sur téléphone) → « Copier l’adresse de l’image ».';

/** Retire les paramètres de pistage évidents (utm_*, fbclid…). Le reste est conservé tel quel. */
export function cleanImageUrl(url) {
  const u = new URL(url.href);
  for (const key of [...u.searchParams.keys()]) {
    if (TRACKING.test(key)) u.searchParams.delete(key);
  }
  if ([...u.searchParams.keys()].length === 0) u.search = '';
  return u;
}

function looksLikePage(u) {
  const host = u.hostname.toLowerCase();
  const path = u.pathname.toLowerCase();
  if (/(^|\.)google\.[a-z.]+$/.test(host) && /^\/(search|url|imgres|webhp)?\/?$/.test(path)) return true;
  if (host === 'images.app.goo.gl' || host === 'share.google' || host === 'goo.gl') return true;
  if (/(^|\.)amazon\.[a-z.]+$/.test(host) && /\/(dp|gp)\//.test(path)) return true;
  if (/(^|\.)amzn\.(to|eu)$/.test(host)) return true;
  if (/(^|\.)pinterest\.[a-z.]+$/.test(host) && path.startsWith('/pin/')) return true;
  if (/(^|\.)(instagram\.com|facebook\.com|tiktok\.com|youtube\.com|youtu\.be|x\.com|twitter\.com)$/.test(host)) return true;
  if (/\.(html?|php|aspx?|jsp)$/.test(path)) return true;
  return false;
}

/**
 * Analyse ce que le créateur a collé dans le champ « image ».
 * statut : 'vide' | 'ok' | 'erreur'
 * Retourne { statut, url?, message?, note? } : url est l'adresse nettoyée à mettre dans le lien.
 */
export function analyseImageUrl(raw) {
  const text = isStr(raw) ? raw.trim() : '';
  if (!text) return { statut: 'vide' };

  let u;
  try { u = new URL(text); } catch {
    return { statut: 'erreur', message: `Ce n’est pas une adresse web. ${AIDE_IMAGE}` };
  }
  if (u.protocol === 'http:') {
    return { statut: 'erreur', message: 'L’adresse doit commencer par https:// (les images en http ne sont pas acceptées).' };
  }
  if (u.protocol !== 'https:') {
    return { statut: 'erreur', message: `Colle l’adresse d’une image en ligne, qui commence par https://. ${AIDE_IMAGE}` };
  }
  if (u.username || u.password) {
    return { statut: 'erreur', message: 'Cette adresse contient un identifiant : elle n’est pas acceptée.' };
  }

  let note;
  // Lien « Google Images » : l'adresse de l'image est souvent dans le paramètre imgurl.
  if (/(^|\.)google\.[a-z.]+$/.test(u.hostname) && u.pathname === '/imgres') {
    const inner = u.searchParams.get('imgurl');
    let innerUrl = null;
    try { innerUrl = inner ? new URL(inner) : null; } catch { innerUrl = null; }
    if (innerUrl && innerUrl.protocol === 'https:' && !looksLikePage(innerUrl)) {
      u = innerUrl;
      note = 'Adresse de l’image retrouvée dans le lien Google Images.';
    } else {
      return { statut: 'erreur', message: `Ce lien mène à la page Google Images, pas à l’image. ${AIDE_IMAGE}` };
    }
  }

  if (looksLikePage(u)) {
    return { statut: 'erreur', message: `Ce lien mène à une page, pas à une image. ${AIDE_IMAGE}` };
  }

  const cleaned = cleanImageUrl(u).href;
  if (cleaned.length > LIMITS.image) {
    return { statut: 'erreur', message: `Adresse trop longue (${cleaned.length} caractères, ${LIMITS.image} au maximum). Cherche une autre image.` };
  }
  return { statut: 'ok', url: cleaned, note };
}

// ---------------------------------------------------------------------------
// Brouillon de l'éditeur -> objet du lien

/**
 * Transforme le brouillon (champs libres de l'éditeur) en objet prêt à encoder.
 * Retourne { liste, erreurs } : erreurs est une liste de messages ; liste est null s'il y en a.
 */
export function buildList(draft, theme) {
  const erreurs = [];
  const t = Object.hasOwn(THEMES, draft.t) ? draft.t : 'cadeau';
  const ti = (draft.ti || '').trim() || theme?.titreParDefaut || THEMES[t].titreParDefaut;
  const n = (draft.n || '').trim();
  const m = (draft.m || '').trim();

  if (ti.length > LIMITS.titre) erreurs.push(`Le titre est trop long (${LIMITS.titre} caractères max).`);
  if (n.length > LIMITS.prenom) erreurs.push(`Le prénom est trop long (${LIMITS.prenom} caractères max).`);
  if (m.length > LIMITS.message) erreurs.push(`Le message est trop long (${LIMITS.message} caractères max).`);

  const items = [];
  (draft.i || []).forEach((it, idx) => {
    const x = (it.x || '').trim();
    const img = analyseImageUrl(it.im || '');
    if (!x && img.statut === 'vide') return; // ligne vide : ignorée
    const num = idx + 1;
    if (x.length > LIMITS.texte) erreurs.push(`Cadeau ${num} : texte trop long (${LIMITS.texte} caractères max).`);
    if (img.statut === 'erreur') { erreurs.push(`Cadeau ${num} : adresse d’image à corriger (ou vide le champ).`); return; }
    // Texte seul, image seule ou les deux : chacun suffit.
    const item = {};
    if (x) item.x = x;
    if (img.statut === 'ok') item.im = img.url;
    items.push(item);
  });

  if (items.length === 0) erreurs.push('Ajoute au moins un cadeau.');
  if (items.length > LIMITS.items) erreurs.push(`${LIMITS.items} cadeaux au maximum.`);
  if (erreurs.length) return { liste: null, erreurs };

  const liste = { t, ti };
  if (n) liste.n = n;
  if (m) liste.m = m;
  liste.i = items;
  return { liste, erreurs };
}

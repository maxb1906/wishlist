// Wishlist — partage : feuille native du téléphone, copie, WhatsApp, e-mail. Jamais d'alert().
import { h } from './dom.js';

export const canShare = () => typeof navigator.share === 'function';

/** Ouvre la feuille de partage native. Retourne 'ok', 'annule' ou 'erreur'. */
export async function shareNative(data) {
  if (!canShare()) return 'erreur';
  try {
    await navigator.share(data);
    return 'ok';
  } catch (e) {
    return e && e.name === 'AbortError' ? 'annule' : 'erreur';
  }
}

/** Copie un texte dans le presse-papiers. Retourne true si ça a marché. */
export async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* repli ci-dessous */ }
  const area = h('textarea', { readonly: true, class: 'hors-ecran', 'aria-hidden': 'true' });
  area.value = text;
  document.body.append(area);
  area.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  area.remove();
  return ok;
}

export const whatsappHref = (text) => `https://wa.me/?text=${encodeURIComponent(text)}`;
export const mailtoHref = (subject, body) => `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

/** Change brièvement le libellé d'un bouton et l'annonce aux lecteurs d'écran. */
export function flash(button, message, status) {
  const original = button.dataset.libelle || button.textContent;
  button.dataset.libelle = original;
  button.textContent = message;
  if (status) status.textContent = message;
  clearTimeout(button._flash);
  button._flash = setTimeout(() => { button.textContent = original; }, 2000);
}

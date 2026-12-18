// Remplit le gabarit d'image d'aperçu selon ?t=<thème> (ou ?t=accueil).
import { THEMES, appliquerTheme } from '../assets/js/themes.js';
import { dessinBoite, decor } from '../assets/js/gift.js';

const id = new URLSearchParams(location.search).get('t') || 'accueil';
const accueil = id === 'accueil';
const themeId = accueil ? 'noel' : id;
const theme = THEMES[themeId];
const og = document.querySelector('.og');
appliquerTheme(og, themeId);

const decorEl = document.querySelector('.decor');
decor(decorEl, themeId, { nombre: Math.round(theme.decor.nombre * 0.7) });
decorEl.classList.add('calme');

document.querySelector('.og-titre').textContent = accueil
  ? 'Ta liste de cadeaux, à ouvrir comme des paquets'
  : `${theme.emoji} ${theme.accroche}`;
document.querySelector('.og-sous-titre').textContent = accueil
  ? 'Gratuit, sans compte : tout est dans le lien.'
  : 'Ouvre les boîtes une à une pour découvrir les cadeaux.';

const boites = accueil
  ? [dessinBoite('noel', 0), dessinBoite('anniversaire', 1), dessinBoite('saint-valentin', 0)]
  : [dessinBoite(themeId, 0), dessinBoite(themeId, 1), dessinBoite(themeId, 2)];
document.querySelector('.og-boites').append(...boites);
document.body.dataset.pret = 'oui';

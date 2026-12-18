// Wishlist — boîte cadeau (dessinée en CSS) et décor de particules, communs à l'éditeur et à la vue.
import { h, reducedMotion } from './dom.js';
import { THEMES } from './themes.js';

/** Couleurs de la boîte n° index pour un thème (on alterne la palette). */
export function couleursBoite(themeId, index) {
  const theme = THEMES[themeId] || THEMES.cadeau;
  const k = index % theme.boites.length;
  return { boite: theme.boites[k], ruban: theme.rubans[k] };
}

/** Dessin d'une boîte fermée (purement décoratif : aria-hidden). */
export function dessinBoite(themeId, index) {
  const { boite, ruban } = couleursBoite(themeId, index);
  const el = h('span', { class: 'dessin', 'aria-hidden': 'true' },
    h('span', { class: 'couvercle' },
      h('span', { class: 'noeud' },
        h('span', { class: 'boucle gauche' }),
        h('span', { class: 'boucle droite' }),
        h('span', { class: 'centre' }))),
    h('span', { class: 'corps' }));
  el.style.setProperty('--boite', boite);
  el.style.setProperty('--ruban', ruban);
  el.style.setProperty('--incl', `${((index * 37) % 7) - 3}deg`);
  return el;
}

const FORMES = {
  neige: '',
  confetti: '',
  bulle: '',
  point: '',
  eclat: '✦',
  coeur: '♥',
};

/** Remplit un conteneur de particules décoratives selon le thème. */
export function decor(container, themeId, { nombre } = {}) {
  container.replaceChildren();
  const theme = THEMES[themeId] || THEMES.cadeau;
  const d = theme.decor;
  const total = nombre ?? d.nombre;
  const calme = reducedMotion();
  container.className = `decor decor-${d.forme} sens-${d.sens}${calme ? ' calme' : ''}`;
  // Pseudo-aléatoire déterministe : même décor à chaque affichage.
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  for (let k = 0; k < total; k++) {
    const p = h('span', { class: 'particule', text: FORMES[d.forme] });
    const taille = d.forme === 'neige' ? 3 + rand() * 6
      : d.forme === 'bulle' ? 10 + rand() * 26
        : d.forme === 'point' ? 3 + rand() * 4
          : d.forme === 'confetti' ? 6 + rand() * 6
            : 10 + rand() * 14;
    p.style.setProperty('--x', `${(rand() * 100).toFixed(2)}%`);
    p.style.setProperty('--y', `${(rand() * 100).toFixed(2)}%`);
    p.style.setProperty('--taille', `${taille.toFixed(1)}px`);
    p.style.setProperty('--duree', `${(9 + rand() * 12).toFixed(1)}s`);
    p.style.setProperty('--delai', `${(-rand() * 20).toFixed(1)}s`);
    p.style.setProperty('--derive', `${((rand() - 0.5) * 18).toFixed(1)}vw`);
    p.style.setProperty('--tour', `${Math.round(180 + rand() * 540)}deg`);
    p.style.setProperty('--opacite', (0.45 + rand() * 0.5).toFixed(2));
    p.style.setProperty('--c', d.couleurs[k % d.couleurs.length]);
    container.append(p);
  }
}

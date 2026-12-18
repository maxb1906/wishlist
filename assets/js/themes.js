// Wishlist — thèmes. Un thème est une donnée, pas du code :
// couleurs (variables CSS), couleurs des boîtes et rubans, décor animé, textes.
// Ajouter un thème = ajouter une entrée ici + lancer `node tools/build-pages.mjs`
// (page d'entrée du thème) et `node tools/build-og.mjs` (image d'aperçu).

export const THEMES = {
  noel: {
    nom: 'Noël',
    emoji: '🎄',
    titreParDefaut: 'Ma liste de Noël',
    accroche: 'Une liste de Noël t’attend !',
    sousTitre: 'Les paquets sont au pied du sapin. Ouvre-les un par un.',
    couleurs: {
      fond: '#123b2c',
      fond2: '#0b2a1f',
      texte: '#fbf5e6',
      doux: '#cfe3d6',
      accent: '#f2c14e',
      surAccent: '#1d1405',
      carte: '#fffaf0',
      carteTexte: '#2b1d0e',
    },
    boites: ['#c0392b', '#1f7a4c', '#a8781c', '#8e1e2c'],
    rubans: ['#f2c14e', '#f2c14e', '#fbf5e6', '#f2c14e'],
    decor: { forme: 'neige', couleurs: ['#ffffff', '#e8f1ff'], sens: 'bas', nombre: 46 },
  },
  anniversaire: {
    nom: 'Anniversaire',
    emoji: '🎂',
    titreParDefaut: 'Ma liste d’anniversaire',
    accroche: 'Une liste d’anniversaire t’attend !',
    sousTitre: 'Les cadeaux sont prêts, la fête peut commencer. Ouvre-les un par un.',
    couleurs: {
      fond: '#fff6e0',
      fond2: '#ffe3ef',
      texte: '#2a1a4a',
      doux: '#5b4a73',
      accent: '#d6246e',
      surAccent: '#ffffff',
      carte: '#ffffff',
      carteTexte: '#2a1a4a',
    },
    boites: ['#ff6b6b', '#3bb8ae', '#ffc93c', '#7b61e8'],
    rubans: ['#ffffff', '#ffffff', '#d6246e', '#ffc93c'],
    decor: { forme: 'confetti', couleurs: ['#ff6b6b', '#3bb8ae', '#ffc93c', '#7b61e8', '#d6246e'], sens: 'bas', nombre: 44 },
  },
  naissance: {
    nom: 'Naissance',
    emoji: '👶',
    titreParDefaut: 'Ma liste de naissance',
    accroche: 'Une liste de naissance t’attend !',
    sousTitre: 'Tout doux, tout petit, tout mignon. Ouvre les cadeaux un par un.',
    couleurs: {
      fond: '#eef6fb',
      fond2: '#fdeef3',
      texte: '#33475b',
      doux: '#566a7d',
      accent: '#2f6f8f',
      surAccent: '#ffffff',
      carte: '#ffffff',
      carteTexte: '#33475b',
    },
    boites: ['#a8d8ea', '#f6c1d0', '#fbe7a1', '#c9e4c5'],
    rubans: ['#ffffff', '#ffffff', '#f6c1d0', '#ffffff'],
    decor: { forme: 'bulle', couleurs: ['#a8d8ea', '#f6c1d0', '#fbe7a1', '#c9e4c5'], sens: 'haut', nombre: 26 },
  },
  mariage: {
    nom: 'Mariage',
    emoji: '💍',
    titreParDefaut: 'Notre liste de mariage',
    accroche: 'Une liste de mariage t’attend !',
    sousTitre: 'Avec toute notre gratitude. Ouvre les cadeaux un par un.',
    couleurs: {
      fond: '#fbf8f1',
      fond2: '#f3ecdc',
      texte: '#4a3f35',
      doux: '#6f6255',
      accent: '#8a6a32',
      surAccent: '#ffffff',
      carte: '#ffffff',
      carteTexte: '#4a3f35',
    },
    boites: ['#ffffff', '#f1e9d8', '#e8dcc2'],
    rubans: ['#c9a96e', '#c9a96e', '#ffffff'],
    decor: { forme: 'eclat', couleurs: ['#c9a96e', '#e3cf9f', '#b8925a'], sens: 'bas', nombre: 28 },
  },
  'saint-valentin': {
    nom: 'Saint-Valentin',
    emoji: '❤️',
    titreParDefaut: 'Ma liste de Saint-Valentin',
    accroche: 'Une liste de Saint-Valentin t’attend !',
    sousTitre: 'Quelques idées, avec tout mon cœur. Ouvre-les une par une.',
    couleurs: {
      fond: '#ffe8ee',
      fond2: '#ffd3df',
      texte: '#5c0a26',
      doux: '#7d2a46',
      accent: '#c41845',
      surAccent: '#ffffff',
      carte: '#ffffff',
      carteTexte: '#5c0a26',
    },
    boites: ['#e63964', '#ff8fab', '#b3123f'],
    rubans: ['#ffd1dc', '#ffffff', '#ffd1dc'],
    decor: { forme: 'coeur', couleurs: ['#e63964', '#ff8fab', '#c41845'], sens: 'haut', nombre: 26 },
  },
  cadeau: {
    nom: 'Sans occasion',
    emoji: '🎁',
    titreParDefaut: 'Ma liste d’envies',
    accroche: 'Une liste d’envies t’attend !',
    sousTitre: 'Quelques idées, sans occasion particulière. Ouvre-les une par une.',
    couleurs: {
      fond: '#f4f1ec',
      fond2: '#e9e4db',
      texte: '#2b3340',
      doux: '#535c69',
      accent: '#2b3a55',
      surAccent: '#ffffff',
      carte: '#ffffff',
      carteTexte: '#2b3340',
    },
    boites: ['#2b3a55', '#c8a27c', '#7d9a8a'],
    rubans: ['#e9d8b4', '#2b3a55', '#f4f1ec'],
    decor: { forme: 'point', couleurs: ['#c8a27c', '#2b3a55'], sens: 'bas', nombre: 18 },
  },
};

export const THEME_IDS = Object.keys(THEMES);

/** Thème proposé par défaut selon la date : Noël en novembre-décembre, sinon « Sans occasion ». */
export function themeParDefaut(date = new Date()) {
  const mois = date.getMonth();
  return mois >= 10 ? 'noel' : 'cadeau';
}

/** Applique les couleurs d'un thème à un élément (CSSOM : autorisé par la CSP). */
export function appliquerTheme(el, id) {
  const theme = THEMES[id] || THEMES.cadeau;
  const c = theme.couleurs;
  const map = {
    '--fond': c.fond, '--fond2': c.fond2, '--texte': c.texte, '--doux': c.doux,
    '--accent': c.accent, '--sur-accent': c.surAccent, '--carte': c.carte, '--carte-texte': c.carteTexte,
  };
  for (const [k, v] of Object.entries(map)) el.style.setProperty(k, v);
  el.dataset.theme = id in THEMES ? id : 'cadeau';
  return theme;
}

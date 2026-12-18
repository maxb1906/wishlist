// Wishlist — page destinataire : décode le lien, affiche les boîtes, les ouvre une à une.
import { decodeList, isSupported, empreinte } from './codec.js';
import { THEMES, appliquerTheme } from './themes.js';
import { h, store, reducedMotion } from './dom.js';
import { dessinBoite, couleursBoite, decor } from './gift.js';

const app = document.getElementById('app');
const decorEl = document.querySelector('.decor');
const racine = new URL('../', location.href);
const apercu = new URLSearchParams(location.search).has('apercu');
const DUREE_OUVERTURE = 820;

window.addEventListener('hashchange', () => location.reload());

function pied(liensListe) {
  return h('footer', { class: 'pied-vue' },
    h('a', { class: 'bouton principal', href: new URL('index.html', racine).href, text: 'Créer ma propre liste' }),
    liensListe,
    h('p', { class: 'mentions' },
      'Wishlist : gratuit, sans compte, rien n’est stocké. ',
      h('a', { href: new URL('confidentialite.html', racine).href, text: 'Confidentialité' })));
}

function erreur(titre, texte) {
  const theme = appliquerTheme(document.body, document.body.dataset.theme);
  decor(decorEl, document.body.dataset.theme, { nombre: 12 });
  document.title = `${titre} — Wishlist`;
  app.replaceChildren(
    h('section', { class: 'erreur' },
      h('p', { class: 'grand-emoji', 'aria-hidden': 'true', text: theme.emoji }),
      h('h1', { text: titre }),
      h('p', { text: texte })),
    pied(null));
}

const MESSAGES = {
  vide: ['Aucune liste dans ce lien', 'Le lien semble incomplet. Demande à la personne de te le renvoyer en entier.'],
  version: ['Lien trop récent', 'Ce lien a été créé avec une version plus récente de Wishlist. Recharge la page pour obtenir la dernière version.'],
  abime: ['Ce lien est abîmé', 'Il a sans doute été coupé ou modifié en route (certaines messageries raccourcissent les liens très longs). Demande à la personne de te le renvoyer en entier.'],
  'trop-gros': ['Ce lien est trop long', 'Il dépasse ce que Wishlist accepte. Demande à la personne de raccourcir sa liste.'],
  invalide: ['Ce lien est abîmé', 'Son contenu n’est pas une liste Wishlist valide. Demande à la personne de te le renvoyer.'],
};

function illustration(themeId, index) {
  const theme = THEMES[themeId];
  const el = h('div', { class: 'illustration', 'aria-hidden': 'true' }, h('span', { text: theme.emoji }));
  const { boite, ruban } = couleursBoite(themeId, index);
  el.style.setProperty('--boite', boite);
  el.style.setProperty('--ruban', ruban);
  return el;
}

function visuel(item, themeId, index, carte) {
  if (!item.im) return illustration(themeId, index);
  const wrap = h('div', { class: 'visuel' });
  // Sans texte (v1.1), l'image est le seul contenu du cadeau : elle reçoit un texte alternatif.
  const img = h('img', { alt: item.x ? '' : `Image du cadeau ${index + 1}`, referrerpolicy: 'no-referrer', loading: 'lazy', decoding: 'async' });
  img.addEventListener('error', () => {
    wrap.replaceWith(illustration(themeId, index));
    if (!item.x) carte.append(h('p', { class: 'texte indisponible', text: 'Image indisponible : demande à la personne ce que c’était !' }));
  }, { once: true });
  img.src = item.im; // déjà validée : https uniquement
  wrap.append(img);
  return wrap;
}

async function main() {
  if (!isSupported()) {
    erreur('Navigateur trop ancien', 'Wishlist a besoin d’un navigateur récent (Chrome, Edge, Firefox ou Safari à jour). Mets-le à jour puis rouvre le lien.');
    return;
  }
  const fragment = location.hash.slice(1);
  let liste;
  try {
    liste = await decodeList(fragment);
  } catch (e) {
    const [titre, texte] = MESSAGES[e.code] || MESSAGES.abime;
    erreur(titre, texte);
    return;
  }

  const themeId = liste.t;
  const theme = appliquerTheme(document.body, themeId);
  decor(decorEl, themeId);
  document.title = `${liste.ti} — Wishlist`;

  const cle = `wishlist:ouverts:${empreinte(fragment)}`;
  const ouverts = new Set(apercu ? [] : (store.get(cle) || []).filter((k) => Number.isInteger(k) && k >= 0 && k < liste.i.length));
  const total = liste.i.length;

  const compteur = h('p', { class: 'compteur', role: 'status', 'aria-live': 'polite' });
  const toutOuvrir = h('button', { type: 'button', class: 'lien-discret', text: 'Tout ouvrir' });
  const grille = h('ul', { class: 'grille', role: 'list' });

  const majCompteur = () => {
    const k = ouverts.size;
    if (k === total) {
      compteur.textContent = total > 1 ? `Les ${total} cadeaux sont découverts 🎉` : 'Le cadeau est découvert 🎉';
      toutOuvrir.hidden = true;
      document.body.classList.add('tout-ouvert');
    } else {
      compteur.textContent = `${k} / ${total} ${total > 1 ? 'cadeaux découverts' : 'cadeau découvert'}`;
    }
  };

  const sauver = () => { if (!apercu) store.set(cle, [...ouverts].sort((a, b) => a - b)); };

  const cases = liste.i.map((item, index) => {
    const num = index + 1;
    const idCarte = `cadeau-${num}`;
    const boite = h('button', {
      type: 'button', class: 'boite', 'aria-expanded': 'false', 'aria-controls': idCarte,
      'aria-label': `Ouvrir le cadeau ${num} sur ${total}`,
    }, dessinBoite(themeId, index), h('span', { class: 'numero', 'aria-hidden': 'true', text: num }));
    boite.style.setProperty('--i', index);

    const carte = h('div', { class: 'carte', id: idCarte, tabindex: '-1', role: 'group', 'aria-label': `Cadeau ${num}`, hidden: true },
      h('p', { class: 'numero-carte', 'aria-hidden': 'true', text: `n° ${num}` }),
      item.x ? h('p', { class: 'texte', text: item.x }) : null);
    if (!item.x) carte.classList.add('sans-texte');

    const li = h('li', { class: 'case' }, boite, carte);

    const montrer = (focus) => {
      // L'image n'est demandée qu'à l'ouverture : rien n'est chargé (ni deviné) avant.
      if (!carte.querySelector('.visuel, .illustration')) carte.prepend(visuel(item, themeId, index, carte));
      boite.hidden = true;
      boite.setAttribute('aria-expanded', 'true');
      carte.hidden = false;
      if (focus) carte.focus({ preventScroll: true });
    };

    const ouvrir = ({ focus = false, anime = true } = {}) => {
      if (ouverts.has(index) || li.classList.contains('en-cours')) return;
      ouverts.add(index);
      sauver();
      majCompteur();
      if (!anime || reducedMotion()) {
        carte.classList.add(anime ? 'fondu' : 'deja');
        montrer(focus);
        return;
      }
      li.classList.add('en-cours');
      boite.classList.add('ouverture');
      setTimeout(() => {
        li.classList.remove('en-cours');
        carte.classList.add('apparait');
        montrer(focus);
      }, DUREE_OUVERTURE);
    };

    boite.addEventListener('click', () => ouvrir({ focus: true }));
    if (ouverts.has(index)) {
      carte.classList.add('deja');
      montrer(false);
    }
    return { ouvrir, li };
  });

  grille.append(...cases.map((c) => c.li));

  toutOuvrir.addEventListener('click', () => {
    let delai = 0;
    cases.forEach((c, k) => {
      if (ouverts.has(k)) return;
      setTimeout(() => c.ouvrir(), delai);
      delai += reducedMotion() ? 0 : 160;
    });
  });

  const entete = h('header', { class: 'entete' },
    h('p', { class: 'sur-titre' },
      h('span', { 'aria-hidden': 'true', text: `${theme.emoji} ` }),
      liste.n ? `La liste de ${liste.n}` : theme.nom),
    h('h1', { text: liste.ti }),
    h('p', { class: 'sous-titre', text: theme.sousTitre }),
    liste.m ? h('blockquote', { class: 'message' },
      h('p', { text: liste.m }),
      liste.n ? h('p', { class: 'signature', text: `— ${liste.n}` }) : null) : null);

  const bandeau = apercu ? h('div', { class: 'bandeau-apercu', role: 'note' },
    h('p', {}, h('strong', { text: 'Aperçu' }), ' : voici ce que verra ton destinataire. Rien n’est retenu.'),
    h('a', { class: 'bouton petit', href: new URL('index.html', racine).href, text: '← Revenir à l’éditeur' })) : null;

  const modifier = apercu ? null : h('p', { class: 'modifier' },
    h('a', { href: `${new URL('index.html', racine).href}#${fragment}`, text: 'Modifier cette liste' }),
    ' (crée un nouveau lien, la liste d’origine ne change pas)');

  app.replaceChildren(
    ...(bandeau ? [bandeau] : []),
    entete,
    h('div', { class: 'barre-vue' }, compteur, toutOuvrir),
    grille,
    pied(modifier));
  majCompteur();
}

main();

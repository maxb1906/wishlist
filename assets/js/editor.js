// Wishlist — éditeur : thème, présentation, cadeaux, aperçu, partage. Brouillon dans localStorage.
import { encodeList, decodeList, isSupported } from './codec.js';
import { LIMITS, analyseImageUrl, buildList, AIDE_IMAGE } from './schema.js';
import { THEMES, THEME_IDS, themeParDefaut, appliquerTheme } from './themes.js';
import { h, svg, store, debounce, nombre } from './dom.js';
import { dessinBoite, decor } from './gift.js';
import { canShare, shareNative, copyText, whatsappHref, mailtoHref, flash } from './share.js';
import { createQr, qrPath, QrTropLong } from './qr.js';

const CLE_BROUILLON = 'wishlist:brouillon';
// Seuils provisoires de la jauge (à ajuster après les essais réels sur les messageries).
export const SEUILS = { court: 2000, long: 4000, echelle: 8000 };

const app = document.getElementById('app');
const hero = document.querySelector('.hero');
const heroBoites = document.querySelector('.hero-boites');
const heroDecor = document.querySelector('.hero .decor');
const racine = new URL('./', location.href);

let cle = 0;
const nouvelItem = (x = '', im = '') => ({ k: ++cle, x, im });

function brouillonVide() {
  return { t: themeParDefaut(), ti: '', n: '', m: '', i: [nouvelItem()] };
}

function depuisListe(liste) {
  return {
    t: liste.t, ti: liste.ti, n: liste.n || '', m: liste.m || '',
    i: liste.i.map((it) => nouvelItem(it.x, it.im || '')),
  };
}

function chargerBrouillon() {
  const d = store.get(CLE_BROUILLON);
  if (!d || typeof d !== 'object' || !Array.isArray(d.i)) return brouillonVide();
  const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
  const items = d.i.slice(0, LIMITS.items)
    .filter((it) => it && typeof it === 'object')
    .map((it) => nouvelItem(str(it.x, LIMITS.texte), str(it.im, 2000)));
  return {
    t: THEME_IDS.includes(d.t) ? d.t : themeParDefaut(),
    ti: str(d.ti, LIMITS.titre), n: str(d.n, LIMITS.prenom), m: str(d.m, LIMITS.message),
    i: items.length ? items : [nouvelItem()],
  };
}

const estVide = (s) => !s.ti.trim() && !s.n.trim() && !s.m.trim() && s.i.every((it) => !it.x.trim() && !it.im.trim());

let state = chargerBrouillon();

const sauver = debounce(() => {
  if (estVide(state)) { store.remove(CLE_BROUILLON); return; }
  store.set(CLE_BROUILLON, { t: state.t, ti: state.ti, n: state.n, m: state.m, i: state.i.map(({ x, im }) => ({ x, im })) });
}, 250);

// ---------------------------------------------------------------------------
// Éléments persistants

const statut = h('p', { class: 'statut', role: 'status', 'aria-live': 'polite' });
const banniere = h('div', { class: 'banniere', hidden: true });

// Section 1 : thème
const choixThemes = h('div', { class: 'themes' });
const sectionTheme = h('section', { class: 'bloc', 'aria-labelledby': 'titre-theme' },
  h('h2', { id: 'titre-theme' }, h('span', { class: 'etape', text: '1' }), 'Choisis un thème'),
  h('fieldset', { class: 'sans-cadre' }, h('legend', { class: 'hors-ecran', text: 'Thème de la liste' }), choixThemes));

THEME_IDS.forEach((id) => {
  const theme = THEMES[id];
  const radio = h('input', { type: 'radio', name: 'theme', value: id, class: 'hors-ecran-focus', id: `theme-${id}` });
  radio.addEventListener('change', () => { if (radio.checked) changerTheme(id); });
  const vignette = h('span', { class: 'vignette', 'aria-hidden': 'true' }, dessinBoite(id, 0), dessinBoite(id, 1));
  appliquerTheme(vignette, id);
  choixThemes.append(h('label', { class: 'theme-choix', for: `theme-${id}` }, radio, vignette,
    h('span', { class: 'theme-nom' }, h('span', { 'aria-hidden': 'true', text: `${theme.emoji} ` }), theme.nom)));
});

// Section 2 : présentation
const champTitre = h('input', { type: 'text', id: 'titre', maxlength: LIMITS.titre, autocomplete: 'off' });
const champPrenom = h('input', { type: 'text', id: 'prenom', maxlength: LIMITS.prenom, autocomplete: 'given-name', placeholder: 'Ex. : Camille' });
const champMessage = h('textarea', { id: 'message', maxlength: LIMITS.message, rows: '3', placeholder: 'Ex. : Merci d’avance, pas d’obligation bien sûr !' });
const compteurMessage = h('span', { class: 'compte', id: 'message-compte', 'aria-live': 'off' });
champMessage.setAttribute('aria-describedby', 'message-compte');

const sectionInfos = h('section', { class: 'bloc', 'aria-labelledby': 'titre-infos' },
  h('h2', { id: 'titre-infos' }, h('span', { class: 'etape', text: '2' }), 'Présente ta liste'),
  h('div', { class: 'champ' }, h('label', { for: 'titre', text: 'Titre de la liste' }), champTitre),
  h('div', { class: 'champ' }, h('label', { for: 'prenom' }, 'Ton prénom ', h('span', { class: 'optionnel', text: '(optionnel)' })), champPrenom),
  h('div', { class: 'champ' },
    h('label', { for: 'message' }, 'Un petit mot ', h('span', { class: 'optionnel', text: '(optionnel)' })),
    champMessage, compteurMessage));

champTitre.addEventListener('input', () => { state.ti = champTitre.value; changement(); });
champPrenom.addEventListener('input', () => { state.n = champPrenom.value; changement(); });
champMessage.addEventListener('input', () => { state.m = champMessage.value; majCompteurMessage(); changement(); });
const majCompteurMessage = () => { compteurMessage.textContent = `${champMessage.value.length} / ${LIMITS.message}`; };

// Section 3 : cadeaux
const listeItems = h('ol', { class: 'items', role: 'list' });
const compteurItems = h('span', { class: 'compte-items' });
const boutonAjouter = h('button', { type: 'button', class: 'bouton secondaire ajouter', text: '+ Ajouter un cadeau' });
boutonAjouter.addEventListener('click', () => {
  if (state.i.length >= LIMITS.items) return;
  state.i.push(nouvelItem());
  rendreItems();
  changement();
  listeItems.lastElementChild?.querySelector('textarea')?.focus();
});

const sectionItems = h('section', { class: 'bloc', 'aria-labelledby': 'titre-items' },
  h('h2', { id: 'titre-items' }, h('span', { class: 'etape', text: '3' }), 'Tes cadeaux ', compteurItems),
  h('p', { class: 'aide', text: 'Pour chaque cadeau : quelques mots, l’adresse d’une image, ou les deux. L’un des deux suffit.' }),
  listeItems,
  boutonAjouter,
  h('details', { class: 'astuce' },
    h('summary', { text: 'Comment trouver l’adresse d’une image ?' }),
    h('ol', {},
      h('li', { text: 'Ouvre la page du produit (ou cherche l’objet sur Google Images).' }),
      h('li', { text: 'Sur ordinateur : clic droit sur l’image → « Copier l’adresse de l’image ».' }),
      h('li', { text: 'Sur téléphone : appui long sur l’image → « Copier l’adresse de l’image » (ou « Copier le lien de l’image »).' }),
      h('li', { text: 'Colle-la dans le champ « Image ». Elle doit commencer par https://.' })),
    h('p', { text: 'Un lien vers une page produit ne marche pas : il faut l’adresse de l’image elle-même. Chaque image allonge le lien.' })));

// Section 4 : partage
const erreursEl = h('ul', { class: 'erreurs', hidden: true });
const jaugeRemplissage = h('span', { class: 'remplissage' });
const jauge = h('div', { class: 'jauge', role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': String(SEUILS.echelle), 'aria-labelledby': 'jauge-texte' }, jaugeRemplissage);
const jaugeTexte = h('p', { class: 'jauge-texte', id: 'jauge-texte' });
const champLien = h('input', { type: 'text', readonly: true, class: 'champ-lien', 'aria-label': 'Lien de ta liste' });
champLien.addEventListener('focus', () => champLien.select());

const boutonApercu = h('button', { type: 'button', class: 'bouton secondaire', text: 'Aperçu destinataire' });
const boutonPartager = h('button', { type: 'button', class: 'bouton principal', text: 'Partager' });
const boutonCopier = h('button', { type: 'button', class: canShare() ? 'bouton secondaire' : 'bouton principal', text: 'Copier le lien' });
const lienWhatsapp = h('a', { class: 'bouton secondaire', target: '_blank', rel: 'noopener noreferrer', text: 'WhatsApp' });
const lienMail = h('a', { class: 'bouton secondaire', text: 'E-mail' });
const boutonQr = h('button', { type: 'button', class: 'bouton secondaire', 'aria-expanded': 'false', 'aria-controls': 'panneau-qr', text: 'QR code' });
const panneauQr = h('div', { class: 'panneau-qr', id: 'panneau-qr', hidden: true });
const actionsPartage = h('div', { class: 'actions' },
  canShare() ? boutonPartager : null, boutonCopier, lienWhatsapp, lienMail, boutonQr);

const sectionPartage = h('section', { class: 'bloc partage', 'aria-labelledby': 'titre-partage' },
  h('h2', { id: 'titre-partage' }, h('span', { class: 'etape', text: '4' }), 'Partage ta liste'),
  erreursEl,
  h('div', { class: 'zone-jauge' }, jauge, jaugeTexte),
  h('div', { class: 'actions' }, boutonApercu),
  actionsPartage,
  champLien,
  panneauQr,
  statut,
  h('p', { class: 'aide', text: 'Le lien contient toute ta liste. Pour la modifier plus tard, reviens ici (ton brouillon reste sur cet appareil) ou ouvre le lien et touche « Modifier cette liste » : un nouveau lien est créé, renvoie-le.' }));

// Section 5 : outils
const champImport = h('input', { type: 'url', id: 'import', inputmode: 'url', placeholder: 'https://…/#1.…', autocomplete: 'off' });
const messageImport = h('p', { class: 'aide', 'aria-live': 'polite' });
const boutonImport = h('button', { type: 'button', class: 'bouton secondaire', text: 'Charger dans l’éditeur' });
const boutonNouvelle = h('button', { type: 'button', class: 'bouton discret', text: 'Effacer et commencer une nouvelle liste' });

boutonImport.addEventListener('click', async () => {
  try {
    const liste = await decodeList(champImport.value);
    remplacerPar(liste);
    champImport.value = '';
    messageImport.textContent = '';
    statut.textContent = `Liste « ${liste.ti} » chargée. Modifie-la puis partage le nouveau lien.`;
    champTitre.focus();
  } catch {
    messageImport.textContent = 'Ce lien ne contient pas de liste Wishlist lisible. Colle le lien en entier.';
  }
});

boutonNouvelle.addEventListener('click', () => {
  if (boutonNouvelle.dataset.confirmer !== 'oui') {
    boutonNouvelle.dataset.confirmer = 'oui';
    boutonNouvelle.textContent = 'Confirmer : tout effacer ?';
    setTimeout(() => {
      boutonNouvelle.dataset.confirmer = '';
      boutonNouvelle.textContent = 'Effacer et commencer une nouvelle liste';
    }, 4000);
    return;
  }
  boutonNouvelle.dataset.confirmer = '';
  boutonNouvelle.textContent = 'Effacer et commencer une nouvelle liste';
  state = brouillonVide();
  store.remove(CLE_BROUILLON);
  remplirFormulaire();
  statut.textContent = 'Brouillon effacé.';
  champTitre.focus();
});

const sectionOutils = h('section', { class: 'bloc outils', 'aria-labelledby': 'titre-outils' },
  h('h2', { id: 'titre-outils', text: 'Modifier une liste existante' }),
  h('p', { class: 'aide', text: 'Colle le lien d’une liste (la tienne, ou une liste reçue dont tu veux faire ta version) : elle est rechargée ici et un nouveau lien sera créé.' }),
  h('div', { class: 'champ ligne' }, h('label', { for: 'import', class: 'hors-ecran', text: 'Lien d’une liste' }), champImport, boutonImport),
  messageImport,
  boutonNouvelle);

// ---------------------------------------------------------------------------
// Cadeaux : rendu et images

function etatImage(item, zone) {
  const etat = zone.querySelector('.etat-image');
  const vignette = zone.querySelector('.vignette-image');
  vignette.replaceChildren();
  etat.className = 'etat-image';
  const r = analyseImageUrl(item.im);
  if (r.statut === 'vide') { etat.textContent = ''; zone.hidden = true; return; }
  zone.hidden = false;
  if (r.statut === 'erreur') {
    etat.classList.add('ko');
    etat.textContent = r.message;
    return;
  }
  etat.textContent = 'Chargement de l’aperçu…';
  const img = h('img', { alt: '', referrerpolicy: 'no-referrer' });
  img.addEventListener('load', () => {
    if (!img.isConnected) return;
    etat.classList.add('ok');
    etat.textContent = `Image trouvée ✓${r.note ? ` ${r.note}` : ''}`;
  });
  img.addEventListener('error', () => {
    if (!img.isConnected) return;
    img.remove();
    etat.classList.add('attention');
    etat.textContent = `L’image ne s’affiche pas : l’adresse est peut-être fausse, ou le site bloque son affichage ailleurs. Ton destinataire verra une illustration à la place. ${AIDE_IMAGE}`;
  });
  img.src = r.url;
  vignette.append(img);
}

function rendreItems(focusSel) {
  listeItems.replaceChildren(...state.i.map((item, index) => rendreItem(item, index)));
  compteurItems.textContent = `(${state.i.length} / ${LIMITS.items})`;
  boutonAjouter.disabled = state.i.length >= LIMITS.items;
  boutonAjouter.textContent = state.i.length >= LIMITS.items ? `${LIMITS.items} cadeaux au maximum` : '+ Ajouter un cadeau';
  if (focusSel) {
    const el = listeItems.querySelector(focusSel);
    if (el && !el.disabled) el.focus();
    else listeItems.querySelector(`[data-k="${focusSel.match(/\d+/)?.[0]}"] textarea`)?.focus();
  }
}

function rendreItem(item, index) {
  const num = index + 1;
  const total = state.i.length;
  const idTexte = `item-${item.k}-texte`;
  const idImage = `item-${item.k}-image`;
  const idCompte = `item-${item.k}-compte`;
  const texte = h('textarea', { id: idTexte, rows: '2', maxlength: LIMITS.texte, placeholder: index === 0 ? 'Ex. : Un casque audio sans fil' : 'Ce que tu aimerais', 'aria-describedby': idCompte });
  texte.value = item.x;
  const compte = h('span', { class: 'compte', id: idCompte });
  const majCompte = () => { compte.textContent = `${texte.value.length} / ${LIMITS.texte}`; };
  majCompte();
  texte.addEventListener('input', () => { item.x = texte.value; majCompte(); changement(); });

  const image = h('input', { type: 'url', id: idImage, inputmode: 'url', placeholder: 'https://…/image.jpg', autocomplete: 'off', spellcheck: 'false' });
  image.value = item.im;
  const zone = h('div', { class: 'apercu-image', hidden: true },
    h('div', { class: 'vignette-image' }), h('p', { class: 'etat-image', 'aria-live': 'polite' }));
  const majImage = debounce(() => etatImage(item, zone), 450);
  image.addEventListener('input', () => { item.im = image.value; changement(); majImage(); });
  image.addEventListener('change', () => {
    // À la sortie du champ, on remplace par l'adresse nettoyée (pistage retiré, imgurl extrait).
    const r = analyseImageUrl(image.value);
    if (r.statut === 'ok' && r.url !== image.value.trim()) {
      image.value = r.url;
      item.im = r.url;
      changement();
      etatImage(item, zone);
    }
  });
  if (item.im) etatImage(item, zone);

  const bouton = (cls, label, aria, disabled, action) => {
    const b = h('button', { type: 'button', class: `icone ${cls}`, 'aria-label': aria, title: aria, text: label, disabled });
    b.addEventListener('click', action);
    return b;
  };
  const deplacer = (delta, cls) => () => {
    const j = index + delta;
    if (j < 0 || j >= state.i.length) return;
    [state.i[index], state.i[j]] = [state.i[j], state.i[index]];
    rendreItems(`[data-k="${item.k}"] .${cls}`);
    changement();
    statut.textContent = `Cadeau déplacé en position ${j + 1}.`;
  };

  return h('li', { class: 'item', 'data-k': item.k },
    h('div', { class: 'item-tete' },
      h('span', { class: 'item-num', text: `Cadeau ${num}` }),
      h('span', { class: 'item-actions' },
        bouton('monter', '↑', `Monter le cadeau ${num}`, index === 0, deplacer(-1, 'monter')),
        bouton('descendre', '↓', `Descendre le cadeau ${num}`, index === total - 1, deplacer(1, 'descendre')),
        bouton('supprimer', '✕', `Supprimer le cadeau ${num}`, false, () => {
          state.i.splice(index, 1);
          if (state.i.length === 0) state.i.push(nouvelItem());
          const suivant = state.i[Math.min(index, state.i.length - 1)];
          rendreItems(`[data-k="${suivant.k}"] textarea`);
          changement();
          statut.textContent = `Cadeau ${num} supprimé.`;
        }))),
    h('div', { class: 'champ' }, h('label', { for: idTexte }, 'Ce que tu aimerais ', h('span', { class: 'optionnel', text: '(ou seulement une image)' })), texte, compte),
    h('div', { class: 'champ' },
      h('label', { for: idImage }, 'Image ', h('span', { class: 'optionnel', text: '(ou seulement un texte ; adresse en https://)' })),
      image),
    zone);
}

// ---------------------------------------------------------------------------
// Thème, aperçu en haut de page

function changerTheme(id) {
  state.t = id;
  const theme = appliquerTheme(document.documentElement, id);
  appliquerTheme(hero, id);
  decor(heroDecor, id, { nombre: Math.round(theme.decor.nombre / 2) });
  heroBoites.replaceChildren(dessinBoite(id, 0), dessinBoite(id, 1), dessinBoite(id, 2));
  champTitre.placeholder = theme.titreParDefaut;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.couleurs.fond);
  changement();
}

// ---------------------------------------------------------------------------
// Lien, jauge, partage

let lienCourant = null;
let listeCourante = null;
let generation = 0;

const texteDePartage = (liste) => `${liste.n ? `Voici la liste de cadeaux de ${liste.n}` : 'Voici ma liste de cadeaux'} : « ${liste.ti} » 🎁 Ouvre les paquets un par un !`;

function activerPartage(actif) {
  for (const b of [boutonApercu, boutonPartager, boutonCopier, boutonQr]) b.disabled = !actif;
  for (const a of [lienWhatsapp, lienMail]) {
    if (actif) a.removeAttribute('aria-disabled');
    else { a.setAttribute('aria-disabled', 'true'); a.removeAttribute('href'); }
  }
}

const majLien = debounce(async () => {
  const tour = ++generation;
  const { liste, erreurs } = buildList(state);
  if (!liste) {
    lienCourant = null;
    listeCourante = null;
    erreursEl.replaceChildren(...erreurs.map((e) => h('li', { text: e })));
    erreursEl.hidden = false;
    activerPartage(false);
    champLien.value = '';
    jauge.dataset.niveau = 'vide';
    jaugeRemplissage.style.setProperty('--part', '0%');
    jauge.setAttribute('aria-valuenow', '0');
    jaugeTexte.textContent = 'Le lien apparaîtra ici quand ta liste sera prête.';
    fermerQr();
    return;
  }
  const fragment = await encodeList(liste);
  if (tour !== generation) return;
  const url = `${new URL(`${liste.t}/`, racine).href}#${fragment}`;
  lienCourant = url;
  listeCourante = liste;
  erreursEl.hidden = true;
  activerPartage(true);
  champLien.value = url;
  const texte = texteDePartage(liste);
  lienWhatsapp.href = whatsappHref(`${texte}\n${url}`);
  lienMail.href = mailtoHref(liste.ti, `${texte}\n\n${url}`);

  const n = url.length;
  const niveau = n <= SEUILS.court ? 'court' : n <= SEUILS.long ? 'moyen' : 'long';
  jauge.dataset.niveau = niveau;
  jaugeRemplissage.style.setProperty('--part', `${Math.min(100, (n / SEUILS.echelle) * 100).toFixed(1)}%`);
  jauge.setAttribute('aria-valuenow', String(Math.min(n, SEUILS.echelle)));
  const conseil = {
    court: 'court, il passe partout.',
    moyen: 'assez long : il passe dans la plupart des messageries, vérifie qu’il arrive en entier.',
    long: 'très long : certaines messageries risquent de le couper. Retire des images ou raccourcis les textes.',
  }[niveau];
  jaugeTexte.textContent = `Lien : ${nombre(n)} caractères, ${conseil}`;
  if (!panneauQr.hidden) dessinerQr();
}, 150);

function changement() {
  sauver();
  majLien();
}

function dessinerQr() {
  panneauQr.replaceChildren();
  if (!lienCourant) return;
  try {
    const qr = createQr(lienCourant);
    const cote = qr.size + 8;
    const dessin = svg('svg', { viewBox: `0 0 ${cote} ${cote}`, role: 'img', 'aria-label': 'QR code du lien de ta liste', 'shape-rendering': 'crispEdges' },
      svg('rect', { width: cote, height: cote, fill: '#ffffff' }),
      svg('path', { d: qrPath(qr), fill: '#000000' }));
    panneauQr.append(dessin, h('p', { class: 'aide', text: 'Scanne-le avec l’appareil photo d’un téléphone pour ouvrir la liste.' }));
  } catch (e) {
    if (!(e instanceof QrTropLong)) throw e;
    panneauQr.append(h('p', { class: 'aide', text: 'Ce lien est trop long pour tenir dans un QR code. Retire des images ou raccourcis les textes.' }));
  }
}

function fermerQr() {
  panneauQr.hidden = true;
  boutonQr.setAttribute('aria-expanded', 'false');
}

boutonQr.addEventListener('click', () => {
  const ouvrir = panneauQr.hidden;
  panneauQr.hidden = !ouvrir;
  boutonQr.setAttribute('aria-expanded', String(ouvrir));
  if (ouvrir) dessinerQr();
});

boutonApercu.addEventListener('click', () => {
  if (!lienCourant) return;
  store.set(CLE_BROUILLON, { t: state.t, ti: state.ti, n: state.n, m: state.m, i: state.i.map(({ x, im }) => ({ x, im })) });
  const u = new URL(lienCourant);
  u.search = '?apercu';
  location.href = u.href;
});

boutonPartager.addEventListener('click', async () => {
  if (!lienCourant) return;
  const res = await shareNative({ title: listeCourante.ti, text: texteDePartage(listeCourante), url: lienCourant });
  if (res === 'ok') statut.textContent = 'Partagé !';
  else if (res === 'erreur') statut.textContent = 'Le partage n’a pas fonctionné : utilise plutôt « Copier le lien ».';
});

boutonCopier.addEventListener('click', async () => {
  if (!lienCourant) return;
  const ok = await copyText(lienCourant);
  flash(boutonCopier, ok ? 'Lien copié !' : 'Copie impossible', statut);
  if (!ok) {
    statut.textContent = 'Copie impossible : sélectionne le lien ci-dessous et copie-le à la main.';
    champLien.focus();
  }
});

// ---------------------------------------------------------------------------
// Remplissage, import

function remplirFormulaire() {
  champTitre.value = state.ti;
  champPrenom.value = state.n;
  champMessage.value = state.m;
  majCompteurMessage();
  const radio = choixThemes.querySelector(`input[value="${state.t}"]`);
  if (radio) radio.checked = true;
  rendreItems();
  changerTheme(state.t);
}

function remplacerPar(liste) {
  state = depuisListe(liste);
  remplirFormulaire();
  sauver();
}

async function importerDepuisAdresse() {
  const frag = location.hash.slice(1);
  if (!frag) return;
  history.replaceState(null, '', location.pathname + location.search);
  let liste;
  try {
    liste = await decodeList(frag);
  } catch {
    statut.textContent = 'Le lien ouvert ne contient pas de liste lisible : l’éditeur garde ton brouillon.';
    return;
  }
  const actuelle = buildList(state).liste;
  if (actuelle && JSON.stringify(actuelle) === JSON.stringify(liste)) {
    statut.textContent = 'C’est la liste de ton brouillon : modifie-la puis partage le nouveau lien.';
    return;
  }
  if (estVide(state)) {
    remplacerPar(liste);
    statut.textContent = `Liste « ${liste.ti} » chargée. Modifie-la puis partage le nouveau lien.`;
    return;
  }
  const garder = h('button', { type: 'button', class: 'bouton secondaire', text: 'Garder mon brouillon' });
  const charger = h('button', { type: 'button', class: 'bouton principal', text: 'Charger cette liste' });
  banniere.replaceChildren(
    h('p', {}, 'Tu as ouvert la liste ', h('strong', { text: `« ${liste.ti} »` }), '. La charger dans l’éditeur ? Ton brouillon actuel sera remplacé.'),
    h('div', { class: 'actions' }, charger, garder));
  banniere.hidden = false;
  charger.addEventListener('click', () => {
    remplacerPar(liste);
    banniere.hidden = true;
    statut.textContent = `Liste « ${liste.ti} » chargée. Modifie-la puis partage le nouveau lien.`;
    champTitre.focus();
  });
  garder.addEventListener('click', () => { banniere.hidden = true; champTitre.focus(); });
  charger.focus();
}

// ---------------------------------------------------------------------------

function main() {
  if (!isSupported()) {
    app.replaceChildren(h('p', { class: 'avertissement', text: 'Navigateur trop ancien : Wishlist a besoin d’un navigateur récent (Chrome, Edge, Firefox ou Safari à jour).' }));
    return;
  }
  app.replaceChildren(banniere, sectionTheme, sectionInfos, sectionItems, sectionPartage, sectionOutils);
  remplirFormulaire();
  importerDepuisAdresse();
  window.addEventListener('pagehide', () => {
    if (!estVide(state)) store.set(CLE_BROUILLON, { t: state.t, ti: state.ti, n: state.n, m: state.m, i: state.i.map(({ x, im }) => ({ x, im })) });
  });
  window.addEventListener('hashchange', importerDepuisAdresse);
}

main();

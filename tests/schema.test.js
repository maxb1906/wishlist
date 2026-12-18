// Tests de l'analyse des adresses d'images, du brouillon et des thèmes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyseImageUrl, buildList, LIMITS } from '../assets/js/schema.js';
import { THEMES, THEME_IDS, themeParDefaut } from '../assets/js/themes.js';

test('image : champ vide', () => {
  assert.deepEqual(analyseImageUrl(''), { statut: 'vide' });
  assert.deepEqual(analyseImageUrl('   '), { statut: 'vide' });
});

test('image : https accepté et nettoyé des paramètres de pistage', () => {
  const r = analyseImageUrl(' https://cdn.example.com/a.jpg?w=800&utm_source=x&utm_medium=y&fbclid=abc ');
  assert.equal(r.statut, 'ok');
  assert.equal(r.url, 'https://cdn.example.com/a.jpg?w=800');
  const r2 = analyseImageUrl('https://cdn.example.com/a.jpg?utm_source=x');
  assert.equal(r2.url, 'https://cdn.example.com/a.jpg');
  const r3 = analyseImageUrl('https://m.media-amazon.com/images/I/71abc.jpg');
  assert.equal(r3.statut, 'ok');
});

test('image : schémas refusés', () => {
  for (const bad of ['http://example.com/a.jpg', 'data:image/png;base64,AAAA', 'blob:https://e.com/1',
    'javascript:alert(1)', 'ftp://e.com/a.jpg', 'pas une adresse', 'example.com/a.jpg',
    'https://user:pw@example.com/a.jpg']) {
    const r = analyseImageUrl(bad);
    assert.equal(r.statut, 'erreur', bad);
    assert.ok(r.message.length > 10);
  }
});

test('image : pages au lieu d’images, avec l’aide « Copier l’adresse de l’image »', () => {
  for (const page of [
    'https://www.google.com/search?q=casque&tbm=isch',
    'https://www.google.fr/url?sa=i&url=https%3A%2F%2Fexample.com',
    'https://www.amazon.fr/dp/B09XS7JWHH',
    'https://www.amazon.fr/Sony-WH-1000XM5/dp/B09XS7JWHH/ref=sr_1_1',
    'https://amzn.eu/d/abc',
    'https://www.pinterest.fr/pin/123456/',
    'https://www.instagram.com/p/abc/',
    'https://www.fnac.com/a1234/produit.html',
    'https://images.app.goo.gl/abc',
  ]) {
    const r = analyseImageUrl(page);
    assert.equal(r.statut, 'erreur', page);
    assert.match(r.message, /Copier l’adresse de l’image/, page);
  }
});

test('image : lien Google Images avec imgurl → image extraite', () => {
  const inner = 'https://cdn.example.com/photo.png';
  const r = analyseImageUrl(`https://www.google.com/imgres?imgurl=${encodeURIComponent(inner)}&imgrefurl=https://example.com`);
  assert.equal(r.statut, 'ok');
  assert.equal(r.url, inner);
  assert.ok(r.note);
  const r2 = analyseImageUrl('https://www.google.com/imgres?imgrefurl=https://example.com');
  assert.equal(r2.statut, 'erreur');
  const r3 = analyseImageUrl(`https://www.google.com/imgres?imgurl=${encodeURIComponent('http://e.com/a.jpg')}`);
  assert.equal(r3.statut, 'erreur');
});

test('image : adresse trop longue', () => {
  const r = analyseImageUrl(`https://e.com/${'a'.repeat(LIMITS.image)}.jpg`);
  assert.equal(r.statut, 'erreur');
  assert.match(r.message, /trop longue/);
});

test('brouillon : lignes vides ignorées, textes nettoyés, titre par défaut', () => {
  const { liste, erreurs } = buildList({
    t: 'noel', ti: '  ', n: ' Camille ', m: '',
    i: [{ x: '  Un livre  ', im: '' }, { x: '', im: '' }, { x: 'Un pull', im: 'https://e.com/p.jpg?utm_source=a' }],
  });
  assert.deepEqual(erreurs, []);
  assert.deepEqual(liste, {
    t: 'noel', ti: THEMES.noel.titreParDefaut, n: 'Camille',
    i: [{ x: 'Un livre' }, { x: 'Un pull', im: 'https://e.com/p.jpg' }],
  });
});

test('brouillon : erreurs bloquantes', () => {
  assert.deepEqual(buildList({ t: 'noel', i: [] }).erreurs, ['Ajoute au moins un cadeau.']);
  const r = buildList({ t: 'noel', i: [{ x: '', im: 'https://e.com/a.jpg' }, { x: 'a', im: 'http://e.com/a.jpg' }, { x: '', im: 'pas une adresse' }] });
  assert.equal(r.liste, null);
  assert.deepEqual(r.erreurs.map((e) => e.slice(0, 9)), ['Cadeau 2 ', 'Cadeau 3 ']);
  assert.match(r.erreurs[0], /adresse d’image/);
  const trop = buildList({ t: 'noel', i: Array.from({ length: 31 }, () => ({ x: 'a' })) });
  assert.ok(trop.erreurs.some((e) => /30 cadeaux/.test(e)));
  const long = buildList({ t: 'noel', m: 'x'.repeat(201), i: [{ x: 'a' }] });
  assert.ok(long.erreurs.some((e) => /message/.test(e)));
});

test('v1.1 : texte seul, image seule ou les deux suffisent', () => {
  const { liste, erreurs } = buildList({
    t: 'noel',
    i: [
      { x: 'Un livre', im: '' },
      { x: '  ', im: 'https://e.com/pull.jpg?utm_source=a' },
      { x: 'Un jeu', im: 'https://e.com/jeu.png' },
    ],
  });
  assert.deepEqual(erreurs, []);
  assert.deepEqual(liste.i, [
    { x: 'Un livre' },
    { im: 'https://e.com/pull.jpg' },
    { x: 'Un jeu', im: 'https://e.com/jeu.png' },
  ]);
});

test('brouillon : thème inconnu → « Sans occasion »', () => {
  assert.equal(buildList({ t: 'zzz', i: [{ x: 'a' }] }).liste.t, 'cadeau');
});

test('thèmes : les 6 thèmes de la v1', () => {
  assert.deepEqual(THEME_IDS, ['noel', 'anniversaire', 'naissance', 'mariage', 'saint-valentin', 'cadeau']);
  assert.equal(themeParDefaut(new Date(2026, 11, 1)), 'noel');
  assert.equal(themeParDefaut(new Date(2026, 4, 1)), 'cadeau');
});

// Contraste WCAG
function lum(hex) {
  const [r, g, b] = [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

test('thèmes : contrastes suffisants (WCAG AA)', () => {
  for (const id of THEME_IDS) {
    const c = THEMES[id].couleurs;
    for (const [a, b, min, nom] of [
      [c.texte, c.fond, 4.5, 'texte/fond'],
      [c.texte, c.fond2, 4.5, 'texte/fond2'],
      [c.doux, c.fond, 4.5, 'doux/fond'],
      [c.doux, c.fond2, 4.5, 'doux/fond2'],
      [c.surAccent, c.accent, 4.5, 'surAccent/accent'],
      [c.carteTexte, c.carte, 4.5, 'carteTexte/carte'],
    ]) {
      const r = contrast(a, b);
      assert.ok(r >= min, `${id} ${nom} : ${r.toFixed(2)} < ${min}`);
    }
    assert.ok(THEMES[id].boites.length === THEMES[id].rubans.length, `${id} : boîtes et rubans`);
  }
});

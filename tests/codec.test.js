// Tests du codec et du schéma : `node --test tests/`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  encodeList, decodeList, toBase64Url, fromBase64Url, isSupported, empreinte,
  MAX_DECODED_BYTES, ListeError,
} from '../assets/js/codec.js';
import { validateList, LIMITS } from '../assets/js/schema.js';
import { THEME_IDS } from '../assets/js/themes.js';

const exemple = {
  t: 'noel',
  ti: 'Ma liste de Noël',
  n: 'Camille',
  m: 'Merci d’avance ! 🎅',
  i: [
    { x: 'Un casque audio sans fil', im: 'https://example.com/img/casque.jpg' },
    { x: 'Un bon livre de SF' },
    { x: 'Des chaussettes « rigolotes » & <b>pas</b> d’HTML 😄' },
  ],
};

async function deflate(text) {
  const bytes = new TextEncoder().encode(text);
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function expectCode(promise, code) {
  await assert.rejects(promise, (e) => {
    assert.ok(e instanceof ListeError, `ListeError attendue, reçu ${e}`);
    assert.equal(e.code, code, e.message);
    return true;
  });
}

test('CompressionStream deflate-raw disponible', () => {
  assert.equal(isSupported(), true);
});

test('aller-retour : la liste revient identique', async () => {
  const frag = await encodeList(exemple);
  assert.match(frag, /^1\.[A-Za-z0-9_-]+$/);
  assert.deepEqual(await decodeList(frag), exemple);
});

test('aller-retour pour chaque thème', async () => {
  for (const t of THEME_IDS) {
    const liste = { t, ti: 'Titre', i: [{ x: 'Un cadeau' }] };
    assert.deepEqual(await decodeList(await encodeList(liste)), liste);
  }
});

test('decodeList accepte « #1.xxx » et une adresse complète', async () => {
  const frag = await encodeList(exemple);
  assert.deepEqual(await decodeList(`#${frag}`), exemple);
  assert.deepEqual(await decodeList(`https://u.github.io/wishlist/noel/#${frag}`), exemple);
  assert.deepEqual(await decodeList(`  https://u.github.io/wishlist/noel/?apercu#${frag}  `), exemple);
});

test('liste maximale : 30 cadeaux, textes et images au maximum', async () => {
  const img = `https://example.com/${'a'.repeat(LIMITS.image - 'https://example.com/'.length)}`;
  assert.equal(img.length, LIMITS.image);
  const liste = {
    t: 'anniversaire',
    ti: 'T'.repeat(LIMITS.titre),
    n: 'N'.repeat(LIMITS.prenom),
    m: 'M'.repeat(LIMITS.message),
    i: Array.from({ length: LIMITS.items }, (_, k) => ({ x: `${k} ${'x'.repeat(LIMITS.texte - 3)}`, im: img })),
  };
  const frag = await encodeList(liste);
  assert.deepEqual(await decodeList(frag), liste);
});

test('v1.1 : cadeau avec image seule (aller-retour)', async () => {
  const liste = { t: 'cadeau', ti: 'Envies', i: [{ im: 'https://example.com/a.jpg' }, { x: 'Un texte seul' }] };
  assert.deepEqual(await decodeList(await encodeList(liste)), liste);
});

test('v1.1 : les liens v1.0 (texte obligatoire) restent lisibles', async () => {
  // Lien produit par la v1.0 publiée le 18/12/2026, figé ici pour garantir la compatibilité.
  const v10 = '1.Pcs9CgIxEIbhqwxfHTb9tNbaWYlF3B10ZPKjycrCkhN5DC8mi2D9vO-KBkbKYnBoCsY-kGltQpPQIX_eGyQwdiGqmcBBwacVCxjHRGOoj1kozJPmzSIYt9ZKZe9lCbGYDGOO_tcN93JFd__7khOZvp6Cfu5f';
  const liste = await decodeList(v10);
  assert.equal(liste.ti, 'Ma liste de Noël');
  assert.ok(liste.i.every((it) => typeof it.x === 'string'));
});

test('base64url : aller-retour de tous les octets', () => {
  const bytes = new Uint8Array(256).map((_, k) => k);
  const text = toBase64Url(bytes);
  assert.match(text, /^[A-Za-z0-9_-]+$/);
  assert.deepEqual(fromBase64Url(text), bytes);
});

test('liens vides ou sans liste', async () => {
  await expectCode(decodeList(''), 'vide');
  await expectCode(decodeList('#'), 'vide');
  await expectCode(decodeList('1.'), 'vide');
  await expectCode(decodeList(undefined), 'vide');
  await expectCode(decodeList('https://u.github.io/wishlist/noel/'), 'vide');
});

test('version inconnue ou format inconnu', async () => {
  const frag = await encodeList(exemple);
  await expectCode(decodeList(frag.replace(/^1\./, '2.')), 'version');
  await expectCode(decodeList(frag.slice(2)), 'abime');
  await expectCode(decodeList('e=abc'), 'abime');
});

test('liens abîmés : caractères invalides, tronqués, modifiés', async () => {
  const frag = await encodeList(exemple);
  await expectCode(decodeList(`${frag}!`), 'abime');
  await expectCode(decodeList(`${frag.slice(0, 2)}a+b/c=`), 'abime');
  await expectCode(decodeList(`1.${'A'.repeat(5)}`), 'abime'); // longueur % 4 == 1
  await expectCode(decodeList(frag.slice(0, Math.floor(frag.length / 2))), 'abime');
  // Un caractère changé au milieu : selon l'octet touché, flux deflate cassé, JSON cassé
  // ou liste invalide. Jamais de plantage ni de contenu non validé.
  for (let k = 3; k < frag.length; k += 7) {
    const c = frag[k] === 'A' ? 'B' : 'A';
    const bad = frag.slice(0, k) + c + frag.slice(k + 1);
    try {
      const res = await decodeList(bad);
      validateList(res); // si ça passe, c'est forcément une liste valide
    } catch (e) {
      assert.ok(e instanceof ListeError, `ListeError attendue, reçu ${e}`);
    }
  }
});

test('base64 valide mais pas compressé', async () => {
  const text = toBase64Url(new TextEncoder().encode(JSON.stringify(exemple)));
  await expectCode(decodeList(`1.${text}`), 'abime');
});

test('deflate valide mais pas du JSON', async () => {
  const text = toBase64Url(await deflate('ceci n’est pas du JSON'));
  await expectCode(decodeList(`1.${text}`), 'abime');
});

test('bombe de décompression : refusée au-delà de 64 Ko', async () => {
  const big = `{"t":"noel","ti":"x","i":[{"x":"${' '.repeat(5_000_000)}"}]}`;
  const packed = await deflate(big);
  const text = toBase64Url(packed);
  assert.ok(text.length < 40_000, `payload compact (${text.length})`);
  await expectCode(decodeList(`1.${text}`), 'trop-gros');
  assert.equal(MAX_DECODED_BYTES, 65536);
});

test('lien beaucoup trop long : refusé avant décodage', async () => {
  await expectCode(decodeList(`1.${'A'.repeat(40_004)}`), 'trop-gros');
});

async function forge(obj) {
  return `1.${toBase64Url(await deflate(JSON.stringify(obj)))}`;
}

test('liens trafiqués : contenus refusés par la validation', async () => {
  const base = { t: 'noel', ti: 'Liste', i: [{ x: 'Un cadeau' }] };
  const cas = [
    ['tableau', []],
    ['null', null],
    ['nombre', 42],
    ['thème inconnu', { ...base, t: 'halloween' }],
    ['thème hérité', { ...base, t: 'toString' }],
    ['thème __proto__', { ...base, t: '__proto__' }],
    ['titre vide', { ...base, ti: '   ' }],
    ['titre trop long', { ...base, ti: 'x'.repeat(LIMITS.titre + 1) }],
    ['titre non texte', { ...base, ti: 42 }],
    ['prénom non texte', { ...base, n: { a: 1 } }],
    ['message trop long', { ...base, m: 'x'.repeat(LIMITS.message + 1) }],
    ['clé inconnue', { ...base, z: 1 }],
    ['aucun cadeau', { ...base, i: [] }],
    ['cadeaux pas en tableau', { ...base, i: { x: 'a' } }],
    ['trop de cadeaux', { ...base, i: Array.from({ length: LIMITS.items + 1 }, () => ({ x: 'a' })) }],
    ['texte vide', { ...base, i: [{ x: '' }] }],
    ['texte vide avec image', { ...base, i: [{ x: ' ', im: 'https://e.com/a.jpg' }] }],
    ['ni texte ni image', { ...base, i: [{}] }],
    ['image seule invalide', { ...base, i: [{ im: 'javascript:alert(1)' }] }],
    ['texte trop long', { ...base, i: [{ x: 'x'.repeat(LIMITS.texte + 1) }] }],
    ['texte non texte', { ...base, i: [{ x: ['a'] }] }],
    ['cadeau null', { ...base, i: [null] }],
    ['clé inconnue dans un cadeau', { ...base, i: [{ x: 'a', p: 12 }] }],
    ['image javascript:', { ...base, i: [{ x: 'a', im: 'javascript:alert(1)' }] }],
    ['image data:', { ...base, i: [{ x: 'a', im: 'data:image/png;base64,AAAA' }] }],
    ['image http:', { ...base, i: [{ x: 'a', im: 'http://example.com/a.jpg' }] }],
    ['image blob:', { ...base, i: [{ x: 'a', im: 'blob:https://example.com/123' }] }],
    ['image relative', { ...base, i: [{ x: 'a', im: '/img/a.jpg' }] }],
    ['image avec identifiants', { ...base, i: [{ x: 'a', im: 'https://user:pw@example.com/a.jpg' }] }],
    ['image trop longue', { ...base, i: [{ x: 'a', im: `https://e.com/${'a'.repeat(LIMITS.image)}` }] }],
    ['image non texte', { ...base, i: [{ x: 'a', im: 1 }] }],
  ];
  for (const [nom, obj] of cas) {
    await expectCode(decodeList(await forge(obj)), 'invalide').catch((e) => {
      throw new Error(`${nom} : ${e.message}`);
    });
  }
});

test('__proto__ dans le JSON ne pollue rien et est refusé', async () => {
  const frag = `1.${toBase64Url(await deflate('{"t":"noel","ti":"a","i":[{"x":"a"}],"__proto__":{"pollue":1}}'))}`;
  await expectCode(decodeList(frag), 'invalide');
  assert.equal({}.pollue, undefined);
});

test('champs optionnels vides retirés à la validation', () => {
  const res = validateList({ t: 'noel', ti: 'a', n: '', m: '  ', i: [{ x: 'a' }] });
  assert.deepEqual(res, { t: 'noel', ti: 'a', i: [{ x: 'a' }] });
});

test('encodeList refuse une liste invalide', async () => {
  await assert.rejects(encodeList({ t: 'noel', ti: 'a', i: [] }), ListeError);
});

test('empreinte stable et différente selon le contenu', () => {
  assert.equal(empreinte('abc'), empreinte('abc'));
  assert.notEqual(empreinte('abc'), empreinte('abd'));
  assert.match(empreinte(''), /^[0-9a-z]+$/);
});

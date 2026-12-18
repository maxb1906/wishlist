// Tests du générateur de QR code.
// Les empreintes ci-dessous viennent de la bibliothèque de référence « qrcode » (npm),
// avec les mêmes paramètres : le générateur produit exactement la même matrice.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createQr, capacity, qrPath, QrTropLong } from '../assets/js/qr.js';

const fingerprint = (qr) => createHash('sha256')
  .update(qr.modules.map((row) => row.map((c) => (c ? '1' : '0')).join('')).join(''))
  .digest('hex');

test('matrice identique à la référence (M, masque 3, version 3)', () => {
  const qr = createQr('https://example.com/wishlist/noel/#1.abc', { ecl: 'M', mask: 3 });
  assert.equal(qr.version, 3);
  assert.equal(qr.size, 29);
  assert.equal(fingerprint(qr), 'cb7170e5d13a42902164ca716cdba1ca49ca6fc15d096e52097a4eef057376d2');
});

test('matrice identique à la référence (L, masque 6, UTF-8)', () => {
  const qr = createQr('Wishlist 🎁', { ecl: 'L', mask: 6 });
  assert.equal(qr.version, 1);
  assert.equal(fingerprint(qr), '1c7dccf6ba757ac4dc602852842c0007a217711a28f6a471e5f6af8f0256535c');
});

test('repères de position aux trois coins', () => {
  const qr = createQr('https://example.com/');
  const n = qr.size;
  for (const [x0, y0] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
    for (let k = 0; k < 7; k++) {
      assert.equal(qr.modules[y0][x0 + k], true);
      assert.equal(qr.modules[y0 + 6][x0 + k], true);
    }
    assert.equal(qr.modules[y0 + 1][x0 + 1], false);
    assert.equal(qr.modules[y0 + 3][x0 + 3], true);
  }
});

test('capacités connues (mode octet)', () => {
  assert.equal(capacity(1, 'L'), 17);
  assert.equal(capacity(1, 'M'), 14);
  assert.equal(capacity(10, 'M'), 213);
  assert.equal(capacity(40, 'L'), 2953);
  assert.equal(capacity(40, 'M'), 2331);
});

test('niveau M pour un lien court, L pour un lien long', () => {
  assert.equal(createQr('https://example.com/').ecl, 'M');
  const long = createQr(`https://e.com/#1.${'a'.repeat(1800)}`);
  assert.equal(long.ecl, 'L');
});

test('lien trop long pour un QR code', () => {
  assert.throws(() => createQr('a'.repeat(2954)), QrTropLong);
  assert.doesNotThrow(() => createQr('a'.repeat(2953)));
});

test('chemin SVG : un carré par module foncé', () => {
  const qr = createQr('abc');
  const dark = qr.modules.flat().filter(Boolean).length;
  assert.equal((qrPath(qr).match(/M/g) || []).length, dark);
});

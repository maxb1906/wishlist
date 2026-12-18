// Génère la page d'entrée de chaque thème (/noel/index.html, …) à partir de themes.js.
// Chaque page a ses propres balises Open Graph (aperçu illustré dans Messenger, WhatsApp…)
// et charge la vue destinataire. Lancer après toute modification d'un thème :
//   node tools/build-pages.mjs
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { THEMES } from '../assets/js/themes.js';

export const SITE_URL = 'https://maxb1906.github.io/wishlist/';
const root = fileURLToPath(new URL('..', import.meta.url));

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function page(id, theme) {
  const titre = `${theme.emoji} ${theme.accroche}`;
  const description = 'Ouvre les boîtes une à une pour découvrir les cadeaux.';
  return `<!doctype html>
<!-- Fichier généré par tools/build-pages.mjs à partir de assets/js/themes.js : ne pas modifier à la main. -->
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' https:; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer">
<meta name="theme-color" content="${theme.couleurs.fond}">
<meta name="robots" content="noindex">
<title>${esc(titre)} — Wishlist</title>
<meta name="description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Wishlist">
<meta property="og:locale" content="fr_FR">
<meta property="og:title" content="${esc(titre)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${SITE_URL}${id}/">
<meta property="og:image" content="${SITE_URL}assets/img/og-${id}.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(`Des boîtes cadeaux, thème ${theme.nom}`)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="../assets/img/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="../assets/css/base.css">
<link rel="stylesheet" href="../assets/css/viewer.css">
<script type="module" src="../assets/js/viewer.js"></script>
</head>
<body class="vue" data-theme="${id}">
<div class="decor" aria-hidden="true"></div>
<main id="app" class="page">
  <noscript><p class="avertissement">Cette liste a besoin de JavaScript pour s’afficher.</p></noscript>
</main>
</body>
</html>
`;
}

for (const [id, theme] of Object.entries(THEMES)) {
  await mkdir(`${root}/${id}`, { recursive: true });
  await writeFile(`${root}/${id}/index.html`, page(id, theme));
  console.log(`${id}/index.html`);
}

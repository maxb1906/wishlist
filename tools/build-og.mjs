// Génère les images d'aperçu Open Graph (assets/img/og-*.png, 1200 x 630) avec Edge ou Chrome
// en mode headless, à partir de tools/og.html. Zéro dépendance npm.
//   node tools/build-og.mjs
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { THEME_IDS } from '../assets/js/themes.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const port = 8799;
const browsers = [
  process.env.BROWSER,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/chromium', '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);
const browser = browsers.find((b) => existsSync(b));
if (!browser) throw new Error('Aucun navigateur Chromium trouvé (variable BROWSER pour l’indiquer).');

const server = spawn(process.execPath, [`${root}/tools/serve.mjs`, String(port)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 600));
// Profil jetable : sinon le navigateur déjà ouvert peut récupérer la commande et rendre la main trop tôt.
const profil = mkdtempSync(join(tmpdir(), 'wishlist-og-'));
try {
  for (const id of ['accueil', ...THEME_IDS]) {
    const out = `${root}/assets/img/og-${id}.png`;
    rmSync(out, { force: true });
    execFileSync(browser, [
      '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--force-device-scale-factor=1',
      `--user-data-dir=${profil}`, '--window-size=1200,630', '--virtual-time-budget=3000', `--screenshot=${out}`,
      `http://localhost:${port}/tools/og.html?t=${id}`,
    ], { stdio: 'ignore', timeout: 60_000 });
    for (let k = 0; k < 50 && !existsSync(out); k++) await new Promise((r) => setTimeout(r, 200));
    if (!existsSync(out)) throw new Error(`Image non générée : ${out}`);
    console.log(`assets/img/og-${id}.png`);
  }
} finally {
  server.kill();
  rmSync(profil, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}

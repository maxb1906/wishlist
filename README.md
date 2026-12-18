# Wishlist

**Ta liste de cadeaux, à ouvrir comme des paquets.**

Wishlist est une petite page web gratuite, sans compte et sans serveur pour créer une liste de cadeaux et la partager par un lien :

1. **Le créateur** écrit ses envies (un texte, l’adresse d’une image, ou les deux : l’un des deux suffit), choisit un thème (Noël, anniversaire, naissance, mariage, Saint-Valentin ou sans occasion) puis partage le lien (feuille de partage du téléphone, copie, WhatsApp, e-mail, QR code).
2. **Le destinataire** ouvre le lien et voit des boîtes cadeaux fermées. Il les ouvre une à une, dans l'ordre qu'il veut, pour découvrir chaque idée.

👉 https://maxb1906.github.io/wishlist/

## Comment ça marche

- **Toute la liste est dans le lien**, après le `#` : `https://maxb1906.github.io/wishlist/noel/#1.<données>`.
  Les données sont du JSON compressé (`deflate-raw`, API native `CompressionStream`) puis encodé en base64url. Le navigateur n'envoie jamais le fragment `#…` au serveur : rien n'est stocké nulle part.
- `1.` est la version du format, pour pouvoir le faire évoluer sans casser les anciens liens.
- Le lien est figé : modifier une liste crée un **nouveau** lien (« Modifier cette liste » sur la page reçue, ou le brouillon gardé dans l'éditeur).
- Chaque thème a son dossier (`/noel/`, `/anniversaire/`…) avec ses propres balises Open Graph, pour un aperçu illustré dans Messenger, WhatsApp, etc.

## Sécurité

Un lien peut être fabriqué par n'importe qui, donc tout son contenu est traité comme hostile :

- textes insérés uniquement avec `textContent` (jamais `innerHTML`) ;
- validation stricte du JSON (clés connues, types, longueurs, 30 cadeaux au maximum) ;
- images en `https://` uniquement (`http:`, `data:`, `blob:`, `javascript:` refusés), chargées avec `referrerpolicy="no-referrer"`, remplacées par une illustration si elles ne chargent pas ;
- taille décompressée plafonnée à 64 Ko (protection contre les bombes de décompression) ;
- Content-Security-Policy : `script-src 'self'`, `img-src 'self' https:`, aucun script en ligne, pas d'`eval`.

## Développement

Aucune dépendance, aucun build : HTML, CSS et JavaScript (modules ES).

```sh
node tools/serve.mjs          # serveur local : http://localhost:8080/
node --test tests/            # tests du codec, du schéma, des thèmes et du QR code
node tools/build-pages.mjs    # régénère les pages par thème depuis assets/js/themes.js
node tools/build-og.mjs       # régénère les images d'aperçu (Edge ou Chrome en headless)
```

| Fichier | Rôle |
|---|---|
| `index.html` | accueil + éditeur |
| `<thème>/index.html` | page destinataire de chaque thème (générée) |
| `confidentialite.html` | confidentialité |
| `assets/js/codec.js` | liste ↔ lien : compression, base64url, version, plafonds |
| `assets/js/schema.js` | limites, validation, analyse des adresses d'images |
| `assets/js/themes.js` | les thèmes (données : couleurs, boîtes, décor, textes) |
| `assets/js/editor.js` | éditeur, brouillon, jauge, partage |
| `assets/js/viewer.js` | page destinataire, ouverture des boîtes |
| `assets/js/qr.js` | générateur de QR code local |
| `assets/js/gift.js` | boîte cadeau dessinée en CSS et particules |

**Ajouter un thème** : une entrée dans `assets/js/themes.js`, puis `node tools/build-pages.mjs` et `node tools/build-og.mjs`.

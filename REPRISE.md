# REPRISE.md — Point de reprise du projet

> Document de suivi destiné à reprendre le travail dans une session ultérieure,
> sans reconstituer l'historique de la conversation. À relire en premier.

**Date de mise à jour : 21 décembre 2026** (session : dédoublonnage HTML↔JSON + garde-fou build)

> ⚠️ **Les sections §1 à §12** datent du 30/11 au 09/12/2026 et sont partiellement
> dépassées : le site est **« La Source Mosaïque »** (`la-source-mosaique.netlify.app`),
> le tracker **Umami** est installé, les vérifications SEO d'indexation sont faites,
> et le §13 (21/12) décrit le dédoublonnage HTML↔JSON et le garde-fou de build.
> Reprenez en priorité les sections **§13 puis §12**.

---

## 1. Objectif du projet

Site vitrine statique du cabinet **« Happy-Thérapie-Holistique »** (renommé **« La Source Mosaïque »** au 09/12) :
- Thérapies brèves (MOSAIC), hypnose ericksonienne, coaching holistique, animées par **Pierrette Tréguier** (Castelnau-le-Lez 34 + visio).
- **Créateur et gestionnaire du site** : **Frédéric Baranès** (Baillargues 34, 06 41 67 55 34) — mention légales et copyright à son nom.
- Hébergé sur **Netlify** : **`https://la-source-mosaique.netlify.app`** (déploiement automatique au push de `main`).
- Dépôt GitHub : `https://github.com/Fredb34670/la-source-mosaique.git` (branche `main`).

## 2. Architecture du site (à connaître avant de toucher à quoi que ce soit)

| Élément | Rôle |
|---|---|
| `index.html` | Page principale : structure « classeur » (cover logo + **7 onglets** + panneaux) + **pied de page** (©, hébergeur, liens CGU/Mentions). Charge `script.js` puis `content.js`. Tracker Umami dans le `<head>`. |
| `script.js` | Système d'onglets (7 onglets connus uniquement : accueil, pourqui, deroulement, approche, tarifs, activites, contact). Gère slugs/URL, méta, ARIA. **Tout panneau `.binder-panel` sans classe `active` est masqué (display:none).** |
| `content.js` | Charge `content/*.json` (source de vérité du CMS Decap) et **remplace le contenu des panneaux**. En cas d'erreur de fetch, le HTML d'origine est conservé. `imgSrc()` : les chemins commençant par `images/` sont passés tels quels (relatifs), les chemins absolus `/...` passent en absolu. |
| `content/*.json` | Contenu des sections (accueil, pourqui, deroulement, approche, tarifs, activites, contact, meta). **Chemins d'images en relatif (`images/...`) — jamais `/images/...` (cassait le test local).** |
| `style.css` | Thème pastel/violet, classeur, footer (`.site-footer`), lien retour (`.back-link`). |
| `conditions-generales.html` | Page **statique** des CGU (pas d'onglets, pas de script.js/content.js, lien retour, footer commun). |
| `copyright.html` | Page **statique** des mentions légales / copyright (id. structure). |
| `admin/` | CMS Decap (édition du contenu JSON) + **vue « Statistiques » Umami** (entrée injectée dans le menu de gauche, iframe plein écran — code dans `admin/index.html`). **Les 2 pages légales ne sont PAS gérées par le CMS** (HTML statiques). |
| `membres/` | Espace membre (en construction). |
| `sitemap.xml` | Accueil + 2 pages légales. |
| `images/` | Images en service au 09/12 : `la-source-mosaique-lotus-serenite.jpeg` (logo/OG), `pierrette-treguier-therapeute-castelnau-le-lez.webp` (accueil), `la-source-mosaique.jpeg` (onglet « Mon approche »). |

## 3. État actuel du projet

- Le site est **renommé « La Source Mosaïque »**, tracker **Umami** installé et visible dans l'admin, et les **vérifications SEO d'indexation sont faites** (le code ne bloque rien — voir §12.3).
- Le dépôt `main` (Netlify) est à jour ; le dossier principal `F:` reste à réaligner s'il a été modifié à la main.
- Aucune tâche technique bloquante. Seule action restante côté indexation : la **soumission Google Search Console** (§10.1).

## 4. Travaux réalisés pendant cette session (30/11/2026)

1. **Synchronisation** : le worktree était décalé par rapport au dépôt de base → `git reset --hard origin/main` (point de départ propre `c501f2c`).
2. **Création des 2 pages légales** : `conditions-generales.html` (8 sections) et `copyright.html` (6 sections), statiques, avec lien « ← Retour à l'accueil » et footer commun.
3. **Pied de page** ajouté à `index.html` : `© 2026 Frédéric Baranès - Tous droits réservés` / `Hébergeur : Netlify • Conditions Générales` / `Thérapeute holistique à Castelnau-le-Lez (34) • Mentions Légales` + styles dans `style.css`.
4. **`sitemap.xml`** : ajout des 2 nouvelles URLs (priority 0.3, yearly).
5. **Correctif chemins d'images** : `content/accueil.json`, `deroulement.json`, `approche.json` avaient des chemins **absolus** `/images/...` (image d'accueil invisible en local, seule l'alt s'affichait) → convertis en relatifs `images/...` (fonctionne local ET Netlify).
6. **Restauration + nettoyage des images** : 3 images avaient disparu du worktree (nettoyage fait côté dossier `F:`) → restaurées par `git restore images/`, puis les 3 suppressions validées et commitées (2 n'étaient plus référencées, `serenite-bien-etre` non référencée nulle part).
7. **Image de l'onglet « Mon approche et parcours »** : l'image affichée est désormais `images/harmonie-holistique-corps-esprit-ame.webp` (choix de l'utilisateur, identique au fichier de `F:`) via `hero_image` dans `content/approche.json`. *(Supplanté au 09/12 par `la-source-mosaique.jpeg`, voir §12.1.)*
8. **Mentions légales au bon nom** : créateur/gestionnaire du site = **Frédéric Baranès** (éditeur §1, propriété intellectuelle, responsable RGPD, ©, H1 SEO, footers, intro CGU, §8/§9 CGU). Les prestations de thérapie restent attribuées à Pierrette Tréguier.
9. **Centrage de la rangée d'onglets** : `.binder-tabs { justify-content: center; }` (validé par l'utilisateur).
10. **Synchronisation du dossier principal `F:`** : `git pull` (fast-forward) → identique au repo.
11. **4 commits poussés sur `main`** : `51ce3e7`, `0690b7c`, `2729a1f` (+ base `c501f2c`). Déployés sur Netlify.

## 5. Décisions prises (à respecter)

- **Pas d'onglets « Conditions » / « Copyright »** dans le classeur : ces pages sont des pages HTML séparées, accessibles **uniquement via le pied de page** (et entre elles).
- Les pages légales sont **statiques** : pas de `script.js`/`content.js` (le script d'onglets masquerait le texte — bug déjà rencontré). Ne PAS y rajouter le système d'onglets.
- **Propriété intellectuelle et © du site = Frédéric Baranès.** Prestations de thérapie = Pierrette Tréguier (ne pas mélanger les deux rôles dans les textes).
- **Tribunal compétent : Montpellier (34)** (pas Béziers) — décision utilisateur.
- **Date de mise à jour des CGU/mentions : « novembre 2026 »** (pas de date précise) — décision utilisateur.
- **Orthographe : « Baranès »** avec accent (normalisée partout ; le saisie « BARANES » sans accent a été corrigée).
- **Téléphones** : mentions légales / RGPD → 06 41 67 55 34 (Frédéric) ; contact thérapeute / confidentialité des séances → 06 85 45 21 62 (Pierrette).
- **Chemins d'images dans `content/*.json` : relatifs `images/...`**, jamais absolus `/images/...` (sinon casse en local `file://`).

## 6. Problèmes rencontrés (et comment ils ont été résolus)

| Problème | Cause | Résolution |
|---|---|---|
| Worktree non à jour (fichiers fantômes, images manquantes) | Worktree opencode décalé du dépôt de base | `git reset --hard origin/main` |
| Les 1ères pages légales n'affichaient **ni texte ni bon rendu** | Elles incluaient le système d'onglets ; `script.js` réactive l'onglet « accueil » (inexistant sur ces pages) et le CSS masque les panneaux non actifs | Réécriture des pages **sans onglets** (cover + contenu + footer), scripts retirés |
| Image d'accueil « disparue » en local (seul l'alt visible) | `content/*.json` avec chemins absolus `/images/...` → sous `file://` le chemin pointe vers la racine du disque | Chemins relatifs `images/...` |
| 3 images supprimées du dossier `images/` pendant la session | Nettoyage fait côté `F:` (replicé dans le worktree) | `git restore images/` pour tester, puis suppressions commitées (non référencées) |
| Éditions manuelles de l'utilisateur (éditéur §1 de copyright.html) | Fait en direct dans le fichier | Pris en compte lors des commits ; orthographe normalisée ensuite |
| Sortie shell française illisible (console PowerShell) | Encodage | Redirection des listes vers fichiers temporaires `Out-File` puis lecture |
| **Vue « Statistiques » Umami disparue de l'admin (09/12)** | Un `git push --force` a écrasé les commits Umami de l'utilisateur, remplacés par une fausse collection Decap | Restauration du code depuis l'ancien commit `6242c02` (commit `85de139`) ; iframe noire ensuite identifiée comme un **bloqueur pub** |

## 7. Tests réalisés et résultats

- **HTML des 2 pages légales** : structure valide (DOCTYPE/balises), syntaxe OK (vérif. node).
- **JSON `content/*.json`** : validité vérifiée (node) + chemins confirmés relatifs.
- **Navigateur in-app (Chromium)** sur `index.html` :
  - Onglet « Mon approche » : image injectée par `content.js` depuis `approche.json`, `naturalWidth` > 0 ✅ (avant restauration : `ERR_FAILED` ❌, après : OK).
  - Toutes les images de la page chargent (logo, photo accueil, approche).
  - Onglets centrés visuellement validés par capture ✅.
- **Production (fetch des URLs Netlify)** :
  - `copyright.html` et `conditions-generales.html` : contenu conforme (Frédéric Baranès partout, footer, liens) ✅
  - `style.css` en ligne contient `justify-content: center` ✅
  - `images/pierrette-treguier-therapeute-castelnau-le-lez.webp` : serveur renvoie bien `image/webp` ✅
  - `content/accueil.json` en ligne : chemin relatif ✅
- **Résultat global : tout est vert, le site publié correspond à l'état final.**

## 8. État Git et branches

```
Worktree (cette session)  : HEAD détaché — arborescence propre
Dossier principal F:       : à réaligner (git pull) si modifié à la main
GitHub main = Netlify      : voir §12 (commits du 09/12)
```

Branches locales : `main` (checkout ailleurs que dans ce worktree — d'oici le **HEAD détaché** ici ; le push se fait avec `git push origin HEAD:main`) et `admin-modif-text` (ancienne, à vérifier si toujours utile, sinon supprimer).

> Note du 09/12 : l'historique complet a été déplacé par les commits de renommage/stats ;
> se fier à `git log --oneline` plutôt qu'aux hashes de cette section.

## 9. Travaux non commités

- **Aucun** dans le dépôt (worktree propre, `git status` vide au 09/12).
- Le présent fichier `REPRISE.md` **est suivi** dans le dépôt (committer pour le faire voyager).

## 10. Prochaines étapes (ordre logique)

1. **Google Search Console** (SEULE action restante côté indexation — à faire par l'utilisateur) : le code a été vérifié (voir §12.3) et **ne bloque rien** (`index, follow`, `Allow: /`, site public non protégé). Il ne reste donc **que** la soumission `sitemap.xml` (Sitemaps) + demande d'indexation de l'URL de base (Inspection d'URL).
2. **Branche `admin-modif-text`** : inspecter (`git log admin-modif-text`), fusionner si elle contient du travail utile, sinon supprimer (`git branch -D admin-modif-text`).
3. **Calendrier de prise de rendez-vous** : `index.html` porte un commentaire `<!-- Emplacement du calendrier de prise de rendez-vous en ligne (à intégrer ultérieurement) -->` dans le panneau Contact. C'est la grosse brique restante du site.
4. **CMS (Decap `admin/`)** : les pages légales sont statiques. Si l'utilisateur veut les éditer via l'interface CMS, il faudra les brancher (n'est pas fait). **Ne pas confondre avec la vue « Statistiques » Umami (lecture seule, gérée par `admin/index.html`, pas par le CMS).**
5. **À resituer au besoin** : rien d'autre n'est planifié dans ce projet à ce jour.

## 11. Reprendre le travail — consigne type pour l'agent ou l'utilisateur

```
Projet : La Source Mosaïque (ex Happy-Thérapie-Holistique) — site statique Netlify.
LIRE EN PREMIER : REPRISE.md à la racine du dépôt (prioriser §12).
Worktree opencode : C:\Users\Fred\.local\share\opencode\worktree\529a18\quick-meadow
Dossier principal (source de vérité utilisateur) : F:\Dev\Projets\En_cours\la-source-mosaique
Repo : https://github.com/Fredb34670/la-source-mosaique.git (main) — Netlify auto-déplie main
       sur https://la-source-mosaique.netlify.app

À la reprise, vérifier :
  git fetch origin && git log --oneline -5      (prendre l'historique ACTUEL, cf. §12)
  git status                                     (doit être propre)
Si le worktree a bougé/ré-initialisé : se resynchroniser depuis origin/main
APRÈS avoir récupéré les fichiers non commités s'il y en a.

Règles du projet (ne pas casser) :
  - Chemins d'images JSON : relatifs "images/..." uniquement.
  - Pages légales : statiques, sans script.js/content.js, sans onglets.
  - Site/copyright/PI = Frédéric Baranès ; thérapies = Pierrette Tréguier.
  - Après chaque modification publiée : commit + "git push origin HEAD:main",
    puis vérifier la prod en fetchant les URLs Netlify.
  - Garder F: et le worktree alignés (git pull / push des deux côtés).
  - ⚠️ NE JAMAIS faire de "git push --force" sur main sans avoir d'abord fait
    "git fetch origin" et vérifié que l'historique distant (souvent les commits du
    CMS "Update Page …") n'a pas avancé au-delà de la base locale. C'est ce
    force-push qui a fait disparaître la vue Umami au 09/12.
```

## 12. État au 09/12/2026 (renommage + stats + indexation)

### 12.1 Renommage « La Source Mosaïque »
- Le site a été renommé **« La Source Mosaïque »** (ex « Happy-Thérapie-Holistique »).
- Nouvel URL : **`https://la-source-mosaique.netlify.app`** (le dépôt GitHub garde le nom
  `la-source-mosaique` ; seul le domaine Netlify a changé).
- Remplacement global : `la-source-mosaique` (ancien nom) → `la-source-mosaique` dans les
  URLs, méta, titres, og/twitter, JSON-LD, `sitemap.xml`, `robots.txt`, `admin/config.yml`.
- Images : `la-source-mosaique-lotus-serenite.jpeg` (logo/OG) + `la-source-mosaique.jpeg`
  (onglet « Mon approche »). Les anciennes `la-source-mosaique-lotus-serenite.*` supprimées.

### 12.2 Statistiques Umami (admin)
- Tracker installé sur toutes les pages HTML + `admin/` :
  `<script defer src="https://cloud.umami.is/script.js" data-website-id="47e4724f-f7ce-4109-bf62-3f9b5a4ce6ae"></script>`
- Le **dashboard Umami s'affiche dans l'admin** : entrée « Statistiques » injectée dans
  le menu de gauche + iframe plein écran (code dans `admin/index.html`).
- Lien de partage embed : `https://cloud.umami.is/share/wf4VztaruqVsIaee`
  (en-têtes `frame-ancestors *` → l'iframe est autorisée, le navigateur ne bloque PAS le framing).
- **⚠️ Incident à retenir :** un `git push --force` a écrasé les commits Umami de
  l'utilisateur ; le code a été **restauré depuis l'ancien commit `6242c02`**
  (commit de restauration : `85de139`). Toujours préférer un push simple sans `--force`.
- **Si l'iframe apparaît NOIRE dans l'admin** : c'est un **bloqueur de publicité** qui
  empêche `cloud.umami.is` de se charger. Solution : désactiver l'adblock sur le site
  de l'admin (pas un bug du code).

### 12.3 Vérification SEO / indexation (FAITE le 09/12/2026 — le code ne bloque rien)
Vérifié **en local ET en production** (`https://la-source-mosaique.netlify.app`) :
- ✅ **Pas de `<meta name="robots" content="noindex">`** : les 3 pages
  (`index.html`, `copyright.html`, `conditions-generales.html`) ont bien
  `<meta name="robots" content="index, follow">`.
- ✅ **`robots.txt`** autorise le public :
  ```
  User-agent: *
  Allow: /
  Disallow: /admin/  (/membres/, /docs/, /DESIGN.md — internes uniquement)
  Sitemap: https://la-source-mosaique.netlify.app/sitemap.xml
  ```
  **Aucune** `Disallow: /` bloquant le site public.
- ✅ **Site public** : pas protégé par mot de passe, pas en déploiement brouillon
  (la page racine se charge normalement, sans challenge d'authentification).
- **Conclusion** : le code ne bloque pas l'indexation. Si Google n'indexe pas encore,
  la SEULE action restante est la **soumission Google Search Console** (§10.1) :
  soumettre `sitemap.xml` + demander l'indexation de l'URL de base.

## 13. État au 21/12/2026 (dédoublonnage HTML ↔ JSON + garde-fou de build)

### 13.1 Problème constaté
Le HTML statique de `index.html` (fallback de `content.js`) et les `content/*.json`
(source de vérité CMS Decap) étaient **dupliqués et divergés** :
- description SEO différente (`index.html` vs `meta.json`, typo « Castelnau le lez ») ;
- tarif jeune : 26 ans dans `tarifs.json` vs 30 ans dans `index.html` (panneau + JSON-LD) ;
- formulations de contact/déroulement obsolètes dans le HTML statique ;
- 5 JSON gonflés de saletés Word (blocs mso/XML, ~35 Ko par fichier) ;
- `hero_image` d'`approche.json` en chemin absolu `/images/...` (violation §5, cassait le local).

### 13.2 Corrections (commités ce 21/12)
- `content/*.json` : blocs Word/mso supprimés (texte visible préservé, contrôle automatique),
  tarif jeune aligné sur **30 ans**, description SEO = version officielle d'`index.html`,
  `hero_image` d'approche rendue relative, champ orphelin `hero_image` retiré de deroulement.json.
- Édition CMS du 21/12 (nouveau texte `details` de l'accueil, re-collé avec blocs mso)
  intégrée par **merge fast-forward**, puis nettoyée de la même façon.
- `index.html` : les 7 panneaux + métas resynchronisés = **miroir exact** des JSON
  (classes `decorate()` pré-appliquées : `titre-violet` ×3 sur les h4, `approche-invitation` ;
  image d'approche avec classe `zoomable-image` + attributs ARIA, identiques au rendu JS).
- `admin/config.yml` : 8 champs `html` avec indice « Évitez le collage direct depuis Word ».

### 13.3 Garde-fou de build (ne plus retoucher le HTML à chaque édition CMS)
`netlify.toml` exécute à chaque build :
```
node tools/sync-panels.js && node tools/verify-parity.js
```
- **sync-panels.js** : auto-répare le miroir HTML si le CMS a dérivé (idempotent —
  aucune écriture si déjà en parité ; tolérant CRLF/LF ; ABORT explicite si la structure
  du HTML change de forme).
- **verify-parity.js** : 27 contrôles (parité texte/titres par section, images, métas vs
  `meta.json`, données clés 30 ans/téléphone, classes miroir, anti-régression Word/mso).
- Le build n'échoue que si le contenu est **structurellement cassé** (auquel cas le
  dernier déploiement reste en ligne). En local, après une édition CMS :
  `node tools/sync-panels.js` puis `node tools/verify-parity.js`.

### 13.4 Points restants connus
- `activites.json` : texte tronqué « prévu pour le mome » (il manque « nt ») — contenu CMS,
  à corriger dans l'admin si souhaité (le miroir HTML reproduit ce qu'il y a dans le JSON).
- `script.js` : `TAB_META` = 3ᵉ copie des titres/descriptions (par onglet) — hors périmètre
  du dédoublonnage HTML↔JSON ; à cadrer séparément si besoin.
- Règle §11 inchangée : **jamais de `git push --force`** (incident Umami 09/12) ;
  toujours `git fetch` + vérif de l'historique CMS avant push.

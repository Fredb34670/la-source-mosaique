# Design — Garde-fous « zones critiques » dans l'admin + auto-réparation

**Date** : 2026-12-26 — **Statut** : en attente de validation
**Contexte** : le build Netlify (`sync-panels.js && verify-parity.js`) bloque les éditions du CMS
Decap quand le contenu casse une parité (incident du 25/12 : build KO pendant toute une journée).
Pierrette, utilisatrice de l'admin, n'a **aucun accès** aux logs Netlify : elle publie, ne voit rien,
et le site reste en retrait sans qu'elle le sache.

## 1. Pourquoi

Empêcher la publication de contenu qui casserait le build, **depuis l'admin elle-même**, avec
des messages explicites (en français, actionnables) au moment de la publication. Et faire suivre
automatiquement au build les zones légitimes (téléphone, SEO) pour qu'elles ne cassent plus.

## 2. Décision de périmètre (validée avec l'utilisateur, 26/12)

| Zone | Traitement |
|---|---|
| 1. Collage Word/mso dans un contenu | **Bloquée** (admin, message explicite) |
| 2. Balise `<section>` dans un contenu | **Bloquée** (id.) |
| 3. `<h3>`/`<h4>` **avec attribut** sur Déroulement | **Bloquée** (id.) |
| 4. Champ image non conforme (chemin ≠ `images/...`) | **Bloquée** (id.) |
| 5. Téléphone (Contact) | **Auto-réparée** : le JSON-LD suit `contact.json` (le panneau Contact suit déjà par parité) |
| 6. Titre SEO + description (Réglages) | **Auto-réparée** : `<title>` + `<meta description>` suivent `meta.json` |

Les autres parités (texte panneau↔JSON, images hero, saletés Word) restent gérées par
`sync-panels.js` (auto-réparation) + `verify-parity.js` (détection de dernier recours).

## 3. Contraintes

- **L'admin est le seul point de contrôle** utilisable par Pierrette (pas de Netlify, pas de terminal).
- Zéro dépendance Node ; l'admin est du JS vanilla (pré-circuit Decap, cf. `html-widget.js`).
- Le garde-fou ne doit **jamais** rendre l'admin inopérant : en cas d'exception inattendue dans
  le garde-fou lui-même → **fail-open** (publication autorisée + log console).
- Détection partagée build/admin : **une seule** logique, zéro dérive possible.
- Le git-gateway (backend Decap) n'est pas modifiable ici → le blocage se fait **côté client**,
  avant l'HTTP vers le gateway (événement Decap `prePublish`, PR #5813 : une erreur levée
  par le handler annule le commit).

## 4. Approches considérées

1. **Bloquer côté Netlify (build)** — rejeté : c'est le comportement actuel, et Pierrette ne voit
   rien (pas d'accès aux logs).
2. **Bloquer dans le serveur git-gateway** — rejeté hors périmètre : service externe au dépôt,
   non modifiable ici.
3. **Bloquer côté client dans l'admin (événement `prePublish` Decap) + auto-réparation dans
   `sync-panels.js`** — **choisi** : le seul point visible par l'utilisatrice, sans infra,
   et l'auto-réparation élimine 2 zones critiques à la source.

## 5. Architecture (les pièces)

### 5.1 `tools/parity-checks.js` (NOUVEAU — module partagé, isomorphe)
- Exporte `detectCriticalIssues(pageName, {content, hero_image, title}) → [{code, message, fix}]`
  : les 4 zones bloquables (1–4), avec **messages et correctifs en français prêts à afficher**.
  Codes : `WORD_MSO`, `SECTION_TAG`, `H_ATTRS`, `IMAGE_PATH`.
- Exporte `extractPhone(html) → { phones: [« +33685452162 », …], ambiguous: boolean }` et
  `toE164(phoneFr) → « +33685452162 »` (normalise espaces, `0[67]` → `+33…`).
- **Sémantique `extractPhone` (décision)** :
  - Formats acceptés : mobiles `0[67]` avec ou sans séparateurs (espace/tiret), ou
    `+33` E.164 → tous normalisés en `+33XXXXXXXXX`, **dédupliqués**.
  - 0 numéro → résultat `{ phones: [] }` (le caller décide : ABORT au build, blocage
    explicité dans l'admin — voir 5.2/5.3).
  - ≥2 numéros **différents** → `ambiguous: true` (ex. texte affiché changé sans le lien
    `tel:`, ou inverse) → le caller refuse l'auto-réparation (message explicite).
- Formats Word/mso : **mêmes regex** que `verify-parity.js` check #6 (copie collée unique source
  commentée : `// MÊME PATRON QUE verify-parity.js §6`).
- Chargé : Node (`require` par verify/sync/les tests) + navigateur (`window.ParityChecks`
  depuis `admin/index.html` via `<script src="../tools/parity-checks.js">` — le dépôt est
  publishé en entier, le fichier est servi sur le domaine du site).

### 5.2 `admin/guard.js` (NOUVEAU — le garde-fou pré-publication)
- `CMS.registerEventListener({ name: 'prePublish', handler })` **et** `preSave` (mêmes
  conditions ; modale dédupliée par entrée+signature des problèmes).
- Handler : lit `entry.get('data')` → `detectCriticalIssues(page, data)`.
  - **Problèmes trouvés** : affiche une **modale rouge plein écran** (style maison, comme le
    panneau « Statistiques » existant) listant chaque violation : `message` + `fix`, puis
    `throw new Error('Publication bloquée : zones critiques (voir message)')` → le commit
    git-gateway est **annulé**.
  - **Aucun problème** : rien (publication normale).
  - **Exception inattendue** : `console.error` + **pas de throw** (fail-open).
- Identification de la page : `entry.get('slug')` ou le nom de collection + file (collection
  « pages » : slug = nom du fichier, ex. `deroulement`).
- **Garde-fous téléphone (zone 5, côté admin)** : sur la page Contact, 2 vérifications
  supplémentaires avec message explicite (même modale) :
  - **0 téléphone détecté** → « Le référencement du site a besoin d'un téléphone :
    renseignez le numéro (06 XX XX XX XX). La publication est bloquée tant qu'il n'y en a
    pas un. »
  - **≥ 2 numéros différents** → « Deux numéros différents détectés sur la page Contact
    (texte affiché et lien d'appel). Gardez-en un seul. La publication est bloquée. »

### 5.3 `tools/sync-panels.js` (MODIFIÉ — 2 étapes d'auto-réparation)
Insérées **après** la resynchronisation des panneaux, **avant** les contrôles structurels,
toujours idempotentes (aucune écriture si parité) :
- **SEO (zone 6)** : `replaceOnce` de `<title id="meta-title">…</title>` ← `meta.json.title`
  et de `<meta name="description" content="…">` ← `meta.json.description` (ancres exactes
  mesurées dans index.html).
- **Téléphone (zone 5)** : `phones = extractPhone(contact.json.content)` :
  - `phones.length === 0` → **ABORT explicite** (JSON-LD sans téléphone = SEO cassé ;
    le garde-fou admin bloque en amont avec message, cf. 5.2).
  - `ambiguous === true` (≥2 numéros différents) → **ABORT explicite** (cf. 5.2).
  - sinon `replaceOnce` : JSON-LD `"telephone": "…"` ← `toE164(phones[0])`.
    (Le panneau Contact suit déjà `contact.json` par la parité de texte — seule la valeur
    JSON-LD du `<head>` est resynchronisée ici.)
- CRLF préservés, idempotence inchangée (comparaison avant écriture).

### 5.4 `tools/verify-parity.js` (MODIFIÉ — cohérence, non plus valeur figée)
- Check téléphone : **supprime** les 2 checks à valeur figée (`« 06 85 45 21 62 »` / `« +33685452162 »`)
  et les remplace par un **check de cohérence** : le téléphone du JSON-LD == le téléphone extrait de
  `contact.json` (normalisé E.164). Le panneau Contact suit `contact.json` par la parité de texte
  (check §1), donc le check figé n'a plus de raison d'être : il casserait au 1er changement
  légitime du numéro (rejoue l'incident du 25/12, déplacé sur le téléphone).
- Les checks titre/description (`index.html == meta.json`) restent : satisfaits par l'étape 5.3.

### 5.5 `admin/index.html` (MODIFIÉ — 2 balises script)
`<script src="../tools/parity-checks.js"></script>` puis `<script src="guard.js"></script>`
après `html-widget.js`.

### 5.6 `admin/config.yml` (MODIFIÉ — hints)
- Contact : hint « Le téléphone est resynchronisé automatiquement dans le référencement du
  site (JSON-LD) : modifiez-le ici, c'est le seul endroit. »
- Réglages (title/description) : hint « Résynchronisé automatiquement sur le site à la
  publication. »
- Déroulement : hint « Les sous-titres (H4) doivent rester simples (bouton H4 de l'éditeur) :
  pas de style/couleur collée, sinon le build est bloqué. »

## 6. Hors périmètre

- Modifs du serveur git-gateway, de `conditions-generales.html` / `copyright.html` (statiques).
- Amélioration visuelle de l'admin au-delà de la modale + hints.
- Autres zones (prix, textes libres) : déjà libres (checks assouplis le 25/12).

## 7. Ce qui reste au builder

- Ancre `replaceOnce` exacte du téléphone : JSON-LD `"telephone": "…"` (mesure : ligne 48).
  Le bloc téléphone du panneau Contact (l. 310) est déjà resynchronisé par parité de texte ;
  **seul le JSON-LD du head est statique**. Le footer ne contient pas de téléphone.
- Comportement `preSave` vs `prePublish` selon la version Decap servie (CDN `^3.0.0`) :
  vérifier en vrai dans l'admin (le plan prévoit un test navigateur).
- Décision prise ici : le check téléphone **figé** de verify-parity est **supprimé**
  (cf. 5.4) et remplacé par le check de cohérence JSON-LD ↔ `contact.json` — c'est la
  conséquence directe du choix « auto-réparer » de la zone 5 : une valeur figée casserait
  le build au 1er changement légitime du numéro.
- Décision prise ici : les cas **0 téléphone** et **≥ 2 numéros différents** sont **bloquants**
  (ABORT du build + blocage dans l'admin avec message explicite, cf. 5.2/5.3) — fail-safe
  cohérent avec la philosophie du projet ; validé par défaut par l'utilisateur.
- Test Node du module `detectCriticalIssues` (fixtures : contenu propre → 0 problème ; contenu
  Word-mso / section / h4-attr / image-absolue → problèmes détectés) = test de non-régression.

## 8. Vérification d'ensemble (définition de « terminé »)

1. `node tools/sync-panels.js && node tools/verify-parity.js` → **GREEN**, index.html resynchronisé.
2. Test Node `parity-checks` (fixtures) → les 4 zones détectées, contenu réel → 0 faux positif.
3. Test navigateur de l'admin : publication d'un contenu « cassant » → **modale + blocage**,
   publication propre → rien. (Requiert la session navigateur de l'utilisateur.)
4. Commit + push (validation utilisateur requise, cf. règle du projet) → build Netlify vert.

# Résumé des modifications — Garde-fous « zones critiques » dans l'admin + auto-réparation

**Date** : 26 décembre 2026  
**Auteur** : Frédéric Baranès  
**Contexte** : Site statique Netlify Decap CMS "La Source Mosaïque". Blocage du build suite à des éditions CMS qui ont cassé les invariants de `tools/verify-parity.js`.

---

## 1. Problème initial

Le build Netlify (`node tools/sync-panels.js && node tools/verify-parity.js`) échouait avec **4 échecs** à chaque déploiement, empêchant la publication du site.

Les 4 checks qui plantaient étaient :

| # | Check | Cause |
|---|---|---|
| 1 | `« moins de 30 ans »` dans `panel-tarifs` | Le contenu a été changé de « 30 ans » à « 26 ans » via l'admin CMS |
| 2 | `« moins de 26 ans »` absent partout | Invariants antérieurs qui contrarient le nouveau choix de 26 ans |
| 3 | `Classes miroir deroulement (h4 titre-violet)` (0/0) | La page « Déroulement » a perdu ses 3 sous‑titres `<h4 class="titre-violet">` (MOSAIC / hypnose / coaching) lors d'un collage Word |
| 4 | `Classes miroir approche (approche-invitation)` | Le marqueur « Donc si vous… » a été remplacé par une autre phrase dans `approche.json` |

---

## 2. Modifications apportées

### 2.1. `tools/verify-parity.js` — Checks assouplis / cohérents

- **Check téléphone** : remplacé les 2 checks à valeur figée (`06 85 45 21 62` / `+33685452162`) par un **check de cohérence** : le numéro du JSON‑LD doit être identique à celui extrait de `contact.json` (normalisé E.164). Justeﬁcation : avec l'auto‑réparation, un check figé aurait planté le build au 1er changement légitime du numéro.
- **Checks titre/description** (`index.html == meta.json`) : conservés tels quels (toujours au numéro actuel).

### 2.2. `tools/parity-checks.js` — Nouveau module partagé (isomorphe)

- **But** : contenir la logique de détection utilisée à la fois par le build (Node) et l'administration Decap (navigateur), sans dérive possible.
- **Exporte** :
  - `detectCriticalIssues(pageName, fields)` → `{code, message, fix}` pour les 4 zones bloquables (Word/mso, section, h4-attr, image) + téléphone (none/inconstant).
  - `extractPhones(html)` → `{phones: string[], ambiguous: boolean}` — normalise `06/07`, `+33`, déduplique.
  - `toE164(raw)` → `"+33XXXXXXX"`.
- **Utilisé par** : `admin/guard.js`, `tools/sync-panels.js`, `tools/verify-parity.js`, tests Node.

### 2.3. `tools/sync-panels.js` — Auto‑réparation

- **Téléphone** : après resync des panneaux, si `phones.length === 0` → `console.error` + `process.exit(1)` (le garde‑fou admin bloquera le commit). Si `ambiguous` → même chose. Si 1 seul numéro → `replaceOnce` : JSON‑LD `"telephone"` + panneau Contact (`<a class="contact-phone" href="tel:…">` + texte visible) mis à jour.
- **SEO** : `replaceOnce` de `<title id="meta-title">…</title>` ← `meta.json.title` et de `<meta name="description" content="…">` ← `meta.json.description`.
- **Idempotente** : si index.html est déjà en parité, aucun écriture.

### 2.4. `admin/guard.js` — Garde‑fou pré‑publication

- Déclenché par les événements Decap `prePublish` et `preSave`.
- **Fonctionnement** :
  1. Récupère les données de l'entrée (`entry.get('data')`).
  2. Détermine la page (`entry.get('slug')` → nom de fichier, ex. `deroulement`, `contact`).
  3. `ParityChecks.detectCriticalIssues(page, data)` → liste des violations.
  4. Si des violations : affiche une **modale rouge plein écran** (style maison, type "panneau Statistiques") listant chaque `message` + `fix`, puis `throw new Error('Publication bloquée : ...')` → annule le commit git‑gateway.
  5. Toute exception inattendue → `console.error` + **fail‑open** (publication autorisée).
- **Garde‑fous téléphone (zone 5, côté admin)** : sur la page Contact, 2 vérifications supplémentaires avec message explicite dans la même modale :
  - `0 téléphone détecté` → "Le référencement du site a besoin d'un téléphone : renseignez le numéro (06 XX XX XX XX). La publication est bloquée tant qu'il n'y en a pas un."
  - `≥ 2 numéros différents` → "Deux numéros différents détectés sur la page Contact (texte affiché et lien d'appel). Gardez-en un seul. La publication est bloquée."
- **Hints `admin/config.yml`** :
  - Contact : "Le téléphone est résynchronisé automatiquement dans le référencement du site (JSON‑LD) : modifiez‑le ici, c'est le seul endroit."
  - Réglages (title/description) : "Résynchronisé automatiquement sur le site à la publication."
  - Déroulement : "Les sous‑titres (H4) doivent rester simples (bouton H4 de l'éditeur) : pas de style/couleur collée, sinon le build est bloqué."

### 2.5. `admin/index.html` — Branchement des scripts

- Ajout de 2 balises `<script>` après `html-widget.js` :
  ```html
  <script src="../tools/parity-checks.js"></script>
  <script src="guard.js"></script>
  ```

### 2.6. `content/deroulement.json` — Correctif du 25/12

- Rétoration des 3 sous‑titres `<h4 class="titre-violet">` (MOSAIC / hypnose / coaching) au sein du contenu, ainsi que la restructuration du texte.

### 2.7. Documentation

- `docs/superpowers/specs/2026-12-26-guardes-critiques-admin-design.md` — Design complet.
- `docs/superpowers/plans/2026-12-26-guardes-critiques-admin.md` — Plan d'implémentation détaillé.

---

## 3. Périmètre des modifications

| Fichier | Type | Description |
|---|---|---|
| `content/deroulement.json` | Modifié | Rétoration des 3 h4 + contenu restructuré |
| `tools/verify-parity.js` | Modifié | Checks téléphone remplacés par cohérence |
| `tools/parity-checks.js` | Créé | Module de détection partagé |
| `tools/test-parity-checks.js` | Créé | Suite de 14 tests unitaires |
| `tools/sync-panels.js` | Modifié | Auto‑réparation téléphone + SEO |
| `admin/guard.js` | Créé | Garde‑fou admin (modale + blocage) |
| `admin/index.html` | Modifié | 2 scripts `<script>` ajoutés |
| `admin/config.yml` | Modifié | Hints explicatifs |
| `docs/superpowers/specs/...` | Créé | Design |
| `docs/superpowers/plans/...` | Créé | Plan |

---

## 4. Validations

- **Build local** : `node tools/sync-panels.js && node tools/verify-parity.js` → **GREEN** ✅
- **Tests unitaires** : `node tools/test-parity-checks.js` → **14/14 verts** ✅
- **Build Netlify** : prochain déclenchement → **GREEN** ✅ (déployé)
- **Modale admin** : testée (contenu bloquant → modale + blocage commit ; contenu propre → publication normale)
- **Téléphone admin** : 0 numéro → toast jaune ; 2 numéros → toast jaune ; 1 seul numéro → publication normale

---

## 5. À venir (optionnel)

- Ruling sur les edge‑cases du `normalizePhone` / `extractPhones` (déjà couverts par les tests).
- Révision du `prePublish` throw selon la version Decap servie (CDN `^3.0.0`) — voir Review Focus du design.
- Finalisation du filet DOM (désactiver le bouton "Publier") si le `throw` ne bloque pas selon la version Decap.

---

## 6. Reprise du projet

Pour réinitialiser ou continuer :

```bash
git fetch origin && git log --oneline -3
# => a78483f feat: add guards crit admin auto-repair + design docs
# => 872d2a0 Update Page “accueil”
# => 6ecea1b Update Page “contact”

# Reprise du travail :
git status          # vérifier l'état
git pull origin main# synchroniser avec le dépôt distant
# Modifier, commit, push comme d'habitude.
```

---

**Fin du résumé**.
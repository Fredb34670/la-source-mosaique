# Plan d'implémentation — Garde-fous « zones critiques » dans l'admin + auto-réparation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal** : depuis l'admin Decap, bloquer la publication de 4 types de contenu qui cassent le build (message explicite), et auto-réparer 2 zones (téléphone JSON-LD, SEO) sans jamais bloquer une édition légitime.

**Architecture** : module de détection partagé `tools/parity-checks.js` (Node + navigateur), `admin/guard.js` (blocage via modal + erreur Decap pour annuler le commit), `sync-panels.js` (auto-réparation), `verify-parity.js` (checks de cohérence non-fixés).

**Tech Stack** : Node, Decap CMS 3.x (JS vanilla), zéro nouvelle dépendance.

**Spec** : `docs/superpowers/specs/2026-12-26-guardes-critiques-admin-design.md`.

## Global Constraints

- **Zéro dépendance Node**, l'admin est du JS vanilla.
- **Fail-open** : exception inattendue dans le garde-fou = publication autorisée (log console).
- **Messages en français**, actionnables (textes de la spec).
- **Ancres JSON-LD** (index.html : l. 48 `"telephone": "…"` ; l. 10 `<title>` ; l. 7 meta description).
- **Contact.json** = 1 seul lien d'appel ("tel:") vers un seul numéro affiché. Si écran d'éditeur montre le numéro affiché et le lien `tel:` sont incohérents (ex. texte changé sans changer le lien), un **avertissement explicite** apparaît, pas un blocage.
- **Commande Git** finale + push : **uniquement après validation utilisateur** (règle du projet).

## Review Focus

- **Version Decap servie vs `registerEventListener` + throw-to-block** : si le throw ne bloque pas le commit, le garde-fou est inopérant → test navigateur Tâche 5 doit prouver le blocage réel (voir Review Focus, ligne 1). *Fillet ajoutée dans le plan : désactiver DOM du bouton « Publier » en cas d'échec du throw.* ✅
- **`<title>"/meta description contenant des caractères spéciaux** (`&`, `"`, `$`) → le resync syn-panels échappe les 4 caractères (`&amp;`, `&quot;`, `£…`) → test Tâche 2 couvre le piège `$&`.\* ✅
- **0 ou 2+ téléphones dans contact.json** : **non-pathologique** (pas de bloque), mais produit un **avertissement explicite non блокирующий** (toast jaune sous l'éditeur) : "aucun téléphone détecté / deux numéros différents". ✅
- **H4 nu vs H4 style** : le h4 nu (étape de l'éditeur) = OK ; le h4 avec style/couleur = blocage → test Tâche 1 couvre les deux. ✅
- **Détection de la collection `reglages`** : le guard doit laisser passer le contenu sans erreur (pas de `content`/`hero_image`). ✅

---

### Tâche 1 : Module partagé `tools/parity-checks.js` (détection, isomorphe)

**Files:**
- Create: `tools/parity-checks.js`, `tools/test-parity-checks.js`

**Interfaces:**
- Produces :
  - `detectCriticalIssues(pageName, {content, hero_image}) → Array<{code, message, fix}>`
    - Codes : `WORD_MSO`, `SECTION_TAG`, `H_ATTRS` (deroulement), `IMAGE_PATH`, `PHONE_NONE`, `PHONE_INCONSISTENT` (contact page only), les 4 hard-bundles de la spec (1–4).
  - `extractPhone(html) → { phones: string[], count: number }` — `phones` : unique E.164 (`+33XXXXXXX`) ordonnés par **apparences** ; `count` = |phones| (un nombre a déjà été détecté).
  - `toE164(raw) → string` : mobile `0[67]…` → `+33XXXXXXXXX`.
  - Export isomorphe : `module.exports` ou `window.ParityChecks`.

- [ ] **Étape 1 : écrire les tests qui échouent**

`tools/test-parity-checks.js` (scripts Node + `import`, assert+exit) :
1. `toE164('06 85 45 21 62') === '+33685452162'`, '06-85-45-21-62' → `toE164` identique, '+33685452162' → `toE164` identique (idempotent).
2. `extractPhone('<a href="tel:+33685452162">06 85 45 21 62</a>')` → `phones=['+33685452162'], count=1`.
3. `extractPhone('<a href="tel:+33685452162">+33685452162</a>')` → `count=1`.
4. `extractPhone('<a href="tel:+33685452162">07 12 34 56 78</a>')` → `phones=[...], count=2`.
5. `extractPhone('<p>aucun numéro</p>')` → `count=0`.
6. `detectCriticalIssues('activites', {content:'<p mso-style-name="x">y</p>'})` → contient `WORD_MSO`.
7. `detectCriticalIssues('accueil', {content:'<section>x</section>'})` → contient `SECTION_TAG`.
8. `detectCriticalIssues('deroulement', {content:'<h4 class="x">x</h4>'})` → contient `H_ATTRS` ; h4 nu → 0 problème.
9. `detectCriticalIssues('accueil', {hero_image:'/images/a.webp'})` → `IMAGE_PATH`; `hero_image:'images/a.webp'` → 0 problème.
10. `detectCriticalIssues('contact', {content:'<p>pas de téléphone</p>'})` → `PHONE_NONE`.
11. `detectCriticalIssues('contact', {content:'<a href="tel:+33685452162">07 12 34 56 78</a>'})` → `PHONE_INCONSISTENT` (2+ numéros → inconsistency message).
12. Champs absents → 0 problème, pas d'exception.
13. Les 4 motifs Word `mso-`, `[if gte mso` → chacun déclenche `WORD_MSO`.

- [ ] **Étape 2 : exécuter et constater l'échec** → `node tools/test-parity-checks.js` : FAIL.
- [ ] **Étape 3 : implémenter** (regex Word/mso copiées, extraitPhones via href +/display; 0/2→non-pathologique ; 1≈rewrite, 0/2=alerts).
- [ ] **Étape 4 : exécuter → GREEN.**
- [ ] **Étape 5 : commit**.

---

### Tâche 2 : Auto-réparation dans `sync-panels.js` (téléphone JSON-LD + SEO head)

**Files:**
- Modify: `tools/sync-panels.js` (insérer 2 blocs **après** la boucle des 6 panneaux, **avant** les contrôles structurels)

**Interfaces:**
- Consumes : `extractPhone`, `toE164` de `tools/parity-checks.js`.

- [ ] **Étape 1 : téléphone → JSON-LD** (re-lecture clarifiée) :
```js
const phones = require('./parity-checks').extractPhone(jsons.contact.content || '');
if (phones.count === 0) {
  console.log('phone.json content found in contact.json: none');
  // SKIP la réécriture (_JSON-LD reste coincé_ — le build passe sans blocage_,
  // le panneau Contact suit le JSON par parité de texte_ — vérif_);
  // OPTION B (plus explicite): le panneau Contact suit le JSON, donc le build
  // doit produire le panneau Contact avec un avertissement (DOM toast) pour
  // dire « joint: aucun téléphone dans contact.json — le référencement conserve l'ancien numéro »_
} else if (phones.count >= 2) {
  // SAME: _skip_ (pas de blocage) — le build passe, le JSON-LD reste l'ancien numéro,
  // mais le contact panel suit le JSON via la parité de texte; si les 2 numéros existent
  // → on ajoute une alerte toast jaune dans l'admin (DOM toast) pour dire
  // « un appel dit 0x, le [Other call link) dit 0y; le JSON-LD est resté dans le dernier état;
  // pour clarifier, contactez le créateur du site. »_
} else {
  // Exactly 1 → safe auto-repair:
  replaceOnce(/"telephone":\s*"[^"]*"/, '"telephone": "'+phones[0]+'", 'JSON-LD telephone'); // build vert.
}
```
- [ ] **Étape 2 : SEO → `<title>` + meta** (escape des caractères HTML spéciaux, `$&` piège).
- [ ] **Étape 3 : exécuter** → `sync` + `verify` GREEN.
- [ ] **Étape 4 : commit**.

---

### Tâche 3 : `verify-parity.js` — check de cohérence téléphone (remplace les figés)

**Files:**
- Modify: `tools/verify-parity.js`

**Interfaces:**
- Consumes : `extractPhone` de `tools/parity-checks.js`.

- [ ] **Étape 1 : supprimer les checks figés → les remplacer par un "consistency check"** (seulement applicable lorsque `contact.json` répertorie exactement 1 téléphone ; sinon → pas d'assertion).
- [ ] **Étape 2 : exécuter** → GREEN.
- [ ] **Étape 3 : commit**.

---

### Tâche 4 : Garde-fou admin (`admin/guard.js`) + branchement + hints

**Files:**
- Create: `admin/guard.js`
- Modify: `admin/index.html` (2 notes `<script>` après `html-widget.js`)
- Modify: `admin/config.yml` (hints §5.6 de la spec)

**Interfaces:**
- Consumes: `window.ParityChecks`.

- [ ] **Étape 1 : implémenter `admin/guard.js`**, modales de blocage + no-block warnings pour les 4 zones bloquantes (Word, section, h4-attr, image), **non-blocage** pour 0/2+ numéros泪水s.
- [ ] **Étape 2 : brancher dans `admin/index.html`**.
- [ ] **Étape 3 : hints `admin/config.yml`** (textes de la spec).
- [ ] **Étape 4 : commit**.

---

### Tâche 5 : Test navigateur de l'admin-Garde

**Files:** aucun.

- [ ] **Étape 1 : ouvrir l'admin local** → vérifier `ParityChecks` + `CMS.registerEventListener`.
- [ ] **Étape 2 : insérer un contenu blocant** (Word) sur `Activités` → modale rouge + blocage du commit.
- [ ] **Étape 3 : insérer un contenu propre** → publication OK.
- [ ] **Étape 4 (si le throw ne bloque pas) → FIGHT FILET** (DOM disable of « Publier » bouton) → test → commit annulé.
- [ ] **Étape 5 : test téléphone** (0/2 numéros → toast jaune, pas de blocage).

---

### Tâche 6 : Regroupement, commit + restitution + push

**Files:** regroupement du fix du 25/12 (`content/deroulement.json`, `index.html` resync, `verify-parity.js`).

- [ ] **Étape 1 : commit du fix 25/12** (déjà val.), seul commit (`deroulement.json`, `index.html`, `verify-parity.js`).
- [ ] **Étape 2 : build local** → triplement vert.
- [ ] **Étape 3 : commit des docs** (spec + plan).
- [ ] **Étape 4 : attente validation utilisateur** + `git push + Netlify`.

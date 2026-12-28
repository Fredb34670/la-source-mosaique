// tools/sync-panels.js — Resynchronisation du fallback statique (index.html) depuis les JSON (content/)
//
// RÔLE : le HTML des 7 panneaux de index.html est un MIROIR des fichiers content/*.json
// (la source de vérité du CMS Decap). Quand le CMS modifie un JSON, ce script ramène
// le miroir HTML à l'état exact de ce que content.js produit à l'exécution :
//   - h2 = title du JSON (les attributs du h2 statique sont conservés)
//   - corps = content du JSON (accueil : hero_intro + details ; approche : + div image)
//   - classes que decorate() ajouterait (titre-violet, approche-invitation, bonne-nouvelle, tarif-avertissement)
//
// COMPORTLEMENT :
//   - Déterministe et idempotent : si index.html est déjà en parité, AUCUNE écriture.
//   - En dérive (édition CMS du JSON sans resync du HTML) : réécrit index.html (auto-réparation).
//   - Structure inattendue (balises manquantes, h3/h4 avec attributs, marqueurs dupliqués) :
//     ABORT avec message explicite → le build échoue, le dernier déploiement reste en ligne.
//
// EXÉCUTION :
//   - Build Netlify (voir netlify.toml), puis verify-parity.js.
//   - En local après une édition CMS :  node tools/sync-panels.js
//
// Zéro dépendance (Node uniquement). Chemins relatifs à __dirname → fonctionne en local
// (Windows, CRLF) comme dans le build Netlify (Linux, LF) : la fin de ligne dominante du
// fichier est détectée et préservée.
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const cleanHtml = require('./html-cleaner');

let idx = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

// --- Détection de la fin de ligne dominante (CRLF / LF) ---
const crlfCount = (idx.match(/\r\n/g) || []).length;
const loneLfCount = (idx.match(/\n/g) || []).length - crlfCount;
const eol = crlfCount >= loneLfCount ? '\r\n' : '\n';
const hadTrailingNL = idx.endsWith(eol);
idx = idx.replace(/\r\n/g, '\n'); // travail en LF

const jsons = {};
for (const s of ['accueil', 'pourqui', 'deroulement', 'approche', 'tarifs', 'activites', 'contact']) {
  const p = path.join(ROOT, 'content', s + '.json');
  try {
    const data = JSON.parse(fs.readFileSync(p, 'utf8'));
    // Nettoie automatiquement les champs HTML des scories Word au vol
    if (data.hero_intro) data.hero_intro = cleanHtml(data.hero_intro);
    if (data.details) data.details = cleanHtml(data.details);
    if (data.content) data.content = cleanHtml(data.content);
    jsons[s] = data;
  } catch (e) {
    console.error('ABORT: ' + p + ' invalide — ' + e.message);
    process.exit(1);
  }
}
// Sécurité : aucun contenu JSON ne peut contenir de balise section (briseraient le regex)
for (const s of Object.keys(jsons)) {
  const body = JSON.stringify(jsons[s]);
  if (body.indexOf('</section') !== -1 || body.indexOf('<section') !== -1) {
    console.error('ABORT: ' + s + '.json contient une balise <section> — forme inattendue.');
    process.exit(1);
  }
}

function imgSrc(v) {
  if (!v) return '';
  if (/^(https?:)?\/\//.test(v) || v.charAt(0) === '/') return v;
  if (v.indexOf('images/') === 0) return v;
  return 'images/' + v;
}

function replaceOnce(re, rep, label) {
  const matches = idx.match(new RegExp(re.source, 'g')) || [];
  if (matches.length !== 1) {
    console.error('ABORT: ancre « ' + label + '» trouvée ' + matches.length + ' fois dans index.html (attendu 1). Structure modifiée ? Voir l’en-tête de ce script.');
    process.exit(1);
  }
  idx = idx.replace(re, rep);
}

// --- 1) Accueil : 3 remplacements ciblés (réplique de renderAccueil de content.js) ---
replaceOnce(
  /(<div class="accueil-photo">[\s\S]*?<img[^>]*\ssrc=")[^"]*(")/,
  (m, a, b) => a + imgSrc(jsons.accueil.hero_image) + b,
  'img accueil-photo'
);
replaceOnce(
  /<div class="accueil-text">[\s\S]*?<\/div>/,
  '<div class="accueil-text">\n            <h2>' + jsons.accueil.title + '</h2>\n            ' + jsons.accueil.hero_intro + '\n          </div>',
  'div accueil-text'
);
replaceOnce(
  /<div class="accueil-details">[\s\S]*?<\/div>/,
  '<div class="accueil-details">\n          ' + jsons.accueil.details + '\n        </div>',
  'div accueil-details'
);

// --- 2) Les 6 autres panneaux : remplacement de la zone h2 → </section> ---
function mirrorDecorate(section, html) {
  let out = html;
  if (section === 'deroulement') {
    const n4 = (out.match(/<h4\b/g) || []).length, n4bare = (out.match(/<h4>/g) || []).length;
    const n3 = (out.match(/<h3\b/g) || []).length, n3bare = (out.match(/<h3>/g) || []).length;
    if (n4 !== n4bare || n3 !== n3bare) {
      console.error('ABORT: deroulement.json contient des <h3>/<h4> avec attributs — le miroir des classes ne les gère pas. Nettoyer le JSON (balises nues).');
      process.exit(1);
    }
    out = out.replace(/<h4>/g, '<h4 class="titre-violet">').replace(/<h3>/g, '<h3 class="titre-violet titre-violet-normal">');
  }
  // Ajoute une classe au <p> contenant un marqueur de texte (réplique de decorate() de content.js)
  const addClass = (marker, cls) => {
    if (out.indexOf(marker) === -1) return out;
    if (out.indexOf(marker, out.indexOf(marker) + 1) !== -1) {
      console.error('ABORT: marqueur « ' + marker + ' » non unique dans ' + section + '.');
      process.exit(1);
    }
    const i = out.indexOf(marker);
    const pStart = out.lastIndexOf('<p', i);
    if (pStart === -1) { console.error('ABORT: pas de <p> avant « ' + marker + ' » dans ' + section + '.json.'); process.exit(1); }
    const tagEnd = out.indexOf('>', pStart);
    const tag = out.slice(pStart, tagEnd + 1);
    const newTag = /class="[^"]*"/.test(tag)
      ? tag.replace(/class="([^"]*)"/, 'class="$1 ' + cls + '"')
      : tag.replace('<p', '<p class="' + cls + '"');
    return out.slice(0, pStart) + newTag + out.slice(tagEnd + 1);
  };
  if (section === 'approche') out = addClass('Donc si vous', 'approche-invitation');
  if (section === 'pourqui') out = addClass('Bonne nouvelle', 'bonne-nouvelle');
  if (section === 'tarifs') out = addClass('Attention', 'tarif-avertissement');
  return out;
}

// --- 2) Les 6 autres panneaux : remplacement de la zone h2 → </section> ---
function mirrorDecorate(section, html) {
  let out = html;
  if (section === 'deroulement') {
    const n4 = (out.match(/<h4\b/g) || []).length, n4bare = (out.match(/<h4>/g) || []).length;
    const n3 = (out.match(/<h3\b/g) || []).length, n3bare = (out.match(/<h3>/g) || []).length;
    if (n4 !== n4bare || n3 !== n3bare) {
      console.error('ABORT: deroulement.json contient des <h3>/<h4> avec attributs — le miroir des classes ne les gère pas. Nettoyer le JSON (balises nues).');
      process.exit(1);
    }
    out = out.replace(/<h4>/g, '<h4 class="titre-violet">').replace(/<h3>/g, '<h3 class="titre-violet titre-violet-normal">');
  }
  // Ajoute une classe au <p> contenant un marqueur de texte (réplique de decorate() de content.js)
  const addClass = (marker, cls) => {
    if (out.indexOf(marker) === -1) return out;
    if (out.indexOf(marker, out.indexOf(marker) + 1) !== -1) {
      console.error('ABORT: marqueur « ' + marker + ' » non unique dans ' + section + '.json.');
      process.exit(1);
    }
    const i = out.indexOf(marker);
    const pStart = out.lastIndexOf('<p', i);
    if (pStart === -1) { console.error('ABORT: pas de <p> avant « ' + marker + ' » dans ' + section + '.json.'); process.exit(1); }
    const tagEnd = out.indexOf('>', pStart);
    const tag = out.slice(pStart, tagEnd + 1);
    const newTag = /class="[^"]*"/.test(tag)
      ? tag.replace(/class="([^"]*)"/, 'class="$1 ' + cls + '"')
      : tag.replace('<p', '<p class="' + cls + '"');
    return out.slice(0, pStart) + newTag + out.slice(tagEnd + 1);
  };
  if (section === 'approche') out = addClass('Donc si vous', 'approche-invitation');
  if (section === 'pourqui') out = addClass('Bonne nouvelle', 'bonne-nouvelle');
  if (section === 'tarifs') out = addClass('Attention', 'tarif-avertissement');
  return out;
}

for (const s of ['pourqui', 'deroulement', 'approche', 'tarifs', 'activites', 'contact']) {
  const o = jsons[s];
  const re = new RegExp('(<section id="panel-' + s + '"[^>]*>)([\\s\\S]*?)(</section>)');
  const m = idx.match(re);
  if (!m) { console.error('ABORT: panneau panel-' + s + ' introuvable dans index.html.'); process.exit(1); }
  const sectionTags = (idx.match(new RegExp('<section id="panel-' + s + '"', 'g')) || []).length;
  if (sectionTags !== 1) { console.error('ABORT: panneau panel-' + s + ' ambigu (' + sectionTags + ' occurrences).'); process.exit(1); }
  const h2m = m[2].match(/<h2([^>]*)>/);
  if (!h2m) { console.error('ABORT: pas de <h2> d\'intro dans panel-' + s + '.'); process.exit(1); }
  const h2attrs = h2m[1] || '';
  let inner = '        <h2' + h2attrs + '>' + o.title + '</h2>\n        ' + mirrorDecorate(s, o.content || '');
  if (s === 'approche') {
    inner += '\n        <div class="approche-image">\n          <img src="' + imgSrc(o.hero_image) + '" alt="La Source Mosaïque" style="max-width: 100%; height: auto;" loading="lazy" class="zoomable-image" tabindex="0" role="button" aria-label="Agrandir l\'illustration">\n        </div>';
  }
  idx = idx.replace(re, m[1] + '\n' + inner + '\n      ' + m[3]);
}

// --- 3) Idempotence : on n'écrit que si le fichier diffère vraiment ---
let out = idx;
if (!hadTrailingNL && out.endsWith('\n')) out = out.slice(0, -1);
out = out.split('\n').join(eol);

const currentRaw = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const currentNormalized = currentRaw.replace(/\r\n/g, '\n').split('\n').join(eol);
if (currentNormalized === out) {
  console.log('sync-panels: index.html déjà en parité avec content/*.json — aucune écriture.');
  process.exit(0);
}

// Contrôles finaux de structure AVANT écriture
const secOpen = (out.match(/<section id="panel-/g) || []).length;
const secClose = (out.match(/<\/section>/g) || []).length;
const htmlClose = (out.match(/<\/html>/g) || []).length;
if (secOpen !== 7 || secClose !== 7 || htmlClose !== 1) {
  console.error('ABORT: structure de sortie incohérente (sections ' + secOpen + '/' + secClose + ', </html>=' + htmlClose + '). Aucune écriture.');
  process.exit(1);
}

fs.writeFileSync(path.join(ROOT, 'index.html'), out, 'utf8');
console.log('sync-panels: index.html resynchronisé depuis content/*.json (' + out.length + ' octets, EOL ' + (eol === '\r\n' ? 'CRLF' : 'LF') + ').');

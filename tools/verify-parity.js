// tools/verify-parity.js — Vérifie que le HTML statique (index.html) est en parité avec
// la source de vérité du CMS (content/*.json), et que les données de site sont cohérentes.
//
// EXÉCUTION :
//   - Build Netlify, APRÈS sync-panels.js (voir netlify.toml) : toute divergence = build KO.
//   - En local, à tout moment : node tools/verify-parity.js
//
// Zéro dépendance (Node uniquement). Chemins relatifs à __dirname. Fichiers agnostiques
// CRLF/LF (comparaisons sur texte visible normalisé).
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');

function visibleText(html) {
  return String(html)
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

let failures = 0;
function check(label, ok, detail) {
  console.log((ok ? 'PASS' : 'FAIL') + ' — ' + label + (detail ? ' (' + detail + ')' : ''));
  if (!ok) failures++;
}

let idx;
try {
  idx = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
} catch (e) {
  console.error('ABORT: index.html illisible — ' + e.message);
  process.exit(1);
}
const sections = ['accueil', 'pourqui', 'deroulement', 'approche', 'tarifs', 'activites', 'contact'];
const jsons = {};
for (const s of sections) {
  try {
    jsons[s] = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', s + '.json'), 'utf8'));
  } catch (e) {
    console.error('ABORT: content/' + s + '.json invalide — ' + e.message);
    process.exit(1);
  }
}

// 1. Parité texte panneau statique ↔ JSON (chaque section)
for (const s of sections) {
  const o = jsons[s];
  const m = idx.match(new RegExp('<section id="panel-' + s + '"[^>]*>([\\s\\S]*?)</section>'));
  if (!m) { check('Extraction panel-' + s, false, 'section introuvable dans index.html'); continue; }
  const staticText = visibleText(m[1]);
  const jsonText = s === 'accueil'
    ? [o.title, o.hero_intro || '', o.details || ''].join('\n')
    : [o.title, o.content || ''].join('\n');
  check('Parité texte panel-' + s, staticText === visibleText(jsonText),
    staticText !== visibleText(jsonText) ? 'déprise : voir sync-panels.js' : '');
  const h2m = m[1].match(/<h2[^>]*>([^<]*)<\/h2>/);
  check('Titre h2 panel-' + s, h2m && h2m[1].trim() === o.title, h2m ? '« ' + h2m[1].trim() + ' » / « ' + o.title + ' »' : 'pas de h2');
}

// 2. Images (miroir du comportement imgSrc() de content.js)
function imgSrc(v) {
  if (!v) return '';
  if (/^(https?:)?\/\//.test(v) || v.charAt(0) === '/') return v;
  if (v.indexOf('images/') === 0) return v;
  return 'images/' + v;
}
const photoSrc = (idx.match(/<div class="accueil-photo">[\s\S]*?src="([^"]*)"/) || [])[1];
check('Image accueil', photoSrc === imgSrc(jsons.accueil.hero_image), 'statique: ' + photoSrc + ' / JSON: ' + jsons.accueil.hero_image);
const appImg = (idx.match(/<div class="approche-image">[\s\S]*?src="([^"]*)"/) || [])[1];
check('Image approche', appImg === imgSrc(jsons.approche.hero_image), 'statique: ' + appImg + ' / JSON: ' + jsons.approche.hero_image);
check('Chemins d’images relatifs (règle projet §5)', sections.every(function (s) {
  const v = jsons[s].hero_image;
  return !v || v.indexOf('images/') === 0;
}), 'tout chemin hero_image doit commencer par images/');

// 3. Métadonnées : index.html == meta.json
const meta = jsons['meta'] = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'meta.json'), 'utf8'));
const titleHtml = (idx.match(/<title[^>]*>([^<]*)<\/title>/) || [])[1];
const descHtml = (idx.match(/<meta name="description" content="([^"]*)">/) || [])[1];
check('Title index.html == meta.json', titleHtml === meta.title, '« ' + titleHtml + ' »');
check('Description index.html == meta.json', descHtml === meta.description, '« ' + descHtml + ' »');

// 4. Données clés (prix / téléphone)
const allJson = sections.map(function (s) { return fs.readFileSync(path.join(ROOT, 'content', s + '.json'), 'utf8'); }).join('\n');
const tarifsPanel = (idx.match(new RegExp('<section id="panel-tarifs"[\\s\\S]*?</section>')) || [''])[0];
check('« moins de 30 ans » dans panel-tarifs', tarifsPanel.indexOf('moins de 30 ans') !== -1);
check('« moins de 26 ans » absent partout', idx.indexOf('moins de 26 ans') === -1 && allJson.indexOf('moins de 26 ans') === -1);
check('Tél « 06 85 45 21 62 » (panel-contact + contact.json)',
  ((idx.match(new RegExp('<section id="panel-contact"[\\s\\S]*?</section>')) || [''])[0]).indexOf('06 85 45 21 62') !== -1 &&
  jsons.contact.content.indexOf('06 85 45 21 62') !== -1);
check('Tél « +33685452162 » dans le JSON-LD', idx.indexOf('+33685452162') !== -1);

// 5. Classes miroir (réplique de decorate() de content.js)
const der = (idx.match(new RegExp('<section id="panel-deroulement"[\\s\\S]*?</section>')) || [''])[0];
const h4Total = (der.match(/<h4\b/g) || []).length;
const h4Classed = (der.match(/<h4 class="titre-violet"/g) || []).length;
check('Classes miroir deroulement (h4 titre-violet)', h4Total > 0 && h4Total === h4Classed, h4Classed + '/' + h4Total);
const approchePanel = (idx.match(new RegExp('<section id="panel-approche"[\\s\\S]*?</section>')) || [''])[0];
check('Classes miroir approche (approche-invitation)',
  approchePanel.indexOf('Donc si vous') !== -1 &&
  approchePanel.slice(0, approchePanel.indexOf('Donc si vous')).match(/<p[^>]*class="[^"]*approche-invitation[^"]*">/) !== null);

// 6. Régression saletés Word (contrôle post-nettoyage Phase 1)
let mso = 0;
for (const s of sections) {
  const raw = fs.readFileSync(path.join(ROOT, 'content', s + '.json'), 'utf8');
  mso += (raw.match(/\[if gte mso/g) || []).length;
  mso += (raw.match(/w:WordDocument|w:LsdException/g) || []).length;
  mso += (raw.match(/mso-style-name|mso-tstyle/g) || []).length;
}
check('Aucun bloc Word/mso dans content/*.json', mso === 0, 'occurrences: ' + mso);

console.log('\n' + (failures === 0 ? 'GREEN ✔ — parité HTML statique ↔ JSON confirmée' : 'RED ✘ — ' + failures + ' échec(s) : faire « node tools/sync-panels.js » puis relancer'));
process.exitCode = failures === 0 ? 0 : 1;

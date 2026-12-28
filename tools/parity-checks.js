'use strict';

const MSD_REGEX = [
  /\[if gte mso/i,
  /w:WordDocument|w:LsdException/i,
  /mso-style-name|mso-tstyle/i
];

function hasMSO(content) {
  return MSD_REGEX.some(re => re.test(content));
}

function hasSectionTag(content) {
  return /<\/?section\b/i.test(content);
}

function hasHAttrs(content) {
  return /<(h3|h4)\s[^>]*=/i.test(content);
}

function hasCriticalHeroImage(image) {
  return typeof image === 'string' && image !== '' && !image.startsWith('images/');
}

function normalizePhone(p) {
  return p.replace(/\s+|-\.|\+/g, '');
}

function toE164(raw) {
  if (!raw) return '';
  let cleaned = String(raw).replace(/[+\s]|-/g, '');
  if (cleaned.startsWith('33')) cleaned = cleaned.slice(2);
  else if (cleaned.startsWith('0')) cleaned = cleaned.slice(1);
  return '+33' + cleaned;
}

function extractPhones(content) {
  if (!content) return [];
  const phones = new Set();
  
  const hrefs = content.match(/href\s*=\s*["']tel:[^"']+/gi) || [];
  for (const href of hrefs) {
    const num = href.replace(/href\s*=\s*["']tel:/gi, '');
    phones.add(num.replace(/\s+/g, ''));
  }
  
  const displays = content.match(/\b0[67](?:\s?|-)?\d{2}(?:\s?|-)?\d{2}(?:\s?|-)?\d{2}(?:\s?|-)?\d{2}/g) || [];
  for (const d of displays) {
    phones.add(d.replace(/\D/g, ''));
  }
  
  return [...phones];
}

function detectCriticalIssues(pageName, fields) {
  const issues = [];
  const content = (fields && fields.content) || '';
  
  if (hasMSO(content)) {
    issues.push({
      code: 'WORD_MSO',
      message: 'Collage détecté (format Word/mso).',
      fix: 'Collez en texte brut (Ctrl+Maj+V) puis reformatez avec les boutons de l\'éditeur.'
    });
  }
  
  if (hasSectionTag(content)) {
    issues.push({
      code: 'SECTION_TAG',
      message: 'Balise <section> trouvée dans le contenu.',
      fix: 'Supprimez la balise <section>.'
    });
  }
  
  if (pageName === 'deroulement' && hasHAttrs(content)) {
    issues.push({
      code: 'H_ATTRS',
      message: 'H3/H4 avec attribut détecté dans la page Déroulement.',
      fix: 'Les sous-titres doivent être des H4 nus (bouton H4), sans style ni couleur.'
    });
  }
  
  if (fields && fields.hero_image && hasCriticalHeroImage(fields.hero_image)) {
    issues.push({
      code: 'IMAGE_PATH',
      message: "Chemin d'image invalide.",
      fix: 'Utilisez un chemin commençant par images/.'
    });
  }
  
  return issues;
}

if (typeof module !== 'undefined') {
  module.exports = {
    hasMSO,
    hasSectionTag,
    hasHAttrs,
    hasCriticalHeroImage,
    normalizePhone,
    toE164,
    extractPhones,
    detectCriticalIssues
  };
} else {
  window.ParityChecks = {
    hasMSO,
    hasSectionTag,
    hasHAttrs,
    hasCriticalHeroImage,
    normalizePhone,
    toE164,
    extractPhones,
    detectCriticalIssues
  };
}
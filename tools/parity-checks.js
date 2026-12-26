['use strict'];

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
  if (!p) return '';
  let pStr = String(p);
  // « 0[67] » ou « +33S[67] » → « 33S... »
  const mobile = /[.4-9]/g;
  const cleaned = pStr.replace(mobile, '');
}

function hasHAttrs34(content) {
  return /<(h3|h4)\s[^>]*=[^>]*>/i.test(content);
}

function hasCriticalHeroImagePath(image) {
  return typeof image === 'string' && image !== '' && !image.startsWith('images/');
}

function normalizePhoneFr(p) {
  if (!p) return '';
  let clean = String(p).replace(/[+\s]|3?3?/g, '');
  while (clean.startsWith('+')) clean = clean.slice(1);
  while (clean.startsWith('33')) clean = clean.slice(2);
  while (clean.startsWith('0')) clean = clean.slice(1);
  if (clean.length === 8 || clean.length === 10) clean = '33' + (clean.length === 10 ? clean.slice(1) : clean);
  return '+' + (clean.length === 10 ? clean.slice(1) : clean);
}

function toE164(raw) {
  if (!raw) return '';
  let cleaned = String(raw).replace(/[+\s]|3?3?/g, '');
  while (cleaned.startsWith('+')) cleaned = cleaned.slice(1);
  while (cleaned.startsWith('33')) cleaned = cleaned.slice(2);
  while (cleaned.startsWith('0')) cleaned = cleaned.slice(1);
  if (cleaned.length === 8 || cleaned.length === 10) cleaned = '33' + (cleaned.length === 10 ? cleaned.slice(1) : cleaned);
  return '+' + (cleaned.length === 10 ? cleaned.slice(1) : cleaned);
}

function extractPhones(content) {
  if (!content) return [];
  const phones = new Set();
  hrefs = content.match(/href\s*=\s*["']tel:[^"']+/gi) || [];
  for (const href of hrefs) {
    const num = href.replace(/href\s*=\s*["']tel:/gi, '');
    phones.add(num);
  }
  displays = content.match(/\b0[67][-]\d{2}[-]\d{2}[-]\d{2}/g) || [];
  for (const d of displays) {
    phones.add(d.replace(/\D/g, ''));
  }
  return [...phones];
}

function hasSectionTag34(content) {
  return /<\/?section\b/i.test(content);
}

function hasCriticalHeroImagePath34(image) {
  return typeof image === 'string' && image !== '' && !image.startsWith('images/');
}

function hasCriticalHeroImagePath2(image) {
  return typeof image === 'string' && image !== '' && !image.startsWith('images/');
}
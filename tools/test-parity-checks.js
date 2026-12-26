'use strict';
const assert = require('assert');
const parityChecks = require('./parity-checks.js');

let failures = 0;

function test(name, fn) {
  try {
    fn();
    console.log('PASS', name);
  } catch (e) {
    console.log('FAIL', name, e.message);
    failures++;
  }
}

test('normalizePhone 06 85 45 21 62', () => {
  assert.strictEqual(parityChecks.normalizePhone('06 85 45 21 62'), '33685452162');
});

test('normalizePhone +33685452162', () => {
  assert.strictEqual(parityChecks.normalizePhone('+33685452162'), '33685452162');
});

test('extractPhones href +display', () => {
  const phones = parityChecks.extractPhones('<a href="tel:+33685452162">06 85 45 21 62</a>');
  assert.strictEqual(phones.length, 1);
  assert.strictEqual(phones[0], '33685452162');
});

test('extractPhones href different from display', () => {
  const phones = parityChecks.extractPhones('<a href="tel:+33685452162">07 12 34 56 78</a>');
  assert.strictEqual(phones.length, 2);
});

test('extractPhones none', () => {
  const phones = parityChecks.extractPhones('<p>aucun numéro</p>');
  assert.strictEqual(phones.length, 0);
});

test('hasMSO', () => {
  assert.strictEqual(parityChecks.hasMSO('<p mso-tstyle="x">y</p>'), true);
});

test('hasSectionTag', () => {
  assert.strictEqual(parityChecks.hasSectionTag('<section>x</section>'), true);
});

test('hasHAttrs h4 with style', () => {
  assert.strictEqual(parityChecks.hasHAttrs('<h4 class="x">y</h4>'), true);
});

test('hasHAttrs h4 nue (OK)', () => {
  assert.strictEqual(parityChecks.hasHAttrs('<h4>OK</h4>'), false);
});

test('hasCriticalHeroImage', () => {
  assert.strictEqual(parityChecks.hasCriticalHeroImage('/images/a.webp'), true);
  assert.strictEqual(parityChecks.hasCriticalHeroImage('images/a.webp'), false);
});

test('detectCriticalIssues WORD', () => {
  const issues = parityChecks.detectCriticalIssues('activites', { content: '<p mso-style-name="x">y</p>' });
  assert.strictEqual(issues.length, 1);
  assert.strictEqual(issues[0].code, 'WORD_MSO');
});

test('detectCriticalIssues section', () => {
  const issues = parityChecks.detectCriticalIssues('accueil', { content: '<section>x</section>' });
  assert.strictEqual(issues.length, 1);
  assert.strictEqual(issues[0].code, 'SECTION_TAG');
});

test('detectCriticalIssues H_ATTRS (deroulement)', () => {
  const issues = parityChecks.detectCriticalIssues('deroulement', { content: '<h4 style="color:red">y</h4>' });
  assert.strictEqual(issues.length, 1);
  assert.strictEqual(issues[0].code, 'H_ATTRS');
});

test('detectCriticalIssues h4 nue (deroulement OK)', () => {
  const issues = parityChecks.detectCriticalIssues('deroulement', { content: '<h4>x</h4>' });
  assert.strictEqual(issues.length, 0);
});

test('detectCriticalIssues image', () => {
  const issues = parityChecks.detectCriticalIssues('accueil', { hero_image: '/images/a.webp' });
  assert.strictEqual(issues.length, 1);
  assert.strictEqual(issues[0].code, 'IMAGE_PATH');
});

test('detectCriticalIssues phone contact', () => {
  const issues = parityChecks.detectCriticalIssues('contact', { content: '<p>pas de téléphone</p>' });
  assert.strictEqual(issues.length, 1);
  assert.strictEqual(issues[0].code, 'PHONE_NONE');
});

test('detectCriticalIssues phone inconsistent 2', () => {
  const issues = parityChecks.detectCriticalIssues('contact', { content: '<a href="tel:+33685452162">07 12 34 56 78</a>' });
  assert.strictEqual(issues.length, 1);
  assert.strictEqual(issues[0].code, 'PHONE_INCONSISTENT');
});

console.log(failures, 'échecs');
let exitCode = failures;
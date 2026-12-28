'use strict';

const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const cleanHtml = require('./html-cleaner');

function syncLegal(jsonRelativePath, htmlRelativePath, h2Title) {
  const jsonFile = path.join(ROOT, jsonRelativePath);
  const htmlFile = path.join(ROOT, htmlRelativePath);

  if (!fs.existsSync(jsonFile) || !fs.existsSync(htmlFile)) return;

  let html = fs.readFileSync(htmlFile, 'utf8');
  const data = JSON.parse(fs.readFileSync(jsonFile, 'utf8'));
  const cleanedContent = cleanHtml(data.content);

  const marker = '<h2>' + h2Title + '</h2>';
  const startIndex = html.indexOf(marker);
  if (startIndex === -1) {
    console.error('ABORT: Marqueur ' + marker + ' introuvable dans ' + htmlRelativePath);
    return;
  }
  const mainEndIndex = html.lastIndexOf('</main>');
  if (mainEndIndex === -1) {
    console.error('ABORT: Balise </main> introuvable dans ' + htmlRelativePath);
    return;
  }

  const newSection = '<h2>' + data.title + '</h2>\n\n       ' + cleanedContent;
  const updatedHtml = html.substring(0, startIndex) + newSection + '\n    ' + html.substring(mainEndIndex);

  if (html !== updatedHtml) {
    fs.writeFileSync(htmlFile, updatedHtml, 'utf8');
    console.log('sync-legal: ' + htmlRelativePath + ' resynchronisé.');
  } else {
    console.log('sync-legal: ' + htmlRelativePath + ' déjà en parité.');
  }
}

syncLegal('content/cgu.json', 'conditions-generales.html', 'Conditions Générales d\'Utilisation');
syncLegal('content/mentions.json', 'copyright.html', 'Mentions Légales et Copyright');

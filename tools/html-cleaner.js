'use strict';

/**
 * Nettoie le code HTML généré par Word (MSO) sans altérer le formatage visuel.
 * Supprime les attributs mso-*, classes Mso*, commentaires Word, et blocs XML.
 */
function cleanHtml(html) {
  if (!html) return '';
  return html
    // 1. Supprime les commentaires conditionnels <!--[if ...]-->
    .replace(/<!--\[if[\s\S]*?\[endif\]-->/gi, '')
    // 2. Supprime les balises <xml>...</xml>
    .replace(/<xml>[\s\S]*?<\/xml>/gi, '')
    // 3. Supprime les attributs class contenant Mso ou mso-
    .replace(/class=["']?Mso[a-zA-Z0-9\s]*["']?/gi, '')
    // 4. Supprime les attributs style contenant mso-
    .replace(/style=["']?[^"']*mso-[^"']*["']?/gi, '')
    // 5. Supprime les espaces Mso spécifiques <span style="mso-spacerun:yes">
    .replace(/<span[^>]*mso-spacerun:yes[^>]*>[^<]*<\/span>/gi, ' ');
}

module.exports = cleanHtml;

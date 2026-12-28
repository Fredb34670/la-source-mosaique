(function () {
  'use strict';

  // Nécessite Decap CMS et le module parity-checks.js (servi sur le domaine du site)
  if (typeof CMS === 'undefined' || typeof ParityChecks === 'undefined') {
    console.warn('Garde-fou Décap : Décap ou module parity-checks indisponible.');
    return;
  }

  // Déclenché avant la publication (prePublish) ou la sauvegarde (preSave)
  CMS.registerEventListener({
    name: 'prePublish',
    handler: function (event) {
      publishGuard(event);
    }
  });
  CMS.registerEventListener({
    name: 'preSave',
    handler: function (event) {
      publishGuard(event);
    }
  });

  function publishGuard(event) {
    try {
      // Récupérer les données de l'entrée
      let data = event.entry ? event.entry.get('data') : {};
      if (!data) {
        // Si pas de données, on laisse passer (fail-open)
        return;
      }

      // Identifier la page à partir du slug ou du chemin
      const page = event.entry.get('slug') || 'inconnu';

      // Détecter les zones critiques
      const issues = ParityChecks.detectCriticalIssues(page, data);

      if (issues.length > 0) {
        // Afficher une modale rouge plein écran
        const modal = document.createElement('div');
        modal.style.cssText = [
          'position: fixed',
          'z-index: 2147483645',
          'top: 0', 'left: 0',
          'width: 100%', 'height: 100%',
          'background: rgba(0,0,0,0.85)',
          'color: #fff', 'padding: 20px'
        ].join(';');

        const title = document.createElement('h2');
        title.style.marginBottom = '15px';
        title.textContent = 'Publication bloquée — zones critiques';

        const list = document.createElement('ul');
        list.style.listStyle = 'none';
        list.style.padding = '0';

        issues.forEach(issue => {
          const li = document.createElement('li');
          li.style.margin = '8px 0';
          li.style.fontSize = '0.9rem';
          li.innerHTML = '<strong>' + issue.message + '</strong><br><small style="color:#ddd">' + issue.fix + '</small>';
          list.appendChild(li);
        });

        const btn = document.createElement('button');
        btn.style.marginTop = '15px';
        btn.textContent = 'Compris, je corrige';
        btn.style.padding = '8px 15px';
        btn.style.background = '#d64';
        btn.style.color = '#fff';
        btn.style.border = 'none';
        btn.style.borderRadius = '4px';
        btn.style.cursor = 'pointer';

        btn.addEventListener('click', () => {
          modal.style.display = 'none';
        });

        modal.appendChild(title);
        modal.appendChild(list);
        modal.appendChild(btn);
        document.body.appendChild(modal);

        // Bloquer le commit : lever une erreur annule le commit Decap
        throw new Error('Publication bloquée : ' + issues.length + ' zone(s) critique(s) — voir le message affiché.');
      }
    } catch (e) {
      // En cas d'erreur inattendue dans le garde-fou lui-même → fail-open
      // Le message d'erreur de publication (throw volontaire) n'est pas intercepté ici
      if (e.message && e.message.indexOf('Publication bloquée') === -1) {
        console.error('[guard] Erreur inattendue : ' + e.message);
      } else {
        // C'est le throw volontaire, on le ré-ève pour que Decap annule le commit
        throw e;
      }
    }
  }
})();
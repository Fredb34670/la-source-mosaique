// Widget Decap CMS "html" : éditeur visuel (WYSIWYG) qui enregistre le HTML tel quel.
// Objectif : permettre à l'utilisatrice de modifier le texte sans voir de balises,
// tout en conservant exactement les classes de style du site (couleurs, encadrés, etc.).

(function () {
  'use strict';

  if (typeof CMS === 'undefined' || typeof createClass === 'undefined' || typeof h === 'undefined') {
    console.warn('Widget html : Decap CMS non disponible.');
    return;
  }

  // Convertit une couleur rgb()/rgba() lue via getComputedStyle en hexadécimal (#rrggbb).
  function rgbToHex(rgb) {
    var m = String(rgb).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (!m) return null;
    function two(n) { return ('0' + parseInt(n, 10).toString(16)).slice(-2); }
    return '#' + two(m[1]) + two(m[2]) + two(m[3]);
  }

  // Accepte « a01f7f », « #a01f7f », « abc » ou « #abc » et renvoie un hex 6 chiffres.
  // Renvoie null si la valeur n'est pas un code hex valide.
  function normalizeHex(value) {
    var v = String(value || '').trim();
    if (v.charAt(0) === '#') v = v.slice(1);
    if (!/^[0-9a-fA-F]{3}$/.test(v) && !/^[0-9a-fA-F]{6}$/.test(v)) return null;
    if (v.length === 3) v = v.charAt(0) + v.charAt(0) + v.charAt(1) + v.charAt(1) + v.charAt(2) + v.charAt(2);
    return '#' + v.toLowerCase();
  }

  // Palette de couleurs du site, chargées dynamiquement (best-effort) ou par défaut.
  var SITE_COLORS = [
    { label: 'Violet principal', value: '#a01f7f' },
    { label: 'Texte sombre', value: '#4a3d4a' },
    { label: 'Texte clair', value: '#7a6d7a' },
    { label: 'Rose pastel', value: '#d4a5d4' },
    { label: 'Fond pastel', value: '#f3d9ef' },
    { label: 'Blanc', value: '#ffffff' }
  ];

  var HtmlControl = createClass({
    componentDidMount: function () {
      try {
        document.execCommand('defaultParagraphSeparator', false, 'p');
      } catch (e) { /* certains navigateurs ne supportent pas cette commande */ }
      this.syncFromProps();
    },

    componentDidUpdate: function (prevProps) {
      if (prevProps.value !== this.props.value && this.props.value !== this.lastEmitted) {
        this.syncFromProps();
      }
    },

    syncFromProps: function () {
      var el = this.editor;
      if (!el) return;
      var html = this.props.value == null ? '' : String(this.props.value);
      if (el.innerHTML !== html) el.innerHTML = html;
    },

    exec: function (command, arg) {
      var el = this.editor;
      if (!el) return;
      el.focus();
      try {
        document.execCommand(command, false, arg || null);
      } catch (e) {
        console.warn('Commande éditeur non disponible :', command);
      }
      this.emit();
    },

    emit: function () {
      var el = this.editor;
      if (!el) return;
      this.lastEmitted = el.innerHTML;
      this.props.onChange(this.lastEmitted);
    },

    handleInput: function () {
      this.emit();
    },

    saveSelection: function () {
      var el = this.editor;
      var sel = window.getSelection();
      if (!el || !sel || sel.rangeCount === 0) return;
      var range = sel.getRangeAt(0);
      if (el.contains(range.commonAncestorContainer)) this.savedRange = range.cloneRange();
    },

    restoreSelection: function () {
      var el = this.editor;
      if (!el) return null;
      var range = this.savedRange;
      if (!range) {
        var sel = window.getSelection();
        if (!sel || sel.rangeCount === 0) return null;
        range = sel.getRangeAt(0);
      }
      if (!el.contains(range.commonAncestorContainer)) return null;
      el.focus();
      var sel2 = window.getSelection();
      sel2.removeAllRanges();
      sel2.addRange(range);
      return range;
    },

    applyColor: function (kind, color) {
      if (this.editor) this.editor.focus();
      var range = this.restoreSelection();
      if (!range || range.collapsed) {
        var sel = window.getSelection();
        if (sel && sel.rangeCount > 0) {
          range = sel.getRangeAt(0);
        }
      }
      if (!range || range.collapsed) return;
      var span = document.createElement('span');
      if (kind === 'background') {
        span.style.backgroundColor = color;
      } else {
        span.style.color = color;
      }
      try {
        range.surroundContents(span);
      } catch (e) {
        span.appendChild(range.extractContents());
        range.insertNode(span);
      }
      var sel2 = window.getSelection();
      sel2.removeAllRanges();
      var newRange = document.createRange();
      newRange.selectNodeContents(span);
      sel2.addRange(newRange);
      this.savedRange = newRange.cloneRange();
      this.emit();
    },

    toolbarSection: function (label, children) {
      var items = [
        h('span', {
          style: {
            fontSize: '10px',
            fontWeight: '600',
            color: '#8a8a8a',
            textTransform: 'uppercase',
            letterSpacing: '0.5px',
            minWidth: '100px',
            flexShrink: '0',
          },
        }, label)
      ].concat(children);
      return h('div', {
        style: {
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '4px',
          padding: '4px 0',
          borderBottom: '1px solid #eee',
        },
      }, items);
    },

    detectCurrentColor: function (kind) {
      var el = this.editor;
      if (!el) return null;
      var sel = window.getSelection();
      var node = null;
      if (sel && sel.rangeCount > 0) {
        node = sel.getRangeAt(0).startContainer;
        if (node.nodeType === 3) node = node.parentElement;
      }
      var target = node;
      while (target && target !== el && target.nodeType !== 1) target = target.parentElement;
      if (!target || target.nodeType !== 1) return null;
      var style = window.getComputedStyle(target);
      var raw = (kind === 'background') ? style.backgroundColor : style.color;
      if (kind === 'background' && /rgba\(0,\s*0,\s*0,\s*0\)/.test(raw)) return null;
      return rgbToHex(raw);
    },

    // Champ texte hex + sélecteur couleur libre (icône A), posé à côté du nuancier.
    // Au focus du champ hex : pré-remplit avec la couleur actuelle détectée.
    // Entrée : applique la couleur. Clic sur l'icône A : ouvre le sélecteur système.
    hexColorField: function (kind, label) {
      var self = this;
      var isBg = (kind === 'background');
      var title = isBg
        ? 'Couleur de fond exacte : tapez ou collez un code hexadécimal (ex. f3d9ef) ou cliquez sur l\'icône A pour choisir librement.'
        : 'Couleur de texte exacte : tapez ou collez un code hexadécimal (ex. a01f7f) ou cliquez sur l\'icône A pour choisir librement.';

      return h(
        'span',
        { style: { display: 'inline-flex', alignItems: 'center', gap: '4px', marginRight: '4px', marginBottom: '4px' } },

        // Label "Hex"
        h('span', {
          style: { fontSize: '11px', color: '#555', whiteSpace: 'nowrap' },
        }, label),

        // Icône A (sélecteur de couleur libre)
        h('div', {
          title: isBg
            ? 'Couleur de fond libre : choisir une couleur exacte'
            : 'Couleur de texte libre : choisir une couleur exacte',
          style: {
            width: '24px',
            height: '24px',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: '1px solid #999',
            borderRadius: '3px',
            background: isBg ? '#f3d9ef' : 'white',
            cursor: 'pointer',
            position: 'relative',
            overflow: 'hidden',
            fontSize: '14px',
            fontWeight: 'bold',
            color: '#222',
            lineHeight: '1',
            boxSizing: 'border-box',
            userSelect: 'none',
          },
          onClick: function (e) {
            e.stopPropagation();
            var input = document.createElement('input');
            input.type = 'color';
            input.style.cssText = 'position:absolute;top:-9999px;left:-9999px;width:1px;height:1px;opacity:0;';
            var current = self.detectCurrentColor(kind);
            if (current) input.value = current;
            input.onchange = function () {
              var hex = normalizeHex(input.value);
              if (hex) self.applyColor(kind, hex);
              input.remove();
            };
            document.body.appendChild(input);
            input.click();
          }
        }, isBg
          ? h('span', null, 'A')
          : h('span', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', lineHeight: '1' } },
              h('span', null, 'A'),
              h('span', {
                style: {
                  width: '14px', height: '3px',
                  background: '#ea39c1', borderRadius: '2px',
                  marginTop: '1px',
                },
              })
            )
        ),

        // Champ hexadécimal
        h('input', {
          type: 'text',
          placeholder: '#hex',
          title: title,
          onFocus: function (e) {
            self.saveSelection();
            var cur = self.detectCurrentColor(kind);
            if (cur && e.target.value === '') e.target.value = cur;
          },
          onKeyUp: function (e) {
            if (e.key === 'Enter') {
              var hex = normalizeHex(e.target.value);
              if (hex) {
                self.applyColor(kind, hex);
                e.target.blur();
              } else {
                e.target.style.borderColor = '#c00';
                setTimeout(function () { e.target.style.borderColor = '#c9c9c9'; }, 800);
              }
            }
          },
          style: {
            width: '75px',
            background: '#fff',
            border: '1px solid #c9c9c9',
            borderRadius: '4px',
            color: '#222',
            fontSize: '12px',
            fontFamily: 'monospace',
            padding: '5px 8px',
            boxSizing: 'border-box',
          },
        })
      );
    },

    // Palette de pastilles cliquables avec les couleurs du site.
    colorPalette: function (kind) {
      var self = this;
      var isBg = (kind === 'background');
      var rowTitle = isBg
        ? 'Couleurs du site pour le fond (surlignage). Cliquez sur une pastille pour l\'appliquer à la sélection.'
        : 'Couleurs du site pour le texte. Cliquez sur une pastille pour l\'appliquer à la sélection.';
      var rowIcon = isBg
        ? h('span', {
            title: 'Couleur de fond (surlignage)',
            style: {
              display: 'inline-block',
              background: '#f3d9ef',
              border: '1px solid #999',
              borderRadius: '3px',
              fontSize: '12px',
              fontWeight: 'bold',
              lineHeight: '1',
              padding: '2px 4px',
              marginRight: '4px',
            },
          }, 'A')
        : h('span', {
            title: 'Couleur du texte',
            style: {
              display: 'inline-flex',
              flexDirection: 'column',
              alignItems: 'center',
              lineHeight: '1',
              marginRight: '4px',
            },
          },
          h('span', { style: { fontSize: '12px', fontWeight: 'bold', color: '#222' } }, 'A'),
          h('span', {
            style: {
              width: '12px',
              height: '3px',
              background: '#ea39c1',
              borderRadius: '2px',
              marginTop: '1px',
            },
          }));
      return h(
        'span',
        {
          title: rowTitle,
          style: { display: 'inline-flex', alignItems: 'center', gap: '2px', marginRight: '6px', marginBottom: '4px' },
        },
        rowIcon,
        SITE_COLORS.map(function (c) {
          return h('button', {
            type: 'button',
            title: c.label + ' (' + c.value + ') — cliquer pour appliquer',
            onMouseDown: function (e) {
              e.preventDefault();
              self.saveSelection();
            },
            onClick: function () {
              self.saveSelection();
              self.applyColor(kind, c.value);
            },
            style: {
              background: c.value,
              border: '1px solid #999',
              borderRadius: '3px',
              width: '16px',
              height: '22px',
              cursor: 'pointer',
              padding: '0',
            },
          });
        })
      );
    },

    fontSelect: function () {
      var self = this;
      var fonts = [
        { value: 'Georgia', label: 'Georgia', style: 'Georgia, serif' },
        { value: 'Times New Roman', label: 'Times New Roman', style: '"Times New Roman", Times, serif' },
        { value: 'Arial', label: 'Arial', style: 'Arial, Helvetica, sans-serif' },
        { value: 'Helvetica', label: 'Helvetica', style: 'Helvetica, Arial, sans-serif' },
        { value: 'Verdana', label: 'Verdana', style: 'Verdana, Geneva, sans-serif' },
        { value: 'Tahoma', label: 'Tahoma', style: 'Tahoma, Geneva, sans-serif' },
        { value: 'Courier New', label: 'Courier New', style: '"Courier New", Courier, monospace' },
      ];
      return h(
        'select',
        {
          title: 'Police de caractères',
          onFocus: function () { self.saveSelection(); },
          onChange: function (e) {
            self.exec('fontName', e.target.value);
            e.target.value = '';
          },
          style: {
            background: '#fff',
            border: '1px solid #c9c9c9',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '13px',
            lineHeight: '1',
            padding: '7px 9px',
            marginRight: '4px',
            marginBottom: '4px',
            minWidth: '160px',
          },
        },
        h('option', { value: '', disabled: true, selected: true }, 'Police…'),
        fonts.map(function (font) {
          return h('option', { value: font.value, style: { fontFamily: font.style } }, font.label);
        })
      );
    },

    fontSizeSelect: function () {
      var self = this;
      var sizes = [
        { value: '1', label: 'Très petit (10px)', px: '10px' },
        { value: '2', label: 'Petit (13px)', px: '13px' },
        { value: '3', label: 'Normal (16px)', px: '16px' },
        { value: '4', label: 'Moyen (18px)', px: '18px' },
        { value: '5', label: 'Grand (24px)', px: '24px' },
        { value: '6', label: 'Très grand (32px)', px: '32px' },
        { value: '7', label: 'Énorme (48px)', px: '48px' },
      ];
      return h(
        'select',
        {
          title: 'Taille de police',
          onFocus: function () { self.saveSelection(); },
          onChange: function (e) {
            self.exec('fontSize', e.target.value);
            e.target.value = '';
          },
          style: {
            background: '#fff',
            border: '1px solid #c9c9c9',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '13px',
            lineHeight: '1',
            padding: '7px 9px',
            marginRight: '4px',
            marginBottom: '4px',
            minWidth: '140px',
          },
        },
        h('option', { value: '', disabled: true, selected: true }, 'Taille…'),
        sizes.map(function (size) {
          return h('option', { value: size.value, style: { fontSize: size.px } }, size.label);
        })
      );
    },

    button: function (label, title, command, arg) {
      var self = this;
      return h(
        'button',
        {
          type: 'button',
          title: title,
          onMouseDown: function (e) {
            e.preventDefault();
          },
          onClick: function () {
            self.exec(command, arg);
          },
          style: {
            background: '#fff',
            border: '1px solid #c9c9c9',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '13px',
            lineHeight: '1',
            minWidth: '30px',
            padding: '7px 9px',
            marginRight: '4px',
            marginBottom: '4px',
          },
        },
        label
      );
    },

    render: function () {
      var self = this;
      return h(
        'div',
        { className: this.props.classNameWrapper },
        // Barre d'outils
        h(
          'div',
          {
            style: {
              display: 'flex',
              flexDirection: 'column',
              gap: '2px',
              marginBottom: '8px',
            },
          },
          this.toolbarSection('Mise en forme', [
            this.button('G', 'Gras', 'bold'),
            this.button('I', 'Italique', 'italic'),
            this.button('U', 'Souligné', 'underline'),
            this.button('• Liste', 'Liste à puces', 'insertUnorderedList'),
            this.button('1. Liste', 'Liste numérotée', 'insertOrderedList'),
            this.button('H3', 'Titre de section', 'formatBlock', 'H3'),
            this.button('H4', 'Sous-titre', 'formatBlock', 'H4'),
            this.button('Titre normal', 'Revenir au texte normal', 'formatBlock', 'P')
          ]),
          this.toolbarSection('Police', [
            this.fontSelect(),
            this.fontSizeSelect()
          ]),
          this.toolbarSection('Couleur du texte', [
            this.colorPalette('text'),
            this.hexColorField('text', 'Hex')
          ]),
          this.toolbarSection('Couleur du fond', [
            this.colorPalette('background'),
            this.hexColorField('background', 'Hex')
          ]),
          h('div', {
            style: {
              fontSize: '10px',
              color: '#9a9a9a',
              lineHeight: '1.4',
              padding: '2px 0 0',
            },
          }, 'Astuce — Les pastilles sont les couleurs du site (cliquer pour appliquer). Le champ « Hex » permet de coller un code hexadécimal exact (ex. #a01f7f) puis Entrée. L\'icône A ouvre un sélecteur de couleur libre.')
        ),
        // Éditeur
        h('div', {
          ref: function (el) {
            self.editor = el;
          },
          contentEditable: true,
          suppressContentEditableWarning: true,
          className: 'html-widget-editor',
          onInput: this.handleInput,
          onBlur: this.handleInput,
          spellCheck: true,
          style: {
            background: '#fff',
            border: '1px solid #c9c9c9',
            borderRadius: '4px',
            color: '#222',
            lineHeight: '1.6',
            minHeight: '180px',
            overflowY: 'auto',
            padding: '14px',
          },
        })
      );
    },
  });

  // Aperçu : affiche le HTML enregistré (pas éditable) pour la vue "lecture".
  var HtmlPreview = createClass({
    render: function () {
      return h('div', {
        dangerouslySetInnerHTML: { __html: this.props.value == null ? '' : String(this.props.value) },
      });
    },
  });

  CMS.registerWidget('html', HtmlControl, HtmlPreview);

  // Charger dynamiquement les couleurs du site depuis style.css pour alimenter la palette
  try {
    fetch('../style.css')
      .then(function (res) { return res.text(); })
      .then(function (css) {
        var matches = css.match(/#[0-9a-fA-F]{3,6}/g);
        if (matches && matches.length) {
          var seen = {};
          var unique = [];
          matches.forEach(function (hex) {
            var norm = normalizeHex(hex);
            if (norm && !seen[norm]) {
              seen[norm] = true;
              unique.push({ label: 'Couleur CSS', value: norm });
            }
          });
          if (unique.length > 3) {
            var primary = unique.filter(function (c) { return c.value === '#a01f7f'; });
            var others = unique.filter(function (c) { return c.value !== '#a01f7f'; });
            SITE_COLORS = primary.concat(others.slice(0, 7));
          }
        }
      })
      .catch(function () { /* fallback sur la palette par défaut */ });
  } catch (e) { /* non bloquant */ }
})();

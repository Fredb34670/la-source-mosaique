// Widget Decap CMS "html" : éditeur visuel (WYSIWYG)
// Objectif : édition ergonomique respectant la charte graphique du site.

(function () {
  'use strict';

  if (typeof CMS === 'undefined' || typeof createClass === 'undefined' || typeof h === 'undefined') return;

  function rgbToHex(rgb) {
    var m = String(rgb).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (!m) return null;
    function two(n) { return ('0' + parseInt(n, 10).toString(16)).slice(-2); }
    return '#' + two(m[1]) + two(m[2]) + two(m[3]);
  }

  function normalizeHex(value) {
    var v = String(value || '').trim();
    if (v.charAt(0) === '#') v = v.slice(1);
    if (!/^[0-9a-fA-F]{3}$/.test(v) && !/^[0-9a-fA-F]{6}$/.test(v)) return null;
    if (v.length === 3) v = v.charAt(0) + v.charAt(0) + v.charAt(1) + v.charAt(1) + v.charAt(2) + v.charAt(2);
    return '#' + v.toLowerCase();
  }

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
      try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) {}
      this.syncFromProps();
    },
    syncFromProps: function () {
      if (!this.editor) return;
      var html = this.props.value == null ? '' : String(this.props.value);
      if (this.editor.innerHTML !== html) this.editor.innerHTML = html;
    },
    exec: function (command, arg) {
      if (!this.editor) return;
      this.editor.focus();
      document.execCommand(command, false, arg || null);
      this.emit();
    },
    emit: function () {
      if (!this.editor) return;
      this.props.onChange(this.editor.innerHTML);
    },
    applyColor: function (color) {
      if (this.editor) this.editor.focus();
      document.execCommand('styleWithCSS', false, true);
      document.execCommand('foreColor', false, color);
      this.emit();
    },
    detectCurrentColor: function () {
      var sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return null;
      var node = sel.getRangeAt(0).startContainer;
      if (node.nodeType === 3) node = node.parentElement;
      var style = window.getComputedStyle(node);
      return rgbToHex(style.color);
    },
    toolbarSection: function (label, children) {
      return h('div', { style: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px', padding: '6px 0', borderBottom: '1px solid #eee' } },
        h('span', { style: { fontSize: '10px', fontWeight: 'bold', color: '#8a8a8a', textTransform: 'uppercase', minWidth: '100px' } }, label),
        ...children
      );
    },
    button: function (label, title, command, arg) {
      var self = this;
      return h('button', {
        type: 'button',
        title: title,
        onMouseDown: function (e) { e.preventDefault(); },
        onClick: function () { self.exec(command, arg); },
        style: {
          background: '#fff',
          border: '1px solid #c9c9c9',
          borderRadius: '4px',
          cursor: 'pointer',
          fontSize: '13px',
          lineHeight: '1',
          minWidth: '30px',
          padding: '7px 9px',
        },
      }, label);
    },
    render: function () {
      var self = this;
      return h('div', { className: this.props.classNameWrapper },
        h('div', { style: { marginBottom: '8px' } },
          this.toolbarSection('Mise en forme', [
            this.button('G', 'Gras', 'bold'),
            this.button('I', 'Italique', 'italic'),
            this.button('U', 'Souligné', 'underline'),
            this.button('H3', 'Titre', 'formatBlock', 'H3'),
            this.button('P', 'Normal', 'formatBlock', 'P')
          ]),
          this.toolbarSection('Couleurs utilisées', [
            ...SITE_COLORS.map(c => h('button', {
              onClick: () => self.applyColor(c.value),
              style: { background: c.value, width: '20px', height: '20px', border: '1px solid #999', borderRadius: '3px', cursor: 'pointer' }
            })),
            // Bouton "Couleur sélectionnée" (Sélecteur système)
            h('div', {
              title: 'Couleur sélectionnée (Choisir librement)',
              style: {
                position: 'relative', width: '24px', height: '24px', border: '1px solid #999', borderRadius: '3px',
                display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', marginLeft: '8px'
              },
              onClick: function(e) {
                var input = document.createElement('input');
                input.type = 'color';
                input.onchange = (ev) => self.applyColor(ev.target.value);
                input.click();
              }
            }, h('span', { style: { fontSize: '12px', fontWeight: 'bold' } }, 'A'))
          ])
        ),
        h('div', {
          ref: el => self.editor = el,
          contentEditable: true,
          className: 'html-widget-editor',
          onInput: () => self.emit(),
          style: { border: '1px solid #c9c9c9', borderRadius: '4px', padding: '10px', minHeight: '150px' }
        })
      );
    }
  });

  var HtmlPreview = createClass({
    render: function () {
      return h('div', { dangerouslySetInnerHTML: { __html: this.props.value || '' } });
    },
  });

  CMS.registerWidget('html', HtmlControl, HtmlPreview);
})();

// theme-boot.js — roda ANTES da página renderizar (síncrono; mantenha pequeno).
// Restaura cores e wallpaper do último tema usado (cache gravado pelo theme.js) pra não piscar.
// O título em imagem e a moldura são aplicados pelo theme.js, depois que a página existe.
(function () {
  try {
    var id = new URLSearchParams(location.search).get('tema') || localStorage.getItem('to_entediado_theme');
    if (id === 'light') id = 'claro'; else if (id === 'dark') id = 'escuro';
    var c = JSON.parse(localStorage.getItem('to_entediado_theme_cache') || 'null');
    if (!c || (id && c.id !== id)) return;

    var r = document.documentElement;
    for (var k in c.vars) r.style.setProperty(k, c.vars[k]);
    r.style.colorScheme = c.tipo === 'claro' ? 'light' : 'dark';
    r.dataset.tema = c.id;

    if (c.fundo && c.fundo.arquivo) {
      var url = new URL(c.fundo.arquivo, document.baseURI).href;
      var p = Number(c.fundo.pelicula);
      if (!isFinite(p)) p = 0.5;
      p = Math.max(0, Math.min(1, p));
      var cor = c.tipo === 'claro' ? '255,255,255' : '0,0,0';
      var bg = 'linear-gradient(rgba(' + cor + ',' + p + '),rgba(' + cor + ',' + p + ')), url("' + url + '")';
      // o script está no <head>: a camada é criada quando o <body> existir
      document.addEventListener('DOMContentLoaded', function () {
        var f = document.getElementById('temaFundo');
        if (!f) { f = document.createElement('div'); f.id = 'temaFundo'; document.body.prepend(f); }
        f.style.backgroundImage = bg;
      }, { once: true });
    }
  } catch (e) { console.warn('[theme-boot] erro ao restaurar tema:', e); }
})();

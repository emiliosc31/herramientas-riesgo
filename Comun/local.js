/* Versión web: datos desde la carpeta datos/ del sitio (se actualiza cada día) y descargas directas. Sin IA. */
(function () {
  var M = window.DATOS || {};
  var ORIG = window.fetch.bind(window);
  var BASE = '../datos/';
  var LOCAL = {"panel": "../Panel%20de%20rutas/index.html", "evaluador": "../Evaluador/index.html", "manual_panel": "../Manuales/Manual%20del%20panel%20de%20rutas.html", "manual_evaluador": "../Manuales/Manual%20del%20Evaluador.html"};
  function json(o) { return new Response(JSON.stringify(o), {headers: {'Content-Type': 'application/json'}}); }
  window.fetch = function (u) {
    var k = String(u).split('?')[0].replace(/^\.\//, '');
    if (Object.prototype.hasOwnProperty.call(M, k)) return Promise.resolve(json(M[k]));
    return ORIG(BASE + k, {cache: 'no-cache'}).then(function (r) {
      if (!r.ok) throw new TypeError('Sin datos: ' + k);
      if (k !== 'rutas.json') return r;
      return r.json().then(function (d) {
        var e = Object.assign({}, d.enlaces || {}, LOCAL); delete e.guia; d.enlaces = e; return json(d);
      });
    });
  };
  function save(o) {
    var f = o.filename || 'archivo', t = /\.json$/.test(f) ? 'application/json' : /\.csv$/.test(f) ? 'text/csv;charset=utf-8' : 'text/html;charset=utf-8';
    var b = o.data instanceof Blob ? o.data : new Blob([o.data], {type: t});
    var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = f;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    return Promise.resolve();
  }
  window.claude = {use: function (n) { return n === 'downloads' ? Promise.resolve({save: save}) : Promise.reject(new Error('Versión web')); }};
  window.MODO_LOCAL = true;
})();

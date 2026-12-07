/* Sustituye a los servicios de Claude en la versión local: datos desde datos.js y descargas directas. Sin IA. */
(function () {
  var M = window.DATOS || {};
  window.fetch = function (u) {
    var k = String(u).split('?')[0].replace(/^\.\//, '');
    if (Object.prototype.hasOwnProperty.call(M, k)) return Promise.resolve(new Response(JSON.stringify(M[k]), {headers: {'Content-Type': 'application/json'}}));
    return Promise.reject(new TypeError('Sin datos locales: ' + k));
  };
  function save(o) {
    var f = o.filename || 'archivo', t = /\.json$/.test(f) ? 'application/json' : /\.csv$/.test(f) ? 'text/csv;charset=utf-8' : 'text/html;charset=utf-8';
    var b = o.data instanceof Blob ? o.data : new Blob([o.data], {type: t});
    var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = f;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    return Promise.resolve();
  }
  window.claude = {use: function (n) { return n === 'downloads' ? Promise.resolve({save: save}) : Promise.reject(new Error('Versión local')); }};
  window.MODO_LOCAL = true;
})();

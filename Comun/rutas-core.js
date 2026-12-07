/* Núcleo común del Panel de riesgo de rutas y del Evaluador de riesgo portuario.
   Las dos aplicaciones cargan este mismo archivo, así que calculan el riesgo de ruta igual.
   No toca la página: solo expone window.RutasCore. */
(function () {
  'use strict';
  var DIM = { geo: 'Geopolítico', pira: 'Piratería', crimen: 'Crimen organizado', seguro: 'Seguro', oper: 'Operativo' };
  var DIM_KEYS = ['geo', 'pira', 'crimen', 'seguro', 'oper'];
  /* Niveles de los puntos de paso (alerta) */
  var PASO = { 1: ['Bajo', '#2f7d55'], 2: ['Vigilancia', '#b07900'], 3: ['Alto', '#d0601a'], 4: ['Crítico', '#b52f27'] };
  /* Niveles de la puntuación de una ruta (mismos nombres que el Evaluador) */
  var NIVEL = ['Bajo', 'Moderado', 'Alto', 'Crítico'];
  var COLOR = ['#2f7d55', '#b07900', '#d0601a', '#b52f27'];
  var WDEF = { geo: 3, pira: 2, crimen: 3, seguro: 2, oper: 1 };
  var KN = 17;

  function clamp(x) { return Math.max(1, Math.min(5, x)); }

  /* Riesgo del Evaluador (0-100) → dimensión de crimen organizado (1-5).
     Con los umbrales de fábrica del Evaluador: bajo <20, moderado <40, alto <60, crítico ≥60. */
  function crimenFromEval(R) {
    if (R == null || !isFinite(R)) return null;
    return R < 20 ? 1 : R < 40 ? 2 : R < 60 ? 3 : R < 80 ? 4 : 5;
  }

  /* Puntuación de una ruta.
     opts.w: pesos por dimensión (0-5); opts.perfil: {vinc, lento, socio, valor};
     opts.evalR: riesgo medido con el Evaluador (0-100) o null. */
  function scoreRoute(r, opts) {
    opts = opts || {};
    var w = opts.w || WDEF, p = opts.perfil || {};
    var v = { geo: r.geo, pira: r.pira, crimen: r.crimen, seguro: r.seguro, oper: r.oper };
    var why = [];
    var redSea = r.pasos.indexOf('bab') >= 0 || r.pasos.indexOf('yeda') >= 0;
    if (p.vinc && redSea) { v.geo++; why.push('vínculos del cliente en la zona de ataques hutíes'); }
    if (p.lento && (r.pasos.indexOf('aden') >= 0 || r.pasos.indexOf('malaca') >= 0)) { v.pira++; why.push('buque vulnerable a abordaje'); }
    var ce = crimenFromEval(opts.evalR);
    if (ce != null) { v.crimen = ce; why.push('crimen organizado medido con el Evaluador (riesgo ' + Math.round(opts.evalR) + ')'); }
    else if (p.socio) { v.crimen++; why.push('proveedor en origen sin verificar'); }
    if (p.valor && v.seguro >= 3) { v.seguro++; why.push('carga de alto valor en zona de guerra'); }
    DIM_KEYS.forEach(function (k) { v[k] = clamp(v[k]); });
    var W = DIM_KEYS.reduce(function (a, k) { return a + (+w[k] || 0); }, 0) || 1;
    /* Media ponderada y peor riesgo con peso: una ruta con un solo riesgo muy alto no puede salir
       «baja» porque el resto sea bueno. Puntuación = (media + peor) / 2. */
    var media = DIM_KEYS.reduce(function (a, k) { return a + v[k] * (+w[k] || 0); }, 0) / W;
    var peor = Math.max.apply(null, DIM_KEYS.filter(function (k) { return (+w[k] || 0) > 0; }).map(function (k) { return v[k]; }).concat([1]));
    var score = (media + peor) / 2;
    var altos = DIM_KEYS.filter(function (k) { return v[k] >= 3; }).sort(function (a, b) { return v[b] - v[a]; });
    return { ruta: r, v: v, score: score, media: media, peor: peor, nivel: band(score), dias: r.mn / (KN * 24), why: why, altos: altos, crimenEval: ce != null };
  }
  function band(x) { return x < 2 ? 0 : x < 3 ? 1 : x < 3.8 ? 2 : 3; }

  /* Enlaces entre las dos aplicaciones: solo se admite un #nombre simple.
     #ruta-asia-suez  o  #ruta-asia-suez-r63 (63 = riesgo medido con el Evaluador) */
  function hashFor(id, R) {
    return '#ruta-' + String(id).replace(/_/g, '-') + (R != null && isFinite(R) ? '-r' + Math.round(R) : '');
  }
  function parseHash(h, rutas) {
    var m = /^#?ruta-([a-z0-9-]+?)(?:-r(\d{1,3}))?$/.exec(String(h || ''));
    if (!m) return null;
    var id = m[1].replace(/-/g, '_');
    var r = (rutas || []).find(function (x) { return x.id === id; });
    if (!r) return null;
    return { id: id, R: m[2] != null ? Math.min(100, +m[2]) : null };
  }

  /* Fiabilidad de la información con el sistema del Almirantazgo (OTAN, STANAG 2511):
     letra = fiabilidad de la fuente, número = credibilidad de la información. */
  var FUENTE = { A: 'Completamente fiable', B: 'Normalmente fiable', C: 'Bastante fiable', D: 'No suele ser fiable', E: 'No fiable', F: 'No se puede valorar' };
  var INFO = { 1: 'Confirmada por otras fuentes', 2: 'Probablemente cierta', 3: 'Posiblemente cierta', 4: 'Dudosa', 5: 'Improbable', 6: 'No se puede valorar' };
  function fiab(code) {
    var m = /^([A-F])([1-6])$/.exec(String(code || ''));
    return m ? { code: code, texto: 'Fuente ' + FUENTE[m[1]].toLowerCase() + ' (' + m[1] + '); información ' + INFO[m[2]].toLowerCase() + ' (' + m[2] + ')' } : null;
  }
  function fmtDias(d) { return d < 1 ? 'menos de 1' : fmtNum(d, 1); }
  function fmtNum(x, d) { return (d ? x.toFixed(d) : String(Math.round(x))).replace('.', ','); }
  function fmtDate(s) {
    if (!s) return '';
    var a = String(s).split('-').map(Number);
    return new Date(a[0], a[1] - 1, a[2]).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function safeUrl(u) { return /^https:\/\//.test(u || '') || /^http:\/\/localhost[:/]/.test(u || '') || /^\.\.?\/[^:]*$/.test(u || '') ? u : null; }
  function lc(s) { s = String(s || ''); return s.charAt(0).toLowerCase() + s.slice(1); }
  function lista(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1]; }
  function mtUrl(p) { return 'https://www.marinetraffic.com/en/ais/home/centerx:' + p.lon + '/centery:' + p.lat + '/zoom:8'; }

  /* Comprueba que los datos cargados tienen la forma esperada */
  function validar(d) {
    if (!d || !Array.isArray(d.pasos) || !d.rutas || !Array.isArray(d.rutas.rutas)) return false;
    var ids = {};
    d.pasos.forEach(function (p) { ids[p.id] = 1; });
    return d.rutas.rutas.every(function (r) { return Array.isArray(r.pasos) && r.pasos.every(function (p) { return ids[p]; }); });
  }

  window.RutasCore = {
    DIM: DIM, DIM_KEYS: DIM_KEYS, PASO: PASO, NIVEL: NIVEL, COLOR: COLOR, WDEF: WDEF, KN: KN,
    scoreRoute: scoreRoute, band: band, crimenFromEval: crimenFromEval, hashFor: hashFor, parseHash: parseHash,
    fmtNum: fmtNum, fmtDias: fmtDias, fiab: fiab, FUENTE: FUENTE, INFO: INFO, fmtDate: fmtDate, safeUrl: safeUrl, lc: lc, lista: lista, mtUrl: mtUrl, validar: validar
  };
})();

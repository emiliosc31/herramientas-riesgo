/* Enlace del Evaluador de riesgo portuario con el Panel de riesgo de rutas.
   Lee rutas.json (los mismos datos que el panel) y usa rutas-core.js para calcular el riesgo de la ruta
   igual que el panel. El Evaluador lo llama a través de window.RutasLink. */
(function () {
  'use strict';
  var C = window.RutasCore;
  var B = null, D = null, PB = {}, pendingHash = null, offer = null, failed = false, lastKey = '';

  function $(id) { return document.getElementById(id); }
  function el(tag, attrs) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k]; if (v == null || v === false) return;
      if (k === 'text') n.textContent = v; else if (k === 'style') n.style.cssText = v; else n.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) { var c = arguments[i]; if (c != null) n.append(c); }
    return n;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); }
  function ruta(id) { return D && D.rutas.rutas.find(function (r) { return r.id === id; }); }
  function chip(color, text) { return el('span', {class: 'pill', style: 'background:' + color, text: text}); }

  /* Riesgo de la ruta para la evaluación e, con el crimen organizado medido por el propio Evaluador */
  function scoreFor(e) {
    var r = ruta(e.rutaId); if (!r) return null;
    var R = B.calc(e).R;
    return C.scoreRoute(r, {perfil: {valor: e.fac && e.fac.impacto === 2}, evalR: R});
  }
  function panelHref(e) {
    if (!D || !C.safeUrl(D.enlaces.panel) || !e.rutaId) return null;
    return D.enlaces.panel + C.hashFor(e.rutaId, B.calc(e).R);
  }

  function aplicarRuta(e, r, nueva) {
    e.rutaId = r.id;
    if (!e.ruta) e.ruta = r.origen + ' → Algeciras · ' + r.nombre;
    if (!e.puerto) e.puerto = r.origen;
    if (nueva && r.origenEval != null && e.fac) e.fac.origen = r.origenEval;
    if (nueva) e.notas = (e.notas ? e.notas + '\n' : '') + 'Ruta elegida en el Panel de riesgo de rutas: ' + r.nombre + ' (datos de rutas a ' + C.fmtDate(D.asof) + '). Riesgo del puerto de origen propuesto por el panel: revísalo con fuentes abiertas.';
  }

  /* ---------- llegada desde el panel: #ruta-<id> ---------- */
  function handleHash() {
    if (!/^#ruta-/.test(location.hash)) return false;
    if (!D) { pendingHash = location.hash; return false; }
    var h = C.parseHash(location.hash, D.rutas.rutas);
    try { history.replaceState(null, '', '#evaluar'); } catch (x) { }
    if (!h) return false;
    var r = ruta(h.id);
    if (B.isDirty()) { offer = r.id; B.renderAll(); scrollToBox(); return false; }
    var e = B.blank(); aplicarRuta(e, r, true);
    B.openEval(e); B.markDirty();
    setMsg('Evaluación nueva para la ruta «' + r.nombre + '». Completa el resto y guárdala.');
    scrollToBox();
    return true;
  }
  function scrollToBox() { setTimeout(function () { var b = $('rutabox'); if (b) b.scrollIntoView({behavior: 'smooth', block: 'center'}); }, 120); }
  function setMsg(t) { var m = $('savemsg'); if (m) m.textContent = t; }

  /* ---------- coherencia entre la ruta y el puerto de origen ---------- */
  function nrm(t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function origenCoincide(e, r) {
    var donde = nrm((e.puerto || '') + ' ' + (e.ruta || ''));
    if (!donde.trim()) return true;
    return donde.indexOf(nrm(r.origen)) >= 0;
  }
  function check(e) {
    var out = [], x = D && scoreFor(e); if (!x) return out;
    if (!origenCoincide(e, x.ruta)) out.push(['e', 'La ruta del panel «' + x.ruta.nombre + '» sale de ' + x.ruta.origen + ', pero el envío sale de ' + (e.puerto || e.ruta) + '. Elige en el paso 1 una ruta que salga del puerto de origen.']);
    if (e.fecha && D.asof && e.fecha < D.asof) out.push(['w', 'Los datos de la ruta son del ' + C.fmtDate(D.asof) + ', posteriores a la fecha del informe (' + C.fmtDate(e.fecha) + '). Pon como fecha del informe la de emisión.']);
    return out;
  }

  /* ---------- paso 1: selector y ficha ---------- */
  function renderBox() {
    var box = $('rutabox'); if (!box) return;
    var e = B.cur;
    box.replaceChildren();
    if (!D) { if (failed) box.append(el('p', {class: 'note', text: 'No se pudieron cargar las rutas del panel. Recarga la página.'})); return; }
    if (offer && ruta(offer)) {
      var o = ruta(offer);
      var w = el('div', {class: 'warn'}, el('b', {text: 'Vienes del panel con la ruta «' + o.nombre + '». '}), 'La evaluación abierta tiene cambios sin guardar.');
      var a1 = el('button', {type: 'button', class: 'btn', text: 'Aplicarla a esta evaluación'});
      var a2 = el('button', {type: 'button', class: 'btn alt', text: 'Guardar antes y empezar otra'});
      var a3 = el('button', {type: 'button', class: 'btn alt', text: 'Ignorar'});
      a1.addEventListener('click', function () { aplicarRuta(B.cur, o, false); offer = null; B.fill(); B.markDirty(); B.renderAll(); });
      a2.addEventListener('click', function () { setMsg('Pulsa «Guardar en la cartera» y vuelve a abrir el enlace desde el panel.'); offer = null; B.renderAll(); });
      a3.addEventListener('click', function () { offer = null; B.renderAll(); });
      w.append(el('div', {class: 'row', style: 'margin-top:8px'}, a1, a2, a3));
      box.append(w);
    }
    var sel = el('select', {id: 'rutasel', 'aria-describedby': 'rutahint'});
    sel.append(el('option', {value: '', text: 'Sin ruta del panel'}));
    D.rutas.corredores.forEach(function (c) {
      var g = el('optgroup', {label: c.nombre});
      D.rutas.rutas.filter(function (r) { return r.corredor === c.id; }).forEach(function (r) { g.append(el('option', {value: r.id, text: r.nombre + ' · desde ' + r.origen})); });
      sel.append(g);
    });
    sel.value = e.rutaId || '';
    sel.addEventListener('change', function () {
      var r = ruta(sel.value);
      if (r) aplicarRuta(B.cur, r, false); else B.cur.rutaId = '';
      B.fill(); B.markDirty(); B.renderAll();
    });
    box.append(el('label', {class: 'f', style: 'margin-top:12px', for: 'rutasel', text: 'Ruta marítima (del Panel de riesgo de rutas)'}), sel,
      el('p', {class: 'note', id: 'rutahint', text: 'Enlaza la evaluación con una ruta del panel: el informe incluirá el riesgo geopolítico, de piratería y de seguros de la ruta. No cambia la cifra de riesgo de contaminación.'}));
    var x = scoreFor(e); if (!x) return;
    var r = x.ruta, lv = x.nivel;
    if (!origenCoincide(e, r)) {
      var alt = D.rutas.rutas.filter(function (y) { return nrm((e.puerto || '') + ' ' + (e.ruta || '')).indexOf(nrm(y.origen)) >= 0; });
      box.append(el('div', {class: 'warn'}, el('b', {text: 'Esta ruta sale de ' + r.origen + ', no del puerto de origen del envío. '}),
        alt.length ? 'Rutas del panel que salen de tu origen: ' + alt.map(function (y) { return y.nombre; }).join('; ') + '.' : 'El panel no tiene una ruta desde ese puerto: deja «Sin ruta del panel» o elige la más parecida y explícalo en las notas.'));
    }
    var legs = el('div', {class: 'chips'});
    r.pasos.forEach(function (id) { var p = PB[id]; legs.append(el('span', {class: 'chip', style: 'cursor:default;border-color:' + C.PASO[p.nivel][1], text: p.paso + ' · ' + C.PASO[p.nivel][0]})); });
    var href = panelHref(e);
    box.append(el('div', {class: 'layer', style: 'padding:12px 14px'},
      el('div', {class: 'row', style: 'justify-content:space-between'}, el('b', {text: 'Riesgo de la ruta: ' + C.fmtNum(x.score, 1) + ' sobre 5'}), chip(C.COLOR[lv], C.NIVEL[lv])),
      el('p', {class: 'muted', style: 'font-size:14px;margin:6px 0', text: r.nota}), legs,
      el('p', {class: 'muted', style: 'font-size:13px;margin:8px 0 0', text: (x.dias < 1 ? 'Menos de 1 día' : 'Unos ' + Math.round(x.dias) + ' días') + ' a ' + C.KN + ' nudos · datos de rutas a ' + C.fmtDate(D.asof) + '. El crimen organizado de la ruta toma el riesgo de esta evaluación.'}),
      href ? el('a', {class: 'btn alt', style: 'margin-top:10px', href: href, text: 'Ver y comparar en el panel de rutas'}) : null));
  }

  /* ---------- resultado (columna derecha) ---------- */
  function renderRes() {
    var box = $('rutares'); if (!box) return;
    var e = B.cur, x = D && scoreFor(e);
    box.hidden = !x; box.replaceChildren(); if (!x) return;
    var otros = x.altos.filter(function (k) { return k !== 'crimen'; });
    box.append.apply(box, [el('strong', {text: 'Riesgo de la ruta marítima'}),
      el('div', {class: 'row'}, chip(C.COLOR[x.nivel], C.fmtNum(x.score, 1) + ' / 5 · ' + C.NIVEL[x.nivel]), el('span', {class: 'muted', style: 'font-size:14px', text: x.ruta.nombre})),
      otros.length ? el('div', {class: 'warn'}, 'La ruta tiene además riesgo alto ' + C.lista(otros.map(function (k) { return {geo: 'geopolítico', pira: 'de piratería', seguro: 'de seguro', oper: 'operativo'}[k]; })) + ', que esta cifra de 0 a 100 no recoge: ', panelHref(e) ? el('a', {href: panelHref(e), text: 'ver medidas en el panel'}) : 'ver el panel de rutas', '.') : null].filter(Boolean));
  }

  /* ---------- texto para la IA ---------- */
  function summary(e) {
    var x = D && scoreFor(e); if (!x) return '';
    var r = x.ruta;
    return 'RUTA MARÍTIMA (Panel de riesgo de rutas, datos a ' + C.fmtDate(D.asof) + '): ' + r.nombre + ', desde ' + r.origen + ', ' + (x.dias < 1 ? 'menos de 1 día' : 'unos ' + Math.round(x.dias) + ' días') + '. Riesgo de la ruta ' + C.fmtNum(x.score, 1) + '/5 (' + C.NIVEL[x.nivel].toLowerCase() + '): ' +
      C.DIM_KEYS.map(function (k) { return C.DIM[k].toLowerCase() + ' ' + x.v[k]; }).join(', ') + '. Puntos de paso: ' +
      r.pasos.map(function (id) { var p = PB[id]; return p.paso + ' (' + C.PASO[p.nivel][0].toLowerCase() + ': ' + p.resumen + ' Fuente: ' + p.fuente + ')'; }).join('; ') + '.';
  }

  /* ---------- sección del informe de consultoría ---------- */
  function reportSection(e) {
    var x = D && scoreFor(e); if (!x) return '';
    var r = x.ruta;
    var col = function (lv) { return C.COLOR[lv]; };
    var pill = function (t, c) { return '<span class="pill" style="background:' + c + '">' + esc(t) + '</span>'; };
    var inc = D.incidentes.filter(function (i) { return r.pasos.indexOf(i.paso) >= 0; }).slice(0, 6);
    var otros = x.altos.filter(function (k) { return k !== 'crimen'; });
    var med = D.medidas.filter(function (m) { return otros.indexOf(m.riesgo) >= 0; });
    var h = '<h2>Riesgo de la ruta marítima</h2>';
    h += '<p>El envío sigue la ruta <b>' + esc(C.lc(r.nombre)) + '</b> desde ' + esc(r.origen) + ', con unas ' + esc(r.mn.toLocaleString('es-ES')) + ' millas náuticas y ' + (x.dias < 1 ? 'menos de 1 día' : Math.round(x.dias) + ' días') + ' de tránsito a ' + C.KN + ' nudos. Su riesgo de ruta es de <b>' + C.fmtNum(x.score, 1) + ' sobre 5</b> ' + pill(C.NIVEL[x.nivel], col(x.nivel)) + ', según el Panel de riesgo de rutas (datos a ' + esc(C.fmtDate(D.asof)) + '). El crimen organizado se ha tomado del riesgo residual de esta evaluación.</p>';
    h += '<table><tr><th>Riesgo</th>' + C.DIM_KEYS.map(function (k) { return '<th>' + esc(C.DIM[k]) + '</th>'; }).join('') + '</tr><tr><td>Valor (1 a 5)</td>' + C.DIM_KEYS.map(function (k) { return '<td>' + x.v[k] + '</td>'; }).join('') + '</tr></table>';
    h += '<table><tr><th>Punto de paso</th><th>Nivel</th><th>Situación</th><th>Fuente</th></tr>' + r.pasos.map(function (id) {
      var p = PB[id];
      return '<tr><td>' + esc(p.paso) + '</td><td>' + pill(C.PASO[p.nivel][0], C.PASO[p.nivel][1]) + '</td><td>' + esc(p.resumen) + '</td><td>' + (C.safeUrl(p.url) ? '<a href="' + esc(p.url) + '">' + esc(p.fuente) + '</a>' : esc(p.fuente)) + ', ' + esc(C.fmtDate(p.fecha)) + '</td></tr>';
    }).join('') + '</table>';
    if (inc.length) h += '<h3>Incidentes recientes en la ruta</h3><table><tr><th>Fecha</th><th>Zona</th><th>Incidente</th></tr>' + inc.map(function (i) { return '<tr><td>' + esc(C.fmtDate(i.fecha)) + '</td><td>' + esc(i.zona) + '</td><td>' + esc(i.titulo) + ' <span class="m">(' + esc(i.fuente) + ')</span></td></tr>'; }).join('') + '</table>';
    if (med.length) h += '<h3>Medidas de ruta recomendadas</h3><div class="box">Estas medidas tratan los riesgos de la ruta que no son de crimen organizado (' + otros.map(function (k) { return esc(C.DIM[k].toLowerCase()); }).join(', ') + ') y complementan el plan de acción de este informe.</div><ul>' + med.map(function (m) { return '<li><b>' + esc(m.titulo) + '</b> (' + esc(m.quien) + '). ' + esc(m.texto) + '</li>'; }).join('') + '</ul>';
    return h;
  }

  /* Solo se redibuja si cambia algo que se ve: así un clic no pierde su botón cuando otro campo
     dispara un redibujado al perder el foco. */
  function render() {
    var e = B && B.cur; if (!e) return;
    var key = JSON.stringify([!!D, failed, offer, e.rutaId || '', e.puerto || '', e.ruta || '', D && e.rutaId ? B.calc(e).R : null, e.fac && e.fac.impacto, D && D.enlaces.panel]);
    var box = $('rutabox');
    if (key === lastKey && box && box.childNodes.length) return;
    lastKey = key; renderBox(); renderRes();
  }

  function init(bridge) {
    B = bridge;
    if (!C) return;
    fetch('rutas.json', {cache: 'no-cache'}).then(function (r) { return r.json(); }).then(function (d) {
      if (!C.validar(d)) throw new Error('forma');
      D = d; D.pasos.forEach(function (p) { PB[p.id] = p; });
      var help = $('rutahelp');
      if (help && C.safeUrl(D.enlaces.panel)) help.replaceChildren('Para el riesgo de la ruta (conflictos, piratería, seguros y tiempos): ', el('a', {href: D.enlaces.panel, text: 'Panel de riesgo de rutas'}), '.');
      if (pendingHash || /^#ruta-/.test(location.hash)) { pendingHash = null; if (!handleHash()) B.renderAll(); }
      else B.renderAll();
    }).catch(function () { D = null; failed = true; render(); });
  }

  window.RutasLink = {init: init, render: render, handleHash: handleHash, summary: summary, reportSection: reportSection, scoreFor: scoreFor, check: check};
})();

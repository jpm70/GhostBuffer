/* GhostBuffer · juego.js — puzle de paquetes que caen en el búfer de memoria, con malware que limpiar.
 * Pensado para la tele (Chrome 53, GPU modesta): lienzo de 480×270 que el navegador amplía, todo el pixel art
 * precalculado y el texto en una capa nítida aparte.
 * Un Fantasma en el Sistema · https://unfantasmaenelsistema.com
 */
(function () {
  'use strict';
  var GB = window.GB, E = GB.Entrada, S = GB.Sonido, G = GB.G, C = GB.CELDA;
  var W = 480, H = 270, COLS = 10, FILAS = 22, OCULTAS = 2, BX = 180, BY = 15;
  var GRAV = [0, 50, 42, 35, 29, 24, 20, 17, 14, 12, 10, 9, 8, 7, 6, 5];
  var PUNTOS_LINEAS = [0, 100, 300, 500, 800, 1200];
  var BLOQUEO = 30, MAX_AJUSTES = 15, DAS = 11, ARR = 3;
  var FAMILIAS = ['virus', 'gusano', 'ransom', 'spy'];
  var params = new URLSearchParams(location.search);

  var lienzo = document.getElementById('juego'), ctx = lienzo.getContext('2d');
  var capaUI = document.getElementById('ui'), ui = capaUI.getContext('2d');
  var uiEsc = 2;
  var logo = new Image(); logo.src = 'img/logo.png';

  /* ---------- guardado ---------- */
  var CLAVE = 'ghostbuffer_v1';
  var guardado = (function () {
    var g = null;
    try { g = JSON.parse(localStorage.getItem(CLAVE)); } catch (e) {}
    if (!g || !g.mejores) { g = { abiertas: 1, mejores: {}, record: 0, recordLineas: 0 }; }
    return g;
  })();
  var todas = params.get('todo') === '1';   // solo pruebas: abre todo sin guardarlo
  function abiertas() { return todas ? GB.MISIONES.length : guardado.abiertas; }
  function guarda() { try { localStorage.setItem(CLAVE, JSON.stringify(guardado)); } catch (e) {} }

  /* ---------- pantalla ---------- */
  function ajusta() {
    var e = Math.min(window.innerWidth / W, window.innerHeight / H);
    var w = Math.floor(W * e), h = Math.floor(H * e);
    [lienzo, capaUI].forEach(function (c) { c.style.width = w + 'px'; c.style.height = h + 'px'; });
    uiEsc = Math.max(1, Math.min(5, Math.round(e * (window.devicePixelRatio || 1))));
    capaUI.width = W * uiEsc; capaUI.height = H * uiEsc;
  }
  window.addEventListener('resize', ajusta);
  ajusta();
  ctx.imageSmoothingEnabled = false;

  function texto(s, x, y, o) {
    o = o || {};
    ui.font = (o.negrita ? 'bold ' : '') + (o.tam || 8) + 'px "Trebuchet MS", Verdana, sans-serif';
    ui.textAlign = o.alin || 'left'; ui.textBaseline = 'top';
    if (o.sombra !== false) { ui.fillStyle = 'rgba(0,0,0,0.85)'; ui.fillText(s, x + 0.7, y + 0.7); }
    ui.fillStyle = o.color || '#fff'; ui.fillText(s, x, y);
  }
  function caja(x, y, w, h, fondo, borde) {
    ctx.fillStyle = fondo || 'rgba(2,6,23,0.82)'; ctx.fillRect(x, y, w, h);
    if (borde) { ctx.fillStyle = borde; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w - 1, y, 1, h); }
  }
  function reloj2(seg) {
    var m = Math.floor(seg / 60), s = Math.floor(seg - m * 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }
  function parrafo(s, x, y, ancho, o) {   // texto con saltos de línea automáticos (en la capa nítida)
    o = o || {}; ui.font = (o.negrita ? 'bold ' : '') + (o.tam || 8) + 'px "Trebuchet MS", Verdana, sans-serif';
    var pal = s.split(' '), linea = '', yy = y, alto = (o.tam || 8) * 1.35;
    for (var i = 0; i < pal.length; i++) {
      var prueba = linea ? linea + ' ' + pal[i] : pal[i];
      if (ui.measureText(prueba).width > ancho && linea) { texto(linea, x, yy, o); linea = pal[i]; yy += alto; }
      else { linea = prueba; }
    }
    if (linea) { texto(linea, x, yy, o); yy += alto; }
    return yy;
  }

  /* ---------- estado ---------- */
  var pantalla = 'titulo', reloj = 0, menuSel = 0, misionSel = 0;
  var modo = 'mision', idxMision = 0, mision = null, sector = null, fondo = null, capaCodigo = null, rejilla = null;
  var tablero, pieza, cola, bolsa, reserva, reservaUsada, caida, bloqueo, ajustes, dasDir, dasT;
  var limpiando, puntos, lineas, nivel, colocadas, purga, combo, tiempo, eliminados, fin, sacude;
  var parts = [], textos = [], aviso = null, avisoT = 0, rnd = Math.random, ultimaAccion = 0;
  var titulo = { piezas: [] };

  function vacio() { var t = [], r; for (r = 0; r < FILAS; r++) { t.push(nuevaFila()); } return t; }
  function nuevaFila() { var f = []; for (var c = 0; c < COLS; c++) { f.push(null); } return f; }
  function semillaRnd(s) { var g = G.semilla(s); return function () { return g(); }; }

  function cuentaMalware() {
    var n = { virus: 0, gusano: 0, ransom: 0, spy: 0, total: 0 };
    for (var r = 0; r < FILAS; r++) { for (var c = 0; c < COLS; c++) { var x = tablero[r][c]; if (x && x.t === 'm') { n[x.f]++; n.total++; } } }
    return n;
  }

  /* ---------- preparar una partida ---------- */
  function empieza(m, i) {
    modo = m; idxMision = i || 0;
    mision = modo === 'mision' ? GB.MISIONES[idxMision] : null;
    sector = modo === 'mision' ? GB.SECTORES[mision.sector] : GB.SINFIN;
    fondo = G.fondo(sector.tema, W, H);
    capaCodigo = sector.tema.tipo === 'codigo' ? G.lluviaCodigo(W, H, '#22c55e') : null;
    rejilla = G.rejilla(COLS, FILAS - OCULTAS, 'rgba(148,163,184,0.07)');
    tablero = vacio();
    rnd = modo === 'mision' ? semillaRnd(1000 + idxMision * 37) : Math.random;
    if (mision) { siembra(mision); }
    bolsa = []; cola = []; while (cola.length < 4) { cola.push(sacaDeBolsa()); }
    reserva = null; reservaUsada = false; limpiando = null; fin = null;
    puntos = 0; lineas = 0; nivel = mision ? mision.nivel : 1; colocadas = 0; purga = 0; combo = -1; tiempo = 0; eliminados = 0; sacude = 0;
    parts = []; textos = []; aviso = null; avisoT = 0; dasDir = 0; dasT = 0;
    rnd = Math.random;   // a partir de aquí, la partida no es repetible (solo el tablero inicial lo es)
    saca();
    pantalla = 'juego';
    S.toca(sector.musica);
  }
  // tablero inicial de la misión: filas de datos corruptos con huecos y el malware incrustado
  function siembra(m) {
    var r, c, prev = -1, celdas = [];
    for (var k = 0; k < m.filas; k++) {
      r = FILAS - 1 - k;
      var hueco = Math.floor(rnd() * COLS);
      if (hueco === prev && rnd() < 0.75) { hueco = (hueco + 2 + Math.floor(rnd() * (COLS - 3))) % COLS; }
      prev = hueco;
      for (c = 0; c < COLS; c++) {
        if (c === hueco) { continue; }
        tablero[r][c] = { t: 'b', v: Math.floor(rnd() * 4) };
        celdas.push([r, c]);
      }
    }
    for (var i = celdas.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = celdas[i]; celdas[i] = celdas[j]; celdas[j] = t; }
    var porFila = {}, lista = [];
    ['ransom', 'gusano', 'spy', 'virus'].forEach(function (f) { for (var q = 0; q < m[f]; q++) { lista.push(f); } });
    lista.forEach(function (f) {
      for (var q = 0; q < celdas.length; q++) {
        var rc = celdas[q];
        if ((porFila[rc[0]] || 0) >= 2 || (f !== 'virus' && rc[0] < FILAS - m.filas + 1 && m.filas > 2) || tablero[rc[0]][rc[1]].t === 'm') { continue; }
        tablero[rc[0]][rc[1]] = { t: 'm', f: f, bloq: f === 'ransom' };
        porFila[rc[0]] = (porFila[rc[0]] || 0) + 1;
        celdas.splice(q, 1);
        return;
      }
    });
  }
  function sacaDeBolsa() {
    if (!bolsa.length) {
      for (var i = 0; i < G.PIEZAS.length; i++) { bolsa.push(i); }
      for (var k = bolsa.length - 1; k > 0; k--) { var j = Math.floor(rnd() * (k + 1)), t = bolsa[k]; bolsa[k] = bolsa[j]; bolsa[j] = t; }
    }
    return bolsa.pop();
  }
  function creaPieza(k) {
    var d = G.PIEZAS[k], cel = d.c.map(function (p) { return [p[0], p[1]]; }), maxY = 0;
    cel.forEach(function (p) { maxY = Math.max(maxY, p[1]); });
    return { k: k, c: cel, n: d.n, x: Math.floor((COLS - d.n) / 2), y: OCULTAS - maxY };
  }
  function saca(k) {
    if (k === undefined) { k = cola.shift(); cola.push(sacaDeBolsa()); }
    pieza = creaPieza(k);
    caida = 0; bloqueo = 0; ajustes = 0;
    if (choca(pieza.c, pieza.x, pieza.y)) {
      if (!choca(pieza.c, pieza.x, pieza.y - 1)) { pieza.y--; }
      else { pierde(); }
    }
  }

  /* ---------- movimiento ---------- */
  function choca(cel, x, y) {
    for (var i = 0; i < cel.length; i++) {
      var cx = x + cel[i][0], cy = y + cel[i][1];
      if (cx < 0 || cx >= COLS || cy >= FILAS) { return true; }
      if (cy >= 0 && tablero[cy][cx]) { return true; }
    }
    return false;
  }
  function mueve(dx, dy) {
    if (!choca(pieza.c, pieza.x + dx, pieza.y + dy)) {
      pieza.x += dx; pieza.y += dy;
      if (dx && enSuelo() && ajustes < MAX_AJUSTES) { bloqueo = 0; ajustes++; }
      return true;
    }
    return false;
  }
  function enSuelo() { return choca(pieza.c, pieza.x, pieza.y + 1); }
  var AJUSTE_GIRO = [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0], [-1, -1], [1, -1], [0, -2]];
  function gira(dir) {
    var d = G.PIEZAS[pieza.k];
    if (d.fija) { return; }
    var n = pieza.n, nc = pieza.c.map(function (p) { return dir > 0 ? [n - 1 - p[1], p[0]] : [p[1], n - 1 - p[0]]; });
    for (var i = 0; i < AJUSTE_GIRO.length; i++) {
      var a = AJUSTE_GIRO[i];
      if (!choca(nc, pieza.x + a[0], pieza.y + a[1])) {
        pieza.c = nc; pieza.x += a[0]; pieza.y += a[1];
        if (enSuelo() && ajustes < MAX_AJUSTES) { bloqueo = 0; ajustes++; }
        S.sfx('girar');
        return;
      }
    }
  }
  function yProyeccion() { var y = pieza.y; while (!choca(pieza.c, pieza.x, y + 1)) { y++; } return y; }

  /* ---------- fijar la pieza y resolver ---------- */
  function fija(duro) {
    var colocadasAhora = [], arriba = true;
    pieza.c.forEach(function (p) {
      var cx = pieza.x + p[0], cy = pieza.y + p[1];
      if (cy >= 0) { tablero[cy][cx] = { t: 'd', p: pieza.k }; colocadasAhora.push([cy, cx]); }
      if (cy >= OCULTAS) { arriba = false; }
    });
    S.sfx(duro ? 'soltar' : 'caer');
    if (duro) { sacude = Math.max(sacude, 3); }
    if (arriba) { pierde(); return; }
    // ransomware: tocarlo con un paquete lo descifra
    var descifrados = 0;
    colocadasAhora.forEach(function (rc) {
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
        var r = rc[0] + d[0], c = rc[1] + d[1];
        if (r < 0 || r >= FILAS || c < 0 || c >= COLS) { return; }
        var x = tablero[r][c];
        if (x && x.t === 'm' && x.f === 'ransom' && x.bloq) {
          x.bloq = false; descifrados++;
          chispas(BX + c * C + C / 2, BY + (r - OCULTAS) * C + C / 2, '#facc15', 10);
        }
      });
    });
    if (descifrados) { S.sfx('descifra'); flota('¡Descifrado!', '#facc15'); }
    colocadas++;
    pieza = null;
    var llenas = filasLlenas();
    if (llenas.length) { limpiando = { filas: llenas, t: 0 }; }
    else { combo = -1; despues(); }
  }
  function filasLlenas() {
    var l = [];
    for (var r = 0; r < FILAS; r++) {
      var llena = true;
      for (var c = 0; c < COLS; c++) { var x = tablero[r][c]; if (!x || (x.t === 'm' && x.bloq)) { llena = false; break; } }
      if (llena) { l.push(r); }
    }
    return l;
  }
  function borraFilas(l) {
    var mal = 0;
    l.forEach(function (r) {
      for (var c = 0; c < COLS; c++) {
        var x = tablero[r][c], px = BX + c * C + C / 2, py = BY + (r - OCULTAS) * C + C / 2;
        if (x && x.t === 'm') { mal++; chispas(px, py, G.MALWARE[x.f].color, 14); }
        else if (x && x.t === 'd') { chispas(px, py, G.PIEZAS[x.p].col, 3); }
        else { chispas(px, py, '#9ca3af', 2); }
      }
    });
    var nuevo = [], r;
    for (r = 0; r < FILAS; r++) { if (l.indexOf(r) < 0) { nuevo.push(tablero[r]); } }
    while (nuevo.length < FILAS) { nuevo.unshift(nuevaFila()); }
    tablero = nuevo;
    return mal;
  }
  function terminaLimpieza() {
    var n = limpiando.filas.length, mal = borraFilas(limpiando.filas);
    limpiando = null;
    combo++;
    var p = PUNTOS_LINEAS[Math.min(n, 5)] * nivel + mal * 200 * nivel + (combo > 0 ? combo * 50 * nivel : 0);
    puntos += p; lineas += n; eliminados += mal;
    purga = Math.min(100, purga + n * 10 + mal * 6);
    S.sfx('linea' + Math.min(4, n));
    if (mal) { setTimeout(function () { S.sfx('malware'); }, 120); }
    var nombres = ['', '', '¡Doble!', '¡Triple!', '¡Cuádruple!', '¡Quíntuple!'];
    if (n >= 2) { flota(nombres[n], n >= 4 ? '#fde047' : '#67e8f9'); }
    if (mal) { flota(mal === 1 ? '¡Malware eliminado!' : '¡' + mal + ' malware eliminados!', '#4ade80'); }
    if (combo > 0) { flota('Cadena x' + (combo + 1), '#f0abfc'); }
    if (n >= 4) { sacude = 10; }
    if (modo === 'sinfin') {
      var nv = 1 + Math.floor(lineas / 10);
      if (nv > nivel && nivel < GRAV.length - 1) { nivel = Math.min(GRAV.length - 1, nv); S.sfx('nivel'); ponAviso('¡Nivel ' + nivel + '!', 90); }
    }
    despues();
  }
  // tras cada pieza: comprobar victoria, réplicas del gusano y subida de filas, y sacar la siguiente
  function despues() {
    var n = cuentaMalware();
    if (modo === 'mision' && n.total === 0) { gana(); return; }
    var sube = false;
    if (modo === 'mision' && n.gusano > 0 && mision.gusanoCada) {
      if (colocadas % mision.gusanoCada === 0) { sube = 'gusano'; }
      else if ((colocadas + 1) % mision.gusanoCada === 0) { ponAviso('¡El gusano se va a replicar!', 70); S.sfx('aviso'); }
    }
    if (modo === 'sinfin') {
      var cada = Math.max(7, 18 - nivel);
      if (colocadas % cada === 0) { sube = n.gusano > 0 ? 'gusano' : 'ataque'; }
      else if ((colocadas + 1) % cada === 0) { ponAviso(n.gusano > 0 ? '¡El gusano se va a replicar!' : '¡Llega un ataque!', 70); S.sfx('aviso'); }
    }
    if (sube) {
      subeFila(sube);
      if (fin) { return; }
    }
    reservaUsada = false;
    saca();
  }
  function subeFila(tipo) {
    for (var c = 0; c < COLS; c++) { if (tablero[0][c]) { pierde(); return; } }
    var hayGusano = cuentaMalware().gusano > 0;
    tablero.shift();
    var f = nuevaFila(), hueco = Math.floor(rnd() * COLS), pos = hueco;
    for (c = 0; c < COLS; c++) { if (c !== hueco) { f[c] = { t: 'b', v: Math.floor(rnd() * 4) }; } }
    while (pos === hueco) { pos = Math.floor(rnd() * COLS); }
    var fam = 'virus';
    if (modo === 'sinfin') {
      var x = rnd();
      fam = nivel >= 7 && x < 0.12 ? 'spy' : nivel >= 5 && x < 0.3 ? 'ransom' : nivel >= 3 && x < 0.45 ? 'gusano' : 'virus';
      if (hayGusano && fam === 'gusano') { fam = 'virus'; }
    }
    f[pos] = { t: 'm', f: fam, bloq: fam === 'ransom' };
    tablero.push(f);
    sacude = 8;
    S.sfx('gusano');
    ponAviso(tipo === 'gusano' ? '¡El gusano se ha replicado!' : '¡Ataque! Sube una fila infectada', 80);
  }
  function usaPurga() {
    if (purga < 100 || limpiando || !pieza) { if (purga < 100) { S.sfx('no'); } return; }
    purga = 0;
    var mal = 0, r, c;
    for (r = FILAS - 2; r < FILAS; r++) {
      for (c = 0; c < COLS; c++) {
        var x = tablero[r][c];
        if (x) { chispas(BX + c * C + C / 2, BY + (r - OCULTAS) * C + C / 2, x.t === 'm' ? G.MALWARE[x.f].color : '#67e8f9', x.t === 'm' ? 12 : 3); if (x.t === 'm') { mal++; } }
      }
    }
    tablero.splice(FILAS - 2, 2);
    tablero.unshift(nuevaFila()); tablero.unshift(nuevaFila());
    while (choca(pieza.c, pieza.x, pieza.y) && pieza.y > -4) { pieza.y--; }
    eliminados += mal; puntos += mal * 100 * nivel;
    S.sfx('purga'); sacude = 8; destello = 10;
    flota('¡Purga!' + (mal ? ' ' + mal + ' malware' : ''), '#67e8f9');
    if (modo === 'mision' && cuentaMalware().total === 0) { pieza = null; gana(); }
  }
  var destello = 0;
  function reservar() {
    if (reservaUsada) { S.sfx('no'); return; }
    var k = pieza.k;
    if (reserva === null) { reserva = k; saca(); }
    else { var otra = reserva; reserva = k; saca(otra); }
    reservaUsada = true;
    S.sfx('reserva');
  }
  function gana() {
    fin = { gana: true, t: 0 };
    var bonus = Math.max(0, Math.round((300 - tiempo) * 10)) * (mision ? mision.nivel : 1);
    fin.bonus = bonus; puntos += bonus;
    var prev = guardado.mejores[idxMision] || 0;
    fin.record = puntos > prev;
    if (fin.record) { guardado.mejores[idxMision] = puntos; }
    if (idxMision + 2 > guardado.abiertas && idxMision + 1 < GB.MISIONES.length) { guardado.abiertas = idxMision + 2; fin.abre = true; }
    guarda();
    S.para(); S.sfx('limpio'); setTimeout(function () { S.toca('victoria'); }, 500);
    flota('¡Sistema limpio!', '#4ade80');
  }
  function pierde() {
    if (fin) { return; }
    fin = { gana: false, t: 0 };
    if (modo === 'sinfin') {
      fin.record = puntos > guardado.record;
      if (fin.record) { guardado.record = puntos; }
      guardado.recordLineas = Math.max(guardado.recordLineas || 0, lineas);
      guarda();
    }
    pieza = null;
    S.para(); S.toca('derrota');
    sacude = 14;
  }

  /* ---------- efectos ---------- */
  function chispas(x, y, col, n) {
    for (var i = 0; i < n && parts.length < 160; i++) {
      parts.push({ x: x, y: y, vx: (Math.random() - 0.5) * 3.2, vy: -Math.random() * 2.6 - 0.4, v: 24 + Math.random() * 20, col: col });
    }
  }
  function flota(s, col) { textos.push({ s: s, col: col, t: 0, y: 0 }); if (textos.length > 4) { textos.shift(); } }
  function ponAviso(s, t) { aviso = s; avisoT = t || 90; }

  /* ---------- paso de juego ---------- */
  function pasoJuego() {
    if (avisoT > 0) { avisoT--; }
    if (sacude > 0) { sacude--; }
    if (destello > 0) { destello--; }
    pasoEfectos();
    if (fin) {
      fin.t++;
      if (fin.t > (fin.gana ? 110 : 90)) { pantalla = 'fin'; menuSel = 0; }
      return;
    }
    if (E.recien('pausa')) { pantalla = 'pausa'; menuSel = 0; S.sfx('menu'); return; }
    tiempo += 1 / 60;
    if (limpiando) {
      if (++limpiando.t >= 20) { terminaLimpieza(); }
      return;
    }
    if (!pieza) { return; }
    if (E.recien('reserva')) { reservar(); return; }
    if (E.recien('purga')) { usaPurga(); if (!pieza) { return; } }
    if (E.recien('girarD')) { gira(1); }
    if (E.recien('girarI')) { gira(-1); }
    // movimiento lateral con repetición automática al mantener
    var d = (E.pulsa('izq') ? -1 : 0) + (E.pulsa('der') ? 1 : 0);
    if (d !== dasDir) { dasDir = d; dasT = 0; if (d && mueve(d, 0)) { S.sfx('mover'); } }
    else if (d) { dasT++; if (dasT >= DAS && (dasT - DAS) % ARR === 0 && mueve(d, 0)) { S.sfx('mover'); } }
    if (E.recien('soltar')) {
      var y0 = pieza.y, y1 = yProyeccion();
      pieza.y = y1; puntos += (y1 - y0) * 2;
      for (var i = 0; i < pieza.c.length; i++) { chispas(BX + (pieza.x + pieza.c[i][0]) * C + C / 2, BY + (pieza.y + pieza.c[i][1] - OCULTAS) * C, G.PIEZAS[pieza.k].col, 1); }
      fija(true);
      return;
    }
    var g = GRAV[nivel], rapido = E.pulsa('abajo');
    if (rapido) { g = Math.min(g, 2); }
    if (enSuelo()) {
      if (++bloqueo >= BLOQUEO || (rapido && bloqueo > 6)) { fija(false); }
    } else {
      bloqueo = 0;
      if (++caida >= g) { caida = 0; if (mueve(0, 1) && rapido) { puntos += 1; } }
    }
  }
  function pasoEfectos() {
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i]; p.x += p.vx; p.y += p.vy; p.vy += 0.12; p.v--;
      if (p.v <= 0) { parts.splice(i, 1); }
    }
    for (i = textos.length - 1; i >= 0; i--) { textos[i].t++; if (textos[i].t > 80) { textos.splice(i, 1); } }
  }

  /* ---------- dibujo ---------- */
  function pintaFondo() {
    ctx.drawImage(fondo, 0, 0);
    var t = sector.tema.tipo;
    if (capaCodigo) { var o = (reloj * 0.6) % (H * 2); ctx.drawImage(capaCodigo, 0, o); ctx.drawImage(capaCodigo, 0, o - H * 2); }
    else if (t === 'racks') {   // luces de los servidores
      for (var i = 0; i < 40; i++) { var on = ((i * 7 + (reloj >> 3)) % 5) < 2; ctx.fillStyle = on ? (i % 3 ? '#22c55e' : '#f97316') : '#1e293b'; ctx.fillRect(8 + (i % 11) * 46 + (i % 4) * 7, 18 + ((i * 37) % 23) * 10, 2, 2); }
    } else if (t === 'circuito') {   // pulsos de datos por las pistas
      ctx.fillStyle = '#67e8f9';
      for (var k = 0; k < 8; k++) { ctx.fillRect(((reloj * (1 + k % 3) + k * 61) % (W + 20)) - 10, 20 + k * 31, 4, 1); }
    }
  }
  function celda(x, px, py, f) {
    if (x.t === 'd') { ctx.drawImage(G.PIEZAS[x.p].img, px, py); }
    else if (x.t === 'b') { ctx.drawImage(G.BASURA[x.v], px, py); }
    else {
      var M = G.MALWARE[x.f];
      ctx.drawImage(M.img[f], px, py);
      if (x.bloq) { ctx.drawImage(M.cifrado, px, py); }
    }
  }
  function pintaTablero() {
    var r, c, f = (reloj >> 4) & 1, borde = sector.color;
    var alto = FILAS;
    for (r = OCULTAS; r < FILAS && alto === FILAS; r++) { for (c = 0; c < COLS; c++) { if (tablero[r][c]) { alto = r; break; } } }
    var peligro = alto - OCULTAS < 5 && !fin;
    // marco
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(BX - 4, BY - 4, COLS * C + 8, (FILAS - OCULTAS) * C + 8);
    ctx.fillStyle = peligro && (reloj >> 3) % 2 ? '#ef4444' : borde;
    ctx.fillRect(BX - 2, BY - 2, COLS * C + 4, 1); ctx.fillRect(BX - 2, BY + (FILAS - OCULTAS) * C + 1, COLS * C + 4, 1);
    ctx.fillRect(BX - 2, BY - 2, 1, (FILAS - OCULTAS) * C + 4); ctx.fillRect(BX + COLS * C + 1, BY - 2, 1, (FILAS - OCULTAS) * C + 4);
    ctx.drawImage(rejilla, BX, BY);
    if (peligro) { ctx.fillStyle = 'rgba(239,68,68,' + (0.08 + 0.06 * Math.sin(reloj / 6)) + ')'; ctx.fillRect(BX, BY, COLS * C, 5 * C); }
    for (r = OCULTAS; r < FILAS; r++) {
      for (c = 0; c < COLS; c++) {
        var x = tablero[r][c];
        if (x) { celda(x, BX + c * C, BY + (r - OCULTAS) * C, f); }
      }
    }
    if (limpiando) {
      var t = limpiando.t;
      limpiando.filas.forEach(function (rr) {
        var py = BY + (rr - OCULTAS) * C;
        if (t < 12) { ctx.fillStyle = (t >> 1) % 2 ? 'rgba(255,255,255,0.85)' : 'rgba(103,232,249,0.5)'; ctx.fillRect(BX, py, COLS * C, C); }
        else { var k = (t - 12) / 8, w = COLS * C * (1 - k); ctx.fillStyle = '#ecfeff'; ctx.fillRect(BX + (COLS * C - w) / 2, py + C * k / 2, w, C * (1 - k)); }
      });
    }
    if (pieza) {
      var d = G.PIEZAS[pieza.k], yp = yProyeccion(), i;
      ctx.globalAlpha = 0.28;
      for (i = 0; i < pieza.c.length; i++) {
        var gy = yp + pieza.c[i][1];
        if (gy >= OCULTAS) { ctx.fillStyle = d.col; ctx.fillRect(BX + (pieza.x + pieza.c[i][0]) * C + 1, BY + (gy - OCULTAS) * C + 1, C - 2, C - 2); }
      }
      ctx.globalAlpha = 1;
      for (i = 0; i < pieza.c.length; i++) {
        var py2 = pieza.y + pieza.c[i][1];
        if (py2 >= OCULTAS) { ctx.drawImage(d.img, BX + (pieza.x + pieza.c[i][0]) * C, BY + (py2 - OCULTAS) * C); }
      }
    }
    if (fin && !fin.gana) {   // el búfer se desborda: se tiñe de rojo de abajo arriba
      var hh = Math.min(1, fin.t / 50) * (FILAS - OCULTAS) * C;
      ctx.fillStyle = 'rgba(127,29,29,0.6)'; ctx.fillRect(BX, BY + (FILAS - OCULTAS) * C - hh, COLS * C, hh);
    }
  }
  function miniPieza(k, cx, cy, esc) {
    var d = G.PIEZAS[k], minx = 9, maxx = 0, miny = 9, maxy = 0, s = C * esc;
    d.c.forEach(function (p) { minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); miny = Math.min(miny, p[1]); maxy = Math.max(maxy, p[1]); });
    var w = (maxx - minx + 1) * s, h = (maxy - miny + 1) * s;
    d.c.forEach(function (p) { ctx.drawImage(d.img, Math.round(cx - w / 2 + (p[0] - minx) * s), Math.round(cy - h / 2 + (p[1] - miny) * s), Math.round(s), Math.round(s)); });
  }
  function pintaPaneles() {
    var col = sector.color, n = cuentaMalware(), espia = n.spy > 0;
    // izquierda: cuarentena, puntos y malware
    caja(60, 15, 100, 52, null, col);
    if (reserva !== null) { ctx.globalAlpha = reservaUsada ? 0.4 : 1; miniPieza(reserva, 110, 45, 0.85); ctx.globalAlpha = 1; }
    caja(60, 74, 100, 68, null, col);
    if (modo === 'mision') {
      caja(60, 149, 100, 106, null, col);
      var y = 168;
      FAMILIAS.forEach(function (f) {
        if (!mision[f] && !n[f]) { return; }
        ctx.drawImage(G.MALWARE[f].img[(reloj >> 4) & 1], 68, y);
        y += 20;
      });
    } else { caja(60, 149, 100, 106, null, col); }
    // derecha: siguientes y purga
    caja(320, 15, 100, 128, null, espia ? '#ef4444' : col);
    if (espia) {
      ctx.fillStyle = 'rgba(15,23,42,0.9)'; ctx.fillRect(321, 30, 98, 112);
      ctx.drawImage(G.MALWARE.spy.img[(reloj >> 5) & 1], 364, 70, 12, 12);
    } else {
      miniPieza(cola[0], 370, 52, 0.9);
      miniPieza(cola[1], 345, 103, 0.6); miniPieza(cola[2], 395, 103, 0.6);
    }
    caja(320, 150, 100, 46, null, col);
    var lleno = purga >= 100;
    ctx.fillStyle = '#0f172a'; ctx.fillRect(328, 172, 84, 9);
    ctx.fillStyle = lleno ? ((reloj >> 3) % 2 ? '#67e8f9' : '#22d3ee') : '#0e7490'; ctx.fillRect(329, 173, Math.round(82 * purga / 100), 7);
    caja(320, 203, 100, 52, null, col);
  }
  function textoPaneles() {
    var n = cuentaMalware(), col = sector.color;
    texto('CUARENTENA', 110, 18, { tam: 7, negrita: true, alin: 'center', color: col });
    texto('Y / LB', 110, 58, { tam: 5.5, alin: 'center', color: '#64748b' });
    texto(modo === 'mision' ? 'MISIÓN ' + (idxMision + 1) : 'SIN FIN', 110, 77, { tam: 7, negrita: true, alin: 'center', color: col });
    texto(String(puntos), 110, 88, { tam: 13, negrita: true, alin: 'center' });
    texto('Nivel ' + nivel + '   Filas ' + lineas, 110, 106, { tam: 7, alin: 'center', color: '#cbd5e1' });
    texto(modo === 'mision' ? 'Tiempo ' + reloj2(tiempo) : 'Récord ' + guardado.record, 110, 120, { tam: 7, alin: 'center', color: '#fde68a' });
    if (modo === 'mision') {
      texto('MALWARE: ' + n.total, 110, 152, { tam: 7, negrita: true, alin: 'center', color: n.total ? '#fca5a5' : '#4ade80' });
      var y = 169;
      FAMILIAS.forEach(function (f) {
        if (!mision[f] && !n[f]) { return; }
        texto(G.MALWARE[f].nombre, 84, y + 1, { tam: 7, color: n[f] ? '#e2e8f0' : '#64748b' });
        texto(String(n[f]), 152, y + 1, { tam: 8, negrita: true, alin: 'right', color: n[f] ? G.MALWARE[f].color : '#4ade80' });
        y += 20;
      });
    } else {
      texto('MALWARE EN EL BÚFER', 110, 152, { tam: 6.5, negrita: true, alin: 'center', color: '#fca5a5' });
      texto(String(n.total), 110, 170, { tam: 16, negrita: true, alin: 'center', color: n.total ? '#fca5a5' : '#4ade80' });
      parrafo('Cada pocos paquetes sube una fila infectada desde abajo.', 66, 200, 88, { tam: 6, color: '#94a3b8' });
    }
    texto(n.spy > 0 ? 'ESPIADO' : 'SIGUIENTES', 370, 18, { tam: 7, negrita: true, alin: 'center', color: n.spy > 0 ? '#f87171' : col });
    if (n.spy > 0) { texto('Elimina el spyware', 370, 94, { tam: 6.5, alin: 'center', color: '#cbd5e1' }); texto('para ver la cola', 370, 103, { tam: 6.5, alin: 'center', color: '#cbd5e1' }); }
    texto('PURGA', 370, 156, { tam: 7, negrita: true, alin: 'center', color: purga >= 100 ? '#67e8f9' : col });
    texto(purga >= 100 ? '¡Lista! Pulsa X / RB' : 'Carga: ' + purga + '%', 370, 184, { tam: 6.5, alin: 'center', color: purga >= 100 ? '#a5f3fc' : '#94a3b8' });
    texto('A / B girar · arriba soltar', 370, 208, { tam: 6, alin: 'center', color: '#94a3b8' });
    texto('abajo bajar rápido', 370, 218, { tam: 6, alin: 'center', color: '#94a3b8' });
    texto('START pausa', 370, 228, { tam: 6, alin: 'center', color: '#94a3b8' });
    if (logo.complete && logo.naturalWidth) { ui.drawImage(logo, 346, 239, 10, 10); }
    texto('GhostBuffer', 358, 240, { tam: 6.5, negrita: true, color: '#cbd5e1' });
  }
  function pintaEfectos() {
    for (var i = 0; i < parts.length; i++) { var p = parts[i]; ctx.fillStyle = p.col; ctx.fillRect(p.x | 0, p.y | 0, 2, 2); }
    if (destello > 0) { ctx.fillStyle = 'rgba(165,243,252,' + destello / 20 + ')'; ctx.fillRect(BX, BY, COLS * C, (FILAS - OCULTAS) * C); }
  }
  function textoEfectos() {
    var cx = BX + COLS * C / 2;
    textos.forEach(function (t, i) {
      ui.globalAlpha = Math.min(1, (80 - t.t) / 20);
      texto(t.s, cx, 90 + i * 16 - t.t * 0.3, { tam: 10, negrita: true, alin: 'center', color: t.col });
      ui.globalAlpha = 1;
    });
    if (avisoT > 0 && aviso) {
      ui.globalAlpha = Math.min(1, avisoT / 15);
      ui.fillStyle = 'rgba(127,29,29,0.85)'; ui.fillRect(BX - 2, 236, COLS * C + 4, 16);
      texto(aviso, cx, 239, { tam: 7.5, negrita: true, alin: 'center', color: '#fecaca' });
      ui.globalAlpha = 1;
    }
    if (fin && fin.t > 30) {
      ui.fillStyle = 'rgba(2,6,23,0.8)'; ui.fillRect(BX - 2, 112, COLS * C + 4, 40);
      texto(fin.gana ? '¡SISTEMA LIMPIO!' : 'DESBORDAMIENTO', cx, 118, { tam: 12, negrita: true, alin: 'center', color: fin.gana ? '#4ade80' : '#f87171' });
      texto(fin.gana ? 'Todo el malware eliminado' : 'de búfer', cx, 135, { tam: 8, alin: 'center', color: '#e2e8f0' });
    }
  }
  function dibujaJuego() {
    pintaFondo(); pintaTablero(); pintaPaneles(); pintaEfectos();
    textoPaneles(); textoEfectos();
  }

  /* ---------- pantallas de menú ---------- */
  function fondoMenu() {
    if (!fondoTitulo) { fondoTitulo = G.fondo(GB.SINFIN.tema, W, H); capaTitulo = G.lluviaCodigo(W, H, '#22d3ee'); }
    ctx.drawImage(fondoTitulo, 0, 0);
    var o = (reloj * 0.5) % (H * 2); ctx.drawImage(capaTitulo, 0, o); ctx.drawImage(capaTitulo, 0, o - H * 2);
    ctx.globalAlpha = 0.55;
    for (var i = 0; i < titulo.piezas.length; i++) { miniPieza(titulo.piezas[i].k, titulo.piezas[i].x, titulo.piezas[i].y, 0.9); }
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(2,6,23,0.45)'; ctx.fillRect(0, 0, W, H);
  }
  var fondoTitulo = null, capaTitulo = null;
  function animaMenu() {   // paquetes que caen de adorno en los menús
    if (titulo.piezas.length < 9 && reloj % 25 === 0) { titulo.piezas.push({ k: Math.floor(Math.random() * G.PIEZAS.length), x: 20 + Math.random() * (W - 40), y: -30, v: 0.4 + Math.random() * 0.6 }); }
    for (var i = titulo.piezas.length - 1; i >= 0; i--) {
      titulo.piezas[i].y += titulo.piezas[i].v;
      if (titulo.piezas[i].y > H + 30) { titulo.piezas.splice(i, 1); }
    }
  }
  function irA(p, sel) { pantalla = p; menuSel = sel || 0; }

  function pasoTitulo() {
    if (E.recien('ok') || E.recien('pausa')) { S.desbloquea(); S.sfx('ok'); irA('menu'); S.toca('menu'); }
    else if (E.recien('salir')) { salir(); }
  }
  function dibujaTitulo() {
    fondoMenu();
    ctx.fillStyle = 'rgba(2,6,23,0.6)'; ctx.fillRect(0, 50, W, 78);
    texto('GHOSTBUFFER', W / 2, 58, { tam: 40, negrita: true, alin: 'center', color: '#e0f2fe' });
    texto('Limpia la memoria antes de que se desborde', W / 2, 106, { tam: 10, negrita: true, alin: 'center', color: '#fde047' });
    if ((reloj >> 5) % 2 === 0) { texto('Pulsa A (u OK) para empezar', W / 2, 160, { tam: 11, negrita: true, alin: 'center' }); }
    if (!S.activo()) { texto('Sin sonido todavía: pulsa una tecla u OK en el mando de la tele', W / 2, 182, { tam: 7, alin: 'center', color: '#e2e8f0' }); }
    if (logo.complete && logo.naturalWidth) { ui.drawImage(logo, 10, H - 28, 18, 18); }
    texto('Un Fantasma en el Sistema · unfantasmaenelsistema.com', 32, H - 22, { tam: 7.5, color: '#e2e8f0' });
  }

  var OPC_MENU = [
    { t: 'Misiones', d: '15 misiones en 3 sectores: elimina todo el malware del búfer.' },
    { t: 'Sin fin', d: 'Aguanta todo lo que puedas: cada vez más rápido y con ataques desde abajo.' },
    { t: 'Cómo se juega', d: 'Controles y familias de malware.' },
    { t: 'Sonido', d: 'Activa o quita la música y los efectos.' }
  ];
  function pasoMenu() {
    if (E.recien('arriba')) { menuSel = (menuSel + OPC_MENU.length - 1) % OPC_MENU.length; S.sfx('menu'); }
    if (E.recien('abajo')) { menuSel = (menuSel + 1) % OPC_MENU.length; S.sfx('menu'); }
    if (E.recien('ok')) {
      if (menuSel === 0) { S.sfx('ok'); irA('misiones'); misionSel = Math.min(abiertas(), GB.MISIONES.length) - 1; }
      else if (menuSel === 1) { S.sfx('ok'); empieza('sinfin'); }
      else if (menuSel === 2) { S.sfx('ok'); irA('ayuda'); }
      else { S.ponMudo(!S.mudo()); S.sfx('menu'); }
    } else if (E.recien('atras')) { irA('titulo'); S.sfx('menu'); }
    else if (E.recien('salir')) { salir(); }
  }
  function dibujaMenu() {
    fondoMenu();
    texto('GHOSTBUFFER', W / 2, 22, { tam: 22, negrita: true, alin: 'center', color: '#e0f2fe' });
    OPC_MENU.forEach(function (o, i) {
      var y = 68 + i * 34, sel = i === menuSel;
      ctx.fillStyle = sel ? 'rgba(14,116,144,0.92)' : 'rgba(2,6,23,0.8)'; ctx.fillRect(W / 2 - 100, y, 200, 26);
      ctx.fillStyle = sel ? '#67e8f9' : '#334155'; ctx.fillRect(W / 2 - 100, y, 200, 1); ctx.fillRect(W / 2 - 100, y + 25, 200, 1);
      var t = o.t === 'Sonido' ? 'Sonido: ' + (S.mudo() ? 'no' : 'sí') : o.t;
      texto(t, W / 2, y + 7, { tam: 11, negrita: true, alin: 'center', color: sel ? '#fff' : '#cbd5e1' });
    });
    texto(OPC_MENU[menuSel].d, W / 2, 210, { tam: 8, alin: 'center', color: '#e2e8f0' });
    if (guardado.record) { texto('Récord sin fin: ' + guardado.record + ' puntos', W / 2, 226, { tam: 7, alin: 'center', color: '#fde68a' }); }
    texto('Arriba / abajo: elegir · A: entrar · B: volver', W / 2, H - 16, { tam: 7.5, alin: 'center', color: '#94a3b8' });
  }

  function pasoMisiones() {
    var n = GB.MISIONES.length;
    if (E.recien('izq')) { misionSel = (misionSel + n - 1) % n; S.sfx('menu'); }
    if (E.recien('der')) { misionSel = (misionSel + 1) % n; S.sfx('menu'); }
    if (E.recien('arriba')) { misionSel = (misionSel + n - 5) % n; S.sfx('menu'); }
    if (E.recien('abajo')) { misionSel = (misionSel + 5) % n; S.sfx('menu'); }
    if (E.recien('ok')) {
      if (misionSel < abiertas()) { S.sfx('ok'); irA('intro'); }
      else { S.sfx('no'); }
    } else if (E.recien('atras')) { irA('menu', 0); S.sfx('menu'); }
  }
  function dibujaMisiones() {
    fondoMenu();
    texto('Misiones', W / 2, 8, { tam: 15, negrita: true, alin: 'center' });
    GB.SECTORES.forEach(function (s, si) {
      var y = 36 + si * 58;
      texto(s.nombre.toUpperCase(), 40, y + 2, { tam: 8, negrita: true, color: s.color });
      parrafo(s.desc, 40, y + 13, 128, { tam: 6.5, color: '#94a3b8' });
      for (var k = 0; k < 5; k++) {
        var i = si * 5 + k, x = 178 + k * 54, ab = i < abiertas(), sel = i === misionSel, hecha = !!guardado.mejores[i];
        ctx.fillStyle = sel ? s.color : ab ? 'rgba(15,23,42,0.9)' : 'rgba(2,6,23,0.75)'; ctx.fillRect(x, y, 46, 40);
        ctx.fillStyle = sel ? '#fff' : ab ? s.color : '#334155';
        ctx.fillRect(x, y, 46, 1); ctx.fillRect(x, y + 39, 46, 1); ctx.fillRect(x, y, 1, 40); ctx.fillRect(x + 45, y, 1, 40);
        if (ab) { texto(String(i + 1), x + 23, y + 7, { tam: 13, negrita: true, alin: 'center', color: sel ? '#0f172a' : '#fff', sombra: !sel }); }
        else { candado(x + 17, y + 11, sel ? '#0f172a' : '#475569'); }
        if (hecha) { marca(x + 19, y + 29, sel ? '#0f172a' : '#4ade80'); }
      }
    });
    var m = GB.MISIONES[misionSel], ab = misionSel < abiertas();
    ctx.fillStyle = 'rgba(2,6,23,0.85)'; ctx.fillRect(52, 212, W - 104, 32);
    texto((misionSel + 1) + '. ' + (ab ? m.nombre : 'Bloqueada'), W / 2, 215, { tam: 9, negrita: true, alin: 'center', color: ab ? '#fff' : '#f87171' });
    var det = ab ? malwareTexto(m) + (guardado.mejores[misionSel] ? ' · Récord ' + guardado.mejores[misionSel] : '') : 'Supera la misión anterior para abrirla';
    texto(det, W / 2, 229, { tam: 7, alin: 'center', color: '#cbd5e1' });
    texto('Flechas: elegir · A: entrar · B: volver', W / 2, H - 14, { tam: 7, alin: 'center', color: '#94a3b8' });
  }
  function candado(x, y, col) {   // dibujado con píxeles: la fuente de la tele puede no tener emojis
    ctx.fillStyle = col;
    ctx.fillRect(x + 3, y, 6, 2); ctx.fillRect(x + 2, y + 1, 2, 6); ctx.fillRect(x + 8, y + 1, 2, 6);
    ctx.fillRect(x, y + 6, 12, 10); ctx.fillStyle = '#020617'; ctx.fillRect(x + 5, y + 9, 2, 4);
  }
  function marca(x, y, col) {
    ctx.fillStyle = col;
    ctx.fillRect(x, y + 3, 2, 2); ctx.fillRect(x + 2, y + 5, 2, 2); ctx.fillRect(x + 4, y + 3, 2, 2); ctx.fillRect(x + 6, y + 1, 2, 2); ctx.fillRect(x + 8, y - 1, 2, 2);
  }
  function malwareTexto(m) {
    var l = [];
    FAMILIAS.forEach(function (f) { if (m[f]) { l.push(m[f] + ' ' + G.MALWARE[f].nombre.toLowerCase() + (m[f] > 1 && f === 'gusano' ? 's' : '')); } });
    return l.join(', ');
  }

  function pasoIntro() {
    if (E.recien('ok')) { S.sfx('ok'); empieza('mision', misionSel); }
    else if (E.recien('atras')) { irA('misiones'); S.sfx('menu'); }
  }
  function dibujaIntro() {
    fondoMenu();
    var m = GB.MISIONES[misionSel], s = GB.SECTORES[m.sector];
    ctx.fillStyle = 'rgba(2,6,23,0.88)'; ctx.fillRect(60, 20, W - 120, 222);
    ctx.fillStyle = s.color; ctx.fillRect(60, 20, W - 120, 2);
    texto('Sector ' + s.nombre + ' · Misión ' + (misionSel + 1), W / 2, 28, { tam: 8, alin: 'center', color: s.color });
    texto(m.nombre, W / 2, 40, { tam: 16, negrita: true, alin: 'center' });
    texto('Objetivo: elimina todo el malware del búfer', W / 2, 64, { tam: 8, negrita: true, alin: 'center', color: '#4ade80' });
    var y = 84;
    FAMILIAS.forEach(function (f) {
      if (!m[f]) { return; }
      var M = G.MALWARE[f];
      ctx.drawImage(M.img[(reloj >> 4) & 1], 80, y, 18, 18);
      if (f === 'ransom') { ctx.drawImage(M.cifrado, 80, y, 18, 18); }
      texto(m[f] + ' × ' + M.nombre, 106, y + 1, { tam: 8, negrita: true, color: M.color });
      texto(M.desc + (f === 'gusano' ? ' (cada ' + m.gusanoCada + ' paquetes)' : ''), 106, y + 11, { tam: 6.8, color: '#cbd5e1' });
      y += 27;
    });
    texto('Velocidad: nivel ' + m.nivel, W / 2, 196, { tam: 7, alin: 'center', color: '#94a3b8' });
    parrafo('Consejo: ' + m.consejo, 80, 208, W - 160, { tam: 7.5, color: '#fde68a' });
    texto('A: empezar · B: volver', W / 2, H - 16, { tam: 8, negrita: true, alin: 'center', color: '#e2e8f0' });
  }

  function pasoAyuda() { if (E.recien('ok') || E.recien('atras')) { irA('menu', 2); S.sfx('menu'); } }
  function dibujaAyuda() {
    fondoMenu();
    ctx.fillStyle = 'rgba(2,6,23,0.9)'; ctx.fillRect(20, 10, W - 40, 236);
    texto('Cómo se juega', W / 2, 16, { tam: 14, negrita: true, alin: 'center' });
    var filas = [
      ['Mover', 'Cruceta o stick', 'Flechas'],
      ['Bajar rápido', 'Abajo', 'Flecha abajo'],
      ['Soltar de golpe', 'Arriba', 'Flecha arriba o Espacio'],
      ['Girar', 'A (derecha) · B (izquierda)', 'X · Z'],
      ['Cuarentena (guardar)', 'Y o LB', 'C o Mayús'],
      ['Purga (con la barra llena)', 'X o RB', 'V'],
      ['Pausa · Salir', 'START · SELECT', 'P o Esc · Retroceso']
    ];
    texto('Mando', 220, 38, { tam: 7, negrita: true, color: '#67e8f9' }); texto('Teclado', 340, 38, { tam: 7, negrita: true, color: '#67e8f9' });
    filas.forEach(function (f, i) {
      var y = 50 + i * 12;
      texto(f[0], 36, y, { tam: 7, negrita: true }); texto(f[1], 220, y, { tam: 7, color: '#cbd5e1' }); texto(f[2], 340, y, { tam: 7, color: '#cbd5e1' });
    });
    texto('Mando de la tele: flechas, OK gira, rojo = cuarentena, verde = purga, Atrás = pausa', W / 2, 136, { tam: 6.5, alin: 'center', color: '#94a3b8' });
    var y = 152;
    FAMILIAS.forEach(function (f) {
      var M = G.MALWARE[f];
      ctx.drawImage(M.img[(reloj >> 4) & 1], 36, y, 14, 14);
      texto(M.nombre + ':', 56, y + 2, { tam: 7.5, negrita: true, color: M.color });
      texto(M.desc, 130, y + 2, { tam: 7, color: '#e2e8f0' });
      y += 18;
    });
    texto('Completa una fila para borrarla. Si los paquetes llegan arriba, el búfer se desborda.', W / 2, 228, { tam: 7, alin: 'center', color: '#fde68a' });
    texto('A o B: volver', W / 2, H - 14, { tam: 7, alin: 'center', color: '#94a3b8' });
  }

  function opcionesPausa() { return ['Continuar', 'Reiniciar', 'Sonido', 'Salir al menú']; }
  function pasoPausa() {
    var op = opcionesPausa();
    if (E.recien('arriba')) { menuSel = (menuSel + op.length - 1) % op.length; S.sfx('menu'); }
    if (E.recien('abajo')) { menuSel = (menuSel + 1) % op.length; S.sfx('menu'); }
    if (E.recien('pausa') || E.recien('atras')) { pantalla = 'juego'; return; }
    if (E.recien('ok')) {
      S.sfx('ok');
      if (menuSel === 0) { pantalla = 'juego'; }
      else if (menuSel === 1) { empieza(modo, idxMision); }
      else if (menuSel === 2) { S.ponMudo(!S.mudo()); }
      else { S.toca('menu'); irA(modo === 'mision' ? 'misiones' : 'menu', modo === 'mision' ? 0 : 1); }
    }
  }
  // ventana por encima de todo: se pinta en la capa nítida para tapar también los textos de los paneles
  function modal(x, y, w, h, col) {
    ui.fillStyle = 'rgba(2,6,23,0.7)'; ui.fillRect(0, 0, W, H);
    ui.fillStyle = 'rgba(2,6,23,0.96)'; ui.fillRect(x, y, w, h);
    ui.fillStyle = col; ui.fillRect(x, y, w, 2);
  }
  function dibujaPausa() {
    pintaFondo(); pintaTablero(); pintaPaneles(); textoPaneles();
    modal(W / 2 - 80, 70, 160, 120, sector.color);
    texto('PAUSA', W / 2, 78, { tam: 14, negrita: true, alin: 'center', color: sector.color });
    opcionesPausa().forEach(function (o, i) {
      var t = o === 'Sonido' ? 'Sonido: ' + (S.mudo() ? 'no' : 'sí') : o;
      texto((i === menuSel ? '> ' : '   ') + t, W / 2 - 55, 104 + i * 19, { tam: 10, negrita: i === menuSel, color: i === menuSel ? '#fde047' : '#e2e8f0' });
    });
  }

  function opcionesFin() {
    if (modo === 'sinfin') { return ['Jugar otra vez', 'Menú']; }
    if (fin.gana) { return idxMision + 1 < GB.MISIONES.length ? ['Siguiente misión', 'Repetir', 'Misiones'] : ['Repetir', 'Misiones']; }
    return ['Reintentar', 'Misiones'];
  }
  function pasoFin() {
    var op = opcionesFin();
    pasoEfectos();
    if (E.recien('arriba')) { menuSel = (menuSel + op.length - 1) % op.length; S.sfx('menu'); }
    if (E.recien('abajo')) { menuSel = (menuSel + 1) % op.length; S.sfx('menu'); }
    if (E.recien('ok')) {
      var o = op[menuSel]; S.sfx('ok');
      if (o === 'Siguiente misión') { misionSel = idxMision + 1; irA('intro'); S.toca('menu'); }
      else if (o === 'Repetir' || o === 'Reintentar') { empieza('mision', idxMision); }
      else if (o === 'Jugar otra vez') { empieza('sinfin'); }
      else if (o === 'Misiones') { misionSel = Math.min(idxMision + (fin.gana ? 1 : 0), abiertas() - 1); irA('misiones'); S.toca('menu'); }
      else { irA('menu', 1); S.toca('menu'); }
    } else if (E.recien('atras')) { irA(modo === 'mision' ? 'misiones' : 'menu', modo === 'mision' ? 0 : 1); S.toca('menu'); }
  }
  function dibujaFin() {
    pintaFondo(); pintaTablero(); pintaPaneles(); pintaEfectos(); textoPaneles();
    modal(W / 2 - 120, 40, 240, 190, fin.gana ? '#4ade80' : '#f87171');
    var titulo2 = modo === 'sinfin' ? 'Fin de la partida' : fin.gana ? '¡Sistema limpio!' : 'Desbordamiento de búfer';
    texto(titulo2, W / 2, 50, { tam: 15, negrita: true, alin: 'center', color: fin.gana ? '#4ade80' : modo === 'sinfin' ? '#fde047' : '#f87171' });
    texto(modo === 'mision' ? 'Misión ' + (idxMision + 1) + ': ' + mision.nombre : 'Nivel ' + nivel + ' alcanzado', W / 2, 72, { tam: 8, alin: 'center', color: '#cbd5e1' });
    var l = [['Puntos', String(puntos)], ['Filas', String(lineas)], ['Malware eliminado', String(eliminados)], ['Tiempo', reloj2(tiempo)]];
    if (fin.gana && fin.bonus) { l.splice(1, 0, ['Bonificación por rapidez', '+' + fin.bonus]); }
    l.forEach(function (f, i) { texto(f[0], W / 2 - 100, 90 + i * 13, { tam: 8 }); texto(f[1], W / 2 + 100, 90 + i * 13, { tam: 8, negrita: true, alin: 'right', color: '#fde68a' }); });
    var y = 90 + l.length * 13 + 4;
    if (fin.record) { texto('¡Nuevo récord!', W / 2, y, { tam: 9, negrita: true, alin: 'center', color: '#fde047' }); y += 13; }
    if (fin.abre) { texto('Misión ' + (idxMision + 2) + ' desbloqueada', W / 2, y, { tam: 8, negrita: true, alin: 'center', color: '#4ade80' }); y += 13; }
    if (!fin.gana && modo === 'mision') { texto('Quedaban ' + cuentaMalware().total + ' malware en el búfer', W / 2, y, { tam: 7.5, alin: 'center', color: '#fca5a5' }); y += 13; }
    opcionesFin().forEach(function (o, i) {
      texto((i === menuSel ? '> ' : '   ') + o, W / 2 - 60, 186 + i * 13 - (opcionesFin().length - 2) * 6, { tam: 9, negrita: i === menuSel, color: i === menuSel ? '#fde047' : '#e2e8f0' });
    });
  }

  function salir() { if (/github\.io$/.test(location.hostname)) { location.href = '/GhostJuegos/'; } }

  /* ---------- bucle principal (60 pasos por segundo fijos) ---------- */
  var ultimo = 0, acumulado = 0, PASO = 1000 / 60;
  var PASOS = { titulo: pasoTitulo, menu: pasoMenu, misiones: pasoMisiones, intro: pasoIntro, ayuda: pasoAyuda, juego: pasoJuego, pausa: pasoPausa, fin: pasoFin };
  var DIBUJOS = { titulo: dibujaTitulo, menu: dibujaMenu, misiones: dibujaMisiones, intro: dibujaIntro, ayuda: dibujaAyuda, juego: dibujaJuego, pausa: dibujaPausa, fin: dibujaFin };
  function paso() { E.actualiza(); reloj++; PASOS[pantalla](); if (pantalla !== 'juego' && pantalla !== 'pausa' && pantalla !== 'fin') { animaMenu(); } }
  function dibuja() {
    ui.setTransform(1, 0, 0, 1, 0, 0); ui.clearRect(0, 0, capaUI.width, capaUI.height);
    ui.setTransform(uiEsc, 0, 0, uiEsc, 0, 0);
    var sx = sacude > 0 && pantalla === 'juego' ? (Math.random() * 4 - 2) | 0 : 0, sy = sacude > 6 ? (Math.random() * 2 - 1) | 0 : 0;
    ctx.save(); ctx.translate(sx, sy);
    DIBUJOS[pantalla]();
    ctx.restore();
  }
  function bucle(t) {
    if (!ultimo) { ultimo = t; }
    acumulado += Math.min(t - ultimo, 100); ultimo = t;
    var n = 0;
    while (acumulado >= PASO && n < 4) { paso(); acumulado -= PASO; n++; }
    dibuja();
    requestAnimationFrame(bucle);
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden && pantalla === 'juego' && !fin) { pantalla = 'pausa'; menuSel = 0; } });

  // pruebas: ?mision=1..15 empieza esa misión; ?modo=sinfin; ?todo=1 abre todas
  var pm = parseInt(params.get('mision'), 10);
  if (pm >= 1 && pm <= GB.MISIONES.length) { misionSel = pm - 1; empieza('mision', pm - 1); }
  else if (params.get('modo') === 'sinfin') { empieza('sinfin'); }
  GB.depura = {
    estado: function () { return { pantalla: pantalla, modo: modo, mision: idxMision, puntos: puntos, lineas: lineas, nivel: nivel, purga: purga, colocadas: colocadas, malware: tablero ? cuentaMalware() : null, fin: fin, pieza: pieza && { k: pieza.k, x: pieza.x, y: pieza.y, c: pieza.c }, cola: cola, reserva: reserva }; },
    tablero: function () { return tablero; },
    avanza: function (n, antes) { for (var i = 0; i < n; i++) { if (antes) { antes(); } paso(); } dibuja(); },
    empieza: function (m, i) { empieza(m, i); },
    pon: function (r, c, v) { tablero[r][c] = v; },
    purgaLlena: function () { purga = 100; },
    mide: function (n) { var t = [], i, t0; for (i = 0; i < n; i++) { t0 = performance.now(); dibuja(); t.push(performance.now() - t0); } t.sort(function (a, b) { return a - b; }); return { mediana: t[n >> 1], max: t[n - 1] }; }
  };
  requestAnimationFrame(bucle);
})();

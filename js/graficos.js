/* GhostBuffer · graficos.js — bloques, malware y fondos dibujados en código (pixel art).
 * Todo se pinta una vez al cargar en lienzos pequeños; en la partida solo se copian (barato en la tele).
 * Un Fantasma en el Sistema · https://unfantasmaenelsistema.com
 */
(function () {
  'use strict';
  var GB = window.GB = window.GB || {};
  var C = GB.CELDA = 12;

  function lienzo(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function R(x, col, a, b, w, h) { x.fillStyle = col; x.fillRect(a, b, w, h); }
  function disco(x, cx, cy, r, col) {
    x.fillStyle = col;
    for (var j = Math.floor(cy - r); j <= Math.ceil(cy + r); j++) {
      var dy = j + 0.5 - cy, m = r * r - dy * dy;
      if (m < 0) { continue; }
      var a = Math.sqrt(m);
      x.fillRect(Math.round(cx - a), j, Math.round(cx + a) - Math.round(cx - a), 1);
    }
  }
  function tono(hex, f) {
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255, t = f > 0 ? 255 : 0, k = Math.abs(f);
    r = Math.round(r + (t - r) * k); g = Math.round(g + (t - g) * k); b = Math.round(b + (t - b) * k);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }
  function semilla(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

  /* ---------- paquete de datos: bloque biselado con cabecera y bits ---------- */
  function bloque(col) {
    var c = lienzo(C, C), x = c.getContext('2d');
    R(x, tono(col, -0.55), 0, 0, C, C);
    R(x, col, 1, 1, C - 2, C - 2);
    R(x, tono(col, 0.45), 1, 1, C - 2, 1); R(x, tono(col, 0.45), 1, 1, 1, C - 2);
    R(x, tono(col, -0.3), 1, C - 2, C - 2, 1); R(x, tono(col, -0.3), C - 2, 1, 1, C - 2);
    R(x, tono(col, 0.25), 3, 3, C - 6, 2);                        // cabecera del paquete
    R(x, tono(col, -0.35), 3, 7, 1, 1); R(x, tono(col, -0.35), 5, 7, 1, 1); R(x, tono(col, -0.35), 7, 7, 1, 1);
    R(x, tono(col, 0.6), 2, 2, 1, 1);
    return c;
  }
  // datos corruptos (relleno de las filas infectadas)
  function basura(sem) {
    var c = lienzo(C, C), x = c.getContext('2d'), r = semilla(sem);
    R(x, '#1f2937', 0, 0, C, C); R(x, '#374151', 1, 1, C - 2, C - 2);
    R(x, '#4b5563', 1, 1, C - 2, 1); R(x, '#4b5563', 1, 1, 1, C - 2);
    for (var i = 0; i < 9; i++) { R(x, r() < 0.5 ? '#6b7280' : '#1f2937', 2 + (r() * (C - 4) | 0), 2 + (r() * (C - 4) | 0), 1 + (r() * 2 | 0), 1); }
    return c;
  }
  // celdas de malware: fondo oscuro con el bicho de su familia; f = fotograma de animación (0/1)
  function celdaMal(fondo, borde, dibuja, f) {
    var c = lienzo(C, C), x = c.getContext('2d');
    R(x, borde, 0, 0, C, C); R(x, fondo, 1, 1, C - 2, C - 2);
    dibuja(x, f);
    return c;
  }
  function fantasmita(x, col, f, ojos) {
    disco(x, 6, 5, 3.6, col); R(x, col, 2.4 | 0, 5, 8, 3);
    R(x, col, 2, 8, 2, 1 + f); R(x, col, 5, 8, 2, 2 - f); R(x, col, 8, 8, 2, 1 + f);
    R(x, ojos || '#ffffff', 4, 4, 1, 2); R(x, ojos || '#ffffff', 7, 4, 1, 2);
  }
  var MALWARE = {
    virus: {
      nombre: 'Virus', color: '#ef4444',
      desc: 'Se elimina completando su fila.',
      img: [0, 1].map(function (f) {
        return celdaMal('#450a0a', '#7f1d1d', function (x) {
          R(x, '#fca5a5', 6, 1, 1, 1); R(x, '#fca5a5', 1, 5, 1, 1); R(x, '#fca5a5', 10, 5, 1, 1);
          fantasmita(x, '#ef4444', f, '#fff7ed');
        }, f);
      })
    },
    gusano: {
      nombre: 'Gusano', color: '#22c55e',
      desc: 'Mientras quede uno, se replica y empuja filas desde abajo.',
      img: [0, 1].map(function (f) {
        return celdaMal('#052e16', '#14532d', function (x) {
          disco(x, 3, 8 - f, 2, '#16a34a'); disco(x, 6, 7 + f, 2.2, '#22c55e'); disco(x, 9, 5, 2.4, '#4ade80');
          R(x, '#052e16', 9, 4, 1, 1); R(x, '#ffffff', 10, 4, 1, 1);
        }, f);
      })
    },
    ransom: {
      nombre: 'Ransomware', color: '#f97316',
      desc: 'Cifra su fila: no se borra hasta que lo toques con un paquete.',
      img: [0, 1].map(function (f) {
        return celdaMal('#431407', '#7c2d12', function (x) {
          R(x, '#fdba74', 4, 2, 4, 1); R(x, '#fdba74', 3, 3, 1, 3); R(x, '#fdba74', 8, 3, 1, 3);
          R(x, '#f97316', 2, 5, 8, 5); R(x, '#fed7aa', 2, 5, 8, 1); R(x, '#431407', 6, 7, 1, 2 - f);
        }, f);
      }),
      // capa de cifrado: cadenas encima de la celda mientras está bloqueado
      cifrado: (function () {
        var c = lienzo(C, C), x = c.getContext('2d');
        for (var i = 0; i < C; i += 2) { R(x, 'rgba(250,204,21,0.85)', i, i, 2, 1); R(x, 'rgba(250,204,21,0.85)', C - 2 - i, i, 2, 1); }
        R(x, 'rgba(250,204,21,0.9)', 0, 0, C, 1); R(x, 'rgba(250,204,21,0.9)', 0, C - 1, C, 1);
        return c;
      })()
    },
    spy: {
      nombre: 'Spyware', color: '#94a3b8',
      desc: 'Te espía: mientras quede uno no ves los paquetes siguientes.',
      img: [0, 1].map(function (f) {
        return celdaMal('#0f172a', '#334155', function (x) {
          if (f) { R(x, '#e2e8f0', 3, 5, 6, 3); R(x, '#e2e8f0', 2, 6, 8, 1); R(x, '#dc2626', 5, 5, 2, 3); R(x, '#94a3b8', 2, 4, 8, 1); return; }
          disco(x, 6, 6, 4, '#e2e8f0'); disco(x, 6, 6, 2.2, '#dc2626'); R(x, '#0f172a', 6, 6, 1, 1); R(x, '#ffffff', 5, 5, 1, 1);
        }, f);
      })
    }
  };

  /* ---------- piezas: paquetes de 3, 4 y 5 bloques (juego propio, no las piezas de ningún juego concreto) ---------- */
  var PIEZAS = [
    { id: 'i3', col: '#22d3ee', n: 3, c: [[0, 1], [1, 1], [2, 1]] },
    { id: 'v3', col: '#a3e635', n: 2, c: [[0, 0], [0, 1], [1, 1]] },
    { id: 'o4', col: '#facc15', n: 2, c: [[0, 0], [1, 0], [0, 1], [1, 1]], fija: true },
    { id: 't4', col: '#a855f7', n: 3, c: [[1, 0], [0, 1], [1, 1], [2, 1]] },
    { id: 's4', col: '#22c55e', n: 3, c: [[1, 0], [2, 0], [0, 1], [1, 1]] },
    { id: 'z4', col: '#fb7185', n: 3, c: [[0, 0], [1, 0], [1, 1], [2, 1]] },
    { id: 'l4', col: '#fb923c', n: 3, c: [[2, 0], [0, 1], [1, 1], [2, 1]] },
    { id: 'j4', col: '#3b82f6', n: 3, c: [[0, 0], [0, 1], [1, 1], [2, 1]] },
    { id: 'i5', col: '#2dd4bf', n: 5, c: [[0, 2], [1, 2], [2, 2], [3, 2], [4, 2]] },
    { id: 'p5', col: '#e879f9', n: 3, c: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]] },
    { id: 'u5', col: '#c4b5fd', n: 3, c: [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]] }
  ];
  PIEZAS.forEach(function (p) { p.img = bloque(p.col); });
  var BASURA = [basura(3), basura(7), basura(11), basura(19)];

  /* ---------- fondos de cada sector (480×270) ---------- */
  function fondo(tema, W, H) {
    var c = lienzo(W, H), x = c.getContext('2d'), r = semilla(tema.semilla || 5), i, j;
    var g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, tema.cielo[0]); g.addColorStop(1, tema.cielo[1]);
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    if (tema.tipo === 'circuito') {
      for (i = 0; i < 70; i++) {
        var px = r() * W | 0, py = r() * H | 0, l = 10 + r() * 50 | 0, hz = r() < 0.5;
        R(x, tema.linea, px, py, hz ? l : 1, hz ? 1 : l);
        R(x, tema.punto, px - 1, py - 1, 3, 3);
        if (r() < 0.5) { R(x, tema.linea, hz ? px + l : px, hz ? py : py + l, hz ? 1 : 8, hz ? 8 : 1); }
      }
      for (i = 0; i < 10; i++) { var cx = r() * W | 0, cy = r() * H | 0; R(x, '#0b1020', cx, cy, 22, 14); R(x, tema.linea, cx, cy, 22, 1); for (j = 0; j < 5; j++) { R(x, tema.punto, cx + 2 + j * 4, cy - 2, 2, 2); R(x, tema.punto, cx + 2 + j * 4, cy + 14, 2, 2); } }
    } else if (tema.tipo === 'racks') {
      for (i = 0; i < W; i += 46) {
        R(x, '#0b1120', i + 2, 10, 40, H - 20); R(x, '#1e293b', i + 3, 11, 38, H - 22);
        for (j = 16; j < H - 16; j += 9) { R(x, '#0f172a', i + 5, j, 34, 7); R(x, '#334155', i + 5, j, 34, 1); }
      }
    } else if (tema.tipo === 'nubes') {
      for (i = 0; i < 90; i++) { R(x, 'rgba(255,255,255,' + (0.3 + r() * 0.6) + ')', r() * W | 0, r() * H * 0.7 | 0, 1, 1); }
      for (i = 0; i < 14; i++) {
        var nx = r() * W, ny = 30 + r() * (H - 40), nw = 30 + r() * 60;
        x.globalAlpha = 0.25 + r() * 0.25;
        disco(x, nx, ny, nw * 0.3, tema.nube); disco(x, nx - nw * 0.35, ny + 4, nw * 0.22, tema.nube); disco(x, nx + nw * 0.35, ny + 5, nw * 0.2, tema.nube);
        R(x, tema.nube, nx - nw * 0.55, ny + 6, nw * 1.1, nw * 0.12 + 3);
        x.globalAlpha = 1;
      }
    } else {
      for (i = 0; i < W; i += 8) { for (j = 0; j < H; j += 10) { if (r() < 0.35) { R(x, r() < 0.15 ? tema.punto : tema.linea, i + 2, j, 3, 5); } } }
    }
    return c;
  }
  // columnas de código que caen (capa animada del modo sin fin y del título): tira el doble de alta, se desplaza
  function lluviaCodigo(W, H, col) {
    var c = lienzo(W, H * 2), x = c.getContext('2d'), r = semilla(29);
    x.font = '7px monospace'; x.textBaseline = 'top';
    for (var i = 0; i < W; i += 9) {
      if (r() < 0.45) { continue; }
      var y0 = r() * H * 2 | 0, l = 6 + r() * 14 | 0;
      for (var k = 0; k < l; k++) {
        x.fillStyle = k === l - 1 ? '#ecfeff' : col; x.globalAlpha = 0.15 + 0.6 * k / l;
        x.fillText(r() < 0.5 ? '0' : '1', i, (y0 + k * 8) % (H * 2));
      }
    }
    x.globalAlpha = 1;
    return c;
  }
  // rejilla del tablero (precalculada)
  function rejilla(cols, filas, col) {
    var c = lienzo(cols * C, filas * C), x = c.getContext('2d');
    R(x, 'rgba(2,6,23,0.88)', 0, 0, c.width, c.height);
    for (var i = 1; i < cols; i++) { R(x, col, i * C, 0, 1, c.height); }
    for (var j = 1; j < filas; j++) { R(x, col, 0, j * C, c.width, 1); }
    return c;
  }

  GB.G = { lienzo: lienzo, R: R, disco: disco, tono: tono, semilla: semilla, PIEZAS: PIEZAS, BASURA: BASURA, MALWARE: MALWARE,
    fondo: fondo, lluviaCodigo: lluviaCodigo, rejilla: rejilla, bloque: bloque };
})();

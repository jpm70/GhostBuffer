/* GhostBuffer · entrada.js — mando (Gamepad API), teclado y mando de la tele, unificados en acciones.
 * Juego: izq/der mueven, abajo baja rápido, arriba (o Espacio) suelta el paquete de golpe, A/B giran, Y/LB guardan en cuarentena, X/RB purgan.
 * Menús: arriba/abajo/izq/der, ok, atras.
 * Si está el traductor de GhostJuegos (/GhostJuegos/js/mando.js), cualquier mando USB configurado allí funciona igual.
 * Un Fantasma en el Sistema · https://unfantasmaenelsistema.com
 */
(function () {
  'use strict';
  var GB = window.GB = window.GB || {};
  var ACCIONES = ['izq', 'der', 'arriba', 'abajo', 'soltar', 'girarD', 'girarI', 'reserva', 'purga', 'ok', 'atras', 'pausa', 'salir'];
  var POR_TECLA = {
    ArrowLeft: ['izq'], a: ['izq'], A: ['izq'], ArrowRight: ['der'], d: ['der'], D: ['der'],
    ArrowUp: ['arriba', 'soltar'], w: ['arriba', 'soltar'], W: ['arriba', 'soltar'], ArrowDown: ['abajo'], s: ['abajo'], S: ['abajo'],
    ' ': ['soltar', 'ok'], Enter: ['ok', 'girarD'], x: ['girarD'], X: ['girarD'], k: ['girarD'], K: ['girarD'],
    z: ['girarI', 'atras'], Z: ['girarI', 'atras'], j: ['girarI'], J: ['girarI'],
    c: ['reserva'], C: ['reserva'], Shift: ['reserva'], v: ['purga'], V: ['purga'],
    p: ['pausa'], P: ['pausa'], Escape: ['pausa', 'atras'], Backspace: ['salir', 'atras']
  };
  // mando de la tele LG: flechas, OK (13), Atrás (461), rojo (403) = cuarentena, verde (404) = purga
  var POR_CODIGO = { 37: ['izq'], 38: ['arriba', 'soltar'], 39: ['der'], 40: ['abajo'], 13: ['ok', 'girarD'], 461: ['pausa', 'atras'], 403: ['reserva'], 404: ['purga'], 27: ['pausa', 'atras'] };

  var teclas = {}, actual = {}, previo = {};
  if (window.GJMando) { window.GJMando.instala(window); }

  function accionesDe(e) { return POR_TECLA[e.key] || POR_CODIGO[e.keyCode]; }
  window.addEventListener('keydown', function (e) {
    var l = accionesDe(e);
    if (GB.Sonido) { GB.Sonido.desbloquea(); }
    if (l) { l.forEach(function (a) { teclas[a] = true; }); e.preventDefault(); }
  });
  window.addEventListener('keyup', function (e) {
    var l = accionesDe(e);
    if (l) { l.forEach(function (a) { teclas[a] = false; }); e.preventDefault(); }
  });
  window.addEventListener('blur', function () { teclas = {}; });
  window.addEventListener('pointerdown', function () { if (GB.Sonido) { GB.Sonido.desbloquea(); } });

  function leePad() {
    var l = navigator.getGamepads ? navigator.getGamepads() : [], e = {};
    for (var i = 0; i < l.length; i++) {
      var p = l[i];
      if (!p) { continue; }
      var b = function (n) { var x = p.buttons[n]; return !!(x && (x.pressed || x.value > 0.4)); };
      var ax = p.axes[0] || 0, ay = p.axes[1] || 0;
      e.izq = e.izq || b(14) || ax < -0.5;
      e.der = e.der || b(15) || ax > 0.5;
      e.arriba = e.arriba || b(12) || ay < -0.75;
      e.abajo = e.abajo || b(13) || ay > 0.5;
      e.soltar = e.arriba;
      e.girarD = e.girarD || b(0) || b(7);
      e.girarI = e.girarI || b(1) || b(6);
      e.reserva = e.reserva || b(3) || b(4);
      e.purga = e.purga || b(2) || b(5);
      e.ok = e.ok || b(0) || b(9);
      e.atras = e.atras || b(1);
      e.pausa = e.pausa || b(9);
      e.salir = e.salir || b(8);
    }
    return e;
  }

  function actualiza() {
    previo = actual;
    var p = leePad(), algo = false;
    actual = {};
    ACCIONES.forEach(function (k) {
      actual[k] = !!(teclas[k] || p[k]);
      if (p[k]) { algo = true; }
    });
    if (algo && GB.Sonido) { GB.Sonido.desbloquea(); }
  }

  GB.Entrada = {
    actualiza: actualiza,
    pulsa: function (k) { return !!actual[k]; },
    recien: function (k) { return !!actual[k] && !previo[k]; },
    suelta: function () { teclas = {}; }
  };
})();

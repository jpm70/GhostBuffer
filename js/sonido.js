/* GhostBuffer · sonido.js — efectos y música chiptune originales con Web Audio (sin ficheros).
 * Notación de las canciones: corcheas separadas por espacios; '-' alarga la nota anterior, '.' es silencio;
 * en el canal de ruido, k = bombo y x = charles.
 * Un Fantasma en el Sistema · https://unfantasmaenelsistema.com
 */
(function () {
  'use strict';
  var GB = window.GB = window.GB || {};
  var CLAVE_MUDO = 'ghostbuffer_mudo';
  var ac = null, maestro = null, musica = null, efectos = null, ruido = null;
  var mudo = false;
  try { mudo = localStorage.getItem(CLAVE_MUDO) === '1'; } catch (e) {}

  function init() {
    if (ac) { return true; }
    var C = window.AudioContext || window.webkitAudioContext;
    if (!C) { return false; }
    try { ac = new C(); } catch (e) { return false; }
    maestro = ac.createGain(); maestro.gain.value = mudo ? 0 : 0.55; maestro.connect(ac.destination);
    musica = ac.createGain(); musica.gain.value = 0.24; musica.connect(maestro);
    efectos = ac.createGain(); efectos.gain.value = 0.6; efectos.connect(maestro);
    var n = Math.floor(ac.sampleRate * 0.8), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) { d[i] = Math.random() * 2 - 1; }
    ruido = buf;
    return true;
  }
  function desbloquea() { if (init() && ac.state === 'suspended') { try { ac.resume(); } catch (e) {} } }
  function activo() { return !!ac && ac.state === 'running'; }

  var BASE = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
  function frec(n) {
    var m = /^([A-G])([#b]?)(-?\d)$/.exec(n);
    if (!m) { return 440; }
    var s = BASE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (parseInt(m[3], 10) - 4) * 12;
    return 440 * Math.pow(2, s / 12);
  }
  function nota(dest, tipo, f, t, dur, vol, f2) {
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f, t);
    if (f2) { o.frequency.exponentialRampToValueAtTime(f2, t + dur); }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.03);
  }
  function golpe(dest, t, dur, vol, corte, tipo) {
    var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = ruido; f.type = tipo || 'lowpass'; f.frequency.value = corte || 2000;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest);
    s.start(t); s.stop(t + dur + 0.02);
  }
  function arpegio(notas, t, paso, dur, vol, tipo) {
    notas.forEach(function (n, i) { nota(efectos, tipo || 'square', frec(n), t + i * paso, dur, vol); });
  }

  var SFX = {
    mover: function (t) { nota(efectos, 'square', 660, t, 0.025, 0.05); },
    girar: function (t) { nota(efectos, 'square', 520, t, 0.04, 0.08, 780); },
    caer: function (t) { golpe(efectos, t, 0.08, 0.25, 700); nota(efectos, 'triangle', 160, t, 0.08, 0.2, 90); },
    soltar: function (t) { golpe(efectos, t, 0.12, 0.3, 2500, 'bandpass'); nota(efectos, 'triangle', 220, t + 0.03, 0.12, 0.3, 70); },
    linea1: function (t) { arpegio(['C5', 'E5', 'G5'], t, 0.05, 0.1, 0.16); },
    linea2: function (t) { arpegio(['C5', 'E5', 'G5', 'C6'], t, 0.045, 0.1, 0.17); },
    linea3: function (t) { arpegio(['D5', 'F#5', 'A5', 'D6', 'F#6'], t, 0.04, 0.1, 0.18); },
    linea4: function (t) { arpegio(['E5', 'G#5', 'B5', 'E6', 'G#6', 'B6', 'E7'], t, 0.035, 0.12, 0.18); golpe(efectos, t, 0.4, 0.3, 3000, 'highpass'); },
    malware: function (t) { nota(efectos, 'sawtooth', 900, t, 0.25, 0.14, 60); golpe(efectos, t, 0.2, 0.25, 1800, 'bandpass'); },
    descifra: function (t) { arpegio(['G5', 'D6', 'G6'], t, 0.06, 0.12, 0.14, 'triangle'); nota(efectos, 'square', 1800, t + 0.18, 0.1, 0.08); },
    gusano: function (t) { nota(efectos, 'sawtooth', 220, t, 0.18, 0.16, 330); nota(efectos, 'sawtooth', 220, t + 0.22, 0.18, 0.16, 330); golpe(efectos, t + 0.4, 0.3, 0.4, 500); },
    aviso: function (t) { nota(efectos, 'square', 988, t, 0.08, 0.1); nota(efectos, 'square', 988, t + 0.14, 0.08, 0.1); },
    purga: function (t) { nota(efectos, 'sawtooth', 120, t, 0.6, 0.18, 1600); golpe(efectos, t, 0.7, 0.35, 1200, 'bandpass'); },
    lista: function (t) { arpegio(['A5', 'E6'], t, 0.07, 0.1, 0.12); },
    reserva: function (t) { nota(efectos, 'triangle', 440, t, 0.08, 0.18, 880); },
    nivel: function (t) { arpegio(['C5', 'G5', 'C6', 'E6', 'G6'], t, 0.07, 0.14, 0.16); },
    menu: function (t) { nota(efectos, 'square', 880, t, 0.05, 0.1); },
    ok: function (t) { nota(efectos, 'square', 660, t, 0.06, 0.14); nota(efectos, 'square', 1320, t + 0.06, 0.1, 0.14); },
    no: function (t) { nota(efectos, 'square', 200, t, 0.18, 0.15); },
    limpio: function (t) { arpegio(['C6', 'E6', 'G6', 'C7'], t, 0.06, 0.18, 0.15, 'triangle'); }
  };
  function sfx(n) { if (activo() && SFX[n]) { SFX[n](ac.currentTime); } }

  var CANCIONES = {
    menu: { bpm: 112, canales: [
      { tipo: 'triangle', vol: 0.22, notas:
        'E5 - B4 - G4 - B4 -  C5 - G4 - E4 - G4 -  A4 - E4 - C5 - B4 -  A4 - - - G4 - - - ' +
        'E5 - B4 - G4 - E5 -  F#5 - D5 - A4 - D5 -  E5 - C5 - A4 - B4 -  E4 - - - - - . .' },
      { tipo: 'square', vol: 0.05, notas:
        'E3 . B3 . E3 . B3 .  C3 . G3 . C3 . G3 .  A2 . E3 . A2 . E3 .  B2 . F#3 . B2 . F#3 . ' +
        'E3 . B3 . E3 . B3 .  D3 . A3 . D3 . A3 .  C3 . G3 . A2 . E3 .  E3 . B2 . E3 . . .' }
    ] },
    portatil: { bpm: 144, canales: [
      { tipo: 'square', vol: 0.08, notas:
        'G5 - D5 G5 A5 - B5 A5  G5 - D5 - B4 - D5 -  E5 - C5 E5 G5 - E5 C5  D5 - - - A4 - - - ' +
        'G5 - D5 G5 A5 - B5 C6  D6 - B5 - G5 - B5 -  C6 - A5 - F#5 - A5 -  G5 - - - - - . .' },
      { tipo: 'triangle', vol: 0.27, notas:
        'G2 G3 D3 G3 G2 G3 D3 G3  E2 E3 B2 E3 E2 E3 B2 E3  C2 C3 G2 C3 C2 C3 G2 C3  D2 D3 A2 D3 D2 D3 F#2 D3 ' +
        'G2 G3 D3 G3 G2 G3 D3 G3  B1 B2 F#2 B2 B1 B2 F#2 B2  C2 C3 G2 C3 D2 D3 A2 D3  G2 D3 G3 D3 G2 . . .' },
      { tipo: 'ruido', notas: 'k . x . k k x .' }
    ] },
    servidor: { bpm: 152, canales: [
      { tipo: 'square', vol: 0.08, notas:
        'D5 . D5 F5 . D5 G5 F5  E5 - C5 - A4 - - .  D5 . D5 F5 . A5 G5 F5  E5 - - - - - . . ' +
        'Bb5 - A5 - G5 - F5 -  A5 - G5 - F5 - E5 -  F5 - E5 - D5 - C#5 -  D5 - - - - - . .' },
      { tipo: 'triangle', vol: 0.28, notas:
        'D2 D2 D3 D2 D2 D3 D2 D3  C2 C2 C3 C2 C2 C3 C2 C3  Bb1 Bb1 Bb2 Bb1 Bb1 Bb2 Bb1 Bb2  A1 A1 A2 A1 A1 A2 C#2 E2 ' +
        'G1 G1 G2 G1 G1 G2 G1 G2  F1 F1 F2 F1 F1 F2 F1 F2  Bb1 Bb1 Bb2 Bb1 A1 A1 A2 A1  D2 D2 D3 D2 D2 A1 D2 .' },
      { tipo: 'ruido', notas: 'k x k x k k x x' }
    ] },
    nube: { bpm: 128, canales: [
      { tipo: 'square', vol: 0.07, notas:
        'A5 - E5 - C#6 - B5 -  A5 - F#5 - E5 - - -  D5 - F#5 - A5 - B5 -  C#6 - - - B5 - - - ' +
        'A5 - E5 - C#6 - E6 -  D6 - C#6 - B5 - A5 -  F#5 - G#5 - A5 - B5 -  A5 - - - - - . .' },
      { tipo: 'triangle', vol: 0.26, notas:
        'A2 . E3 . A3 . E3 .  F#2 . C#3 . F#3 . C#3 .  D2 . A2 . D3 . A2 .  E2 . B2 . E3 . G#2 . ' +
        'A2 . E3 . A3 . E3 .  B2 . F#3 . B3 . F#3 .  D2 . A2 . E2 . B2 .  A2 . E2 . A2 . . .' },
      { tipo: 'ruido', notas: 'k . x . . k x .' }
    ] },
    sinfin: { bpm: 168, canales: [
      { tipo: 'square', vol: 0.08, notas:
        'E5 E5 G5 E5 A5 G5 E5 D5  E5 - - B4 D5 - E5 -  E5 E5 G5 E5 B5 A5 G5 A5  B5 - - - - - . . ' +
        'C6 - B5 - A5 - G5 -  A5 - G5 - E5 - D5 -  E5 - G5 - A5 - B5 -  E5 - - - - - . .' },
      { tipo: 'triangle', vol: 0.28, notas:
        'E2 E3 E2 E3 E2 E3 E2 E3  C2 C3 C2 C3 D2 D3 D2 D3  E2 E3 E2 E3 E2 E3 E2 E3  B1 B2 B1 B2 B1 B2 D2 D3 ' +
        'A1 A2 A1 A2 A1 A2 A1 A2  C2 C3 C2 C3 C2 C3 C2 C3  D2 D3 D2 D3 B1 B2 B1 B2  E2 E3 E2 E3 E2 . . .' },
      { tipo: 'ruido', notas: 'k x x k x k x x' }
    ] },
    victoria: { bpm: 180, unaVez: true, canales: [
      { tipo: 'square', vol: 0.13, notas: 'C5 E5 G5 C6 - G5 C6 - E6 - - - D6 - E6 - - - . . . .' },
      { tipo: 'triangle', vol: 0.28, notas: 'C3 . . . G2 . . . C3 . . . G2 . C3 - - - . . . .' }
    ] },
    derrota: { bpm: 120, unaVez: true, canales: [
      { tipo: 'square', vol: 0.12, notas: 'E5 - D#5 - D5 - C#5 - - - - - . . . .' },
      { tipo: 'triangle', vol: 0.26, notas: 'A2 - G#2 - G2 - F#2 - - - - - . . . .' }
    ] }
  };

  var actual = null, temporizador = null, proxima = 0;
  function trocea(s) { return s.trim().split(/\s+/); }
  function toca(nombre) {
    if (actual && actual.nombre === nombre) { return; }
    para();
    var c = CANCIONES[nombre]; if (!c) { return; }
    var largo = 0;
    actual = { nombre: nombre, c: c, paso: 0, canales: c.canales.map(function (ch) { var n = trocea(ch.notas); largo = Math.max(largo, n.length); return { tipo: ch.tipo, vol: ch.vol, notas: n }; }) };
    actual.largo = largo;
    proxima = 0;
    temporizador = setInterval(programa, 25);
  }
  function para() { if (temporizador) { clearInterval(temporizador); } temporizador = null; actual = null; }
  function programa() {
    if (!actual || !activo()) { proxima = 0; return; }
    var c = actual.c, dur = 60 / c.bpm / 2;
    if (proxima < ac.currentTime) { proxima = ac.currentTime + 0.05; }
    while (proxima < ac.currentTime + 0.15) {
      var paso = actual.paso;
      actual.canales.forEach(function (ch) {
        var n = ch.notas[paso % ch.notas.length];
        if (n === '.' || n === '-') { return; }
        if (ch.tipo === 'ruido') {
          if (n === 'k') { nota(musica, 'sine', 150, proxima, 0.12, 0.5, 40); }
          else if (n === 'x') { golpe(musica, proxima, 0.04, 0.12, 7000, 'highpass'); }
          return;
        }
        var k = 1; while (k < 16 && ch.notas[(paso + k) % ch.notas.length] === '-') { k++; }
        nota(musica, ch.tipo, frec(n), proxima, dur * k * 0.92, ch.vol);
      });
      actual.paso++;
      proxima += dur;
      if (c.unaVez && actual.paso >= actual.largo) { para(); return; }
    }
  }
  function ponMudo(v) {
    mudo = v;
    try { localStorage.setItem(CLAVE_MUDO, v ? '1' : '0'); } catch (e) {}
    if (maestro) { maestro.gain.value = v ? 0 : 0.55; }
  }

  GB.Sonido = { desbloquea: desbloquea, activo: activo, sfx: sfx, toca: toca, para: para, mudo: function () { return mudo; }, ponMudo: ponMudo, CANCIONES: CANCIONES };
})();

/* GhostBuffer · misiones.js — los tres sectores y sus 15 misiones.
 * Cada misión: filas = filas infectadas al empezar; virus/gusano/ransom/spy = cuántos de cada familia;
 * nivel = velocidad de caída; huecos = huecos por fila infectada.
 * Un Fantasma en el Sistema · https://unfantasmaenelsistema.com
 */
(function () {
  'use strict';
  var GB = window.GB;
  var SECTORES = [
    { id: 'portatil', nombre: 'Portátil', desc: 'Un ordenador de casa con virus y gusanos', musica: 'portatil', color: '#38bdf8',
      tema: { tipo: 'circuito', cielo: ['#020617', '#0c4a6e'], linea: '#0e7490', punto: '#22d3ee', semilla: 5 } },
    { id: 'servidor', nombre: 'Servidor', desc: 'La sala de servidores: llega el ransomware', musica: 'servidor', color: '#f97316',
      tema: { tipo: 'racks', cielo: ['#0c0a09', '#431407'], linea: '#7c2d12', punto: '#fb923c', semilla: 9 } },
    { id: 'nube', nombre: 'Nube', desc: 'La nube de la empresa: también te espían', musica: 'nube', color: '#c084fc',
      tema: { tipo: 'nubes', cielo: ['#1e1b4b', '#701a75'], nube: '#f5d0fe', semilla: 13 } }
  ];
  var SINFIN = { id: 'sinfin', nombre: 'Sin fin', musica: 'sinfin', color: '#4ade80',
    tema: { tipo: 'codigo', cielo: ['#010a07', '#052e16'], linea: '#14532d', punto: '#22c55e', semilla: 17 } };

  function m(sector, nombre, filas, virus, gusano, gusanoCada, ransom, spy, nivel, consejo) {
    return { sector: sector, nombre: nombre, filas: filas, virus: virus, gusano: gusano, gusanoCada: gusanoCada, ransom: ransom, spy: spy, nivel: nivel, consejo: consejo };
  }
  var MISIONES = [
    m(0, 'Primer arranque', 3, 3, 0, 0, 0, 0, 1, 'Completa las filas donde están los virus para borrarlos.'),
    m(0, 'Descargas raras', 4, 5, 0, 0, 0, 0, 2, 'Mantén la superficie plana: así es más fácil completar filas.'),
    m(0, 'El gusano', 5, 4, 1, 12, 0, 0, 2, 'El gusano se replica cada pocos paquetes: elimínalo pronto.'),
    m(0, 'Plaga en la red', 6, 5, 2, 10, 0, 0, 3, 'Usa la purga cuando la barra esté llena: borra las 2 filas de abajo.'),
    m(0, 'Limpieza total', 7, 7, 2, 9, 0, 0, 4, 'Guarda en cuarentena un paquete largo para cuando lo necesites.'),
    m(1, 'Archivos cifrados', 5, 3, 0, 0, 2, 0, 3, 'El ransomware bloquea su fila: tócalo con un paquete para descifrarlo.'),
    m(1, 'Rescate no pagado', 6, 4, 0, 0, 3, 0, 4, 'Nunca pagues el rescate: descifra y borra las filas.'),
    m(1, 'Doble amenaza', 7, 3, 1, 10, 3, 0, 5, 'Primero el gusano, que no para de crecer.'),
    m(1, 'Copias de seguridad', 7, 4, 2, 9, 4, 0, 5, 'Si el búfer se llena, la purga te salva.'),
    m(1, 'Centro de datos', 8, 5, 2, 8, 4, 0, 6, 'Piensa dónde cae cada paquete antes de soltarlo.'),
    m(2, 'Alguien mira', 6, 4, 0, 0, 0, 2, 5, 'Con spyware no ves la cola: elimínalo para recuperarla.'),
    m(2, 'Fuga de datos', 7, 4, 0, 0, 2, 2, 6, 'La cuarentena sigue funcionando aunque te espíen.'),
    m(2, 'Credenciales robadas', 8, 4, 1, 10, 3, 2, 6, 'Varias familias a la vez: decide cuál va primero.'),
    m(2, 'Movimiento lateral', 8, 5, 2, 10, 3, 2, 7, 'Rápido y con poco sitio: usa bien la purga.'),
    m(2, 'El núcleo', 8, 6, 2, 9, 4, 2, 8, 'La última misión: limpia el núcleo del sistema.')
  ];
  GB.SECTORES = SECTORES; GB.SINFIN = SINFIN; GB.MISIONES = MISIONES;
})();

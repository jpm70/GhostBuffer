# GhostBuffer

**Limpia la memoria antes de que se desborde.** Un puzle de paquetes de datos que caen en el búfer de memoria. Entre los datos corruptos se esconde malware, y cada familia tiene su propia regla. Es un juego propio de [Un Fantasma en el Sistema](https://unfantasmaenelsistema.com), pensado para jugar en la tele con un mando.

▶ **Jugar:** https://jpm70.github.io/GhostBuffer/
(también desde [GhostJuegos](https://jpm70.github.io/GhostJuegos/), la colección de juegos para la tele)

## Cómo se juega

Caen paquetes de datos de 3, 4 y 5 bloques. Una fila completa se borra. Si los paquetes llegan arriba, el búfer se desborda y pierdes.

| Malware | Qué hace | Cómo se elimina |
|---|---|---|
| **Virus** | Ocupa una casilla de la fila | Completando su fila |
| **Gusano** | Mientras quede uno, cada pocos paquetes se replica y empuja una fila infectada desde abajo | Completando su fila, cuanto antes |
| **Ransomware** | Cifra su fila: aunque esté llena, no se borra | Tócalo con un paquete para descifrarlo y luego completa la fila |
| **Spyware** | Mientras quede uno, no ves los paquetes siguientes | Completando su fila |

Además:

- **Cuarentena.** Guarda un paquete para usarlo más tarde. Solo una vez por paquete.
- **Purga.** La barra se carga al borrar filas y malware. Cuando está llena, borra de golpe las 2 filas de abajo.
- **Cadenas.** Borrar filas con paquetes seguidos da puntos extra.

## Modos

- **Misiones.** 15 misiones en 3 sectores: Portátil, Servidor y Nube. El objetivo es eliminar todo el malware. Cada misión abre la siguiente y guarda tu mejor puntuación. Si terminas rápido, ganas una bonificación.
- **Sin fin.** Aguanta todo lo que puedas. Cada 10 filas sube el nivel y la velocidad. Cada pocos paquetes llega un ataque: una fila infectada que sube desde abajo, con familias más peligrosas a medida que avanzas. Se guarda tu récord.

## Controles

| Acción | Mando | Teclado | Mando de la tele |
|---|---|---|---|
| Mover | Cruceta o stick | ← → | ← → |
| Bajar rápido | Abajo | ↓ | ↓ |
| Soltar de golpe | Arriba | ↑ o Espacio | ↑ |
| Girar | A (derecha) · B (izquierda) | X · Z | OK |
| Cuarentena | Y o LB | C o Mayús | Botón rojo |
| Purga | X o RB | V | Botón verde |
| Pausa | START | P o Esc | Atrás |
| Salir a GhostJuegos | SELECT | Retroceso | — |

Si mantienes pulsado un lado, el paquete se desliza solo. Cualquier mando USB que funcione en GhostJuegos funciona aquí, porque usa su traductor de mandos (`/GhostJuegos/js/mando.js`).

## Técnica

- HTML, CSS y JavaScript ES5 sin dependencias, para que funcione en el navegador de las teles LG con webOS (Chrome 53).
- Lienzo pequeño de 480×270 que el navegador amplía, con el pixel art dibujado en código al cargar. El texto va en una segunda capa nítida.
- Lógica a 60 pasos por segundo fijos, independiente de los fotogramas.
- Música chiptune y efectos originales generados con Web Audio, sin ficheros de sonido.
- Progreso y récords en `localStorage` del navegador.
- Las piezas, las reglas, los gráficos y la música son propios. No reproduce ningún juego comercial.

Para pruebas: `?mision=1..15` empieza esa misión, `?modo=sinfin` el modo sin fin y `?todo=1` abre todas las misiones.

## Licencia

MIT. © 2026 Un Fantasma en el Sistema.

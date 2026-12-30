# Politic Fighters

Juego de lucha en 2D, de parodia, con políticos y gente de la televisión. Funciona en el navegador, en el ordenador y en el móvil, sin instalar nada.

**Jugar gratis: [politicfighters.es](https://politicfighters.es)**

![Politic Fighters](art/compartir.jpg)

- 18 luchadores y 59 ataques especiales
- 16 escenarios, cada uno con su música
- Modo historia, contra la máquina, dos jugadores y partidas por internet
- Teclado, mando y controles táctiles

## Ponerlo en marcha

Hace falta [Node.js](https://nodejs.org) 18 o superior. No hay que instalar nada más.

```
node servidor/salas.mjs --raiz . --puerto 8765
```

Después abre `http://localhost:8765` en el navegador.

## Qué hay en cada sitio

| Carpeta | Contenido |
|---|---|
| `index.html` | La página, los menús y los estilos |
| `js/game.js` | Las reglas del combate y las pantallas |
| `js/engine.js` | El dibujo: luchadores, escenarios y efectos |
| `js/data.js` | Los luchadores, sus ataques y la historia |
| `js/input.js` | Teclado, mando, táctil y la inteligencia de la máquina |
| `js/net.js` | Las partidas por internet |
| `js/audio.js` | La música, las voces y los golpes |
| `js/i18n.js`, `js/textos.js` | Los textos y sus traducciones |
| `servidor/salas.mjs` | El servidor que junta a los dos jugadores (`api/` y `functions/` son alternativas) |
| `tools/intro_music.py` | La música de la portada, compuesta con código |
| `art/` | Dibujos, escenarios, músicas y voces |

Está hecho con JavaScript, sin librerías externas.

## Cómo se ha hecho

El código se ha escrito con Claude. Los dibujos, las músicas de los escenarios y la voz del locutor también se han creado con inteligencia artificial.

## Es sátira

Todos los personajes son caricaturas. El juego es una parodia sin ánimo de lucro, y reparte para todos los lados. No tiene relación con las personas, los partidos ni los programas parodiados, que no lo han autorizado ni han participado en él. Los chistes no afirman que nadie sea culpable de nada.

## Licencia

Puedes usar todo lo que hay aquí: el código, los dibujos, la música, las voces y el logotipo. También puedes cambiarlo y utilizarlo en proyectos comerciales. Solo hay una condición: **mencionar de dónde sale**. Por ejemplo:

> Politic Fighters, de jonan10075 · https://politicfighters.es

- **El código** tiene licencia [MIT](LICENSE). Conserva el aviso de autoría que hay en ese archivo.
- **Los dibujos, la música, las voces y el logotipo** (`art/`) tienen licencia [CC BY 4.0](art/LICENCIA.md). En ese archivo se explica hasta dónde llega: no da permiso sobre la imagen de las personas parodiadas.

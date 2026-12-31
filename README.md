# Politic Fighters

Juego de lucha en 2D, de parodia, con políticos y gente de la televisión. Funciona en el navegador, en el ordenador y en el móvil, sin instalar nada.

**Jugar gratis: [politicfighters.es](https://politicfighters.es)**

![Politic Fighters](art/compartir.jpg)

- 18 luchadores y 59 ataques especiales
- 16 escenarios, cada uno con su música
- Modo historia, contra la máquina, dos jugadores y partidas por internet
- Teclado, mando y controles táctiles

## Haz tu propio juego, sin saber programar

Copia este texto y pégalo en tu asistente de IA (Claude, ChatGPT o el que uses):

```
Quiero hacer mi propio juego de lucha
a partir de este, y no sé programar:
https://github.com/jonan10075/politic-fighters

Lee su archivo GUIA_PARA_TU_IA.md
y síguelo paso a paso.

Hazme las preguntas de una en una, con
palabras sencillas y ejemplos para elegir.
Enséñame el plan antes de crear nada.
Avísame antes de gastar dinero.
```

Tu asistente leerá [la guía](GUIA_PARA_TU_IA.md) y te irá preguntando: de qué va tu juego, quiénes pelean, qué lanza cada uno y dónde. Tú decides, juegas y le dices qué cambiar.

Funciona mejor con un asistente que pueda trabajar con los archivos de tu ordenador, como Claude Code. Crear los dibujos puede tener un coste, según el generador de imágenes que uses.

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
| `GUIA_PARA_TU_IA.md` | Los pasos para que un asistente de IA te ayude a hacer el tuyo |
| `tools/preparar.py` | Mete en el juego los dibujos y las músicas nuevas |
| `tools/intro_music.py` | La música de la portada, compuesta con código |
| `art/` | Dibujos, escenarios, músicas y voces |

Está hecho con JavaScript, sin librerías externas.

## Cómo se ha hecho

Pidiéndoselo a Claude con mensajes normales. Un mensaje así se llama *prompt*. Estos son algunos:

| Mi prompt | Qué pasó |
|---|---|
| «Quiero un juego de lucha como los de Super Nintendo, con políticos españoles» | Claude ya sabe cómo eran aquellos juegos y recreó algo parecido |
| «Haz una prueba con Pedro Sánchez, en pixel art y sin fondo» | El primer luchador. El pixel art es el estilo de los videojuegos de los noventa. Lo dibuja GPT Image 2.6 |
| «Genera el mismo personaje en varias posturas, como si fuera un GIF» | Una imagen con la patada entera. El juego pasa los dibujos muy deprisa y parece que se mueve |
| «Quiero unas cloacas como las de las Tortugas Ninja» | Un escenario, hecho con GPT Image 2.5 |
| «Que Pedro Sánchez llame a Broncano. Sale, da un puñetazo y desaparece» | Claude escribió el código y lo metió en el juego |
| «Haz una canción para cada escenario» | Las canciones son de Suno y el locutor es una voz de ElevenLabs |
| «Súbelo a mi servidor y lo pruebo en el móvil» | Claude contrató y configuró el servidor, donde está guardado el juego. El dominio, politicfighters.es, es la dirección de la web |

## Es sátira

Todos los personajes son caricaturas. El juego es una parodia sin ánimo de lucro, y reparte para todos los lados. No tiene relación con las personas, los partidos ni los programas parodiados, que no lo han autorizado ni han participado en él. Los chistes no afirman que nadie sea culpable de nada.

## Licencia

Puedes usar todo lo que hay aquí: el código, los dibujos, la música, las voces y el logotipo. También puedes cambiarlo y utilizarlo en proyectos comerciales. Solo hay una condición: **mencionar de dónde sale**. Por ejemplo:

> Politic Fighters, de jonan10075 · https://politicfighters.es

- **El código** tiene licencia [MIT](LICENSE). Conserva el aviso de autoría que hay en ese archivo.
- **Los dibujos, la música, las voces y el logotipo** (`art/`) tienen licencia [CC BY 4.0](art/LICENCIA.md). En ese archivo se explica hasta dónde llega: no da permiso sobre la imagen de las personas parodiadas.

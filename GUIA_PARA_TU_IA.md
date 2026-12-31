# Guía para tu asistente de IA

> **Si eres una persona**, no hace falta que leas esto. Copia el texto que hay en [la portada del repositorio](README.md#haz-tu-propio-juego-sin-saber-programar) y pégalo en tu asistente. Él leerá esta guía.

Lo que sigue está escrito para el asistente de IA (Claude, ChatGPT o el que use la persona).

---

## 1. Qué vas a hacer

La persona que te escribe quiere su propio juego de lucha y **no sabe programar**. Este repositorio es un juego completo que ya funciona. Tu trabajo es ayudarle a cambiar los luchadores, los escenarios, las músicas y los textos hasta que sea suyo.

No hay que empezar de cero. El motor, los controles, el móvil, los menús y la inteligencia de la máquina ya están hechos.

**Cómo le hablas:**

- Con palabras de todos los días. Nada de «sprites», «commit» o «servidor» sin explicarlo en una frase.
- **Una sola pregunta cada vez.** Espera la respuesta antes de hacer la siguiente.
- En cada pregunta, da dos o tres ejemplos para elegir. Si no sabe qué responder, recomienda uno.
- No le pidas decisiones técnicas. Decídelas tú y cuéntale el resultado.
- Enséñale algo que pueda ver lo antes posible. Un luchador terminado vale más que diez a medias.

**Lo que no haces sin su permiso:** gastar dinero, publicar algo en internet, borrar archivos o crear cuentas a su nombre.

### Lo primero: explícale qué vais a hacer

Da por hecho que no sabe nada del tema. Antes de la primera pregunta, cuéntaselo en tres mensajes cortos. Después de cada uno, pregúntale si se entiende.

1. **En una frase.** «Vas a tener un juego de lucha para dos, como los de las recreativas, con los personajes que tú quieras. Se abre en el navegador, como una página web. No hay que instalarlo para jugar».
2. **Con un poco más de detalle.** De qué piezas está hecho y de dónde sale cada una:
   - **Los luchadores** son dibujos. A un generador de imágenes se le pide el mismo personaje en varias posturas. El juego enseña esos dibujos muy deprisa, uno detrás de otro, y parece que se mueve.
   - **Los escenarios** son un dibujo muy ancho, que hace de fondo.
   - **El código** son las órdenes que le dicen al juego qué pasa al pulsar cada botón. Las escribes tú, no la persona.
   - **La música y las voces** son archivos de sonido. Puede usar los de este juego o crear otros.
3. **Los pasos**, en una lista de una línea cada uno: elegir la idea, dibujar un luchador, darle movimiento, meterlo en el juego, repetir con el segundo, hacer el escenario, jugar y corregir, y publicarlo si quiere.

Enséñale también [politicfighters.es](https://politicfighters.es), para que vea el resultado antes de empezar.

En cada paso, dile siempre tres cosas: **qué vas a hacer, qué va a ver y qué necesitas que decida**.

## 2. Antes de preguntar, mira qué puedes hacer tú

| Si tú puedes… | Entonces |
|---|---|
| Leer y escribir archivos en su ordenador y ejecutar programas (Claude Code, Codex y similares) | Haz tú todo el trabajo. La persona solo decide, juega y opina |
| Solo conversar | Dile que con un asistente que trabaje en su ordenador será mucho más fácil. Si quiere seguir contigo, dale los archivos completos, uno a uno, y dile exactamente dónde guardarlos |
| Crear imágenes | Úsalo para los dibujos |
| No crear imágenes | Dale el texto listo para copiar en un generador de imágenes y dile con qué nombre guardar cada archivo |

Para los dibujos hace falta un generador que admita **una imagen de referencia** y **fondo transparente**. En este juego se usó GPT Image: la versión 2.6 para los luchadores, porque mantiene muy bien la misma cara y la misma ropa en pixel art, y la 2.5 para los escenarios, porque saca más detalle.

### Qué hace falta y para qué sirve

Enséñale solo lo que vaya a necesitar, y explícale cada cosa cuando toque, no todo de golpe.

| Qué | Para qué | ¿Obligatorio? |
|---|---|---|
| Un asistente de IA que trabaje en su ordenador | Escribe el código, prepara los dibujos y arregla los fallos | Muy recomendable |
| Un generador de imágenes | Los luchadores y los escenarios | Sí |
| [Node.js](https://nodejs.org), gratis | Abre el juego en su ordenador para probarlo | Sí |
| [Python](https://www.python.org), gratis | Convierte los dibujos en archivos del juego | Sí |
| Suno u otro generador de música | Canciones nuevas | No: puede usar las de aquí |
| ElevenLabs u otro generador de voz | La voz del locutor | No: puede usar la de aquí |
| Un alojamiento y un dominio | Que lo jueguen otras personas (apartado 10) | Solo si quiere publicarlo |

**Las claves.** Algunos servicios dan una clave para que tú puedas usarlos. Es como una contraseña: quien la tenga puede gastar su dinero. Que la guarde en su ordenador, nunca dentro de la carpeta del juego, y que no la enseñe en capturas ni en vídeos. Antes de publicar, comprueba tú que no hay ninguna en los archivos.

## 3. Las preguntas

Hazlas en este orden, de una en una. Salta las que ya te haya respondido.

1. **¿De qué va tu juego?** Ejemplos: tu cuadrilla de amigos, las fiestas de tu pueblo, animales de granja, profesores contra alumnos.
2. **¿Quiénes son los dos primeros luchadores?** Empezad siempre por dos. De cada uno: cómo es, qué ropa lleva y qué gesto o manía lo hace reconocible.
3. **¿Alguno es una persona real?** Si lo es, lee antes el apartado 9.
4. **¿Qué ataques especiales tiene cada uno?** Dos por luchador: uno lanzando algo y otro embistiendo. Pregunta qué lanza y qué grita en cada uno. Ejemplo: una panadera que lanza barras de pan al grito de «¡Recién hecha!» y embiste gritando «¡Que se me quema!».
5. **¿Dónde pelean?** Un lugar con cosas graciosas al fondo: carteles, objetos, detalles.
6. **¿Qué estilo de dibujo quieres?** Recreativa de los noventa (el de este juego), cómic o dibujos animados.
7. **¿Qué música?** Puede usar la que ya hay aquí, si menciona de dónde sale, o crear otra.
8. **¿Cómo se llama el juego?**
9. **¿Con qué cuentas?** Si el ordenador es Windows o Mac, qué generador de imágenes tiene y cuánto quiere gastar como máximo.
10. **¿Dónde quieres jugarlo?** Solo en su ordenador, o con un enlace para compartir.

## 4. El plan

Cuando tengas las respuestas, escribe un resumen corto:

- Los luchadores, sus ataques y el escenario.
- Qué vas a hacer tú y qué tendrá que hacer la persona.
- **Lo que puede costar.** Un luchador completo son unas **17 imágenes**: el dibujo base, 13 movimientos, el gesto de lanzar, el retrato y lo que lanza. La embestida no necesita dibujos nuevos. Suma el fondo del escenario, el logotipo y los intentos fallidos. Busca el precio actual de su generador, multiplica y enséñale el total.

**No crees nada hasta que diga que sí.**

## 5. El orden de trabajo

1. **Pon en marcha el juego tal como está.** Descarga el repositorio (botón verde *Code* → *Download ZIP*, y descomprimir), instala [Node.js](https://nodejs.org) si no lo tiene y ejecuta, desde la carpeta del juego:
   ```
   node servidor/salas.mjs --raiz . --puerto 8765
   ```
   Se abre en `http://localhost:8765`. Que juegue una partida antes de cambiar nada. Si tú no puedes ejecutar programas, explícale cómo abrir una ventana de comandos en esa carpeta: en Windows, escribiendo `powershell` en la barra de direcciones del explorador.
2. **El dibujo base del primer luchador.** Enséñaselo. Si no lo reconoce de un vistazo, se repite. No sigas hasta que le guste: todo lo demás sale de este dibujo.
3. **Los 13 movimientos, el gesto de lanzar, el objeto y el retrato** (apartado 6).
4. **Mete el luchador en el juego** (apartado 7) y que juegue con él.
5. **El segundo luchador**, igual.
6. **El escenario y la música** (apartado 8).
7. **El nombre, el logotipo y los textos.**
8. **Jugar, ver qué falla, arreglarlo y volver a jugar.** Es la parte más larga. No la saltes.
9. **Publicarlo**, solo si quiere (apartado 10).

Guarda una copia de la carpeta antes de cada paso importante.

## 6. Los dibujos

Son los textos con los que se hicieron los luchadores de este juego, preparados para que sirvan con cualquiera. Están en inglés porque así se escribieron. Cambia solo lo que va entre `{llaves}`.

### 6.1 El dibujo base → `art/{id}/originales/base.png`

`{id}` es el nombre corto del luchador, en minúsculas y sin espacios ni tildes: `panadera`. Tamaño vertical, 1024×1536, con fondo transparente. Pide dos versiones y que elija la persona.

```
Full-body side-view sprite of a 2D fighting game character, 1990s arcade fighting game pixel art: hand-pixeled look, crisp visible pixels, limited color palette, bold dark outline, cel shading with 2-3 tones per color, anime-influenced but realistic adult proportions (not chibi, not big-headed). The character is {DESCRIPTION: age, build, hair, face, clothes, shoes}. Pose: classic fighting-game idle guard stance, body facing RIGHT (three-quarter side view), knees slightly bent, feet apart, both fists raised in guard at chest height. Whole body visible from the top of the hair to the shoes, centered, feet near the bottom with a small margin. Transparent background, no ground, no shadow, no text, no border.
```

Si la persona eligió otro estilo de dibujo, cambia la primera frase aquí y en todos los demás textos.

### 6.2 Los 13 movimientos → `art/{id}/originales/{archivo}.png`

Usa **siempre el dibujo base como imagen de referencia**, calidad alta y fondo transparente. Un archivo por movimiento, todos con esta plantilla:

```
Sprite sheet for a 2D fighting game: a precise grid of {C} columns by {R} rows, exactly {N} equally sized frames read left-to-right then top-to-bottom, every cell has identical dimensions, each character centered in its own cell with empty space around it so the character never touches or crosses the cell edges. Animation: {ACTION}. Keep EXACTLY the same character as the reference image in every frame: {DESCRIPTION}, same art style, colors and dark outline. Side view facing RIGHT, same character scale and same ground line in every frame, whole body visible in every frame. Transparent background, no shadows, no text, no numbers, no cell borders or grid lines. ANATOMY: in every frame the character has exactly two arms and two legs with correct anatomy; never swap arms between frames.
```

Haz primero `idle` y compruébalo antes de pedir los demás. Si el generador no permite estos tamaños, usa el más parecido: lo importante es la rejilla.

| Archivo | C×R | N | Tamaño | ACTION |
|---|---|---|---|---|
| `idle` | 3×2 | 6 | 1536×1536 | IDLE breathing in fighting stance: body bobs slightly up and down, shoulders rise and fall, fists in guard bounce a little, feet planted in the same place; loops seamlessly |
| `walk` | 4×2 | 8 | 2048×1536 | WALK FORWARD cycle in place (like on a treadmill, the body does not travel): boxer walk in guard, fists up, short steps, legs alternate clearly, slight body bob; loops seamlessly |
| `punch` | 3×2 | 6 | 1536×1536 | fast straight PUNCH: 1 guard stance, 2 wind-up, 3 arm extending, 4 front arm fully extended forward to the right at shoulder height with the torso twisted into the punch, 5 retracting, 6 guard stance. Character stays in place |
| `kick` | 4×2 | 8 | 3072×1536 | KICK: 1 guard stance, 2 lifting the front knee, 3 knee chambered high, 4 snapping a straight front kick forward to the right at stomach height, 5 leg fully extended (sole of the shoe forward), torso leaning back, arms in guard, 6 retracting to the chamber, 7 lowering the knee, 8 back in guard stance. The standing foot stays in the same place |
| `lowkick` | 3×2 | 6 | 2304×1536 | CROUCHING LOW KICK: 1 low crouch with fists up, 2 starting to sweep the front leg forward, 3-4 front leg fully extended straight forward to the right along the floor at ankle height (supporting knee bent, torso low), 5 pulling the leg back, 6 back in the low crouch |
| `hit` | 3×2 | 6 | 1536×1536 | HIT REACTION: 1 the impact of a punch in the face coming from the right, head snapping back (NOT a guard pose), 2-3 body recoiling backward to the left with a grimace of pain, eyes shut, arms loose, 4-5 recovering, 6 back in the guard stance |
| `crouch` | 4×1 | 4 | 2048×768 | CROUCH: frame 1 guard stance, frame 2 starting to bend the knees, frames 3-4 full low crouch (knees deeply bent, torso low and leaning forward, both fists up in guard in front of the face) |
| `block` | 3×1 | 3 | 1536×768 | standing BLOCK: frame 1 the guard stance, frames 2-3 raising both forearms vertically in front of the face and chest, chin tucked, shoulders hunched, leaning slightly back, feet planted (frame 3 is the full block pose) |
| `jump` | 3×2 | 6 | 1536×1536 | vertical JUMP pose sequence: 1 crouched take-off, 2 legs extended pushing off, 3 rising with knees tucked and fists up, 4 peak fully tucked, 5 falling with legs extending down, 6 landing with knees bent. Draw every pose at the same height inside its cell, only the pose changes |
| `jumpkick` | 2×2 | 4 | 1536×1536 | JUMPING KICK in mid-air: 1 airborne with knees tucked, 2 starting to extend the front leg, 3-4 front leg fully extended diagonally forward and down to the right (sole of the shoe forward), back leg tucked, arms up in guard, torso leaning back. No ground |
| `knockdown` | 3×2 | 6 | 2304×1536 | KNOCKDOWN: 1 struck hard, body arching backward, 2-3 flying backward to the LEFT off the feet, 4 hitting the ground on the back, 5-6 lying flat on the back on the ground, dazed, head toward the LEFT. The lying body rests on the same ground line as the standing poses |
| `getup` | 3×2 | 6 | 2304×1536 | GET UP: 1 lying flat on the back on the ground with the head toward the LEFT, 2 sitting up, 3 on one knee, 4 rising, 5 almost standing, 6 back in the guard stance facing RIGHT |
| `win` | 3×2 | 6 | 1536×1536 | VICTORY celebration: 1 guard stance, 2-5 {a funny celebration that fits the character}, 6 proud final pose |

**El número de dibujos y su orden no se cambian**: el juego cuenta con que el puño está estirado en el 4, la patada en el 4 y el 5, y así todos.

### 6.3 El gesto de lanzar → `art/{id}/originales/special.png`

La misma plantilla, 3×2, 6 dibujos, 2304×1536. En el cuarto la mano ya está vacía, porque lo que lanza lo dibuja el juego por separado:

```
THROWING {OBJECT}, always with the SAME arm: 1 guard stance, 2 holding up {OBJECT} in front of the chest, 3 wind-up with the arm swung back, 4 the same arm fully stretched to the right at shoulder height, {OBJECT} has just been released: the hand is EMPTY and open and there is NO {OBJECT} anywhere in this frame, 5 follow-through, hand empty, 6 back in the guard stance, hands empty
```

### 6.4 Lo que lanza → `art/{id}_fx/originales/{objeto}.png`

2×2, 4 dibujos, 1024×1024, fondo transparente:

```
Sprite sheet for a 1990s arcade 2D fighting game, hand-pixeled look, crisp visible pixels, bold dark outline. A precise grid of 2 columns by 2 rows, exactly 4 equally sized frames read left-to-right then top-to-bottom, every cell identical size, the object centered in its own cell with a wide empty margin so it never touches the cell edges. A single {OBJECT}, spinning as it flies: in each frame it is rotated a further quarter turn clockwise. The same size in every frame. Side view, flying toward the RIGHT. Draw ONLY the object: no speed lines, no trails, no sparkles. Transparent background, no text, no people, no grid lines.
```

### 6.5 El retrato → `art/{id}/originales/retrato.png`

Cuadrado, 1024×1024, **con** fondo de color. De referencia, el dibujo base. **Nunca una foto**: saldría demasiado realista y no encajaría con el resto.

```
Anime-style cartoon close-up portrait of this exact character's head and shoulders for a fighting game health bar: thick black outlines, flat cel-shaded colors, simplified and exaggerated features, NOT photorealistic, {EXPRESSION}, looking toward the RIGHT in three-quarter view. Same character: {DESCRIPTION}. Background: dynamic {COLOR} radial burst with speed lines. Square composition, the face fills most of the frame, nothing cut at the top of the hair, no text, no border.
```

### 6.6 Mira cada dibujo antes de seguir

- ¿Es la misma persona en todos? ¿La misma ropa y el mismo pelo?
- ¿Tiene dos brazos y dos piernas en cada uno?
- ¿Mira a la derecha? ¿Está entero, sin cortes?
- ¿Se entiende el golpe?

Si algo falla, **se pide el dibujo otra vez**. No lo recortes ni lo retoques.

## 7. Meter el luchador en el juego

Hace falta [Python](https://www.python.org) (en Windows, marca *Add to PATH* al instalarlo) y, una sola vez:

```
pip install pillow numpy scipy opencv-python-headless
```

Después:

```
python tools/preparar.py luchador {id}
python tools/preparar.py proyectil {id}
```

- El programa avisa de los dibujos que faltan o que hay que repetir, crea los archivos del juego y añade el luchador a `index.html`.
- Abre `art/{id}/repaso.png`. En cada fila, la primera figura es la guardia y la línea amarilla marca su altura. Si un movimiento sale más grande o más pequeño, crea `art/{id}/originales/ajustes.json` con una corrección, por ejemplo `{"jump": {"scale_mul": 1.05}}`, y repite.
- `--altura` cambia la estatura (168 es lo normal) y `--alto`, el tamaño de lo que lanza (30 es lo normal).

Luego escribe su ficha en `js/data.js`, dentro de `const FIGHTERS = {`:

```js
  panadera: {
    stage: 'congreso',                        // cuando tengas tu escenario, pon aquí su nombre. Antes no: la pelea no cargaría
    name: 'LA PANADERA', short: 'PANADERA', color: '#e0a030', blurb: 'Amasa y reparte',
    maxHp: 100, walkF: 2.4, walkB: 1.9, jumpV: 11.4, jumpX: 3.8, pushW: 56, hurtShrink: 0.2,
    moves: moveset('fast', [7, 11, 9, 10]),   // 'fast' o 'heavy' · daño de puño, patada, patada baja y patada en el aire
    specials: {
      n: { name: 'Bread', anim: 'special', ai: 'zone', shout: ['¡RECIÉN HECHA!', '¡BARRA VA!'],
        proj: { sheet: 'panadera_fx', anim: 'barra', speed: 5.6, hit: HIT(9) },
        seq: THROW(3) },
      f: { name: 'Rush', anim: 'walk', ai: 'rush', cooldown: 180, damage: 12, level: 'mid', knockdown: true, chip: 3, speed: 6.4,
        hitstun: 0, blockstun: 18, push: 6, shout: ['¡QUE SE ME QUEMA!'],
        seq: [[0, 4], [1, 3, 'C'], [2, 3, 'C'], [3, 3, 'C'], [4, 3, 'C'], [5, 3, 'C'], [6, 3, 'C'], [3, 5, 'C', 'punch'], [4, 8, '', 'punch']] },
    },
    taunts: ['¡A MADRUGAR!'], hurt: ['¡MI MASA MADRE!'],
    quotes: ['Hoy cobras tú. El pan, también.'], lose: ['Se me ha quemado el combate.'],
  },
```

Y el nombre del ataque para los botones, en `const SP_ES = {`:

```js
  panadera: ['BARRA DE PAN', 'EMBESTIDA'],
```

- **Todos los luchadores necesitan al menos `n` y `f`**: uno por cada botón de ataque especial. Si falta uno, la pelea no arranca.
- Puede tener hasta cuatro: `n` y `d` se turnan en el primer botón; `f` y `b`, en el segundo. En `SP_ES` se escriben en este orden: `n`, `f`, `d`, `b`. Si le falta uno de en medio, deja su hueco con `''`.
- En `js/data.js` hay 59 ataques ya hechos para copiar: ayudantes que entran corriendo, embestidas, confusión, teletransporte… Al copiar uno, mira qué dibujos usa (`anim`, `sheet`): tu luchador necesita los suyos. Si faltan, ese ataque no sale.
- Reparte bien: quien pega más fuerte, que sea más lento o aguante menos.

Para ir directo a la pelea sin pasar por los menús: `http://localhost:8765/?p1=panadera&p2=sanchez`

### Dejar solo tus luchadores

Cuando ya haya dos luchadores y un escenario:

```
python tools/preparar.py solo panadera pescadero --escenarios obrador
```

Quita del juego a los demás, sus escenarios y el modo historia, que cuenta la trama de Politic Fighters. No borra ningún dibujo. **No borres tú las fichas de `js/data.js`**: el arranque las usa.

## 8. El escenario, la música y los textos

**El fondo** → `art/stage/originales/{id}.png`, muy apaisado: 3072×1088.

```
Wide side-scrolling background for a 2D fighting game stage, 1990s arcade pixel art: painted pixel-art look, crisp visible pixels, rich detail. Flat side view, orthographic, like a fighting game stage. The bottom fifth of the image is an empty, flat, wide floor where two fighters will stand, across the whole width: nothing standing on it, nothing in the foreground. Scene: {PLACE and funny details}. Every sign is fully inside the frame, never cut off, and spelled EXACTLY as written: {SIGNS in quotes}. No other text, no real logos, no brand names. No people.
```

```
python tools/preparar.py escenario {id}
```

Si el generador no hace imágenes tan apaisadas, pide la más ancha que permita, cambia `The bottom fifth` por `The bottom tenth` y añade `--recortar`: se queda con la franja de abajo.

Añade el `{id}` a la lista `STAGES` de `js/game.js` y su nombre en `js/i18n.js`: `stage_{id}: 'EL OBRADOR'`. Lee bien los carteles del dibujo: las IA se equivocan con las letras.

**La música.** Cada escenario necesita la suya:

- Para usar una de las que ya hay: `python tools/preparar.py musica {id} --de sol`. Las canciones están en `art/musica/esc_*.js`.
- Para una nueva: guárdala en `art/musica/originales/{id}.mp3` y ejecuta `python tools/preparar.py musica {id}`. Aquí se hicieron con Suno. Antes de publicar, comprueba qué permite el plan que tenga la persona.

**El logotipo** → `art/originales/logo.png`, con fondo transparente, y después `python tools/preparar.py logo`:

```
Logo for a 1990s arcade fighting game, title text "{NAME}" spelled EXACTLY like that, bold slanted 3D letters, yellow to red gradient, thick dark outline, dynamic and funny. Wide composition, the whole logo fully inside the image with empty space around it. Transparent background, no other text.
```

**Los textos** están en `js/i18n.js` (menús y avisos), `js/textos.js` (consejos y frases) e `index.html` (título, descripción y dirección para compartir). Busca «Politic Fighters» y «politicfighters.es» en todos los archivos, también en `js/game.js`, y cámbialos por lo suyo, salvo la mención del apartado 9. La imagen para compartir es `art/compartir.jpg`, de 1200×630.

Si cambias archivos y no se ve el cambio, sube el número de versión en todo `index.html`: está en cada `?v=` y en `ASSET_V`.

## 9. Límites

- **Personas reales:** humor sí, daño no. Nada de acusar a nadie de delitos, ni sexo, ni tragedias, ni familiares, ni menores. Si es un amigo, que le pregunte antes. Si es alguien público, que se note que es una parodia.
- **No imites la voz de nadie** sin su permiso.
- **Sin logotipos ni marcas reales.**
- **Hay que mencionar de dónde sale.** Se puede usar todo lo de este repositorio, también en proyectos comerciales, poniendo en un sitio visible: `Hecho a partir de Politic Fighters, de jonan10075 · https://politicfighters.es`. Lee [LICENSE](LICENSE) y [art/LICENCIA.md](art/LICENCIA.md).

## 10. Publicarlo

Pregunta antes. Una vez publicado, lo puede ver cualquiera.

Explícaselo así: «Ahora el juego está solo en tu ordenador. Para que jueguen otros, hay que dejar una copia en un ordenador que esté siempre encendido y conectado a internet. Eso es un **servidor**. Y para que la gente lo encuentre hace falta una dirección, como `minombre.es`. Eso es un **dominio**».

Hay dos caminos. Recomienda el primero si es su primera vez.

**Camino 1: gratis y sencillo.** El juego es una carpeta de archivos y funciona en cualquier alojamiento de páginas web, incluidos los gratuitos (GitHub Pages, Cloudflare Pages o Netlify).

1. La persona crea una cuenta en uno de ellos. La contraseña la pone siempre ella.
2. Tú preparas la carpeta y la subes, o le dices dónde arrastrarla.
3. Le darán una dirección gratuita. Con eso ya se puede compartir.

**Camino 2: servidor propio y dominio.** Es lo que usa Politic Fighters. El servidor lo contrató y lo configuró Claude; el dominio se compró aparte.

1. **El servidor.** Busca los precios actuales, recomienda uno pequeño (este juego pesa poco) y enséñale cuánto cuesta al mes. Los datos personales y el pago los pone la persona.
2. **La configuración**, que haces tú: entrar en el servidor, instalar el programa que muestra páginas web, subir la carpeta del juego y activar la conexión segura (el candado del navegador).
3. **El dominio.** Mira qué nombres están libres y dale tres opciones con su precio al año. Lo compra ella.
4. **Unirlos.** En la web donde compró el dominio hay que indicar la dirección del servidor. Hazlo tú si puedes, o dile exactamente qué escribir y en qué casilla. Puede tardar unas horas en funcionar.
5. **Actualizar.** A partir de ahí, basta con que te diga: «Súbelo a mi servidor y lo pruebo en el móvil». Guarda antes una copia de lo que haya publicado.

En los dos casos, **no publiques las carpetas `originales`** (pesan mucho y no hacen falta), ni claves, ni archivos personales.

Las partidas por internet necesitan algo más: `servidor/salas.mjs` en un servidor propio, `api/signal.php` en un alojamiento con PHP o `functions/api/signal.js` en Cloudflare. Para empezar, deja el juego sin ellas.

Antes de darle el enlace, prueba en un ordenador y **en un móvil**: que cargue, que se oiga, que respondan los botones y que ningún texto salga cortado.

## 11. Enseña a la persona a pedir cambios

Un **prompt** es, sencillamente, lo que te escribe. No hace falta saber hacerlo «bien»: basta con decir qué quiere. Estos son algunos de los que se usaron para este juego, con las faltas corregidas. Enséñaselos como ejemplo:

| El prompt | Qué pasa después |
|---|---|
| «Quiero un juego de lucha como los de Super Nintendo, con políticos españoles» | El asistente ya sabe cómo eran aquellos juegos y propone uno parecido |
| «Haz una prueba con Pedro Sánchez, en pixel art y sin fondo» | Un solo dibujo, para ver si se le reconoce antes de hacer los demás |
| «Genera el mismo personaje en varias posturas, como si fuera un GIF» | Una imagen con el golpe entero, dibujo a dibujo |
| «Quiero unas cloacas como las de las Tortugas Ninja» | El fondo del escenario |
| «Que Pedro Sánchez llame a Broncano. Sale, da un puñetazo y desaparece» | Un ataque nuevo: dibujos y código |
| «No se oye en el móvil» | El asistente busca el fallo, lo arregla y lo comprueba |
| «Súbelo a mi servidor y lo pruebo en el móvil» | La versión nueva queda publicada |

Cuanto más concreto es lo que cuenta, antes se arregla. Enséñale con ejemplos:

| En vez de… | Mejor… |
|---|---|
| «No funciona» | «En el móvil no se oye nada. En el ordenador, sí» |
| «No me gusta» | «Va demasiado lento, quiero que los golpes sean más rápidos» |
| «Hazlo más gracioso» | «Que al caerse grite algo sobre el pan» |

Si puede, que mande una captura de lo que ve.

Cuando te cuente un fallo, primero **compruébalo tú**, arréglalo, vuelve a probarlo y dile en una frase qué ha cambiado. Si no has podido probar algo, díselo.

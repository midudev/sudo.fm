# Suno workflow

Cómo pasar de una idea en Suno a una canción sonando en sudo.fm. La app nunca habla con Suno: tú generas y descargas a mano, y el repo es la única fuente de verdad.

```
Suno (manual) → MP3 descargado → pnpm add-track → escuchar → pnpm approve-track → bun run upload-audio → git commit → git push
```

## Modo tanda (recomendado)

Suno no tiene una API que podamos usar, así que el clic en **Create** sigue siendo tuyo. Todo lo demás está automatizado:

```bash
pnpm suno:batch 20          # planifica 20 canciones y abre una página con botones de copiar
# en Suno: copia título y estilo de cada tarjeta, genera, descarga el MP3 de la mejor variante
pnpm suno:import --plan pro # importa de ~/Downloads las descargas que coinciden con la cola
```

- `suno:batch` reparte la tanda entre los [presets](#prompts) y aplica **un solo cambio** por canción: el preset tal cual, el BPM ±4 o un instrumento/textura alternativo. Cada canción lleva un título nuevo, que es lo que luego sirve para reconocer el MP3. No lo cambies en Suno. Opciones: `--presets midnight-rhodes,tape-ambient` para repetir solo los que mejor funcionan (mira `/admin`), `--seed n` para reproducir una tanda, `--no-open` para no abrir la página.
- `suno:import [carpeta]` empareja cada archivo con su canción por nombre (o por el título de sus etiquetas), pasa el control automático y la añade con `--normalize`, su preset, géneros, moods, BPM, prompt y plan. Rechaza solas las que duran menos de 2:30 o más de 4:30, o tienen más de 2 s de silencio al inicio o 4 s al final; avisa si el final suena cortado. `--dry-run` revisa sin tocar nada y `--move` saca de la carpeta las importadas. Si descargas las dos variantes, entran las dos y te avisa: aprueba solo la mejor.
- Todo entra como `pending`. Lo que no se puede automatizar sigue siendo tuyo: escuchar cada canción entera (voces coladas, melodías reconocibles) y decidir con `pnpm approve-track <id>` o `pnpm tracks reject <id>` (borra la canción pendiente y su audio).
- `pnpm suno queue` lista lo pendiente de generar, `pnpm suno page` vuelve a abrir la página y `pnpm suno clear` descarta lo que no vayas a generar. La cola vive en `.suno/` (no se versiona).

Los presets están en `src/shared/suno.ts`; un test comprueba que coinciden con los de este documento.

## 1. Generar en Suno

1. Abre **Create → Custom**.
2. Activa **Instrumental**. El campo de letra se queda vacío.
3. Pega uno de los prompts de abajo en **Style of Music**.
4. Pega la lista de [estilos a excluir](#estilos-a-excluir) en **Exclude styles** (si tu plan lo tiene).
5. Ponle un título evocador y corto (es el título de la radio): `Night Shift`, `Cold Coffee`, `Merge Conflict at 3AM`…
6. Genera. Suno devuelve dos variantes: escucha las dos **enteras** y quédate con la mejor (o con ninguna).

Antes de descargar:

- [ ] Ninguna voz, tarareo, coro, *vocal chop* ni palabra hablada (Suno a veces las cuela aunque sea instrumental).
- [ ] Sin drops, subidones ni cambios bruscos; nada que te saque de la concentración.
- [ ] Ni silencio largo al inicio ni final cortado de golpe.
- [ ] Entre 2:30 y 4:30 de duración.
- [ ] Nada reconocible: ni melodías conocidas ni imitaciones de artistas concretos.

## 2. Descargar y añadir

Descarga el **MP3** y apunta la URL de la canción en Suno.

```bash
pnpm add-track ~/Downloads/night-shift.mp3 \
  --preset midnight-rhodes \
  --genres lofi,jazz-hop,rhodes \
  --moods late-night,calm \
  --bpm 78 \
  --suno https://suno.com/song/xxxxxxxx \
  --plan pro \
  --normalize
```

- Lo que no pases por flag te lo pregunta (en un terminal interactivo). Solo el archivo es obligatorio.
- `--normalize` ajusta la sonoridad a −16 LUFS para que todas las canciones suenen al mismo volumen. Muy recomendable.
- `--move` mueve el archivo en vez de copiarlo.
- `--preset` es el id del prompt usado (abajo). Así el panel `/admin` te dice qué prompts funcionan mejor.
- `--plan` es el plan de Suno que tenías **al generar** la canción. Los derechos dependen de eso.

El script crea un slug estable, convierte el audio a AAC en `audio/<id>.<hash>.m4a`, lee la duración y añade la entrada a `catalog/tracks.json` con `rightsStatus: "pending"`. **Una canción pendiente nunca se publica.**

## 3. Revisar derechos y aprobar

```bash
pnpm approve-track night-shift --notes "Generada con Suno Pro el 2026-10-07"
```

Te enseña un checklist y pide confirmación. Aprueba solo si:

- el plan de Suno que tenías al generarla permite el uso que le das (revisa los **términos actuales** de Suno: cambian, y esto no es asesoramiento legal);
- has escuchado la canción completa y cumple el checklist del paso 1;
- el prompt no imita a ningún artista ni obra concreta.

No etiquetes nada como “copyright-free” solo porque lo haya generado una IA. La procedencia queda en el catálogo (`source`, `sunoUrl`, `sunoPlan`, `prompt`, `rightsNotes`, `approvedAt`).

## 4. Publicar

```bash
pnpm tracks list          # ON AIR / PENDING / OFF
bun run upload-audio      # sube la canción a R2; no va en Git
git add catalog && git commit -m "add night-shift"
git push                  # publica la web
```

En cuanto termina la publicación, la canción entra en la rotación. Empieza como `NEW` y recibe un empujón de exploración hasta que haya datos suficientes.

## Identidad sonora

Lo que hace que algo “suene a sudo.fm”:

- **Instrumental siempre.** Cero voces.
- **70–90 BPM**, groove repetitivo y estable. Que pueda sonar de fondo durante horas.
- **Cálido y nocturno:** Rhodes, piano, contrabajo, baterías suaves con swing, textura de vinilo o cinta.
- **Sin protagonismo:** nada de solos largos, drops, crescendos ni cambios de sección dramáticos.
- **Baja densidad:** pocas capas y mucho espacio. Si una melodía te distrae, sobra.

## Estilos a excluir

```
vocals, singing, rap, spoken word, choir, humming, vocal chops, vocal samples, EDM, drop, dubstep, trap hi-hats, distorted, aggressive, metal, orchestral climax, fast tempo
```

## Prompts

Cada preset es una variación de la misma identidad. Copia el prompt tal cual y usa sus tags al añadir la canción. Para variar sin perder coherencia, cambia **una sola cosa** cada vez: el BPM (±4), el instrumento principal o la textura.

### `midnight-rhodes` · lo-fi jazz hop con Rhodes

```
Instrumental lo-fi jazz hip-hop for deep focus, warm Rhodes electric piano chords, mellow upright bass, dusty laid-back boom bap drums, subtle vinyl crackle, 78 BPM, relaxing repetitive groove, no vocals, no spoken words, no dramatic drops, background music for coding late at night.
```

`--genres lofi,jazz-hop,rhodes --moods late-night,calm --bpm 78`

### `rainy-terminal` · piano lo-fi con lluvia

```
Instrumental lo-fi piano beat, soft felt piano melody, gentle rain ambience in the background, warm tape saturation, soft kick and brushed snare, slow steady groove at 72 BPM, melancholic but calm, no vocals, no spoken words, no sudden changes, music for studying and focused work.
```

`--genres lofi,piano --moods rainy,nostalgic --bpm 72`

### `dusty-boom-bap` · boom bap suave

```
Instrumental mellow boom bap beat, dusty swung drums, warm jazz guitar chords, round deep bass, light vinyl hiss, head-nod groove at 86 BPM, consistent and repetitive, no vocals, no rap, no spoken words, no scratching, no drops, background music for programming.
```

`--genres boom-bap,hip-hop,jazz --moods warm,focus --bpm 86`

### `deep-focus-minimal` · lo-fi mínimo e hipnótico

```
Instrumental minimal lo-fi beat for deep concentration, simple two-chord Rhodes progression, soft sub bass, very soft kick and rim clicks, subtle vinyl texture, hypnotic and repetitive at 75 BPM, almost no melody, nothing that grabs attention, no vocals, no spoken words, no breaks, no drops.
```

`--genres lofi,rhodes --moods focus,calm --bpm 75`

### `upright-walk` · trío de jazz nocturno

```
Instrumental late-night jazz trio, walking upright bass, soft brushed drums, warm piano comping with gentle improvised lines, intimate small-room sound, steady relaxed swing around 90 BPM, unobtrusive, no vocals, no scat singing, no drum solos, no big crescendos, background jazz for deep work.
```

`--genres jazz,piano --moods late-night,warm --bpm 90`

### `piano-after-hours` · piano íntimo de madrugada

```
Instrumental after-hours lo-fi piano, warm intimate upright piano with soft jazzy voicings, light tape wobble, soft brushed beat, quiet and reflective, 70 BPM, steady and gentle, no vocals, no humming, no spoken words, no dramatic dynamics, background music for late-night programming.
```

`--genres piano,lofi,jazz --moods late-night,nostalgic --bpm 70`

### `vinyl-jazz-hop` · trompeta con sordina, muy al fondo

```
Instrumental jazz hop, soft muted trumpet playing short sparse phrases far in the background, warm Rhodes chords, upright bass, dusty swung drums, vinyl crackle, 80 BPM, mellow and nocturnal, no vocals, no spoken words, no solos, no drops, music for coding.
```

`--genres jazz-hop,jazz --moods late-night,mellow --bpm 80`

### `sunrise-chillhop` · chillhop de primera hora

```
Instrumental chillhop beat, soft Rhodes and muted jazz guitar, warm bass, crisp laid-back drums with light swing, gentle optimistic early-morning mood, 84 BPM, smooth repetitive loop with small variations, no vocals, no vocal chops, no spoken words, no drops, background music for working.
```

`--genres chillhop,jazz-hop --moods sunrise,warm --bpm 84`

### `guitar-dusk` · lo-fi con guitarra limpia

```
Instrumental lo-fi hip-hop with clean jazzy electric guitar, soft Rhodes pad, warm bass, relaxed boom bap drums, light vinyl texture, dusk mood, 82 BPM, smooth repetitive groove, no vocals, no spoken words, no guitar solos, no drops, background music for studying.
```

`--genres lofi,hip-hop --moods mellow,warm --bpm 82`

### `tape-ambient` · ambient suave

```
Instrumental soft ambient soundscape for deep focus, slow evolving warm synth pads, distant Rhodes notes, gentle tape hiss, no drums or a very subtle soft pulse, calm and spacious, slow 60 BPM feel, no vocals, no choir, no spoken words, no dramatic swells, music for concentration.
```

`--genres ambient,rhodes --moods calm,dreamy --bpm 60`

## Cerrar el ciclo con las métricas

Cada semana o cada dos, abre `/admin`:

1. **¿Qué genero más?** Mira el bloque *Genera más como* y, en la tabla *Estilos*, las filas de tipo `preset` (ordena por la columna *tipo*). Los presets con más escucha media y menos skips son los que tienes que repetir.
2. **¿Qué sustituyo?** Las canciones en `RETIRE?` tienen muestra grande y métricas malas de forma consistente. Desactívalas (`pnpm tracks deactivate <id>`) y genera reemplazos con los presets que mejor funcionan.
3. **Paciencia con `NEW` y `LEARNING`.** Hasta unas 30 reproducciones los números son ruido. El algoritmo ya les da oportunidades.

Nada se retira automáticamente: la decisión siempre es tuya.

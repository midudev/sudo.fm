# Guía técnica

Cómo está hecho sudo.fm, cómo se añaden canciones y cómo se publica. Lo básico está en el [README](../README.es.md).

## Instalación

Requisitos: Node ≥ 24 (los scripts `.ts` se ejecutan con Node directamente), Bun, una cuenta de Cloudflare (para publicar) y `silice` o `ffmpeg` (para añadir canciones: convierten el audio a AAC y normalizan el volumen).

```bash
bun install
```

## Desarrollo

```bash
bun run dev
```

La radio queda en http://localhost:5173.

Otros comandos:

```bash
bun run test         # bun test
bun run cf-typegen   # tipos de Cloudflare; hacen falta para el typecheck en un clon nuevo
bun run typecheck    # bun check -b (cliente, worker, scripts y tests)
bun run lint         # bun lint
bun run build        # build de producción en .cloudflare/output/
bun run preview      # build + preview local del Worker real
bun run check        # typecheck + lint + test + build
bun run check:ci     # lo que se ejecuta antes de cada publicación
```

Sin canciones aprobadas, la radio muestra el estado *off air*.

## Añadir canciones

Guía completa, con los prompts de Suno: **[SUNO_WORKFLOW.md](../SUNO_WORKFLOW.md)**. Para muchas canciones a la vez usa el modo tanda: `bun run suno:batch 20` planifica y `bun run suno:import --plan pro` importa las descargas. Una a una:

```bash
bun run add-track ~/Downloads/night-shift.mp3 --preset midnight-rhodes --genres lofi,jazz-hop,rhodes --moods late-night --bpm 78 --suno https://suno.com/song/… --plan pro --normalize
bun run approve-track night-shift
bun run tracks list
bun run upload-audio
git add catalog && git commit -m "add night-shift"
git push
```

Música de otros artistas con licencia CC0 o CC BY (nunca NC ni ND), con su procedencia y su crédito:

```bash
bun run add-track ~/Downloads/night-owl.mp3 --source cc-by --artist "Broke For Free" --genres lofi,hip-hop --moods groove,focus \
  --license "CC BY 4.0" --license-url https://creativecommons.org/licenses/by/4.0/ \
  --source-url https://brokeforfree.bandcamp.com/track/night-owl --notes "Credit: Music by Broke For Free" --normalize
```

La lista de canciones acredita sola a cada artista del catálogo; su web se añade en `src/shared/credits.ts`.

- El catálogo es `catalog/tracks.json`, versionado en Git y validado en cada build.
- El audio está en `audio/<id>.<hash>.m4a`: AAC-LC a unos 128 kbps, que `add-track` genera a partir del MP3 que le des. El hash hace que las URLs sean inmutables, así que se cachean un año.
- Una canción solo suena si cumple `rightsStatus === "approved" && active === true`. `add-track` siempre la crea como `pending`.
- Las canciones pendientes no se publican: a R2 solo se sube el audio de las aprobadas y activas, y el cliente solo recibe sus metadatos públicos.
- Para retirar una canción: `bun run tracks deactivate <id>` (no borra nada). Para descartar una pendiente y su audio: `bun run tracks reject <id>`.

Las canciones no están en Git: viven en R2 y en tu carpeta `audio/`. Por eso hay que ejecutar `bun run upload-audio` antes del push. Si falta alguna en el bucket, la publicación falla y la web se queda como estaba.

## Deploy

Cada push a `main` publica la web con [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/), que ejecuta:

1. `bun run check:ci`: genera los tipos de Cloudflare y pasa typecheck, lint y tests. Si algo falla, no se publica.
2. `bun run deploy`: comprueba que las canciones están en R2 y ejecuta `cf deploy` (que hace el build).

Esos dos comandos se configuran en Cloudflare, en **Workers & Pages → sudo-fm → Settings → Build**. La versión de Bun sale de `packageManager`, en `package.json`.

Los cambios que solo tocan `docs/`, `README.md`, `README.es.md`, `SUNO_WORKFLOW.md` o `AGENTS.md` no publican nada.

Para publicar a mano, con lo que haya en tu carpeta: `bun run deploy`. También sube a R2 las canciones que falten.

El dominio, `sudo.fm`, está en `domains`, dentro de `worker` en `cloudflare.config.ts`.

## Audio en R2

En producción las canciones salen del bucket `sudo-fm-audio`, conectado a `audio.sudo.fm`. R2 admite peticiones `Range` y Static Assets no: sin ellas, para saltar a una parte sin descargar hay que esperar a que llegue. Además, así el despliegue no carga con 1,4 GB de audio.

- `bun run deploy` sube primero las canciones aprobadas y activas que falten en el bucket (`scripts/upload-audio.ts`) y construye con `AUDIO_BASE_URL=https://audio.sudo.fm/` y `SKIP_AUDIO_COPY=1`. Para subirlas sin desplegar: `bun run upload-audio`.
- En local (`dev`, `build` y `preview`) el audio sale de `audio/`, sin tocar R2. En un clon nuevo esa carpeta está vacía: descarga las canciones del bucket o construye con `SKIP_AUDIO_COPY=1`.
- El bucket tiene una política CORS que solo permite `https://sudo.fm`. Los `<audio>` usan `crossOrigin`, así que desde otro dominio no suena nada.
- La zona tiene una Cache Rule para `audio.sudo.fm`, porque Cloudflare no cachea `.m4a` por defecto. Cada objeto lleva `Cache-Control` de un año: su nombre incluye el hash, así que nunca cambia.
- `media-src`, en `public/_headers`, incluye `https://audio.sudo.fm`.
- Nada borra canciones del bucket: si retiras una, deja de sonar, pero su archivo sigue ahí.

## Seguridad y caché en Cloudflare

La zona `sudo.fm` tiene esta configuración, que no está en el código:

- **HTTPS:** redirección automática, TLS 1.2 como mínimo, HSTS de un año con subdominios y 0-RTT. `www.sudo.fm` redirige a `sudo.fm`.
- **Reglas del WAF:** bloquean los sondeos de vulnerabilidades (`.env`, `.git`, `wp-*`, `.php`…), cualquier método que no sea `GET`, `HEAD` u `OPTIONS` y, en `audio.sudo.fm`, todo lo que no sea un `.m4a` sin parámetros. Un parámetro distinto en cada petición se saltaría la caché y leería de R2.
- **Límite por IP:** 200 peticiones cada 10 segundos a páginas y canciones. Al pasarlo, responde `429` durante 10 segundos.
- **Caché:** Smart Tiered Cache, y el navegador respeta el `Cache-Control` de cada archivo.
- **Correo:** el dominio no envía correo, y SPF, DKIM y DMARC lo declaran para que nadie lo suplante. Si algún día lo envía, hay que cambiarlos antes.

Las cabeceras de seguridad de la web están en `public/_headers`.

## Reproductor

- El audio vive **fuera de la interfaz** (`src/client/player/radio.ts`): las actualizaciones del DOM no pueden reiniciarlo. La UI se suscribe con `watch()`, y solo la barra de progreso se actualiza con `timeupdate`.
- Abrir la página no descarga música (`preload="none"`): con HTTP/2, pedir solo los metadatos ya traía hasta 2 MB. La canción empieza a cargarse con el primer gesto (mover el ratón, tocar o pulsar una tecla). El siguiente audio solo se precarga cuando quedan ≤ 20 s de la canción actual. La siguiente canción se elige en el navegador y por adelantado, así que “siguiente” es instantáneo.
- Las canciones se funden entre sí: 1,2 s al cambiar a mano y 2,5 s al llegar al final (`FADE_SKIP_S` y `FADE_END_S`). Lo hacen tres `<audio>` que se turnan (`src/client/player/decks.ts`). La primera de la visita entra desde el silencio en 3 s (`FADE_START_S`). En iOS no hay fundido, porque no deja cambiar el volumen desde la web.
- Al acabar una canción pasa sola a la siguiente; si un audio falla, salta a otra (y se detiene tras 3 errores seguidos).
- Recuerda volumen y mute (`localStorage`), y la última canción con su posición si fue hace < 6 h.
- Media Session API: título, artwork y controles del sistema. El título de la pestaña muestra la canción actual.
- `/?track=<id>` deja esa canción preparada y `/?canal=<canal>` (o `/?channel=<canal>`) sintoniza un canal. No hay autoplay al entrar: solo suena sin otro clic si vienes de una página de la propia web y has elegido ahí un canal o una canción, o si pulsaste antes de que cargara el JavaScript.
- Atajos: están en el [README](../README.es.md#atajos). No se activan mientras escribes; las flechas no se interceptan en los sliders, ni `Space` en un botón enfocado con teclado.

## Idiomas

La web está en inglés y en español.

- **`/` sale en el idioma de cada visita, sin redirecciones.** El build escribe la radio dos veces (`en.html` y `es.html`) y el Worker elige una (`src/worker/home.ts`): primero la que la persona haya elegido a mano, después la que pida su navegador (`Accept-Language`) y, si no pide ninguna de las dos, inglés. Es la única página por la que pasa el Worker: solo recibe las rutas de `runWorkerFirst`, en `cloudflare.config.ts`, así que una ruta nueva suya tiene que estar en esa lista.
- `/en` y `/es` son la radio en un idioma fijo. El enlace de la pantalla de inicio lleva a ellas y guarda la elección en la cookie `lang`, durante un año.
- Las demás páginas tienen una dirección por idioma (`/songs` y `/canciones`) y se enlazan entre sí. Quien llega a una en inglés sigue en inglés al abrir la radio.
- Los enlaces para compartir una canción van a `/`, así que cada cual la abre en su idioma.
- La página 404 es una sola para toda la web y habla los dos idiomas.

Dónde está cada texto:

| Textos | Archivo |
|---|---|
| Radio: botones, avisos y paneles | `src/shared/messages.ts` |
| Páginas: títulos, descripciones y contenido (sus dibujos, en `src/client/pages/pixelArt.ts`) | `src/shared/pages.en.ts` y `src/shared/pages.es.ts` |
| Nombres de escenas, canales y sonidos | junto a su definición: `scenes.ts`, `vibes.ts` y `ambience.ts` |
| Direcciones y enlaces | `src/shared/site.ts` |

Si falta una traducción, el typecheck falla. Para añadir un idioma, empieza por `LANGS`, en `src/shared/i18n.ts`: el typecheck señala casi todo lo que queda por traducir. Además necesita su manifiesto en `public/` y sus imágenes en `public/og/`.

## SEO y páginas

Además de la radio hay páginas de HTML sin JavaScript, cada una en los dos idiomas: una por canal (`/lofi-para-estudiar`, `/lofi-for-studying`…), otra con todo el catálogo y sus créditos (`/canciones`, `/songs`), y `404.html`.

- Títulos, descripciones y textos: `src/shared/pages.en.ts` y `src/shared/pages.es.ts`. Los tests comprueban que caben en un resultado de búsqueda y que no se repiten. Las direcciones están en `src/shared/site.ts`.
- `src/shared/seo.ts` genera las etiquetas `<head>`, los datos estructurados, `sitemap.xml` y `llms.txt`. Cada página indica a los buscadores cuál es su versión en el otro idioma (`hreflang`). La portada en inglés es `/`, y la portada en español, `/es`.
- Cada página nueva necesita una portada, `public/covers/<id>.webp` (480×270), y una imagen para compartir por idioma, `public/og/<id>-<idioma>.png` (1200×630), porque lleva texto.
- El título de la pestaña solo cambia cuando suena música. Hasta entonces es el de la página, que es el que leen los buscadores.

## Rendimiento

- El build deja la pantalla de inicio dentro del HTML de la radio (`src/client/pages/HomeShell.ts`) con los estilos incluidos, y la app adopta ese DOM al arrancar sin descartarlo.
- Los estilos y un script pequeño van en línea, y la CSP los permite por hash. Lo calcula `vite/site-plugin.ts` en cada build.
- Las demás páginas llevan también su portada dentro del HTML. Procura que cada `public/covers/<id>.webp` no pase de 40 KB.
- Ese script (`src/client/boot.ts`) elige la escena de la visita, pone de fondo un degradado con sus colores y pide sus archivos antes que los de la app. Los degradados se calculan en el build a partir de cada escena (`src/client/radio/scenes/glow.ts`). En desarrollo no existe, y la elección la hace `src/client/main.ts`.
- La escena vive fuera de la interfaz (`src/client/radio/stage.ts`), así que se ve sin esperar a la app.
- El catálogo viaja comprimido por columnas (`src/shared/catalogCodec.ts`) y en su propio archivo, para que un cambio no invalide la caché del resto.
- La escena se dibuja a 12 FPS y el bucle duerme entre fotogramas.
- Las fuentes son subconjuntos latinos de [Geist](https://github.com/vercel/geist-font), hechos con `subset-font`: Geist Mono fija en peso 400 y Geist Pixel Square. Se cachean un año, así que cambia el nombre del archivo si las regeneras.

## Estructura

```
catalog/tracks.json        catálogo (fuente de verdad)
audio/                     AAC en .m4a, fuera de Git (a R2 solo van los aprobados y activos)
migrations/                esquema D1
scripts/tracks.ts          add-track / approve-track / tracks list|activate|deactivate|reject
scripts/suno.ts            modo tanda: suno:batch / suno:import / suno queue|page|clear
scripts/dev-setup.ts       .dev.vars + migraciones locales (parte sin conectar)
scripts/d1-migrate.ts      migraciones D1 con cf (lee el id de cloudflare.config.ts)
vite/catalog-plugin.ts     virtual:catalog, copia de audio aprobado y servidor /audio en dev
vite/site-plugin.ts        HTML prerenderizado, páginas, sitemap y CSP
src/shared/                lógica pura compartida: catálogo, eventos, ranking, tags, informe, tandas de Suno
src/worker/                Worker; `index.ts` solo sirve la web, el resto es la API sin conectar
src/client/player/         audio y fundidos, cola, Media Session
src/client/analytics/      PlayTracker (puro) + envío por lotes (sin conectar)
src/client/radio/          UI pública
src/client/radio/stage.ts  la escena, fuera de la interfaz
src/client/radio/light.ts  la luz de la pantalla de inicio, que sigue al puntero
src/client/radio/captions.ts  el logo y la gente online, dibujados dentro de la escena
src/client/pages/          páginas sin JavaScript (solo se ejecutan en el build)
test/d1.ts                 D1 sobre node:sqlite para los tests de la API
```

---

# Estadísticas, likes y panel (sin conectar)

El repositorio incluye una API con estadísticas de escucha, likes y un panel `/admin`, con sus tests. **La web publicada no la usa**: el Worker solo sirve archivos y el navegador no envía eventos. Lo que sigue explica cómo funciona y qué haría falta para activarla, además de volver a montar `src/worker/app.ts` en `src/worker/index.ts` y de permitir `POST` y `DELETE` en `/api/*` en la regla del WAF.

## Crear la base de datos D1

```bash
cf auth login
cf d1 create --name sudo-fm
```

Copia el `id` que imprime en `cloudflare.config.ts`:

```ts
DB: bindings.d1({ name: "sudo-fm", id: "xxxxxxxx-…" }),
```

`scripts/d1-migrate.ts` (lo usa `bun run db:migrate:*`) lee ese `id`: `cf d1 migrations apply` no acepta nombres.

## Configurar Analytics Engine

No hay que crear nada: el dataset `sudo_fm_events` se crea con la primera escritura. Añade el binding en `cloudflare.config.ts`:

```ts
ANALYTICS: bindings.analyticsEngineDataset({ name: "sudo_fm_events" }),
```

Si tu cuenta no lo ha usado nunca, entra una vez en **Workers & Pages → Analytics Engine** y actívalo.

Para consultar los datos crea un API token con el permiso **Account → Account Analytics → Read** (consultas de ejemplo en [Analítica](#analítica)).

## Aplicar migraciones

```bash
bun run db:migrate:remote
```

Las migraciones viven en `migrations/`; para crear una nueva: `bun run cf d1 migrations create <nombre>`.

## Secrets

```bash
openssl rand -hex 32 | bun run cf workers secrets update LISTENER_SECRET --worker sudo-fm --type secret_text
```

| Nombre | Tipo | Para qué |
|---|---|---|
| `LISTENER_SECRET` | secret, **obligatorio** | Clave HMAC con la que se hashea el id anónimo del navegador antes de guardar likes. Si cambia, se “olvida” quién dio like a qué. |
| `ADMIN_TOKEN` | secret, opcional | Alternativa a Cloudflare Access: `/admin` pide este token y lo envía como `Bearer`. Nunca se incluye en el JS. |
| `ACCESS_TEAM_DOMAIN` | var en `cloudflare.config.ts` | p. ej. `mi-equipo.cloudflareaccess.com` |
| `ACCESS_AUD` | var en `cloudflare.config.ts` | Audience tag de la aplicación de Access |
| `ADMIN_DEV_BYPASS` | solo `.dev.vars` | `1` abre `/admin` sin auth, **únicamente** en `localhost` |

En local todo esto vive en `.dev.vars`, que no se versiona.

## Proteger `/admin` con Cloudflare Access

`/admin` no está enlazado en ninguna parte, pero eso no es seguridad. La protección real tiene dos capas:

1. **Cloudflare Access** delante de `/admin` y `/api/admin/*`: nadie llega sin autenticarse.
2. **El Worker verifica el JWT de Access** (`Cf-Access-Jwt-Assertion`: firma RS256, `aud`, `iss` y `exp`). Aunque la política de Access estuviera mal configurada, la API de admin seguiría cerrada.

Pasos:

1. En el dashboard: **Zero Trust → Access → Applications → Add an application → Self-hosted**.
2. Añade dos destinos con tu dominio: path `admin` y path `api/admin/*`.
3. Crea una política *Allow* con tu email (o tu grupo).
4. Guarda y copia el **Application Audience (AUD) Tag**.
5. En `env` de `cloudflare.config.ts`:
   ```ts
   ACCESS_TEAM_DOMAIN: bindings.text("mi-equipo.cloudflareaccess.com"),
   ACCESS_AUD: bindings.text("el-aud-tag"),
   ```
6. `bun run deploy`.

Si usas el subdominio `*.workers.dev`, actívalo también en **Workers & Pages → sudo-fm → Settings → Domains & Routes → workers.dev → Enable Cloudflare Access**, o desactiva `workers.dev` con `workersDev: false`. En cualquier caso, la API de admin rechaza peticiones sin un JWT válido.

Si todavía no tienes Access, define `ADMIN_TOKEN` (`bun run cf workers secrets update ADMIN_TOKEN --worker sudo-fm`): el panel te pedirá el token y lo guardará solo en `sessionStorage`.

## Analítica

### Eventos (semántica exacta)

Una **reproducción** (*play*) es cada vez que una canción pasa a ser la actual. Todo el tiempo se mide como **reproducción real**: solo cuenta mientras el audio suena, los saltos de posición (seek) no suman y un salto más rápido que el tiempo real se descarta. Ver `src/client/analytics/playTracker.ts`.

| Evento | Cuándo se emite |
|---|---|
| `impression` | La canción pasa a ser la actual (aparece en NOW PLAYING). |
| `start` | El audio empieza a sonar en esa reproducción. Lleva `first: true` si es la primera vez que esa sesión la arranca. |
| `valid_play` | La reproducción alcanza **10 s reales**. |
| `complete` | La reproducción alcanza el **90 % de la duración** en tiempo real. Saltar al final no cuenta. |
| `skip_10` | El oyente cambia de canción (siguiente o anterior) con **< 10 s** reales. Solo si llegó a arrancar. |
| `skip_30` | Igual, con **< 30 s**. Un skip a los 4 s emite `skip_10` y `skip_30`. |
| `replay` | El oyente vuelve deliberadamente (anterior) a una canción que ya arrancó en esta sesión, y vuelve a sonar. Las repeticiones elegidas por la radio no cuentan. |
| `listen` | Latido cada ≤ 30 s con los **segundos reales** escuchados desde el anterior. Su suma es el tiempo total. |
| `like` / `unlike` | Lo registra el endpoint de likes, solo si el estado cambia de verdad. |

Una **sesión** es un id aleatorio por pestaña (`sessionStorage`) que caduca tras 30 min de inactividad.

Envío: los eventos se agrupan en lotes (cada 30 s, con 20 eventos o al cambiar de canción) y se mandan con `fetch(…, { keepalive: true })`. Al ocultar o cerrar la página se usa `navigator.sendBeacon()`.

### Métricas por canción

| Métrica | Cálculo |
|---|---|
| plays | `starts` |
| valid plays | `valid_plays` |
| segundos escuchados | Σ `listen.seconds` |
| tiempo medio escuchado | `listen_seconds / starts` |
| % medio escuchado (listen ratio) | `listen_seconds / (starts × duración)` |
| skip rate | `skips_30 / starts` (y `skips_10 / starts`) |
| completion rate | `completions / starts` |
| like rate | `likes / sessions` |
| replays | `replays` |
| sesiones (≈ oyentes) | `start` con `first: true` |

### Validación en el servidor

El servidor no se fía del cliente:

- Esquema estricto y como mucho 50 eventos por lote (32 KB).
- Solo ids de canciones aprobadas; los ids de sesión y de reproducción tienen formato fijo.
- `listen` ≤ 120 s por evento y ≤ 900 s por lote, nunca más que la duración del catálogo.
- `valid_play`, `complete` y `skip_*` deben ser coherentes con los segundos declarados y con la duración del catálogo.
- Eventos de un solo uso deduplicados por `playId`.
- Se rechazan escrituras desde otro origen (`Origin`).

Ver `src/shared/events.ts`.

### Analytics Engine (detalle)

Cada evento es un data point en `sudo_fm_events`:

| Columna | Contenido |
|---|---|
| `index1` | track id (clave de muestreo) |
| `blob1` | evento |
| `blob2` | track id |
| `blob3` | session id |
| `blob4` | play id |
| `blob5` | `first` / `repeat` en `start` |
| `double1` | `listen`: segundos desde el anterior; `valid_play`, `complete` y `skip_*`: segundos escuchados en la reproducción |
| `double2` | duración de la canción |
| `double3` | `double1 / double2` (ratio) |
| `timestamp` | lo añade Analytics Engine |

Consultas (recuerda usar `_sample_interval`):

```bash
export CF_ACCOUNT_ID=… CF_API_TOKEN=…
curl -s "https://api.cloudflare.com/client/v4/accounts/$CF_ACCOUNT_ID/analytics_engine/sql" \
  -H "Authorization: Bearer $CF_API_TOKEN" --data "
SELECT blob2 AS track,
       sumIf(_sample_interval, blob1 = 'start') AS starts,
       sumIf(_sample_interval * double1, blob1 = 'listen') / 3600 AS hours,
       sumIf(_sample_interval, blob1 = 'skip_30') AS skips_30,
       sumIf(_sample_interval, blob1 = 'complete') AS completions
FROM sudo_fm_events
WHERE timestamp > NOW() - INTERVAL '7' DAY
GROUP BY track ORDER BY hours DESC
FORMAT JSON"
```

```sql
-- Escucha por día
SELECT toStartOfInterval(timestamp, INTERVAL '1' DAY) AS day,
       SUM(_sample_interval * double1) / 3600 AS hours
FROM sudo_fm_events WHERE blob1 = 'listen' AND timestamp > NOW() - INTERVAL '30' DAY
GROUP BY day ORDER BY day

-- Sesiones distintas por canción (aprox.)
SELECT blob2 AS track, COUNT(DISTINCT blob3) AS sessions
FROM sudo_fm_events WHERE blob1 = 'start' AND timestamp > NOW() - INTERVAL '30' DAY
GROUP BY track

-- Recorrido de una sesión
SELECT timestamp, blob1, blob2, double1 FROM sudo_fm_events
WHERE blob3 = '<session-id>' ORDER BY timestamp
```

### D1 (agregados y estado)

- `track_stats`: contadores acumulados por canción. Los usa el ranking (`/api/next`, con caché de 60 s por isolate) y el panel.
- `track_stats_hourly`: los mismos contadores por hora UTC. Alimentan las 24 h, la comparación de 7 días frente a los 7 anteriores y el gráfico diario.
- `track_likes`: `(listener_hash, track_id)` con clave primaria compuesta, así que no puede haber likes duplicados. `listener_hash = HMAC-SHA256(LISTENER_SECRET, id del navegador)`.

## Algoritmo de selección

La web ya usa `pickNextTrack()`, en el navegador y sin estadísticas: por ahora todas las canciones puntúan igual.

Todo vive en `src/shared/ranking.ts` (puro y testeado) y todos los parámetros están en `DEFAULT_RANKING_CONFIG`.

1. **`scoreTrack(stats)` → [0, 1]**:
   ```
   quality = 0.35·listen + 0.15·completion + 0.20·min(1, likeRate/0.20)
           + 0.05·min(1, replayRate/0.10) − 0.25·skip
   score   = (quality + 0.25) / 1.0
   ```
   - Cada tasa se **suaviza con un prior bayesiano**: `(éxitos + media·fuerza) / (intentos + fuerza)`. Con pocos datos una canción puntúa cerca de la media; 1 like de 1 oyente no gana a 500 de 1000.
   - Los priors son **la media del propio catálogo** (empirical Bayes), mezclada con valores por defecto mientras hay pocos datos.
   - `skip` pondera 1 los skips < 10 s y 0,5 los de 10–30 s.
   - Por qué esos pesos: escucha y skips salen de cada reproducción, así que son las señales más robustas; los likes son fuertes pero escasos; completion se solapa con escucha; los replays son raros y ruidosos.
   - El **número de reproducciones no es señal de calidad** (evita el bucle “más suena, más gusta”). Solo aumenta la confianza en las tasas.
2. **`pickNextTrack()`**:
   - **80 % explotación**: softmax sobre `score + bonus de novedad` (temperatura 0.1: +0.1 de score ≈ 2,7× más probabilidad). Favorece lo bueno sin que una canción acapare la antena.
   - **20 % exploración**: elige entre canciones con < 30 reproducciones, ponderando por `1/√(1+n)`.
   - **Bonus de novedad**: +0.10 que se reduce a la mitad cada 7 días.
   - Una canción no vuelve hasta que ha sonado el **75 % del canal** (`recentShare`), aunque cierres la pestaña. El 25 % restante es el margen del que elige el ranking. Con catálogos pequeños relaja la regla en lugar de quedarse en silencio.
   - Una canción que tuvo suerte al principio vuelve a la media en cuanto acumula datos. Las que se saltan de forma sistemática caen a pocos puntos porcentuales de cuota, pero nunca a cero.
3. **Retirada (`assessTrack`)**: nunca borra nada. Marca `candidateForRetirement` (estado `RETIRE?`) solo si se cumplen **todas** estas condiciones:
   - ≥ 150 reproducciones y ≥ 21 días en antena;
   - score ≥ 0,06 por debajo de la media del catálogo;
   - skip rate suavizado ≥ media + 5 puntos;
   - listen ratio suavizado ≤ media − 5 puntos;
   - si hay ≥ 30 reproducciones en los últimos 7 días, también por debajo de la media en ese periodo (consistencia).

   Estados: `NEW` (< 30 plays y < 7 días), `LEARNING` (< 30 plays), `GREAT` (≥ media + 0,05), `GOOD`, `WATCH` (≤ media − 0,04) y `RETIRE?`.

## Privacidad: qué se registraría

| Dato | Dónde | Notas |
|---|---|---|
| Eventos de escucha (tipo, canción, segundos) | Analytics Engine + agregados en D1 | Con `session_id` y `play_id` aleatorios. |
| `session_id` | `sessionStorage` y Analytics Engine | Aleatorio por pestaña, caduca a los 30 min de inactividad. No identifica a nadie. |
| Id de oyente | `localStorage` del navegador | Aleatorio. Solo se envía para likes. |
| `listener_hash` | D1 (`track_likes`) | HMAC del id de oyente con un secret. El id en claro nunca se guarda. |
| Volumen, mute, última canción e historial de pistas sonadas | `localStorage` | No sale del navegador. |

**No** se guarda: IP, user agent, país, cookies, fingerprint, email, nombre ni identificadores publicitarios. No hay analítica de terceros.

## API

| Método y ruta | Descripción |
|---|---|
| `GET /api/next?current=&recent=a,b&exclude=` | Siguiente canción según el ranking. `{ id, mode }` |
| `POST /api/events` | Lote de eventos `{ sessionId, events: [...] }` → `202 { accepted, rejected }` |
| `GET /api/tracks/stats` | Likes públicos y los del oyente (`X-Listener-Id`). `{ likes, liked }` |
| `POST /api/like/:trackId` | Like idempotente `{ listenerId, sessionId }` → `{ liked, likes }` |
| `DELETE /api/like/:trackId` | Unlike idempotente |
| `GET /api/admin/stats` | Informe completo para `/admin` (Access, token o bypass local) |

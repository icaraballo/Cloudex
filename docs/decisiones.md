# Decisiones técnicas

Cada decisión, con su fecha y el porqué. Las de producto las toma Iñigo.

## 6-11-2026 · Hito 1

**Vite + React + TypeScript, en la raíz del repo.** Es lo que pide el brief y encaja con
Capacitor (la web ya es una app de una sola página). No hay un subdirectorio `app/` porque el
repo solo tiene una aplicación; `supabase/` y `docs/` conviven con ella en la raíz.

**oxlint en vez de ESLint.** La plantilla actual de Vite ya trae oxlint (mucho más rápido) y
no hay motivo para sustituirlo. Prettier se añade aparte para el formato.

**Nombre centralizado en `src/config/app.ts`.** Aunque Iñigo confirmó «Cloudex» el 6-11-2026,
un solo sitio facilita renombrar y guardar constantes como el límite diario.

**Esquema `cloudex` en Postgres.** Este Supabase podría acabar compartido con los juegos y la
app de comida; un esquema propio evita mezclar tablas. Nombres de tablas y columnas en castellano.

**Sin EXIF ni hora de la foto.** El EXIF se borra entero al re-codificar en un canvas. En lugar
de `hecha_en`, el usuario puede rellenar dos campos opcionales: `ubicacion_texto` (texto libre)
y `momento_dia` (amanecer, mañana, mediodía, tarde, atardecer, anochecer, noche).

**El límite diario cuenta también los rechazos.** Los «no es cielo» no se guardan, así que el
límite se lleva en una tabla aparte (`uso_diario`) y no contando filas de `analisis`.

**`es_vigente` en `analisis`.** Permite reanalizar una foto con otro modelo y quedarse con el
resultado que se muestra, sin migrar más adelante.

**Supabase local diferido.** Docker no está instalado en el PC de desarrollo; se instala antes
del hito 4. Los hitos 1 a 3 no lo necesitan.

## 29-11-2026 · Proveedor de IA y despliegue

**Descartado usar suscripciones personales (Claude / Google) como servidor.** Los términos de
servicio de Anthropic y Google prohíben usar suscripciones de consumidor como backend o proxy de
una aplicación (riesgo de suspensión de cuenta) y no sirve para una demo pública de portfolio.

**Descartado Ollama en el PC personal.** El equipo de desarrollo tiene ~12 años y GPU antigua,
insuficiente para ejecutar modelos con visión con buena latencia y calidad (además de exigir
mantener el PC encendido 24/7). Se mantiene la arquitectura con proveedor intercambiable, pero
`ollama` no será el objetivo para Cloudex.

**Gemini API: capa gratuita solo en pruebas (hito 5) y pago por uso al publicar (hito 6).** En la
UE/EEE (España), las condiciones de Google AI Studio restringen el uso de la capa gratuita para
usuarios finales europeos y permiten usar los datos para entrenamiento. Por tanto, la capa gratuita
se limita a las pruebas privadas propias del hito 5; al publicar el portfolio en LinkedIn se
activará **Pay-as-you-go** con Gemini Flash / Flash-Lite (coste estimado < 0,001 €/foto),
protegido con el límite diario por usuario en el servidor y un tope/alerta mensual en Google Cloud
Billing.

**Dibujo y texto obligatorios + revelado progresivo del trazo.** Para enviar una foto a analizar es
obligatorio marcar al menos un trazo sobre lo que se ve y escribir qué es (justifica la forma y da
sentido a la mecánica). Al ver una foto guardada (en «Mi colección» y, más adelante, al validar
fotos de la comunidad), primero se muestra la foto limpia sin el dibujo para dar la oportunidad de
descubrir la forma por uno mismo, con un botón para revelar el dibujo del autor.

**Tope global diario además del límite por usuario.** Junto al límite de 10 análisis/día por
usuario, la Edge Function aplicará un techo global diario configurable (por defecto 200 análisis/día
entre todos) para evitar sorpresas si hay un pico de visitas al compartir el portfolio en LinkedIn.

**Aviso breve de privacidad (UE/España).** Se mostrará una nota breve y clara en login/subida
explicando que no se guardan GPS ni metadatos EXIF y que la foto se envía al proveedor de IA solo
para analizarla.

**Pruebas de cámara en móvil por túnel HTTPS temporal.** En el hito 2 se usará un túnel HTTPS
temporal (Cloudflare quick tunnel) cuando toque probar la cámara real desde el móvil, ya que los
navegadores bloquean la cámara fuera de `localhost` sin HTTPS. El hosting definitivo del frontend
se decidirá en el hito 6.

## 30-11-2026 · Hito 2 y hosting estático

**Cloudflare Pages elegido para el frontend (junto a Supabase como backend).** Cloudflare Pages
aloja la web estática gratis (también con repos privados, tráfico ilimitado y soporte SPA para
React Router sin 404 al recargar), mientras que Supabase se queda como backend compartido (esquema
`cloudex` para Cloudex y otros esquemas futuros para rankings de juegos).

**Botón «Cerrar trazo» (activado por defecto) en el editor.** Al soltar el dedo, el trazo se
cierra automáticamente cuando el botón está activo (ideal para contornos), pero el usuario puede
desactivarlo para dibujar detalles abiertos (sonrisas, ojos, líneas). Cada trazo guarda
`cerrado: boolean` junto a las coordenadas normalizadas `0..1`.

## 1-12-2026 · Hitos 3 y 4

**Supabase Cloud directo desde el hito 4 (en lugar de Docker local).** Para probar en remoto desde
el móvil, Docker local habría exigido mantener dos túneles simultáneos (Vite + Supabase) además del
consumo de RAM de Docker Desktop. Se creó un proyecto propio `Cloudex` en Supabase Cloud (`eu-west-1`,
esquema `cloudex` aislado por si se comparte en el futuro), manteniendo todas las migraciones SQL
(`supabase/migrations/`) y Edge Functions (`supabase/functions/`) versionadas en el repositorio.

**Login con Google OAuth + enlace mágico por correo.** Google OAuth (configurado bajo la cuenta de
desarrollador `.apps`) es la entrada principal en 1 clic; el enlace por correo cubre a usuarios sin
cuenta de Google sin gestionar contraseñas.

**Contador de cupo diario visible desde la pantalla principal.** Además de aplicar el límite en el
servidor (`consumir_cupo`: 10/día usuario y 200/día global), se expone una RPC de solo lectura
(`obtener_cupo_hoy`) para mostrar `X/10 hoy` junto a «Mi colección» sin abrir acceso directo a la
tabla `uso_diario`.

## 1-12-2026 · Hito 5 (IA real con Gemini y zoom en editor)

**`gemini-3.5-flash-lite` elegido como modelo por defecto (configurable con `GEMINI_MODELO`).** Al
quedar `gemini-2.5-flash` deprecado, se implementa el proveedor `gemini` por REST directo
(`generativelanguage.googleapis.com`, sin nuevas dependencias) con _Structured Outputs_
(`responseSchema`), `thinkingLevel: "LOW"`, validación `zod` + reintento. Tras probar
`gemini-3.5-flash-lite`, `gemini-3.8-flash` y `gemini-4-hydrogen` en móvil, se elige
`gemini-3.5-flash-lite` por latencia (2–4 s frente a > 25 s en los otros en Free tier), estabilidad
y coste (~0,001 €/foto), manteniendo `GEMINI_MODELO` como secret en Supabase para cambiarlo sin tocar
código.

**Dos imágenes en una sola llamada (`foto_limpia` + `foto_con_trazo`).** En lugar de enviar solo la
foto con el trazo (que podía sesgar a la IA si el usuario dibujaba detalles inexistentes), la misma
petición multimodal envía ambas imágenes: la IA clasifica la nube y juzga el parecido real sobre
`foto_limpia`, usando `foto_con_trazo` únicamente para localizar qué nube del cielo señala el usuario.
Sigue siendo 1 sola consulta y el coste extra en entrada es despreciable.

**Zoom y paneo en el lienzo de dibujo (`LienzoDibujo`).** Se añade pellizco con 2 dedos (100 %–400 %)
y barra `− / 100% / +` manteniendo 1 dedo para pintar y cancelando trazos accidentales al apoyar el
segundo dedo. Los trazos siguen guardándose en coordenadas normalizadas `0..1` sin cambiar el modelo
de datos.

## 15-12-2026 · Hito 6 (Publicación v0.1)

**Despliegue en Cloudflare Workers Static Assets (`https://cloudex.inigo-caraballo.workers.dev`).** Al conectar el repo `icaraballo/Cloudex` desde el flujo actual de Cloudflare (`Workers & Pages → From Git repository`), el proyecto se despliega automáticamente desde `main` (`npm run build` + `npx wrangler deploy`) con HTTPS, Build variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_LIMITE_DIARIO=10`) y soporte SPA verificado al recargar `/coleccion`.

**Gemini API en Tier 1 con Cloud Prepay (5 € sin auto-reload) en proyecto separado.** Se creó un proyecto propio `Cloudex` en Google AI Studio con facturación **Cloud Prepay** de 5 € y `Auto-reload` desactivado, actuando como tope duro real sin riesgo de cargos inesperados y manteniendo aislado el proyecto `Reloj Xiaomi` en capa gratuita. Secrets de producción cerrados en Supabase (`LIMITE_DIARIO=10`, `LIMITE_GLOBAL_DIARIO=200`, `IA_PROVEEDOR=gemini`, `GEMINI_MODELO=gemini-3.5-flash-lite`).

**Reordenación oficial de fases tras v0.1.** El plan del proyecto queda en 5 fases: Fase 1 (v0.1 web mínima, hecha), **Fase 2 (Logros)**, **Fase 3 (Diseño visual y paleta definitiva)**, **Fase 4 (Comunidad con votos y moderación)** y **Fase 5 (App nativa con Capacitor)**.

## 15-12-2026 · Fase 2 (Logros y álbum de nubes)

**Cálculo puro en cliente (`src/lib/logros.ts`) sin tablas extra en BD.** Tanto el álbum de los 10 géneros oficiales como los 34 logros (6 bloques: colección, meteorología, creatividad, estilo de dibujo, momentos/viajes/rachas y combinaciones) se derivan directamente de `fotos` + `analisis` ya guardados en Supabase. Así funciona de inmediato con fotos previas, mantiene una sola fuente de verdad (si se borra una foto se recalcula fielmente) y permite detectar novedades exactas tras cada análisis (`detectarNovedadesFoto`) comparando antes/después sin generar URLs firmadas extra (`listarMiColeccion({ conUrls: false })`).

## 16-12-2026 · Fase 4 (Diseño visual v0.4)

**Diseño oscuro «E»: foto a pantalla completa con letra y botones de juego.** La nube y el dibujo
mandan, sin perder el aire de juego. Paleta en variables de `index.css` (fondo `#0A1526`, superficie
`#16243B`, acento `#FFC93C` con relieve `0 5px 0 #B9861F`, coral y azul para el progreso, cristal
sobre foto), letras Baloo 2 800 para títulos y botón principal, Nunito para el resto, botones en
píldora de 44 px como mínimo e iconos SVG de línea propios (`componentes/Icono.tsx`, sin librería).

**Mi colección y Logros con la disposición de cuadrícula.** Gusta más cómo se ven las fotos:
2 columnas con tarjetas inclinadas ±1,5° en Mi colección y álbum de 3 columnas en Logros, con los
bloques de insignias plegables y una barra de progreso por bloque.

**Fotos horizontales con bandas (`object-fit: contain`).** No se corta la nube ni el dibujo. El
lienzo toma la proporción real de la foto (`--proporcion`) y se ajusta al hueco con `cqw`/`cqh`,
así el trazo se normaliza sobre el rectángulo de la foto y no sobre la pantalla. Las unidades de
contenedor solo se resuelven con un alto definido, por eso el marco va con `position: absolute;
inset: 0` dentro del escenario del Editor. En Resultado y detalles la foto toma su alto natural
(máximo 66 dvh) y el panel inferior empieza debajo, sin taparla.

**Barra inferior única (`componentes/BarraInferior.tsx`).** La navegación cambiaba en cada pantalla.
Sale en Inicio, Mi colección, Comunidad y Logros; no en Editor, Resultado ni en los detalles.

**Fuentes instaladas en la app (`@fontsource/baloo-2` y `@fontsource/nunito`), no desde Google
Fonts.** Sin peticiones a terceros y sirve sin conexión al empaquetar con Capacitor.

**Menú en el apodo (`componentes/MenuApodo.tsx`).** La maqueta no tiene sitio para «Admin» ni
«Salir»: tocar el apodo abre cambiar apodo, Admin (solo administradores) y cerrar sesión. Es una
propuesta y se puede cambiar.

## Dependencias (aprobadas por Iñigo)

| Paquete                 | Para qué                           | Hito | Estado    |
| ----------------------- | ---------------------------------- | ---- | --------- |
| `react-router`          | Navegar entre las cinco pantallas  | 2    | Instalada |
| `zod`                   | Validar la respuesta de la IA      | 3    | Instalada |
| `@supabase/supabase-js` | Hablar con Supabase                | 4    | Instalada |
| `@fontsource/baloo-2`   | Letra de títulos, sin Google Fonts | F4   | Instalada |
| `@fontsource/nunito`    | Letra del texto, sin Google Fonts  | F4   | Instalada |

Nada de librerías de dibujo ni de interfaz: el editor va con `<canvas>` propio. `exifr` queda
descartada: ya no se lee ningún dato de la foto.

## Novedades y actualizar desde Play (v0.4.2, 21-12-2026)

Pieza común de todas las apps de Iñigo (`Vault_Proyectos/Comun/avisos-version.js`, explicada en
`Vault_Proyectos/Avisos-De-Version.md`), copiada tal cual en `public/avisos-version.js` y cargada
como script suelto antes de la app. Tres cosas: el bocadillo de novedades la primera vez que se abre
una versión nueva (`src/lib/novedades.ts`), actualizar obligatorio en Android con el diálogo de
Google Play (plugin `@capawesome/capacitor-app-update` en `app-android/`, aprobado por Iñigo el
21-12) y, en la web, aviso de «Hay una versión nueva · Recargar» si `/version.json` (lo genera
`vite.config.ts` en la build) dice una versión más nueva. La versión sale de `package.json`
(`__VERSION__`). `npm test` (`tools/comprobar-avisos.mjs`) vigila que todo cuadre.

## 22-12-2026 · Miniaturas y aviso contra la pausa (v0.4.3)

**Miniaturas para los listados.** Sobre el plan gratuito de Supabase, lo que se acaba antes no es
el espacio (1 GB, unas 8.000 fotos de ~120 KB) sino las descargas (5 GB al mes): un listado de 20
fotos grandes pesa 2,4 MB cada vez que se abre. El editor genera una miniatura (lado mayor 480 px,
JPEG 0,72, ~25 KB) a partir de la foto limpia y la manda en el campo opcional `foto_mini`; la Edge
Function `analizar` la guarda como `<usuario>/<id>_mini.jpg` junto a la foto grande. Sin columna
nueva: la ruta de la miniatura se deduce de `ruta_storage` (`src/lib/miniaturas.ts`). Las listas
(colección, logros y comunidad) piden la miniatura y, si una foto anterior a la v0.4.3 no la tiene,
usan la grande; los detalles y el buzón de admin siguen con la grande. Borrar una foto borra las dos.
La política `storage_fotos_leer_publicas` cubre también la miniatura (migración `20261222000000`).
Las 12 fotos que ya había no tienen miniatura; se puede hacer un relleno cuando haga falta.

**Aviso contra la pausa por inactividad.** El plan gratuito pausa el proyecto tras 7 días sin uso.
Un Worker de Cloudflare (`aviso-actividad/`, cada 3 días) llama a `public.latido()`, una función que
solo devuelve la hora (migración `20261222000001`; en `public` porque el usuario anónimo no tiene
acceso al esquema `cloudex`). Elegido Cloudflare y no GitHub Actions porque este último desactiva los
horarios tras 60 días sin cambios en el repo.

## 23-12-2026 · Privacidad, Opinar, borrar cuenta y ejemplos (v0.5.0)

**Política de privacidad en una página estática (`public/privacidad.html`), sin copia dentro de la
app.** Google Play pide una dirección pública y otra para pedir el borrado sin entrar en la app
(`/privacidad.html#borrar-cuenta`). Con una sola página, que sirve igual en la web y empaquetada en
Android, no hay dos textos que puedan contradecirse.

**Borrar la cuenta con una Edge Function (`borrar-cuenta`).** Borrar un usuario exige la clave de
servicio, que nunca puede estar en la web. El usuario sale siempre de la sesión, nunca de un
parámetro. Orden: primero los archivos de `<usuario>/` y después el usuario, porque las tablas caen
en cascada pero Storage no. Si fallan los archivos, se para con la cuenta viva y se puede repetir;
al revés quedarían fotos huérfanas. Al terminar, la web se recarga entera (`/login?cuenta=borrada`)
para no dejar fotos en memoria.

**Ejemplos dentro de la web (`src/lib/ejemplos.ts` y `public/ejemplos/`), no leídos de Supabase.**
Así no hay que abrir la base de datos a visitantes anónimos ni gastar descargas ni análisis si el
enlace se comparte mucho. Son tres fotos de Iñigo con su análisis real; los dibujos llevan uno de cada
cuatro puntos y se corrigió una errata de la IA («EMPedrado»).

**«Opinar» con correo de reserva.** El formulario de Google de Cloudex aún no existe. Mientras
`FORMULARIO_OPINAR` esté vacío, el botón abre un correo con la versión y el dispositivo.

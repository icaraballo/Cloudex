# Cloudex

App web (móvil primero) para fotografiar nubes y dibujar encima la forma que ves
("un dragón con sombrero"). Una IA con visión dice qué tipo de nube es y si se
reconoce tu forma. Tú pones la parte creativa; la IA, la técnica.

**Estado:** v0.4 publicada en <https://cloudex.inigo-caraballo.workers.dev> (Cloudflare Workers Static Assets + Supabase Cloud + Gemini Tier 1). Fases 1 a 4 cerradas. Proyecto de portfolio.

## Cómo arrancar en local

Requisitos: [Node.js](https://nodejs.org) 22 o superior.

```bash
cp .env.example .env
# Rellena VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en .env
npm install
npm run dev
```

Se abre en <http://localhost:5173>.

### Probarlo desde el móvil

La cámara del móvil exige HTTPS fuera de `localhost`. Para probarlo en un móvil real desde local, abre un túnel temporal de Cloudflare en otra terminal:

```bash
npx cloudflared tunnel --url http://localhost:5173
```

### App de Android (APK)

`app-android/` empaqueta la web con [Capacitor](https://capacitorjs.com/) (id `icaraballo.cloudex`). Necesita Java 21, el Android SDK (plataforma 36) y la clave de firma en `~/Claves_Android/cloudex.properties` (fuera del repo):

```bash
cd app-android
npm install   # la primera vez
npm run apk   # compila la web, la copia y fabrica el APK firmado
```

Estado: la entrada con Google y por correo vuelve a la app por enlace profundo (`icaraballo.cloudex://auth/callback`); falta probarla en un móvil real.

### Comandos

| Comando                | Qué hace                                                     |
| ---------------------- | ------------------------------------------------------------ |
| `npm run dev`          | Arranca la web en modo desarrollo                            |
| `npm run build`        | Comprueba tipos y genera la versión de producción en `dist/` |
| `npm run lint`         | Revisa el código con oxlint                                  |
| `npm run format`       | Da formato al código con Prettier                            |
| `npm run format:check` | Comprueba el formato sin modificar ficheros                  |

## Estructura

```
src/
  config/       nombre de la app, límites y otras constantes
  pantallas/    una por pantalla (login, nueva foto, editor, resultado, colección, detalle)
  componentes/  piezas reutilizables (lienzo con zoom, visor foto + trazo)
  lib/          lógica sin interfaz (trazo, imagen sin EXIF, auth, colección)
prompts/        borrador de instrucciones del modelo de IA
supabase/       migraciones SQL (esquema `cloudex` + RLS) y Edge Functions `analizar`, `moderar` y `borrar-cuenta`
public/         favicon, cabeceras (`_headers`), política de privacidad y nubes de ejemplo
docs/           documento de diseño y decisiones técnicas
```

## Despliegue (Cloudflare Workers Static Assets + Supabase)

1. **Cloudflare Workers (Static Assets)** (frontend en <https://cloudex.inigo-caraballo.workers.dev>):
   - Comando de build: `npm run build`
   - Comando de despliegue: `npx wrangler deploy` (sirve `dist/` con enrutado SPA)
   - Build variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` y `VITE_LIMITE_DIARIO=10`.
2. **Supabase Auth + Google OAuth**:
   - **Site URL** (`https://cloudex.inigo-caraballo.workers.dev`) y **Redirect URLs** (`https://cloudex.inigo-caraballo.workers.dev/**`) configuradas en Supabase Auth.
   - Callback de Supabase autorizado en Google Cloud OAuth.
3. **Supabase Edge Function `analizar` (secrets)**:
   - `IA_PROVEEDOR=gemini` (en desarrollo puede usarse `mock` con coste cero).
   - `GEMINI_API_KEY=<clave del proyecto Cloudex en Tier 1 / Cloud Prepay>` y `GEMINI_MODELO=gemini-3.5-flash-lite`.
   - `LIMITE_DIARIO=10` y `LIMITE_GLOBAL_DIARIO=200`.

## Privacidad y datos

- La política está en [`public/privacidad.html`](public/privacidad.html), el único sitio donde se escribe. Si cambia qué se guarda o a quién se envía, hay que cambiarla ahí.
- «Borrar mi cuenta» llama a la Edge Function `borrar-cuenta`: borra los archivos y el usuario, y el resto cae en cascada.
- «Opinar» abre el formulario de `FORMULARIO_OPINAR` (`src/config/app.ts`); si está vacío, un correo.

## Claves y gasto

- No hay claves secretas en el repo. Copia `.env.example` a `.env` y rellénalo.
- La web **nunca** habla con la IA: todo pasa por la Edge Function `analizar`.
- **Control de gasto:** el proyecto `Cloudex` en Google AI Studio usa **Tier 1 con Cloud Prepay** (saldo prepago con `Auto-reload` desactivado como tope duro real), además del límite de 10 análisis/día por usuario y 200/día globales en la Edge Function.

## Fases del proyecto

1. **Fase 1 — Versión mínima web (v0.1):** ✅ publicada en <https://cloudex.inigo-caraballo.workers.dev>
2. **Fase 2 — Logros:** ✅ álbum de los 10 tipos de nube con comparativa, 34 logros plegables y aviso en resultado (v0.2)
3. **Fase 3 — Comunidad:** ✅ fotos públicas/privadas, feed con revelado del dibujo, votos 0–10 y moderación (v0.3)
4. **Fase 4 — Diseño visual:** ✅ paleta oscura, Baloo 2 + Nunito, barra inferior y fotos a pantalla completa (v0.4)
5. **Fase 5 — App nativa:** empaquetado con Capacitor para tiendas _(en curso: APK de prueba v0.4.0, ver `app-android/`)_

## Documentación

- [`docs/cloudex/cloudex.md`](docs/cloudex/cloudex.md): la idea, las fases y el coste.
- [`docs/decisiones.md`](docs/decisiones.md): decisiones técnicas y por qué.
- La documentación viva del proyecto vive en el vault de Obsidian (carpeta `Cloudex/`).

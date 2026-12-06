# Cloudex

App web (móvil primero) para fotografiar nubes y dibujar encima la forma que ves
("un dragón con sombrero"). Una IA con visión dice qué tipo de nube es y si se
reconoce tu forma. Tú pones la parte creativa; la IA, la técnica.

**Estado:** v0.1 — lista para publicación en Cloudflare Pages (Supabase Cloud + Gemini). Proyecto de portfolio.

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
supabase/       migraciones SQL (esquema `cloudex` + RLS) y Edge Function `analizar`
public/         favicon y cabeceras de seguridad (`_headers`) para Cloudflare Pages
docs/           documento de diseño y decisiones técnicas
```

## Despliegue (Cloudflare Pages + Supabase)

1. **Cloudflare Pages** (frontend):
   - Comando de build: `npm run build`
   - Directorio de salida: `dist`
   - Variables de entorno: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` y (opcional) `VITE_LIMITE_DIARIO=10`.
   - Cloudflare Pages gestiona el enrutado SPA automáticamente al no haber `404.html`.
2. **Supabase Auth + Google OAuth**:
   - Añadir la URL final de Cloudflare Pages como **Site URL** y en **Redirect URLs** en Supabase Auth.
   - Comprobar que el callback de Supabase está autorizado en Google Cloud OAuth.
3. **Supabase Edge Function `analizar` (secrets)**:
   - `IA_PROVEEDOR=gemini` (en desarrollo puede usarse `mock` con coste cero).
   - `GEMINI_API_KEY=<clave de pago por uso>` y `GEMINI_MODELO=gemini-3.5-flash-lite`.
   - `LIMITE_DIARIO=10` y `LIMITE_GLOBAL_DIARIO=200`.

## Claves y gasto

- No hay claves secretas en el repo. Copia `.env.example` a `.env` y rellénalo.
- La web **nunca** habla con la IA: todo pasa por la Edge Function `analizar`.
- **Recordatorio:** al usar un proveedor de IA de pago (Gemini en modo pago por uso), pon a mano un **tope/alerta de gasto mensual** en Google Cloud Billing. La app limita a 10 análisis al día por usuario (y un tope global diario en servidor), pero la alerta de facturación es la red de seguridad.

## Documentación

- [`docs/cloudex/cloudex.md`](docs/cloudex/cloudex.md): la idea, las fases y el coste.
- [`docs/decisiones.md`](docs/decisiones.md): decisiones técnicas y por qué.
- La documentación viva del proyecto vive en el vault de Obsidian (carpeta `Cloudex/`).

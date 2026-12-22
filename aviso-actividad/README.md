# Aviso de actividad

Worker de Cloudflare que llama a Supabase cada 3 días para que el proyecto gratuito no se pause
por inactividad (Supabase pausa tras 7 días sin uso).

## Poner en marcha (una sola vez)

```
cd aviso-actividad
npx wrangler login
npx wrangler secret put SUPABASE_ANON_KEY   # pegar la clave anon (la misma de VITE_SUPABASE_ANON_KEY)
npx wrangler deploy
```

## Comprobar que funciona

Abrir la dirección del Worker (`https://cloudex-aviso-actividad.<cuenta>.workers.dev`): debe decir
«Cloudex responde» con la hora. El horario se ve en Cloudflare → Workers → cloudex-aviso-actividad → Triggers.

## Qué llama

`POST /rest/v1/rpc/latido` → `public.latido()` (migración `20261222000001_latido.sql`), que solo devuelve la hora.

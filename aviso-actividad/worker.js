// Aviso periódico para que Supabase (plan gratuito) no pause Cloudex por inactividad.
// Cloudflare lo despierta cada 3 días (ver wrangler.toml) y llama a `public.latido()`,
// una función que solo devuelve la hora. No guarda nada ni toca datos de nadie.

async function latido(env) {
  const respuesta = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/latido`, {
    method: 'POST',
    headers: {
      apikey: env.SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: '{}',
  })
  if (!respuesta.ok) {
    throw new Error(`Latido fallido: HTTP ${respuesta.status}`)
  }
  return respuesta.text()
}

export default {
  // Se ejecuta con el horario de `wrangler.toml`
  async scheduled(_evento, env, ctx) {
    ctx.waitUntil(latido(env))
  },
  // Abrir la dirección del Worker a mano también lo lanza (para comprobar que funciona)
  async fetch(_peticion, env) {
    try {
      const hora = await latido(env)
      return new Response(`Cloudex responde. Hora del servidor: ${hora}\n`)
    } catch (err) {
      return new Response(`${err.message}\n`, { status: 502 })
    }
  },
}

// Edge Function `borrar-cuenta` (Deno / Supabase Edge Runtime)
// Borra para siempre la cuenta de quien llama: primero los archivos de sus fotos y
// después el usuario. Lo demás (perfil, fotos, análisis, votos, reportes, avisos y
// cupo) cae en cascada en Postgres. Nunca acepta el id de otra persona: sale de la sesión.

import { createClient } from 'jsr:@supabase/supabase-js@2'

const CABECERAS_CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const BUCKET = 'fotos'
const TAMANO_LOTE = 100
// Tope de seguridad para no quedarse en bucle si el almacén no borrase (20.000 archivos)
const MAX_LOTES = 200

function responderJson(cuerpo: unknown, estado = 200): Response {
  return new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: {
      ...CABECERAS_CORS,
      'Content-Type': 'application/json; charset=utf-8',
    },
  })
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CABECERAS_CORS })
  }
  if (req.method !== 'POST') {
    return responderJson({ error: 'Método no permitido.' }, 405)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  if (!supabaseUrl || !serviceRoleKey || !anonKey) {
    return responderJson(
      { error: 'Configuración del servidor incompleta.' },
      500,
    )
  }

  // 1. Quién llama
  const authHeader = req.headers.get('Authorization')
  if (!authHeader?.startsWith('Bearer ')) {
    return responderJson(
      { error: 'Debes iniciar sesión para borrar tu cuenta.' },
      401,
    )
  }
  const supabaseUsuario = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  })
  const {
    data: { user: usuario },
    error: errorAuth,
  } = await supabaseUsuario.auth.getUser()
  if (errorAuth || !usuario) {
    return responderJson(
      { error: 'Tu sesión ha caducado. Vuelve a entrar.' },
      401,
    )
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey)
  const almacen = supabaseAdmin.storage.from(BUCKET)
  const mensajeFallo =
    'No se pudo borrar tu cuenta del todo. Inténtalo de nuevo en un momento.'

  // 2. Archivos de `<usuario>/` (fotos y miniaturas). Si algo falla se para aquí,
  // con la cuenta viva, para poder repetirlo sin dejar fotos huérfanas.
  let vacio = false
  for (let lote = 0; lote < MAX_LOTES && !vacio; lote++) {
    const { data: archivos, error: errorListar } = await almacen.list(
      usuario.id,
      { limit: TAMANO_LOTE },
    )
    if (errorListar) {
      console.error('[borrar-cuenta] listar:', errorListar.message)
      return responderJson({ error: mensajeFallo }, 500)
    }
    if (!archivos || archivos.length === 0) {
      vacio = true
      break
    }
    const { data: borrados, error: errorBorrar } = await almacen.remove(
      archivos.map((archivo) => `${usuario.id}/${archivo.name}`),
    )
    if (errorBorrar || !borrados || borrados.length === 0) {
      console.error('[borrar-cuenta] archivos:', errorBorrar?.message)
      return responderJson({ error: mensajeFallo }, 500)
    }
  }
  if (!vacio) {
    return responderJson({ error: mensajeFallo }, 500)
  }

  // 3. El usuario; en cascada, todas sus filas del esquema `cloudex`
  const { error: errorUsuario } = await supabaseAdmin.auth.admin.deleteUser(
    usuario.id,
  )
  if (errorUsuario) {
    console.error('[borrar-cuenta] usuario:', errorUsuario.message)
    return responderJson({ error: mensajeFallo }, 500)
  }

  return responderJson({ ok: true })
})

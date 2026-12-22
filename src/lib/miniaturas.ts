import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Cada foto `<usuario>/<id>.jpg` puede tener su miniatura `<usuario>/<id>_mini.jpg`.
 * Las fotos anteriores a la v0.4.3 no la tienen: en ese caso se usa la foto grande.
 */
export function rutaMiniatura(rutaStorage: string): string {
  return rutaStorage.replace(/\.jpg$/, '_mini.jpg')
}

/**
 * Devuelve, para cada ruta, la URL firmada de su miniatura (o de la foto grande
 * si todavía no tiene). Firmar no gasta descargas: solo se descarga lo que se pinta.
 */
export async function firmarParaListado(
  supabase: SupabaseClient,
  rutas: string[],
  segundos: number,
): Promise<Map<string, string>> {
  const pedidas = rutas.flatMap((ruta) => [rutaMiniatura(ruta), ruta])
  const { data } = await supabase.storage
    .from('fotos')
    .createSignedUrls(pedidas, segundos)

  const firmadas = new Map<string, string>()
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) {
      firmadas.set(item.path, item.signedUrl)
    }
  }

  const resultado = new Map<string, string>()
  for (const ruta of rutas) {
    const url = firmadas.get(rutaMiniatura(ruta)) ?? firmadas.get(ruta)
    if (url) resultado.set(ruta, url)
  }
  return resultado
}

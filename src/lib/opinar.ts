import { CORREO_CONTACTO, FORMULARIO_OPINAR, NOMBRE_APP } from '../config/app'
import { esAppNativa } from './nativo'

/** Campos ocultos del formulario: los mismos `entry` en todas las apps. */
const CAMPOS = {
  version: 'entry.1031068515',
  uso: 'entry.1550420656',
  dispositivo: 'entry.1150654629',
} as const

function datosOpinion(): Record<keyof typeof CAMPOS, string> {
  const ua = navigator.userAgent
  const instalada = window.matchMedia('(display-mode: standalone)').matches
  const ipad =
    /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
  return {
    version: __VERSION__,
    uso: esAppNativa()
      ? 'App de Android'
      : instalada
        ? 'Instalada en pantalla de inicio'
        : 'En el navegador',
    dispositivo: /iPhone|iPod/.test(ua)
      ? 'iPhone'
      : ipad
        ? 'iPad'
        : /Android/.test(ua)
          ? 'Android'
          : 'Ordenador',
  }
}

/**
 * Enlace de «Opinar»: el formulario de Google con la versión y el dispositivo ya
 * puestos. Mientras `FORMULARIO_OPINAR` esté vacío, un correo con los mismos datos.
 * Nunca incluye el apodo, el correo ni nada de las fotos.
 */
export function enlaceOpinar(): string {
  const datos = datosOpinion()
  if (!FORMULARIO_OPINAR) {
    const asunto = encodeURIComponent(`Mi opinión sobre ${NOMBRE_APP}`)
    const cuerpo = encodeURIComponent(
      `\n\n—\n${NOMBRE_APP} v${datos.version} · ${datos.uso} · ${datos.dispositivo}`,
    )
    return `mailto:${CORREO_CONTACTO}?subject=${asunto}&body=${cuerpo}`
  }
  const parametros = new URLSearchParams({ usp: 'pp_url' })
  for (const clave of Object.keys(CAMPOS) as Array<keyof typeof CAMPOS>) {
    parametros.set(CAMPOS[clave], datos[clave])
  }
  return `${FORMULARIO_OPINAR}?${parametros.toString()}`
}

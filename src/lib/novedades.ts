/**
 * Novedades y versión nueva (desde la v0.4.2). Usa la pieza común public/avisos-version.js (copia de
 * Vault_Proyectos/Comun/, no se edita aquí), que index.html carga antes que la app:
 * - la primera vez que se abre una versión nueva, un bocadillo con lo que ha cambiado;
 * - en la app de Android, si Play tiene una versión más nueva, hay que actualizar;
 * - en la web, si se ha publicado otra versión (/version.json, lo genera vite.config.ts), ofrece recargar.
 * Cada versión lleva aquí su entrada: «+ » añadido, «~ » cambiado, «- » quitado; [] si no hay nada
 * que contar. tools/comprobar-avisos.mjs (npm test) pide la entrada de la versión de package.json.
 */

declare global {
  const __VERSION__: string
  interface Window {
    AvisosVersion?: {
      iniciar(opciones: {
        app: string
        nombre: string
        version: string
        novedades: Record<string, string[]>
        usuarioPrevio?: () => boolean
        icono?: string
        archivoVersion?: string
      }): void
      mostrarNovedades(): void
    }
  }
}

export const NOVEDADES: Record<string, string[]> = {
  '0.5.1': [
    '~ El candado de Inicio es ahora una «i»: abre el aviso de privacidad.',
    '~ Los botones de arriba ya no quedan bajo la hora y la batería.',
  ],
  '0.5.0': [
    '+ Página de Privacidad: qué se guarda, quién lo ve y qué se envía a la IA.',
    '+ Ya puedes borrar tu cuenta con todas tus fotos, desde el menú de tu apodo.',
    '+ Nubes de ejemplo que se pueden ver sin registrarse.',
  ],
  '0.4.3': ['~ Las fotos de las listas cargan mucho más rápido.'],
  '0.4.2': [
    '+ Al abrir una versión nueva, aquí verás lo que ha cambiado.',
    '+ La app te avisa cuando hay una versión nueva en Google Play y se actualiza sin salir de ella.',
  ],
}

/** Quien ya ha entrado alguna vez tiene guardada su sesión de Supabase (sb-…). */
function usuarioPrevio(): boolean {
  for (let i = 0; i < localStorage.length; i++) {
    if (localStorage.key(i)?.startsWith('sb-')) return true
  }
  return false
}

export function iniciarNovedades(): void {
  window.AvisosVersion?.iniciar({
    app: 'cloudex',
    nombre: 'Cloudex',
    version: __VERSION__,
    novedades: NOVEDADES,
    usuarioPrevio,
    icono: '/icon-192.png',
    // Con rutas como /coleccion/…, un 'version.json' relativo daría la página de la app.
    archivoVersion: '/version.json',
  })
}

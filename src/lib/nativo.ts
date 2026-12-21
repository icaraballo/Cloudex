/**
 * Puente ligero hacia los plugins de Capacitor cuando la web corre dentro de la
 * app de Android (`app-android/`). En navegador web normal no hace nada y no
 * añade dependencias de Capacitor al paquete de la web.
 */

export const URL_RETORNO_AUTH_NATIVO = 'icaraballo.cloudex://auth/callback'

interface SuscripcionPlugin {
  remove: () => Promise<void> | void
}

interface PluginAppCapacitor {
  getLaunchUrl?: () => Promise<{ url?: string } | undefined>
  addListener?: (
    evento: 'appUrlOpen',
    callback: (datos: { url: string }) => void,
  ) => Promise<SuscripcionPlugin> | SuscripcionPlugin
}

interface PluginBrowserCapacitor {
  open?: (opciones: { url: string }) => Promise<void>
  close?: () => Promise<void>
  addListener?: (
    evento: 'browserFinished',
    callback: () => void,
  ) => Promise<SuscripcionPlugin> | SuscripcionPlugin
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean
  Plugins?: {
    App?: PluginAppCapacitor
    Browser?: PluginBrowserCapacitor
  }
}

declare global {
  interface Window {
    Capacitor?: CapacitorGlobal
  }
}

export function esAppNativa(): boolean {
  return Boolean(window.Capacitor?.isNativePlatform?.())
}

export async function abrirNavegadorSistema(url: string): Promise<void> {
  const navegador = window.Capacitor?.Plugins?.Browser
  if (navegador?.open) {
    await navegador.open({ url })
    return
  }
  window.location.assign(url)
}

export async function cerrarNavegadorSistema(): Promise<void> {
  const navegador = window.Capacitor?.Plugins?.Browser
  if (!navegador?.close) return
  try {
    await navegador.close()
  } catch {
    // En Android Custom Tabs puede haberse cerrado ya al volver por el enlace profundo.
  }
}

export async function obtenerUrlArranque(): Promise<string | null> {
  const app = window.Capacitor?.Plugins?.App
  if (!app?.getLaunchUrl) return null
  try {
    const res = await app.getLaunchUrl()
    return res?.url ?? null
  } catch {
    return null
  }
}

export function escucharUrlEntrada(alAbrir: (url: string) => void): () => void {
  const app = window.Capacitor?.Plugins?.App
  if (!app?.addListener) return () => {}

  let cancelado = false
  let suscripcion: SuscripcionPlugin | null = null

  Promise.resolve(app.addListener('appUrlOpen', ({ url }) => alAbrir(url)))
    .then((sub) => {
      if (cancelado) {
        void sub.remove()
      } else {
        suscripcion = sub
      }
    })
    .catch(() => {})

  return () => {
    cancelado = true
    if (suscripcion) {
      void suscripcion.remove()
      suscripcion = null
    }
  }
}

export function escucharCierreNavegador(alCerrar: () => void): () => void {
  const navegador = window.Capacitor?.Plugins?.Browser
  if (!navegador?.addListener) return () => {}

  let cancelado = false
  let suscripcion: SuscripcionPlugin | null = null

  Promise.resolve(navegador.addListener('browserFinished', alCerrar))
    .then((sub) => {
      if (cancelado) {
        void sub.remove()
      } else {
        suscripcion = sub
      }
    })
    .catch(() => {})

  return () => {
    cancelado = true
    if (suscripcion) {
      void suscripcion.remove()
      suscripcion = null
    }
  }
}

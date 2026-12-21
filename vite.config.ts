import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'

const { version } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as { version: string }

// version.json en la build (v0.4.2): la web lo mira al abrir y al volver, y si dice una versión
// más nueva que la suya avisa de que hay que recargar (pieza común public/avisos-version.js).
function archivoDeVersion(): Plugin {
  return {
    name: 'archivo-de-version',
    apply: 'build',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify({ version }),
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), archivoDeVersion()],
  // La versión de package.json, para las novedades (src/lib/novedades.ts).
  define: { __VERSION__: JSON.stringify(version) },
  // host: true deja abrir la web desde el móvil por la red local (ver README)
  // allowedHosts permite probar con túnel temporal de Cloudflare (HTTPS para cámara)
  server: { host: true, allowedHosts: ['.trycloudflare.com'] },
})

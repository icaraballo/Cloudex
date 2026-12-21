// Novedades y versión nueva (v0.4.2): que la versión de package.json tenga sus novedades escritas,
// que la app de Android diga la misma versión y lleve el plugin de Play, y que la pieza común sea
// la del vault. Uso: npm test (también antes de fabricar la APK).
import { existsSync, readFileSync } from 'node:fs'

const leer = (r) => readFileSync(new URL('../' + r, import.meta.url), 'utf8')
const fallos = []
const ok = (c, m) => c || fallos.push(m)

const { version } = JSON.parse(leer('package.json'))
const nov = leer('src/lib/novedades.ts')
ok(
  new RegExp(`'${version.replaceAll('.', '\\.')}':\\s*\\[`).test(nov),
  `src/lib/novedades.ts no tiene las novedades de la ${version} (pon [] si no hay nada que contar)`,
)
const android = JSON.parse(leer('app-android/package.json'))
ok(android.version === version, `app-android/package.json no dice ${version}`)
ok(
  leer('app-android/android/app/build.gradle').includes(
    `versionName "${version}"`,
  ),
  `build.gradle no dice versionName "${version}"`,
)
ok(
  android.dependencies['@capawesome/capacitor-app-update'],
  'falta el plugin de actualizar desde Play en app-android',
)
ok(
  leer('index.html').includes('<script src="/avisos-version.js"></script>'),
  'index.html no carga /avisos-version.js',
)
const vault = new URL(
  '../../Vault_Proyectos/Comun/avisos-version.js',
  import.meta.url,
)
if (existsSync(vault))
  ok(
    readFileSync(vault, 'utf8') === leer('public/avisos-version.js'),
    'public/avisos-version.js no es igual que la del vault (cópiala de Vault_Proyectos/Comun/)',
  )

if (fallos.length) {
  console.error(`✗ avisos:\n${fallos.map((f) => `  - ${f}`).join('\n')}`)
  process.exit(1)
}
console.log(
  `✓ avisos: v${version} con novedades, Android al día y pieza común igual que la del vault`,
)

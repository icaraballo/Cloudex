// Compila la web de la carpeta de arriba (Vite) y copia dist/ a www/, que es lo que Capacitor mete en la app.
// La web es el original: aquí no se edita nada.
import { cpSync, rmSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const web = join(aqui, '..');
const destino = join(aqui, 'www');

// Lee VITE_SUPABASE_* de ../.env (apuntan a Supabase Cloud). Sin ellas la app no conectaría.
execSync('npm run build', { cwd: web, stdio: 'inherit' });
rmSync(destino, { recursive: true, force: true });
cpSync(join(web, 'dist'), destino, { recursive: true });
// _headers y _redirects son de Cloudflare; dentro de la app no pintan nada.
for (const f of ['_headers', '_redirects']) rmSync(join(destino, f), { force: true });
console.log('Copiada la web compilada a www/');

// npm run check → tipos, pruebas de cálculo, compilación y revisiones de seguridad básicas.
import { execSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const run = (name, cmd) => { console.log(`\n▸ ${name}`); execSync(cmd, { stdio: 'inherit' }); };
run('Tipos', 'npx tsc --noEmit -p tsconfig.json');
run('Pruebas de cálculo', 'node --test libs/core/*.test.ts');
run('Compilación', 'npx vite build --logLevel warn');

// Ningún secreto ni dato privado en archivos versionables o en dist/.
console.log('\n▸ Secretos y datos privados');
const ignorar = new Set(['node_modules', '.git', 'private']);
const patrones = [/sb_secret_[A-Za-z0-9_-]+/, /SUPABASE_SECRET_KEY[ \t]*=[ \t]*\S+/, /service_role/i, /FDC_API_KEY[ \t]*=[ \t]*[A-Za-z0-9]{20,}/, /api_key=(?!DEMO_KEY)[A-Za-z0-9]{20,}/];
const fallos = [];
(function recorrer(dir) {
  for (const nombre of readdirSync(dir)) {
    if (ignorar.has(nombre) || nombre === '.env' || nombre === '.env.example' || nombre === 'check.mjs') continue;
    const ruta = path.join(dir, nombre);
    if (statSync(ruta).isDirectory()) { recorrer(ruta); continue; }
    if (!/\.(m?js|ts|tsx|json|html|css|md|sql|ya?ml)$/.test(nombre)) continue;
    const texto = readFileSync(ruta, 'utf8');
    for (const p of patrones) if (p.test(texto)) fallos.push(`${ruta}: ${p}`);
  }
})('.');
if (fallos.length) { console.error('Posibles secretos:\n' + fallos.join('\n')); process.exit(1); }
console.log('  Sin secretos a la vista.');
console.log('\n✓ Todo en orden\n');

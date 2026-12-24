// Publica el sitio: respaldo, construcción, cambios de la base, despliegue y comprobación.
// Uso: node scripts/publicar.js [pruebas]
import { execSync } from 'node:child_process';

const isStaging = process.argv[2] === 'pruebas';
// La construcción elige con esta variable qué base, fotos y dirección usar.
const env = { ...process.env, ...(isStaging && { CLOUDFLARE_ENV: 'pruebas' }) };
const flag = isStaging ? ' --env pruebas' : '';

/** @param {string} command */
function run(command) {
	console.log(`\n> ${command}`);
	execSync(command, { stdio: 'inherit', env });
}

// En GitHub no: el respaldo es privado y ese equipo se borra. Queda el historial de D1.
if (!isStaging && !process.env.GITHUB_ACTIONS) run('node scripts/respaldo.js');
run('pnpm exec vite build');
run(`pnpm exec wrangler d1 migrations apply DB --remote${flag}`);
run('pnpm exec wrangler deploy');
if (!isStaging) run('node scripts/humo.js');

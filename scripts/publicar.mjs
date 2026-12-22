// Publica la versión de package.json en GitHub: las apps instaladas la ofrecerán al abrirse.
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const run = (c) => execSync(c, { stdio: 'inherit', env: { ...process.env, CSC_IDENTITY_AUTO_DISCOVERY: 'false' } });
const { version, build } = JSON.parse(readFileSync('package.json', 'utf8')), repo = `${build.publish.owner}/${build.publish.repo}`, out = 'instalador/publicar';
if (execSync('git status --porcelain').toString().trim()) throw new Error('Hay cambios sin guardar en git.');
run('npm test');
run('npx vite build');
run(`npx electron-builder --win nsis --publish never --config.directories.output=${out}`);
run('git push origin HEAD');
const f = `${out}/TF-Genshin-Checker-Instalador.exe`;
run(`gh release create v${version} "${f}" "${f}.blockmap" "${out}/latest.yml" --repo ${repo} --target ${execSync('git rev-parse HEAD').toString().trim()} --title "TF Genshin Checker ${version}" --latest --generate-notes`);

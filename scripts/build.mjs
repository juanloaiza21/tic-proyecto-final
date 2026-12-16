// Arma dist/: la app estática y, si hay backend, la capa de cuenta y nube (nube/nube.js) con la URL y la llave pública inyectadas.
// Amplify entrega AMPLIFY_BACKEND_URL y AMPLIFY_BACKEND_PUBLISHABLE_KEY mientras compila; sin ellas, el sitio queda solo local.
import fs from 'node:fs';
import { build } from 'esbuild';

const ARCHIVOS = ['index.html', 'app.js', 'style.css', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'creditos.html'];
fs.rmSync('dist', { recursive: true, force: true });
fs.mkdirSync('dist', { recursive: true });
for (const f of ARCHIVOS) fs.copyFileSync(f, `dist/${f}`);
fs.cpSync('img', 'dist/img', { recursive: true });

const url = process.env.AMPLIFY_BACKEND_URL, key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;
if (url && key) {
  await build({
    entryPoints: ['nube/nube.js'], bundle: true, minify: true, format: 'iife', target: 'es2020', outfile: 'dist/nube.js',
    define: { __BACKEND_URL__: JSON.stringify(url), __BACKEND_KEY__: JSON.stringify(key), __GOOGLE__: JSON.stringify(process.env.FOGON_GOOGLE === '1') },
  });
  const html = fs.readFileSync('dist/index.html', 'utf8');
  if (!html.includes('</body>')) throw new Error('index.html sin </body>');
  fs.writeFileSync('dist/index.html', html.replace('</body>', '<script src="nube.js" defer></script></body>'));
  console.log('Sitio con cuenta y nube:', url);
} else {
  console.log('Sin AMPLIFY_BACKEND_URL: sitio estático, solo local.');
}

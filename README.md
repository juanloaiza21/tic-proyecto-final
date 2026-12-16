# De fogón en fogón

Recetario familiar para guardar recetas, su historia y una nota de voz. Prototipo académico en HTML, CSS y JavaScript puro: sin servidor, sin frameworks y sin proceso de compilación.

**Abrir la app (producción, AWS Amplify):** https://tic-proyecto-final.amplify.app

También sigue disponible una copia en GitHub Pages: https://juanloaiza21.github.io/tic-proyecto-final/

## Cómo funciona

- Las recetas se guardan **solo en el navegador** del dispositivo (IndexedDB); no se envían a ningún servidor. Si se borran los datos del sitio, se pierden: conviene descargar una copia.
- Trae 10 recetas de ejemplo ilustrativas (no se atribuyen a ninguna persona) de las seis regiones, con ilustraciones propias en `img/`.
- **Árbol de variantes**: desde cualquier receta se puede *Crear variante*; la variante parte de la receta original y queda colgando de ella, y una variante puede tener sus propias variantes. El recetario muestra solo las recetas principales (con cuántas variantes tienen; la búsqueda y el filtro también encuentran una receta por sus variantes), y el detalle muestra el árbol completo para saltar entre ramas. Al eliminar una receta sus variantes no se borran: suben un nivel. Trae 4 variantes de ejemplo (ajiaco y arepas).
- Cada receta puede llevar una **foto**: se reduce sola (lado mayor de 900 px, JPEG) para ocupar poco espacio. Se rechazan los archivos que no son imágenes.
- **Cuenta y nube (solo en el sitio de AWS Amplify):** sin cuenta, todo funciona como antes, solo en el navegador. Con una cuenta (correo y contraseña) las recetas también se guardan en la nube, se sincronizan entre dispositivos y, al iniciar sesión, se ofrece subir las recetas que ya estaban en el navegador. Cada receta es privada, salvo que su dueño marque **Hacer pública**: entonces cualquiera la ve en «Recetas de la comunidad», sin poder editarla.
- Se puede adjuntar un archivo de audio (hasta 2 MB). La app **no graba voz**: se graba con otra aplicación y se adjunta aquí. Los archivos que no son de audio se rechazan.
- **Descargar copia / Importar copia**: exporta e importa un JSON. Al importar, las recetas se combinan por `id`; si una receta existe en ambos lados se conserva la versión con `updatedAt` más reciente (sin ese campo cuenta como la más antigua) y no se borra ninguna. Cada variante guarda en `parentId` el `id` de la receta de la que sale; un `parentId` que no apunta a ninguna receta o que forma un ciclo se ignora y esa receta se muestra como principal.
- Se puede agregar a la pantalla de inicio y abrirse como web app (`manifest.webmanifest`).

## Archivos

`index.html`, `app.js`, `style.css`, `manifest.webmanifest`, `icon.svg`, los íconos PNG (`icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`) y las ilustraciones de `img/`.

## Probar en local

```bash
python3 -m http.server 8000
```

y abrir http://localhost:8000

## Despliegue en AWS Amplify

La app es estática: no necesita compilación. `deploy-amplify.sh` copia solo los archivos de la app a una carpeta temporal y la publica con `aws amplifygen3 deploy --prebuilt`.

```bash
aws login                      # una sola vez (en WSL: aws login --remote)
./deploy-amplify.sh            # entorno preview
./deploy-amplify.sh production # producción
```

Requiere el AWS CLI v2 con `aws amplifygen3` (probado con 2.44.1). Si se agrega un archivo nuevo a la app, hay que sumarlo a la lista del script.

## Cuenta y nube (Amplify Gen 3)

- `amplify.jsonc`: configuración del sitio (`deploy`) y del backend (`backend.auth`: correo y contraseña).
- `migrations/`: la tabla `recetas` de Postgres con reglas por usuario (RLS): el dueño crea, edita y borra; las públicas las lee cualquiera; los visitantes no ven `owner_id`. También limita el tamaño de audio (≈2 MB), imagen y textos.
- `scripts/build.mjs`: arma `dist/` y, con el backend, empaqueta `nube/nube.js` (SDK, inicio de sesión, sincronización y galería pública) con la URL y la llave pública que Amplify entrega al compilar. Sin backend (por ejemplo en GitHub Pages), la app queda solo local.
- Sincronización: gana la versión con `updatedAt` más reciente; una receta borrada en un dispositivo se quita de los demás; los ejemplos no se suben.
- Límites del plan gratuito Basic: 1 GiB de base de datos por entorno; si se agota la cuota de cómputo, el backend se pausa (`aws amplifygen3 backend resume`).
- Pendiente: inicio de sesión con Google (necesita crear credenciales OAuth en Google Cloud y configurarlas como secreto del backend).

```bash
npm ci && npm run build        # arma dist/ (sin backend: sitio solo local)
./deploy-amplify.sh            # preview: migraciones + sitio
./deploy-amplify.sh production # producción (base de datos y usuarios propios)
```

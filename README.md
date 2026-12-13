# De fogón en fogón

Recetario familiar para guardar recetas, su historia y una nota de voz. Prototipo académico en HTML, CSS y JavaScript puro: sin servidor, sin frameworks y sin proceso de compilación.

**Abrir la app:** https://juanloaiza21.github.io/tic-proyecto-final/

## Cómo funciona

- Las recetas se guardan **solo en el navegador** del dispositivo (IndexedDB); no se envían a ningún servidor. Si se borran los datos del sitio, se pierden: conviene descargar una copia.
- Trae 10 recetas de ejemplo ilustrativas (no se atribuyen a ninguna persona) de las seis regiones, con ilustraciones propias en `img/`.
- Cada receta puede llevar una **foto**: se reduce sola (lado mayor de 900 px, JPEG) para ocupar poco espacio. Se rechazan los archivos que no son imágenes.
- Se puede adjuntar un archivo de audio (hasta 2 MB). La app **no graba voz**: se graba con otra aplicación y se adjunta aquí. Los archivos que no son de audio se rechazan.
- **Descargar copia / Importar copia**: exporta e importa un JSON. Al importar, las recetas se combinan por `id`; si una receta existe en ambos lados se conserva la versión con `updatedAt` más reciente (sin ese campo cuenta como la más antigua) y no se borra ninguna.
- Se puede agregar a la pantalla de inicio y abrirse como web app (`manifest.webmanifest`).

## Archivos

`index.html`, `app.js`, `style.css`, `manifest.webmanifest`, `icon.svg`, los íconos PNG (`icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`) y las ilustraciones de `img/`.

## Probar en local

```bash
python3 -m http.server 8000
```

y abrir http://localhost:8000

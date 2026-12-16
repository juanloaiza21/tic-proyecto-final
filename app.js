'use strict';
/* De fogón en fogón · recetario familiar.
   Almacenamiento: IndexedDB (base "fogon"). Antes se usaba localStorage con la clave
   "fogon-recetas-v1"; esos datos se pasan una sola vez y solo se borran tras comprobar
   que quedaron guardados. El formato del JSON exportado no cambia (solo suma "updatedAt" y,
   en las variantes, "parentId": el id de la receta de la que salen). */
(() => {
  const LEGACY_KEY = 'fogon-recetas-v1';
  const DB_NAME = 'fogon', DB_VERSION = 1, STORE = 'recetas', META = 'meta';
  const MAX_AUDIO = 2 * 1024 * 1024, MAX_IMAGE_SRC = 15 * 1024 * 1024, IMAGE_EDGE = 900;
  const EXAMPLES_VERSION = 5; // versión del conjunto de ejemplos (v1 = 2 ejemplos sin imagen, v2 = 10 con imagen, v3 = variantes, v4 = fotos reales, v5 = fotos de todos los ejemplos)
  // Platos con foto real (img/<plato>.jpg, créditos en creditos.html); los demás conservan su ilustración (img/<plato>.svg).
  const FOTOS = ['ajiaco', 'arepa', 'bandeja-paisa', 'arroz-con-coco', 'mote-de-queso', 'ternera-a-la-llanera', 'rondon', 'tamal-tolimense', 'maito-de-pescado', 'encocado-de-pescado'];

  // Recetas de ejemplo ilustrativas (no se atribuyen a ninguna persona real). Las imágenes son ilustraciones propias en img/.
  const ex = (id, name, region, place, ingredients, steps, story) => ({ id, demo: true, name, region, place, author: 'Ejemplo ilustrativo', ingredients, steps, story, image: `img/${id.replace('demo-', '')}.${FOTOS.includes(id.replace('demo-', '')) ? 'jpg' : 'svg'}` });
  const examples = [
    ex('demo-ajiaco', 'Ajiaco para compartir', 'Andina', 'Bogotá', 'Pollo\nPapa criolla, pastusa y sabanera\nMazorca\nGuascas\nSal y agua', 'Cocina el pollo con agua y sal. Agrega la mazorca y las papas. Cuando estén suaves, incorpora las guascas y sirve caliente.', 'Este ejemplo muestra cómo podría guardarse una receta. Cada familia tiene su propia versión; reemplázalo por la de tu casa.'),
    ex('demo-arepa', 'Arepas de maíz', 'Andina', 'Colombia', 'Maíz cocido o harina de maíz\nAgua\nSal', 'Prepara una masa suave, forma las arepas con las manos y cocínalas en un tiesto o sartén hasta dorar por ambos lados.', 'Las formas de preparar arepas cambian entre regiones y familias. Pregunta por la versión que conoces.'),
    ex('demo-bandeja-paisa', 'Bandeja paisa', 'Andina', 'Antioquia', 'Fríjoles cargamanto\nArroz blanco\nCarne molida\nChicharrón\nChorizo\nHuevo frito\nPlátano maduro\nAguacate\nArepa', 'Cocina los fríjoles con un trozo de cerdo y un sofrito de cebolla y tomate hasta que estén suaves. Prepara el arroz y fríe el chicharrón, el chorizo, el plátano maduro y el huevo. Sirve todo junto en un plato grande, con arepa y aguacate.', 'Es un plato abundante que suele compartirse en reuniones. Cada familia decide qué acompañamientos no pueden faltar.'),
    ex('demo-tamal-tolimense', 'Tamal tolimense', 'Andina', 'Tolima', 'Masa de maíz\nArroz\nCerdo y pollo\nHuevo cocido\nZanahoria y arveja\nPapa\nHogao (cebolla y tomate)\nHojas de plátano', 'Prepara la masa con caldo y hogao. Sobre una hoja de plátano pon masa, un poco de cada carne, papa, huevo, zanahoria, arveja y arroz cocido. Cierra, amarra con cabuya y cocina en agua varias horas, hasta que la masa se desprenda de la hoja.', 'Suele prepararse en familia y en ocasiones especiales: unos pican, otros arman y otros cuidan el fuego. Las proporciones y los rellenos cambian de casa en casa.'),
    ex('demo-arroz-con-coco', 'Arroz con coco', 'Caribe', 'Costa Caribe', 'Arroz\nLeche de coco\nAzúcar\nSal\nPasas (opcional)\nAgua', 'Cocina la leche de coco a fuego medio hasta que suelte el aceite y se dore (el titoté). Agrega agua, sal y azúcar, incorpora el arroz lavado y cocina tapado a fuego bajo hasta que quede seco y suelto. Añade las pasas al final.', 'Acompaña muy bien al pescado frito. La cantidad de azúcar y el punto del titoté cambian de una casa a otra; pregunta cómo lo hace quien lo prepara en tu familia.'),
    ex('demo-mote-de-queso', 'Mote de queso', 'Caribe', 'Córdoba y Sucre', 'Ñame\nQueso costeño\nCebolla larga\nAjo\nAjíes dulces\nSal y agua', 'Pela el ñame y cocínalo en agua con cebolla, ajo y ají dulce hasta que esté blando. Macha una parte para espesar el caldo. Agrega el queso costeño en trozos al final y rectifica de sal.', 'Es una sopa espesa propia de la región Caribe. El punto de espesor y el tipo de queso dependen de cada familia.'),
    ex('demo-encocado-de-pescado', 'Encocado de pescado', 'Pacífica', 'Pacífico colombiano', 'Pescado fresco en trozos\nLeche de coco\nCebolla\nTomate\nAjo\nAjíes dulces\nCilantro\nSal', 'Sofríe cebolla, tomate, ajo y ají dulce. Agrega la leche de coco y deja hervir suavemente. Incorpora el pescado y el cilantro y cocina unos minutos, sin revolver mucho, hasta que el pescado esté tierno. Sirve con arroz y patacones.', 'El coco y el pescado son protagonistas de la cocina del Pacífico. Cada cocinera tiene su propio punto de sazón; este es solo un ejemplo para empezar.'),
    ex('demo-ternera-a-la-llanera', 'Ternera a la llanera', 'Orinoquía', 'Llanos Orientales', 'Ternera o carne de res en trozo grande\nSal\nLeña o carbón\nYuca\nPlátano', 'Sala la carne con tiempo. Ensártala en una estaca y ponla junto a las brasas, no sobre la llama, girándola de vez en cuando durante varias horas hasta que esté dorada y blanda. Corta y sirve con yuca y plátano.', 'Asar a fuego de leña también es una forma de reunirse. El tiempo y la distancia al fuego se aprenden con la práctica, por eso conviene cocinarla junto a quien sabe hacerlo.'),
    ex('demo-maito-de-pescado', 'Maito de pescado', 'Amazonía', 'Amazonas', 'Pescado limpio\nHojas de bijao\nCebolla larga\nAjo\nCilantro\nAjí\nLimón\nSal', 'Sazona el pescado con ajo, cebolla, cilantro, ají, limón y sal. Envuélvelo en hojas de bijao y amarra el paquete. Ásalo sobre brasas, dándole vuelta, hasta que el pescado esté cocido y las hojas, tostadas. Sirve con yuca.', 'Cocinar envuelto en hojas conserva los jugos y el aroma. Los pescados y las hierbas varían según el río y la familia.'),
    ex('demo-rondon', 'Rondón', 'Insular', 'San Andrés', 'Pescado y caracol\nLeche de coco\nYuca, ñame y plátano verde\nHarina para los dumplings\nCebolla, ajo y tomillo\nAjíes\nSal', 'Hierve la leche de coco con cebolla, ajo, tomillo y ají. Agrega la yuca, el ñame y el plátano en trozos. Cuando estén casi blandos, suma el pescado, el caracol y los dumplings. Cocina hasta que todo esté tierno y el caldo espese un poco.', 'Es una sopa de la cocina isleña. Cada familia tiene sus proporciones y, a veces, su propio nombre para los acompañamientos.')
  ];
  const OLD_DEMO_IDS = ['demo-ajiaco', 'demo-arepa']; // ids de los 2 ejemplos de la versión anterior

  // Variantes de ejemplo (v3). Van en orden: cada padre aparece antes que sus variantes.
  const vx = (id, parentId, name, region, place, ingredients, steps, story) => ({ id, parentId, demo: true, name, region, place, author: 'Ejemplo ilustrativo', ingredients, steps, story });
  const variantExamples = [
    vx('demo-ajiaco-con-crema', 'demo-ajiaco', 'Ajiaco con crema y alcaparras', 'Andina', 'Bogotá', 'Pollo\nPapa criolla, pastusa y sabanera\nMazorca\nGuascas\nSal y agua\nCrema de leche\nAlcaparras\nAguacate', 'Prepara el ajiaco como en la receta original. Sirve la crema de leche, las alcaparras y el aguacate aparte, para que cada quien los agregue a su plato.', 'Ejemplo de variante: parte de la receta original y solo cambia cómo se sirve.'),
    vx('demo-arepa-de-huevo', 'demo-arepa', 'Arepa de huevo', 'Caribe', 'Costa Caribe', 'Harina de maíz amarillo\nAgua\nSal\nHuevos\nAceite para freír', 'Forma arepas delgadas y fríelas hasta que se inflen. Ábrelas por un lado, mete un huevo crudo, cierra la abertura con un poco de masa y vuelve a freírlas hasta que el huevo se cocine.', 'Ejemplo de variante: la masa de la arepa se fríe y se rellena con huevo.'),
    vx('demo-arepa-de-huevo-con-carne', 'demo-arepa-de-huevo', 'Arepa de huevo con carne', 'Caribe', 'Costa Caribe', 'Harina de maíz amarillo\nAgua\nSal\nHuevos\nCarne molida guisada\nAceite para freír', 'Prepara la arepa de huevo y, junto con el huevo, agrega una cucharada de carne molida guisada antes de cerrarla y freírla otra vez.', 'Ejemplo de variante de una variante: el árbol puede tener varios niveles.'),
    vx('demo-arepa-boyacense', 'demo-arepa', 'Arepa boyacense', 'Andina', 'Boyacá', 'Harina de maíz\nHarina de trigo\nCuajada\nMantequilla\nAzúcar\nSal', 'Mezcla las harinas con la mantequilla, el azúcar y la sal hasta tener una masa suave. Rellena cada arepa con cuajada, ciérrala y ásala a fuego lento por ambos lados.', 'Ejemplo de variante: una arepa dulce y rellena.')
  ];

  const $ = s => document.querySelector(s);
  const form = $('#recipeForm'), submitBtn = form.querySelector('[type="submit"]');
  const audioInput = $('#audioFile'), audioCurrent = $('#audioCurrent');
  const imageInput = $('#imageFile'), imageCurrent = $('#imageCurrent');
  const esc = s => String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  let db = null, recipes = [], editing = null, variantOf = '', retainedAudio = '', retainedImage = '', saving = false;
  // Puente para la cuenta y la nube (nube.js, solo en el sitio con backend): avisa cuando el usuario guarda o borra recetas.
  const listeners = { put: [], remove: [] };
  const emit = (type, payload) => { for (const fn of listeners[type]) { try { fn(payload); } catch (err) { console.warn(err); } } };
  let readyResolve; const ready = new Promise(res => { readyResolve = res; });

  /* ---------- Utilidades ---------- */
  const isAudioDataUrl = s => typeof s === 'string' && /^data:audio\//i.test(s);
  // Imagen válida: foto reducida (data URL raster) o una ilustración propia de la carpeta img/. Nunca una URL externa.
  const isImageValue = s => typeof s === 'string' && (/^data:image\/(jpeg|png|webp|gif|avif);base64,/i.test(s) || /^img\/[a-z0-9-]+\.(svg|jpe?g|png|webp)$/i.test(s));
  class UserError extends Error {}
  function imageProblem(file) {
    if (!/^image\//i.test(file.type)) return `«${file.name}» no es una imagen (tipo: ${file.type || 'desconocido'}). Adjunta una foto en formato JPG, PNG o WEBP.`;
    if (file.size > MAX_IMAGE_SRC) return 'La imagen pesa más de 15 MB. Elige una más liviana.';
    return '';
  }
  // Reduce la foto (lado mayor ≤ 900 px) y la guarda como JPEG: ocupa ~100 KB en lugar de varios MB.
  async function fileToJpeg(file) {
    let src, w, h, close = () => {};
    try {
      if (window.createImageBitmap) {
        try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); } // respeta la orientación EXIF del celular
        catch { src = await createImageBitmap(file); } // navegadores que no reconocen la opción
        w = src.width; h = src.height; close = () => src.close && src.close();
      }
      else {
        const url = URL.createObjectURL(file);
        try { src = new Image(); src.src = url; await src.decode(); w = src.naturalWidth; h = src.naturalHeight; } finally { URL.revokeObjectURL(url); }
      }
      if (!w || !h) throw new Error('imagen vacía');
      const k = Math.min(1, IMAGE_EDGE / Math.max(w, h)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
      const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); // fondo blanco para PNG con transparencia
      g.drawImage(src, 0, 0, c.width, c.height);
      const out = c.toDataURL('image/jpeg', 0.82);
      if (!isImageValue(out)) throw new Error('no se pudo codificar');
      return out;
    } catch (err) {
      throw new UserError(`No se pudo leer «${file.name}». Prueba con otra foto en formato JPG o PNG.`);
    } finally { close(); }
  }
  const stamp = r => (r && Number.isFinite(r.updatedAt) ? r.updatedAt : 0); // sin updatedAt = la más antigua
  const createdAt = r => { const m = /^r-(\d+)-/.exec(r.id); return m ? Number(m[1]) : 0; };
  const sortRecipes = list => [...list].sort((a, b) => createdAt(b) - createdAt(a) || String(a.name).localeCompare(String(b.name), 'es'));

  /* ---------- Árbol de variantes ----------
     Cada variante guarda "parentId". Un parentId que apunta a una receta que no existe, a sí misma
     o que forma un ciclo (posible con copias importadas) se ignora: esa receta pasa a ser principal. */
  function buildForest(list) {
    const byId = new Map(list.map(r => [r.id, r])), parent = new Map();
    for (const r of list) if (typeof r.parentId === 'string' && r.parentId !== r.id && byId.has(r.parentId)) parent.set(r.id, r.parentId);
    for (const r of list) { // rompe ciclos: dentro del ciclo, la receta con el id menor queda como principal
      const path = [], seen = new Set();
      let cur = r.id;
      while (cur !== undefined && !seen.has(cur)) { seen.add(cur); path.push(cur); cur = parent.get(cur); }
      if (cur !== undefined) parent.delete(path.slice(path.indexOf(cur)).reduce((a, b) => (b < a ? b : a)));
    }
    const children = new Map(), roots = [];
    for (const r of list) {
      const p = parent.get(r.id);
      if (p === undefined) roots.push(r);
      else { if (!children.has(p)) children.set(p, []); children.get(p).push(r); }
    }
    for (const kids of children.values()) kids.sort((a, b) => createdAt(a) - createdAt(b) || String(a.name).localeCompare(String(b.name), 'es'));
    const rootOf = id => { while (parent.has(id)) id = parent.get(id); return byId.get(id); };
    const descendants = id => { const out = [], stack = [...(children.get(id) || [])].reverse(); while (stack.length) { const r = stack.pop(); out.push(r); stack.push(...[...(children.get(r.id) || [])].reverse()); } return out; };
    return { byId, parent, children, roots, rootOf, descendants };
  }
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const readAsDataUrl = file => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
  function audioProblem(file) {
    if (!/^audio\//i.test(file.type)) return `«${file.name}» no es un archivo de audio (tipo: ${file.type || 'desconocido'}). Adjunta un audio en formato MP3, M4A, WAV u OGG.`;
    if (file.size > MAX_AUDIO) return 'El audio supera los 2 MB. Selecciona uno más corto.';
    return '';
  }
  function setStatus(text, isError) {
    const el = $('#status');
    el.textContent = text;
    el.classList.toggle('error', !!isError);
  }
  function showNotice(text) { const el = $('#notice'); el.textContent = text; el.hidden = !text; }
  function storageMessage(err) {
    if (err && err.name === 'QuotaExceededError') return 'No hay espacio suficiente en este navegador. Prueba con un audio más corto o descarga una copia de tus recetas.';
    if (!db) return 'Este navegador no permite guardar recetas ahora (por ejemplo, en navegación privada). Descarga una copia para no perder lo que escribas.';
    return 'No se pudo guardar. Inténtalo de nuevo; si sigue fallando, descarga una copia de tus recetas.';
  }

  /* ---------- IndexedDB ---------- */
  const reqP = r => new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
  const txDone = tx => new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error || new DOMException('Transacción cancelada', 'AbortError'));
  });
  const openDb = () => new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('IndexedDB no disponible'));
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE, { keyPath: 'id' });
      if (!d.objectStoreNames.contains(META)) d.createObjectStore(META);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  const loadAll = () => reqP(db.transaction(STORE).objectStore(STORE).getAll());
  const getMeta = key => reqP(db.transaction(META).objectStore(META).get(key));
  async function putMeta(key, value) {
    const tx = db.transaction(META, 'readwrite', { durability: 'strict' });
    tx.objectStore(META).put(value, key);
    await txDone(tx);
  }
  // Escribe y borra en una sola transacción: o queda todo o no queda nada.
  async function persist(toPut = [], toDelete = []) {
    if (!db) throw new Error('Sin almacenamiento');
    const tx = db.transaction(STORE, 'readwrite', { durability: 'strict' });
    try {
      const st = tx.objectStore(STORE);
      toPut.forEach(r => st.put(r));
      toDelete.forEach(id => st.delete(id));
    } catch (err) { try { tx.abort(); } catch {} throw err; }
    await txDone(tx);
  }

  /* ---------- Migración desde localStorage (una sola vez) ---------- */
  async function migrateLegacy() {
    if (await getMeta('legacyMigrated')) return {};
    let raw = null;
    try { raw = localStorage.getItem(LEGACY_KEY); } catch {}
    let legacy = [], skipped = 0;
    if (raw !== null) {
      let parsed = null;
      try { parsed = JSON.parse(raw); } catch {}
      if (!Array.isArray(parsed)) return { notice: 'No pudimos leer las recetas guardadas con la versión anterior. Siguen intactas en este navegador; no se borró nada.' };
      legacy = parsed.filter(r => r && typeof r === 'object' && typeof r.id === 'string');
      skipped = parsed.length - legacy.length;
    }
    try {
      const empty = (await reqP(db.transaction(STORE).objectStore(STORE).count())) === 0;
      const toAdd = raw !== null ? legacy : (empty ? examples : []);
      const tx = db.transaction(STORE, 'readwrite', { durability: 'strict' });
      const st = tx.objectStore(STORE), added = new Set();
      for (const r of toAdd) { // "add": nunca pisa una receta que ya exista en IndexedDB
        const rq = st.add(r);
        rq.onsuccess = () => added.add(r.id);
        rq.onerror = e => { e.preventDefault(); e.stopPropagation(); };
      }
      await txDone(tx);
      if (raw !== null) { // comprobar lo guardado ANTES de borrar nada
        const stored = new Map((await loadAll()).map(r => [r.id, r]));
        const ok = legacy.every(r => stored.has(r.id) && (!added.has(r.id) || JSON.stringify(stored.get(r.id)) === JSON.stringify(r)));
        if (!ok) throw new Error('La verificación de la migración falló');
      }
      await putMeta('legacyMigrated', true);
      if (raw !== null && !skipped) { try { localStorage.removeItem(LEGACY_KEY); } catch {} } // ya está a salvo en IndexedDB
      return {};
    } catch (err) {
      console.warn('Migración pendiente; las recetas anteriores siguen en localStorage.', err);
      return { notice: 'No pudimos pasar tus recetas anteriores al nuevo almacenamiento. Siguen guardadas en este navegador; lo intentaremos de nuevo la próxima vez.', fallback: legacy };
    }
  }

  /* ---------- Ejemplos: se agregan las recetas nuevas e imágenes una sola vez ---------- */
  async function upgradeExamples() {
    const ver = Number(await getMeta('examplesVersion')) || 0;
    if (ver >= EXAMPLES_VERSION) return;
    const tx = db.transaction(STORE, 'readwrite', { durability: 'strict' }), st = tx.objectStore(STORE);
    const rq = st.getAll();
    rq.onsuccess = () => {
      try {
        const have = new Map(rq.result.map(r => [r.id, r]));
        if (ver < 2) for (const exm of examples) {
          const cur = have.get(exm.id);
          if (!cur) { if (!OLD_DEMO_IDS.includes(exm.id)) { st.add(exm); have.set(exm.id, exm); } } // los 2 ejemplos viejos que se borraron no vuelven
          else if (cur.demo === true && !cur.image) st.put({ ...cur, image: exm.image }); // solo si nadie los editó
        }
        // Las variantes de ejemplo se agregan una sola vez y solo si su receta de origen sigue existiendo.
        // v4: los ejemplos que nadie editó pasan de la ilustración a la foto real.
        if (ver < 5) for (const exm of examples) { const cur = have.get(exm.id); if (cur && cur.demo === true && /^img\/[a-z0-9-]+\.svg$/.test(cur.image || '') && cur.image !== exm.image) st.put({ ...cur, image: exm.image }); }
        if (ver < 3) for (const v of variantExamples) if (!have.has(v.id) && have.has(v.parentId)) { st.add(v); have.set(v.id, v); }
      } catch (err) { try { tx.abort(); } catch {} } // todo o nada: sin la marca, se reintenta la próxima vez
    };
    await txDone(tx);
    await putMeta('examplesVersion', EXAMPLES_VERSION);
  }

  /* ---------- Interfaz ---------- */
  const cardArt = r => isImageValue(r.image)
    ? `<div class="card-art has-img"><img src="${esc(r.image)}" alt="${esc((/^img\//.test(r.image) ? 'Ilustración de ' : 'Foto de ') + r.name)}" loading="lazy"></div>`
    : '<div class="card-art" aria-hidden="true"><svg class="ast"><use href="#ast"/></svg></div>';
  // Las tarjetas muestran solo las recetas principales; una receta aparece si ella o alguna de sus variantes coincide.
  function render() {
    const q = $('#search').value.trim().toLocaleLowerCase('es'), region = $('#region').value;
    const matches = r => (!region || r.region === region) && [r.name, r.place, r.ingredients, r.author].join(' ').toLocaleLowerCase('es').includes(q);
    const forest = buildForest(recipes), html = [];
    for (const r of forest.roots) {
      const desc = forest.descendants(r.id), hits = (q || region) ? desc.filter(matches) : [];
      if (!matches(r) && !hits.length) continue;
      const names = hits.slice(0, 3).map(v => `«${esc(v.name)}»`).join(', ') + (hits.length > 3 ? ` y ${hits.length - 3} más` : '');
      const variants = desc.length ? `<div class="cardvariants">${plural(desc.length, 'variante', 'variantes')}${hits.length ? `<span>Coincide: ${names}</span>` : ''}</div>` : '';
      html.push(`<article class="card">${cardArt(r)}<div class="cardbody"><span class="tag">${esc(r.region || 'Sin región')} ${r.demo ? ' · Ejemplo' : ''}</span><h3>${esc(r.name)}</h3><p>${esc(r.place || 'Una historia para recordar')}<br>${esc(r.author || '')}</p>${variants}<button class="cardbutton" data-id="${esc(r.id)}">Ver receta${desc.length ? ' y variantes' : ''}</button></div></article>`);
    }
    $('#cards').innerHTML = html.join('');
    $('#empty').hidden = !!html.length;
  }
  function syncCurrentAudio() {
    const player = audioCurrent.querySelector('audio');
    audioCurrent.hidden = !retainedAudio;
    if (retainedAudio) player.src = retainedAudio;
    else { player.removeAttribute('src'); player.load(); }
  }
  function syncCurrentImage() {
    const img = imageCurrent.querySelector('img');
    imageCurrent.hidden = !retainedImage;
    if (retainedImage) img.src = retainedImage; else img.removeAttribute('src');
  }
  function setSaving(on) {
    saving = on;
    submitBtn.disabled = on;
    submitBtn.textContent = on ? 'Guardando…' : 'Guardar receta';
  }
  function reset() {
    form.reset(); editing = null; variantOf = ''; retainedAudio = ''; retainedImage = ''; syncCurrentAudio(); syncCurrentImage();
    $('#formTitle').textContent = 'Una nueva receta';
    $('#cancel').hidden = true;
    setStatus('');
  }
  function treeHtml(forest, id, current) {
    const r = forest.byId.get(id), kids = forest.children.get(id) || [];
    return `<li><button type="button" class="treenode" data-open="${esc(id)}"${id === current ? ' aria-current="true"' : ''}>${esc(r.name)}</button>${r.region ? `<span class="treemeta">${esc(r.region)}</span>` : ''}${kids.length ? `<ul>${kids.map(k => treeHtml(forest, k.id, current)).join('')}</ul>` : ''}</li>`;
  }
  function show(id) {
    const r = recipes.find(x => x.id === id);
    if (!r) return;
    const forest = buildForest(recipes), root = forest.rootOf(id), parentId = forest.parent.get(id);
    const kids = forest.children.get(id) || [];
    const parentLine = parentId ? `<p class="variantof">Variante de <button type="button" class="treenode" data-open="${esc(parentId)}">${esc(forest.byId.get(parentId).name)}</button></p>` : '';
    const tree = forest.descendants(root.id).length ? `<div class="treebox"><h3>Árbol de variantes</h3><ul class="tree">${treeHtml(forest, root.id, id)}</ul></div>` : '';
    const pic = isImageValue(r.image) ? `<img class="detail-img" src="${esc(r.image)}" alt="${esc((/^img\//.test(r.image) ? 'Ilustración de ' : 'Foto de ') + r.name)}">` : '';
    $('#detailContent').innerHTML = `${pic}<span class="tag">${esc(r.region || 'Receta familiar')}${parentId ? ' · Variante' : ''}${r.demo ? ' · Ejemplo ilustrativo' : ''}</span><h2>${esc(r.name)}</h2>${parentLine}<p>${esc(r.place)} ${r.author && !r.demo ? '· Compartida por ' + esc(r.author) : ''}</p>${tree}<h3>Ingredientes</h3><p class="detailtext">${esc(r.ingredients)}</p><h3>Preparación</h3><p class="detailtext">${esc(r.steps)}</p>${r.story ? `<h3>Su historia y sus secretos</h3><p class="detailtext">${esc(r.story)}</p>` : ''}${r.audio ? `<h3>Nota de voz</h3><audio controls src="${esc(r.audio)}"></audio>` : ''}<div class="buttons"><button class="button" id="edit">Editar</button><button class="outline" id="variant">Crear variante</button><button class="outline" id="delete">Eliminar</button><button class="outline" id="close">Cerrar</button></div>`;
    const dlg = $('#detail');
    if (!dlg.open) dlg.showModal(); else dlg.scrollTop = 0; // al saltar de una variante a otra el diálogo ya está abierto
    $('#close').onclick = () => $('#detail').close();
    $('#delete').onclick = async () => {
      // Las variantes directas no se borran: pasan a depender de la receta de la que salía esta, o quedan como principales.
      const newParent = parentId ? forest.byId.get(parentId) : null;
      const msg = kids.length
        ? `¿Eliminar esta receta?\n\nSus variantes no se borran: ${plural(kids.length, 'variante directa', 'variantes directas')} ${kids.length === 1 ? 'pasará' : 'pasarán'} a ${newParent ? `ser ${kids.length === 1 ? 'variante' : 'variantes'} de «${newParent.name}»` : `ser ${kids.length === 1 ? 'receta principal' : 'recetas principales'}`}.`
        : '¿Eliminar esta receta?';
      if (!confirm(msg)) return;
      try {
        const now = Date.now();
        const moved = kids.map(k => { const c = { ...k, updatedAt: now }; if (newParent) c.parentId = newParent.id; else delete c.parentId; return c; });
        await persist(moved, [id]);
        const movedIds = new Set(moved.map(c => c.id));
        recipes = sortRecipes([...moved, ...recipes.filter(x => x.id !== id && !movedIds.has(x.id))]);
        render(); emit('remove', [id]); if (moved.length) emit('put', moved);
        $('#detail').close();
      } catch (err) { alert(storageMessage(err)); }
    };
    $('#edit').onclick = () => {
      editing = id; variantOf = typeof r.parentId === 'string' ? r.parentId : ''; retainedAudio = r.audio || ''; retainedImage = isImageValue(r.image) ? r.image : '';
      for (const n of ['name', 'region', 'place', 'author', 'ingredients', 'steps', 'story']) form.elements[n].value = r[n] || '';
      audioInput.value = ''; imageInput.value = ''; form.elements.isPublic.checked = !!r.isPublic;
      syncCurrentAudio(); syncCurrentImage(); setStatus('');
      $('#formTitle').textContent = 'Editar receta';
      $('#cancel').hidden = false;
      $('#detail').close();
      location.hash = 'guardar';
      form.elements.name.focus();
    };
    // Nueva variante: parte de la receta actual (sin nombre, autor, historia ni adjuntos) y queda colgando de ella.
    $('#variant').onclick = () => {
      reset();
      variantOf = id;
      for (const n of ['region', 'place', 'ingredients', 'steps']) form.elements[n].value = r[n] || '';
      $('#formTitle').textContent = `Nueva variante de «${r.name}»`;
      $('#cancel').hidden = false;
      setStatus('Partimos de la receta original: dale un nombre y cambia lo que hace distinta a esta variante.');
      $('#detail').close();
      location.hash = 'guardar';
      form.elements.name.focus();
    };
  }

  $('#cards').onclick = e => { const b = e.target.closest('[data-id]'); if (b) show(b.dataset.id); };
  $('#detailContent').onclick = e => { const b = e.target.closest('[data-open]'); if (b) show(b.dataset.open); };
  $('#search').oninput = render;
  $('#region').onchange = render;
  $('#cancel').onclick = reset;
  for (const id of ['#newTop', '#newSection']) $(id).onclick = () => { reset(); location.hash = 'guardar'; form.elements.name.focus(); };

  audioInput.onchange = () => { const f = audioInput.files[0], p = f ? audioProblem(f) : ''; setStatus(p, !!p); };
  $('#removeAudio').onclick = () => {
    retainedAudio = ''; audioInput.value = ''; syncCurrentAudio();
    setStatus('El audio se quitará cuando guardes la receta.');
  };
  imageInput.onchange = () => { const f = imageInput.files[0], p = f ? imageProblem(f) : ''; setStatus(p, !!p); };
  $('#removeImage').onclick = () => {
    retainedImage = ''; imageInput.value = ''; syncCurrentImage();
    setStatus('La imagen se quitará cuando guardes la receta.');
  };

  form.onsubmit = async e => {
    e.preventDefault();
    if (saving) return;
    const file = audioInput.files[0], photo = imageInput.files[0];
    const problem = (file ? audioProblem(file) : '') || (photo ? imageProblem(photo) : '');
    if (problem) { setStatus(problem, true); return; } // no se guarda nada con un adjunto inválido
    setSaving(true);
    try {
      let audio = retainedAudio, image = retainedImage;
      if (file) audio = await readAsDataUrl(file);
      if (photo) image = await fileToJpeg(photo);
      const data = Object.fromEntries(new FormData(form).entries());
      const item = { ...data, id: editing || ('r-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7)), audio, image, demo: false, isPublic: !!form.elements.isPublic.checked, updatedAt: Date.now() };
      // Al editar se conserva el parentId tal cual; una variante nueva solo se cuelga si su receta de origen sigue existiendo.
      if (variantOf && (editing || recipes.some(x => x.id === variantOf))) item.parentId = variantOf;
      await persist([item]);
      recipes = sortRecipes([item, ...recipes.filter(r => r.id !== item.id)]);
      reset(); render(); emit('put', [item]);
      setStatus('Receta guardada en este navegador.');
      location.hash = 'recetas';
    } catch (err) {
      if (err instanceof UserError) { setStatus(err.message, true); } // problema con el archivo elegido, no con el almacenamiento
      else {
        console.warn('No se pudo guardar la receta', err);
        setStatus('No se pudo guardar la receta.', true);
        alert(storageMessage(err));
      }
    } finally { setSaving(false); }
  };

  /* ---------- Copia de seguridad ---------- */
  $('#export').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(recipes, null, 2)], { type: 'application/json' }));
    a.download = 'recetas-de-fogon.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  class InvalidCopy extends Error {}
  // Valida la copia: un fallo en la estructura la rechaza; un audio inválido solo se descarta.
  function prepareImport(data) {
    if (!Array.isArray(data) || data.some(r => !r || typeof r.id !== 'string' || typeof r.name !== 'string' || typeof r.ingredients !== 'string' || typeof r.steps !== 'string')) throw new InvalidCopy();
    let droppedAudio = 0, droppedImage = 0;
    const byId = new Map();
    for (const r of data) {
      const item = { ...r };
      for (const k of ['region', 'place', 'author', 'story']) if (k in item && typeof item[k] !== 'string') item[k] = item[k] == null ? '' : String(item[k]);
      if ('audio' in item && !isAudioDataUrl(item.audio)) { if (item.audio) droppedAudio++; item.audio = ''; }
      if ('image' in item && !isImageValue(item.image)) { if (item.image) droppedImage++; item.image = ''; } // nunca URLs externas
      if ('isPublic' in item) item.isPublic = item.isPublic === true;
      if (!Number.isFinite(item.updatedAt)) delete item.updatedAt; // sin fecha válida = la más antigua
      if ('parentId' in item && (typeof item.parentId !== 'string' || !item.parentId)) delete item.parentId; // un parentId inválido se ignora
      const prev = byId.get(item.id);
      if (!prev || stamp(item) > stamp(prev)) byId.set(item.id, item);
    }
    return { items: [...byId.values()], droppedAudio, droppedImage };
  }
  // Combina por id: gana la versión con updatedAt más reciente; si empatan, se queda la de este navegador.
  function planMerge(items) {
    const local = new Map(recipes.map(r => [r.id, r]));
    const plan = { added: [], updated: [], kept: 0 };
    for (const r of items) {
      const cur = local.get(r.id);
      if (!cur) plan.added.push(r);
      else if (stamp(r) > stamp(cur)) plan.updated.push(r);
      else plan.kept++;
    }
    return plan;
  }
  $('#import').onchange = async e => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      let prepared;
      try { prepared = prepareImport(JSON.parse(await file.text())); }
      catch { throw new InvalidCopy(); }
      const plan = planMerge(prepared.items);
      const msg = 'Se combinará la copia con las recetas de este navegador; no se borrará ninguna.\n\n'
        + `• Recetas nuevas: ${plan.added.length}\n`
        + `• Reemplazadas por una versión más reciente: ${plan.updated.length}\n`
        + `• Se conserva la de este navegador (igual o más reciente): ${plan.kept}\n`
        + (prepared.droppedAudio ? `• Audios descartados por no ser de audio: ${prepared.droppedAudio}\n` : '')
        + (prepared.droppedImage ? `• Imágenes descartadas por no ser válidas: ${prepared.droppedImage}\n` : '')
        + '\n¿Continuar?';
      if (!confirm(msg)) return;
      const changes = [...plan.added, ...plan.updated];
      await persist(changes);
      const ids = new Set(changes.map(r => r.id));
      recipes = sortRecipes([...changes, ...recipes.filter(r => !ids.has(r.id))]);
      render(); emit('put', changes.filter(r => !r.demo));
      $('#backupStatus').textContent = `Copia combinada. Nuevas: ${plan.added.length} · actualizadas: ${plan.updated.length} · sin cambios: ${plan.kept}.` + (prepared.droppedAudio ? ` Audios descartados por no ser de audio: ${prepared.droppedAudio}.` : '') + (prepared.droppedImage ? ` Imágenes descartadas por no ser válidas: ${prepared.droppedImage}.` : '');
    } catch (err) {
      alert(err instanceof InvalidCopy ? 'No se pudo abrir la copia. Selecciona un archivo de recetas válido.' : storageMessage(err));
    } finally { e.target.value = ''; }
  };

  /* ---------- Arranque ---------- */
  (async function init() {
    let notice = '', fallback = [];
    try {
      db = await openDb();
      ({ notice = '', fallback = [] } = await migrateLegacy());
      try { await upgradeExamples(); } catch (err) { console.warn('No se pudieron actualizar los ejemplos', err); }
      const stored = await loadAll(), have = new Set(stored.map(r => r.id));
      recipes = sortRecipes([...stored, ...fallback.filter(r => !have.has(r.id))]);
    } catch (err) {
      console.warn('IndexedDB no está disponible', err);
      db = null;
      recipes = sortRecipes([...examples, ...variantExamples]);
      notice = 'Este navegador no permite guardar recetas ahora (por ejemplo, en navegación privada). Puedes explorar la app, pero lo que escribas no se conservará.';
    }
    showNotice(notice);
    render();
    readyResolve();
  })();

  window.FogonApp = {
    ready, notice: showNotice, esc, isImageValue, isAudioDataUrl,
    on: (type, fn) => listeners[type].push(fn),
    list: () => recipes.map(r => ({ ...r })),
    // Mezcla recetas que vienen de la nube: gana la versión con updatedAt más reciente. Devuelve cuántas cambió.
    // Quita recetas que se borraron en otro dispositivo (sus variantes quedan como principales). Devuelve cuántas quitó.
    async remove(ids) {
      const del = new Set(ids), hay = recipes.filter(r => del.has(r.id)).map(r => r.id);
      if (!hay.length) return 0;
      await persist([], hay);
      recipes = recipes.filter(r => !del.has(r.id));
      render();
      return hay.length;
    },
    async apply(list) {
      const { items } = prepareImport(list), cur = new Map(recipes.map(r => [r.id, r]));
      const changes = items.filter(r => !cur.has(r.id) || stamp(r) > stamp(cur.get(r.id)));
      if (!changes.length) return 0;
      await persist(changes);
      const ids = new Set(changes.map(r => r.id));
      recipes = sortRecipes([...changes, ...recipes.filter(r => !ids.has(r.id))]);
      render();
      return changes.length;
    },
  };
})();

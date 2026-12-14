'use strict';
/* De fogón en fogón · recetario familiar.
   Almacenamiento: IndexedDB (base "fogon"). Antes se usaba localStorage con la clave
   "fogon-recetas-v1"; esos datos se pasan una sola vez y solo se borran tras comprobar
   que quedaron guardados. El formato del JSON exportado no cambia (solo suma "updatedAt"). */
(() => {
  const LEGACY_KEY = 'fogon-recetas-v1';
  const DB_NAME = 'fogon', DB_VERSION = 1, STORE = 'recetas', META = 'meta';
  const MAX_AUDIO = 2 * 1024 * 1024, MAX_IMAGE_SRC = 15 * 1024 * 1024, IMAGE_EDGE = 900;
  const EXAMPLES_VERSION = 2; // versión del conjunto de ejemplos (v1 = 2 ejemplos sin imagen)

  // Recetas de ejemplo ilustrativas (no se atribuyen a ninguna persona real). Las imágenes son ilustraciones propias en img/.
  const ex = (id, name, region, place, ingredients, steps, story) => ({ id, demo: true, name, region, place, author: 'Ejemplo ilustrativo', ingredients, steps, story, image: `img/${id.replace('demo-', '')}.svg` });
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

  const $ = s => document.querySelector(s);
  const form = $('#recipeForm'), submitBtn = form.querySelector('[type="submit"]');
  const audioInput = $('#audioFile'), audioCurrent = $('#audioCurrent');
  const imageInput = $('#imageFile'), imageCurrent = $('#imageCurrent');
  const esc = s => String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  let db = null, recipes = [], editing = null, retainedAudio = '', retainedImage = '', saving = false;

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
    if ((await getMeta('examplesVersion')) >= EXAMPLES_VERSION) return;
    const tx = db.transaction(STORE, 'readwrite', { durability: 'strict' }), st = tx.objectStore(STORE);
    for (const exm of examples) {
      const rq = st.get(exm.id);
      rq.onsuccess = () => {
        try {
          const cur = rq.result;
          if (!cur) { if (!OLD_DEMO_IDS.includes(exm.id)) st.add(exm); } // los 2 ejemplos viejos que se borraron no vuelven
          else if (cur.demo === true && !cur.image) st.put({ ...cur, image: exm.image }); // solo si nadie los editó
        } catch (err) { try { tx.abort(); } catch {} } // todo o nada: sin la marca, se reintenta la próxima vez
      };
    }
    await txDone(tx);
    await putMeta('examplesVersion', EXAMPLES_VERSION);
  }

  /* ---------- Interfaz ---------- */
  const cardArt = r => isImageValue(r.image)
    ? `<div class="card-art has-img"><img src="${esc(r.image)}" alt="${esc((/^img\//.test(r.image) ? 'Ilustración de ' : 'Foto de ') + r.name)}" loading="lazy"></div>`
    : '<div class="card-art" aria-hidden="true"><svg class="ast"><use href="#ast"/></svg></div>';
  function render() {
    const q = $('#search').value.trim().toLocaleLowerCase('es'), region = $('#region').value;
    const list = recipes.filter(r => (!region || r.region === region) && [r.name, r.place, r.ingredients, r.author].join(' ').toLocaleLowerCase('es').includes(q));
    $('#cards').innerHTML = list.map(r => `<article class="card">${cardArt(r)}<div class="cardbody"><span class="tag">${esc(r.region || 'Sin región')} ${r.demo ? ' · Ejemplo' : ''}</span><h3>${esc(r.name)}</h3><p>${esc(r.place || 'Una historia para recordar')}<br>${esc(r.author || '')}</p><button class="cardbutton" data-id="${esc(r.id)}">Ver receta</button></div></article>`).join('');
    $('#empty').hidden = !!list.length;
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
    form.reset(); editing = null; retainedAudio = ''; retainedImage = ''; syncCurrentAudio(); syncCurrentImage();
    $('#formTitle').textContent = 'Una nueva receta';
    $('#cancel').hidden = true;
    setStatus('');
  }
  function show(id) {
    const r = recipes.find(x => x.id === id);
    if (!r) return;
    const pic = isImageValue(r.image) ? `<img class="detail-img" src="${esc(r.image)}" alt="${esc((/^img\//.test(r.image) ? 'Ilustración de ' : 'Foto de ') + r.name)}">` : '';
    $('#detailContent').innerHTML = `${pic}<span class="tag">${esc(r.region || 'Receta familiar')}${r.demo ? ' · Ejemplo ilustrativo' : ''}</span><h2>${esc(r.name)}</h2><p>${esc(r.place)} ${r.author && !r.demo ? '· Compartida por ' + esc(r.author) : ''}</p><h3>Ingredientes</h3><p class="detailtext">${esc(r.ingredients)}</p><h3>Preparación</h3><p class="detailtext">${esc(r.steps)}</p>${r.story ? `<h3>Su historia y sus secretos</h3><p class="detailtext">${esc(r.story)}</p>` : ''}${r.audio ? `<h3>Nota de voz</h3><audio controls src="${esc(r.audio)}"></audio>` : ''}<div class="buttons"><button class="button" id="edit">Editar</button><button class="outline" id="delete">Eliminar</button><button class="outline" id="close">Cerrar</button></div>`;
    $('#detail').showModal();
    $('#close').onclick = () => $('#detail').close();
    $('#delete').onclick = async () => {
      if (!confirm('¿Eliminar esta receta?')) return;
      try {
        await persist([], [id]);
        recipes = recipes.filter(x => x.id !== id);
        render();
        $('#detail').close();
      } catch (err) { alert(storageMessage(err)); }
    };
    $('#edit').onclick = () => {
      editing = id; retainedAudio = r.audio || ''; retainedImage = isImageValue(r.image) ? r.image : '';
      for (const n of ['name', 'region', 'place', 'author', 'ingredients', 'steps', 'story']) form.elements[n].value = r[n] || '';
      audioInput.value = ''; imageInput.value = '';
      syncCurrentAudio(); syncCurrentImage(); setStatus('');
      $('#formTitle').textContent = 'Editar receta';
      $('#cancel').hidden = false;
      $('#detail').close();
      location.hash = 'guardar';
      form.elements.name.focus();
    };
  }

  $('#cards').onclick = e => { const b = e.target.closest('[data-id]'); if (b) show(b.dataset.id); };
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
      const item = { ...data, id: editing || ('r-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7)), audio, image, demo: false, updatedAt: Date.now() };
      await persist([item]);
      recipes = sortRecipes([item, ...recipes.filter(r => r.id !== item.id)]);
      reset(); render();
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
      if (!Number.isFinite(item.updatedAt)) delete item.updatedAt; // sin fecha válida = la más antigua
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
      render();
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
      recipes = sortRecipes(examples);
      notice = 'Este navegador no permite guardar recetas ahora (por ejemplo, en navegación privada). Puedes explorar la app, pero lo que escribas no se conservará.';
    }
    showNotice(notice);
    render();
  })();
})();

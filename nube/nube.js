// Cuenta y nube de "De fogón en fogón". Se empaqueta con esbuild (scripts/build.mjs) y solo se carga en el sitio con backend.
// La app sigue siendo local primero (IndexedDB): la nube es una copia ligada a la cuenta y una galería de recetas públicas.
import { createClient } from '@aws-amplifygen3/backend-client-js';

const backend = createClient(__BACKEND_URL__, __BACKEND_KEY__); // inyectadas al compilar
const GOOGLE = __GOOGLE__;
const App = window.FogonApp;
const $ = s => document.querySelector(s);
const COLS = 'id,local_id,parent_id,name,region,place,author,ingredients,steps,story,audio,image,is_public,app_updated_at';

/* ---------- Mensajes ---------- */
const MENSAJES = {
  INVALID_EMAIL_OR_PASSWORD: 'El correo o la contraseña no son correctos.',
  USER_ALREADY_EXISTS: 'Ya existe una cuenta con ese correo. Prueba a entrar.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'Ya existe una cuenta con ese correo. Prueba a entrar.',
  INVALID_EMAIL: 'Escribe un correo válido.',
  PASSWORD_TOO_SHORT: 'La contraseña es muy corta (mínimo 8 caracteres).',
  PASSWORD_TOO_LONG: 'La contraseña es muy larga.',
};
const mensajeAuth = err => MENSAJES[err && err.code] || 'No se pudo completar. Revisa tus datos e inténtalo de nuevo.';

/* ---------- Conversión receta de la app <-> fila de la nube ---------- */
const aFila = (r, uid) => ({
  owner_id: uid, local_id: r.id, parent_id: r.parentId || null, name: r.name, region: r.region || '', place: r.place || '', author: r.author || '',
  ingredients: r.ingredients, steps: r.steps, story: r.story || '', audio: r.audio || '', image: r.image || '', is_public: !!r.isPublic, app_updated_at: r.updatedAt || 0,
});
const deFila = w => ({
  id: w.local_id, ...(w.parent_id ? { parentId: w.parent_id } : {}), demo: false, name: w.name, region: w.region, place: w.place, author: w.author,
  ingredients: w.ingredients, steps: w.steps, story: w.story, audio: w.audio, image: w.image, isPublic: !!w.is_public, updatedAt: Number(w.app_updated_at) || 0,
});
const comprobar = ({ data, error }) => { if (error) throw error; return data; };

/* ---------- Acceso a la nube ---------- */
const nube = {
  async usuario() { const { data } = await backend.auth.getSession(); return data && data.session ? data.session.user : null; },
  async mias(uid) { return comprobar(await backend.from('recetas').select('local_id,app_updated_at').eq('owner_id', uid).range(0, 999)); },
  async bajar(uid, ids) {
    const filas = [];
    for (let i = 0; i < ids.length; i += 3) filas.push(...comprobar(await backend.from('recetas').select(COLS).eq('owner_id', uid).in('local_id', ids.slice(i, i + 3))));
    return filas;
  },
  async subir(uid, r) { comprobar(await backend.from('recetas').upsert(aFila(r, uid), { onConflict: 'owner_id,local_id' }).select('id')); },
  async borrar(uid, id) { comprobar(await backend.from('recetas').delete().eq('owner_id', uid).eq('local_id', id).select('id')); },
  async publicas() { return comprobar(await backend.from('recetas').select('id,name,region,place,author,image').eq('is_public', true).order('created_at', { ascending: false }).range(0, 23)); },
  async publica(id) { return comprobar(await backend.from('recetas').select(COLS).eq('id', id).eq('is_public', true).maybeSingle()); },
};

/* ---------- Estado de la sesión y sincronización ---------- */
let usuario = null, cola = Promise.resolve(), sincronizando = false;
const clave = (nombre) => `fogon-nube-${nombre}-${usuario ? usuario.id : 'anon'}`;
const leer = (k, def) => { try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch { return def; } };
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const estado = (txt) => { $('#accountInfo').textContent = txt; };
const enCola = fn => { cola = cola.then(fn).catch(err => { console.warn('Nube:', err); App.notice('No se pudo guardar en la nube. La receta quedó en este navegador y se subirá la próxima vez que se sincronice.'); }); return cola; };

async function sincronizar() {
  if (!usuario || sincronizando) return;
  sincronizando = true; estado('Sincronizando…');
  try {
    const uid = usuario.id;
    for (const id of leer(clave('borrar'), [])) await nube.borrar(uid, id); // borrados que no llegaron a la nube
    guardar(clave('borrar'), []);
    const remotas = await nube.mias(uid), rmap = new Map(remotas.map(r => [r.local_id, Number(r.app_updated_at) || 0]));
    const locales = App.list().filter(r => !r.demo), lmap = new Map(locales.map(r => [r.id, r]));
    const bajar = remotas.filter(r => !lmap.has(r.local_id) || rmap.get(r.local_id) > (lmap.get(r.local_id).updatedAt || 0)).map(r => r.local_id);
    if (bajar.length) await App.apply((await nube.bajar(uid, bajar)).map(deFila));
    // Si una receta estaba en la nube en la sincronización anterior y ya no está, se borró en otro dispositivo: se quita aquí en vez de volver a subirla.
    const conocidas = new Set(leer(clave('conocidas'), []));
    const borradasAfuera = locales.filter(r => !rmap.has(r.id) && conocidas.has(r.id)).map(r => r.id);
    if (borradasAfuera.length) await App.remove(borradasAfuera);
    let subir = locales.filter(r => !borradasAfuera.includes(r.id) && (!rmap.has(r.id) || (r.updatedAt || 0) > rmap.get(r.id)));
    const soloAqui = subir.filter(r => !rmap.has(r.id));
    let decision = leer(clave('subida'), null);
    if (soloAqui.length && decision === null) {
      decision = confirm(`Hay ${soloAqui.length} ${soloAqui.length === 1 ? 'receta guardada solo en este navegador' : 'recetas guardadas solo en este navegador'}. ¿Quieres subirla${soloAqui.length === 1 ? '' : 's'} a tu cuenta?\n\nSeguirán también en este navegador.`) ? 'si' : 'no';
      guardar(clave('subida'), decision);
    }
    if (decision !== 'si') subir = subir.filter(r => rmap.has(r.id)); // sin permiso, solo se actualizan las que ya están en la nube
    for (const r of subir) await nube.subir(uid, r);
    guardar(clave('conocidas'), [...new Set([...rmap.keys(), ...subir.map(r => r.id)])]);
    estado(`Sesión iniciada: ${usuario.email}. Tus recetas están sincronizadas.`);
  } catch (err) {
    console.warn('Sincronización', err);
    estado(`Sesión iniciada: ${usuario.email}. No se pudo sincronizar ahora; se reintentará.`);
  } finally { sincronizando = false; }
  await cargarPublicas();
}

/* ---------- Galería pública ---------- */
const arte = r => App.isImageValue(r.image)
  ? `<div class="card-art has-img"><img src="${App.esc(r.image)}" alt="${App.esc((/^img\//.test(r.image) ? 'Ilustración de ' : 'Foto de ') + r.name)}" loading="lazy"></div>`
  : '<div class="card-art" aria-hidden="true"><svg class="ast"><use href="#ast"/></svg></div>';
async function cargarPublicas() {
  const caja = $('#publicCards'), vacio = $('#publicEmpty');
  try {
    const filas = await nube.publicas();
    caja.innerHTML = filas.map(r => `<article class="card">${arte(r)}<div class="cardbody"><span class="tag">${App.esc(r.region || 'Sin región')} · Comunidad</span><h3>${App.esc(r.name)}</h3><p>${App.esc(r.place || 'Una historia para recordar')}<br>${App.esc(r.author || '')}</p><button class="cardbutton" data-pid="${App.esc(r.id)}">Ver receta</button></div></article>`).join('');
    vacio.hidden = filas.length > 0; vacio.textContent = 'Todavía no hay recetas públicas. Marca una de las tuyas como pública y aparecerá aquí.';
  } catch (err) {
    console.warn('Galería', err); caja.innerHTML = ''; vacio.hidden = false; vacio.textContent = 'No se pudieron cargar las recetas de la comunidad ahora.';
  }
}
$('#publicCards').onclick = async e => {
  const b = e.target.closest('[data-pid]'); if (!b) return;
  try {
    const w = await nube.publica(b.dataset.pid); if (!w) return;
    const r = deFila(w), esc = App.esc;
    $('#publicContent').innerHTML = `${App.isImageValue(r.image) ? `<img class="detail-img" src="${esc(r.image)}" alt="">` : ''}<span class="tag">${esc(r.region || 'Receta')} · Receta pública</span><h2>${esc(r.name)}</h2><p>${esc(r.place)} ${r.author ? '· Compartida por ' + esc(r.author) : ''}</p><h3>Ingredientes</h3><p class="detailtext">${esc(r.ingredients)}</p><h3>Preparación</h3><p class="detailtext">${esc(r.steps)}</p>${r.story ? `<h3>Su historia y sus secretos</h3><p class="detailtext">${esc(r.story)}</p>` : ''}${App.isAudioDataUrl(r.audio) ? `<h3>Nota de voz</h3><audio controls src="${esc(r.audio)}"></audio>` : ''}<div class="buttons"><button class="outline" id="publicClose" type="button">Cerrar</button></div>`;
    $('#publicDetail').showModal(); $('#publicClose').onclick = () => $('#publicDetail').close();
  } catch (err) { console.warn(err); alert('No se pudo abrir la receta ahora. Inténtalo de nuevo.'); }
};

/* ---------- Cuenta: diálogo ---------- */
let modoRegistro = false;
function modo(registro) {
  modoRegistro = registro;
  $('#tabIn').setAttribute('aria-selected', String(!registro)); $('#tabUp').setAttribute('aria-selected', String(registro));
  $('#authTitle').textContent = registro ? 'Crear cuenta' : 'Entrar'; $('#authSubmit').textContent = registro ? 'Crear cuenta' : 'Entrar';
  $('#authPass').autocomplete = registro ? 'new-password' : 'current-password'; $('#authStatus').textContent = '';
}
function pintarCuenta() {
  const dentro = !!usuario;
  $('#authForm').hidden = dentro; $('.authtabs').hidden = dentro; $('#accountPanel').hidden = !dentro; $('#googleBtn').hidden = dentro || !GOOGLE;
  $('#authTitle').textContent = dentro ? 'Tu cuenta' : (modoRegistro ? 'Crear cuenta' : 'Entrar');
  $('#accountEmail').textContent = dentro ? usuario.email : '';
  $('#accountBtn').textContent = dentro ? 'Mi cuenta' : 'Entrar o crear cuenta';
  $('#publicRow').hidden = !dentro;
  if (!dentro) estado('Sin cuenta: tus recetas se guardan solo en este navegador.');
}
$('#accountBtn').onclick = () => { pintarCuenta(); $('#authDialog').showModal(); };
$('#authClose').onclick = () => $('#authDialog').close();
$('#tabIn').onclick = () => modo(false); $('#tabUp').onclick = () => modo(true);
$('#authForm').onsubmit = async e => {
  e.preventDefault();
  const email = $('#authEmail').value.trim(), password = $('#authPass').value, boton = $('#authSubmit');
  boton.disabled = true; $('#authStatus').textContent = modoRegistro ? 'Creando la cuenta…' : 'Entrando…';
  try {
    const r = modoRegistro ? await backend.auth.signUp.email({ email, password, name: email.split('@')[0] }) : await backend.auth.signIn.email({ email, password });
    if (r.error) { console.warn('Auth', r.error); $('#authStatus').textContent = mensajeAuth(r.error); return; }
    usuario = await nube.usuario(); $('#authPass').value = '';
    if (!usuario) { $('#authStatus').textContent = 'Revisa tu correo para confirmar la cuenta y luego entra.'; return; }
    pintarCuenta(); $('#authStatus').textContent = ''; $('#authDialog').close(); sincronizar();
  } catch (err) { console.warn('Auth', err); $('#authStatus').textContent = 'No se pudo conectar. Inténtalo de nuevo en un momento.'; }
  finally { boton.disabled = false; }
};
$('#googleBtn').onclick = async () => {
  const { data, error } = await backend.auth.signIn.social({ provider: 'google', callbackURL: location.origin + location.pathname });
  if (error || !(data && data.url)) { $('#authStatus').textContent = 'No se pudo abrir el inicio de sesión con Google.'; return; }
  location.assign(data.url);
};
$('#signOut').onclick = async () => { await backend.auth.signOut(); usuario = null; pintarCuenta(); $('#authDialog').close(); };
$('#uploadLocal').onclick = async () => { guardar(clave('subida'), 'si'); $('#authDialog').close(); await sincronizar(); };

/* ---------- Enganche con la app ---------- */
App.on('put', items => { if (usuario) for (const r of items) if (!r.demo) enCola(() => nube.subir(usuario.id, r)); });
App.on('remove', ids => {
  if (!usuario) return;
  for (const id of ids) enCola(async () => { try { await nube.borrar(usuario.id, id); } catch (err) { guardar(clave('borrar'), [...new Set([...leer(clave('borrar'), []), id])]); throw err; } });
});

document.addEventListener('visibilitychange', () => { if (!document.hidden) sincronizar(); }); // al volver a la pestaña, se ponen al día los cambios de otros dispositivos

(async function iniciar() {
  await App.ready;
  $('#accountBar').hidden = false; $('#comunidad').hidden = false; modo(false);
  try { usuario = await nube.usuario(); } catch (err) { console.warn('Sesión', err); }
  pintarCuenta();
  if (usuario) await sincronizar(); else await cargarPublicas();
})();

// Los datos: pedirlos al servidor, adelantarse y guardar en el móvil lo último que se vio (fase 35). Va en la cabecera de la página para
// que las primeras peticiones salgan mientras se descarga lo demás.

const CLAVE_TOKEN = 'gastos_token';
const CLAVE_COPIA = 'gastos_copia';
const MS_ADELANTADA = 20 * 1000;   // una respuesta pedida hace más ya no se da por buena

/* ---------- Almacenamiento (puede fallar en modo privado) ---------- */

function leer(clave) {
  try { return localStorage.getItem(clave); } catch (e) { return null; }
}
function escribir(clave, valor) {
  try {
    if (valor == null) localStorage.removeItem(clave);
    else localStorage.setItem(clave, valor);
  } catch (e) { /* sin almacenamiento: la app sigue funcionando en esta sesión */ }
}

/* ---------- Peticiones ---------- */

// text/plain evita el preflight de CORS; Apps Script responde con una redirección.
async function enviar(accion, params) {
  const res = await fetch(CONFIG.API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ t: leer(CLAVE_TOKEN), accion, ...params }),
    redirect: 'follow'
  });
  return res.json();
}

// Respuestas que ya están en camino, o que llegaron con otra: quien pida lo mismo se las queda.
const adelantadas = new Map();   // «mes {"etiqueta":…}» → { promesa, desde }
const claveAdelantada = (accion, params = {}) => accion + ' ' + JSON.stringify(params);

function adelantar(accion, params = {}, promesa = enviar(accion, params)) {
  promesa.catch(() => {});   // si falla y nadie la usa, no pasa nada; si la usa alguien, lo verá
  adelantadas.set(claveAdelantada(accion, params), { promesa, desde: Date.now() });
}

// Se usa una vez. Si la adelantada no llegó, se pide de nuevo.
function pedir(accion, params) {
  const clave = claveAdelantada(accion, params);
  const a = adelantadas.get(clave);
  adelantadas.delete(clave);
  return a && Date.now() - a.desde < MS_ADELANTADA ? a.promesa.catch(() => enviar(accion, params)) : enviar(accion, params);
}

/* ---------- La copia de lo último que se vio ---------- */

// Al abrir se enseña enseguida y se actualiza por detrás. Es de quien puso el token: al quitarlo o cambiarlo, se borra.
const copia = (() => {
  try {
    return leer(CLAVE_TOKEN) ? JSON.parse(leer(CLAVE_COPIA)) : null;
  } catch (e) {
    return null;
  }
})();

let copiaCerrada = false;   // tras cambiar el token no se escribe más: lo que hay en memoria es de la persona anterior

function cambiarToken(token) {
  copiaCerrada = true;
  escribir(CLAVE_COPIA, null);
  escribir(CLAVE_TOKEN, token);
}

// Lo que «Inicio» va a pedir, ya.
if (leer(CLAVE_TOKEN)) {
  adelantar('mes');
  adelantar('ahorros');
  if (!copia || !copia.bandeja || copia.bandeja.conectado) adelantar('banco');
}

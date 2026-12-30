// Fases 7–10: «Crear» (dictar → vista previa → guardar o corregir, y nuevo gasto, ingreso o categoría con formulario),
// «Mes» (con pagos) y «Mis registros» (también los ingresos).

const CLAVE_TOKEN = 'gastos_token';
const CLAVE_TEMA = 'gastos_tema';
const CLAVE_PRUEBAS = 'gastos_pruebas';

// Tiempo que la notificación con Deshacer sigue visible (ms).
const MS_NOTIFICACION = 8000;

const $ = (id) => document.getElementById(id);
const boton = $('boton');

let grabador = null;
let trozos = [];
let mime = '';
let ultima = null;       // última propuesta del servidor (para Guardar / Corregir)
let corrigiendo = false; // si es true, la próxima grabación es una corrección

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

/* ---------- Vistas ---------- */

function mostrar(id, visible) {
  $(id).classList.toggle('oculto', !visible);
}

// Fase 30: «Inicio» es la portada (cómo voy) y «Mes», el calendario (qué pasó y cuándo). Dictar y añadir están en el botón central.
const VISTAS = ['inicio', 'calendario', 'ahorro', 'registros'];
let vistaActual = null;

function irA(vista) {
  cerrarEditor(false);   // fase 22: el editor abierto no sobrevive a un cambio de pestaña
  cortarMudanza();          // ni los depósitos a medio mover (fase 29)
  cerrarPanel();
  vistaActual = vista;
  vistaConAgua(vista === 'inicio' || vista === 'ahorro');
  VISTAS.forEach((v) => mostrar('vista-' + v, v === vista));
  window.scrollTo(0, 0);
  document.querySelectorAll('.barra [data-vista]').forEach((b) => {
    if (b.dataset.vista === vista) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  cargarVista();
}

// Siempre datos frescos: la hoja puede haber cambiado. «Inicio» vuelve al mes que estabas mirando (memoria solo mientras la app
// sigue abierta; al abrirla, el mes por defecto).
function cargarVista() {
  if (vistaActual === 'inicio') return Promise.all([cargarMes(mesDestino), pedirAhorroMes(), cargarBandeja()]);
  if (vistaActual === 'calendario') return cargarCalendario();
  if (vistaActual === 'ahorro') return cargarAhorro();
  if (vistaActual === 'registros') return Promise.all([cargarRegistros(), cargarBandeja()]);
  return Promise.resolve();
}

// Tras un cambio que puede afectar a cualquier mes: nada de lo guardado vale.
function refrescarTodo() {
  cacheMes.clear();
  if (vistaActual !== 'registros') registros = null;   // ahí se están viendo: se cambian al llegar
  return cargarVista();
}

// Sin token solo se ve la pantalla para introducirlo.
function pantallaInicial() {
  const hayToken = !!leer(CLAVE_TOKEN);
  mostrar('vista-token', !hayToken);
  mostrar('barra', hayToken);
  if (hayToken) return irA('inicio');
  vistaActual = null;
  vistaConAgua(false);
  VISTAS.forEach((v) => mostrar('vista-' + v, false));
  cerrarAnadir();
}

/* ---------- Tema ---------- */

function aplicarTema(tema) {
  document.documentElement.dataset.tema = tema;
  $('tema').setAttribute('aria-label', tema === 'oscuro' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
  colorDeArriba();
}

// La barra de estado de iOS toma el color de lo que tiene debajo: el agua o el fondo.
function colorDeArriba() {
  const variable = document.body.classList.contains('con-agua') ? '--hondo' : '--fondo';
  document.querySelector('meta[name="theme-color"]').setAttribute('content',
    getComputedStyle(document.documentElement).getPropertyValue(variable).trim());
}

/* ---------- Agua (fase 25) ---------- */

// Tres olas detrás de la primera caja de «Crear», «Mes» y «Ahorro». Es dibujo: los datos siguen escritos encima.
const OLAS = ['M0 22C60 2 120 2 200 22S340 42 400 22V400H0Z', 'M0 26C50 44 110 44 180 26S320 4 400 26V400H0Z',
  'M0 20C70 34 150 6 220 20S350 36 400 20V400H0Z'];

function crearMarea(caja) {
  const marea = crear('div', 'marea');
  marea.setAttribute('aria-hidden', 'true');
  OLAS.forEach((d) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'ola');
    svg.setAttribute('viewBox', '0 0 400 400');
    svg.setAttribute('preserveAspectRatio', 'none');
    const trazo = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    trazo.setAttribute('d', d);
    svg.append(trazo);
    marea.append(svg);
  });
  caja.prepend(marea);
}

// parte: de 0 a 1. Se dibuja entre el 8 % y el 86 % de la caja para que las olas se vean siempre; con 0 o menos, sin agua.
function nivelar(id, parte) {
  const marea = $(id).querySelector('.marea');
  marea.classList.toggle('seca', !(parte > 0));
  marea.style.setProperty('--nivel', Math.round(8 + 78 * Math.min(1, Math.max(0, parte || 0))) + '%');
}

// Al deslizar, la ola del fondo se mueve menos que la de delante (parallax). Quietas con «Reducir movimiento».
const FRENO_OLAS = [0.34, 0.2, 0.07];
let olasPendientes = false;

function moverOlas() {
  if (olasPendientes || sinAnimaciones() || depositosMoviendose()) return;
  olasPendientes = true;
  requestAnimationFrame(() => {
    olasPendientes = false;
    const y = Math.max(0, window.scrollY);
    if (y > 600) return;
    document.querySelectorAll('.ola').forEach((o, i) => { o.style.transform = 'translateY(' + (y * FRENO_OLAS[i % 3]).toFixed(1) + 'px)'; });
  });
}

function vistaConAgua(si) {
  document.body.classList.toggle('con-agua', si);
  colorDeArriba();
}

// Un importe largo (12.345,67 € o negativo) baja un punto de tamaño para caber en una línea.
function cifraGrande(el, texto) {
  el.textContent = texto;
  el.classList.toggle('largo', texto.length > 10);
}

const prefiereOscuro = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;

function temaDelSistema() {
  return prefiereOscuro && prefiereOscuro.matches ? 'oscuro' : 'claro';
}

/* ---------- Modo pruebas ---------- */

function modoPruebas() {
  return leer(CLAVE_PRUEBAS) === '1';
}

function aplicarModoPruebas() {
  $('modo-pruebas').checked = modoPruebas();
  mostrar('pruebas', modoPruebas());
  mostrar('mes-pruebas', modoPruebas() && !!mesDatos);
}

function dato(id, valor) {
  $(id).textContent = valor == null ? '—' : valor;
}

/* ---------- Llamada a la API ---------- */

const MENSAJES = {
  token: 'El token no es válido. Vuelve a introducirlo.',
  entrada: 'Petición no válida.',
  groq: 'Falló la transcripción. Inténtalo de nuevo.',
  llm: 'Falló la interpretación. Inténtalo de nuevo.',
  interno: 'Error del servidor. Inténtalo de nuevo.'
};

// Envía { t, accion, ...params } y devuelve la respuesta, o lanza un Error con un mensaje legible.
async function api(accion, params = {}) {
  const token = leer(CLAVE_TOKEN);
  if (!token) {
    pantallaInicial();
    throw new Error('Falta el token.');
  }

  // text/plain evita el preflight de CORS; Apps Script responde con una redirección.
  const res = await fetch(CONFIG.API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ t: token, accion, ...params }),
    redirect: 'follow'
  });
  const datos = await res.json();
  if (!datos.ok) {
    if (datos.error === 'token') {
      escribir(CLAVE_TOKEN, null);
      pantallaInicial();
    }
    const err = new Error(datos.mensaje || MENSAJES[datos.error] || 'Error: ' + datos.error);
    err.datos = datos; // por si el llamador necesita más campos (p. ej. prob_sin_voz)
    throw err;
  }
  return datos;
}

/* ---------- Estado y vista previa ---------- */

function estado(mensaje, esError = false) {
  $('estado').textContent = mensaje;
  $('estado').classList.toggle('error', esError);
}

function euros(n) {
  return n == null ? '¿importe?' : n.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
}

function fecha(iso) {
  return iso ? iso.split('-').reverse().join('/') : '—';
}

const FRECUENCIAS = { puntual: 'Puntual', semanal: 'Semanal', mensual: 'Mensual', anual: 'Anual' };

function textoFrecuencia(d) {
  if (!d.frecuencia) return '¿Frecuencia?';
  const partes = [FRECUENCIAS[d.frecuencia] || d.frecuencia];
  if (d.cada_meses) partes.push('cada ' + d.cada_meses + ' meses');
  if (d.veces > 1) partes.push(d.veces + ' veces');   // fase 17
  if (d.dia_de_cobro) partes.push('día ' + d.dia_de_cobro);
  return partes.join(' · ');
}

function crear(etiqueta, clase, texto) {
  const el = document.createElement(etiqueta);
  if (clase) el.className = clase;
  if (texto != null) el.textContent = texto;
  return el;
}

// Todo lo que viene del modelo se pinta con textContent (nunca innerHTML): es texto, no código.
function pintarPrevia(v) {
  const d = v.datos || {};
  $('texto').textContent = v.texto || v.frase || '';
  $('concepto').textContent = d.concepto || '¿Concepto?';
  $('importe').textContent = euros(d.importe);

  const chips = [crear('span', 'chip chip-prim', textoFrecuencia(d))];
  if (d.categoria) chips.push(crear('span', 'chip chip-acento', d.categoria));
  chips.push(crear('span', 'chip', (d.frecuencia === 'puntual' ? '' : 'Desde ') + fecha(d.fecha_referencia)));
  if (d.fecha_fin) chips.push(crear('span', 'chip', 'Hasta ' + fecha(d.fecha_fin)));
  $('chips').replaceChildren(...chips);

  const bloques = [
    ['Necesito que me aclares', v.preguntas, 'aviso aviso-pregunta'],
    ['No se puede guardar', v.errores, 'aviso aviso-error'],
    ['He supuesto', v.supuestos, 'aviso'],
    ['Ajustes del sistema', v.avisos, 'aviso']
  ];
  $('avisos').replaceChildren(...bloques.filter((b) => b[1] && b[1].length).map(([titulo, items, clase]) => {
    const div = crear('div', clase);
    const ul = crear('ul');
    items.forEach((t) => ul.appendChild(crear('li', null, t)));
    div.append(crear('b', null, titulo), ul);
    return div;
  }));

  $('guardar').disabled = v.bloqueado;
  mostrar('previa', true);
}

function pintarTiempos(r, inicio) {
  const total = Math.round(performance.now() - inicio);
  dato('ms-vocabulario', r.ms_vocabulario != null
    ? r.ms_vocabulario + ' ms' + (r.vocabulario ? '' : ' (sin vocabulario)') : null);
  dato('ms-groq', r.ms_groq != null ? r.ms_groq + ' ms' : null);
  dato('ms-interpretar', r.ms_interpretar != null ? r.ms_interpretar + ' ms' : null);
  dato('ms-servidor', r.ms_servidor != null ? r.ms_servidor + ' ms' : null);
  // Fase B.1: lo que pasa fuera de doPost (subir el audio, arrancar Apps Script, seguir la redirección).
  dato('ms-red', r.ms_servidor != null ? (total - r.ms_servidor) + ' ms' : null);
  dato('ms-total', total + ' ms');
  dato('prob-sin-voz', r.prob_sin_voz);
}

/* ---------- Indicador de grabación ---------- */

// Las barras se animan mientras graba (CSS); no miden el volumen. El medidor con Web Audio se quitó en la
// 7b.4: en iOS degradaba la grabación y bloqueaba dictados. El silencio lo filtra el servidor (no_speech_prob).
const FORMA = [0.35, 0.55, 0.75, 0.9, 1, 0.9, 0.75, 0.55, 0.35]; // más alto en el centro

function pintarNivelReposo() {
  document.querySelectorAll('#nivel span').forEach((b, i) => { b.style.height = (6 + Math.round(FORMA[i] * 18)) + 'px'; });
}

/* ---------- Grabación ---------- */

// Primero audio/mp4 (iOS); si no, audio/webm (Chrome, Firefox).
function elegirMime() {
  if (typeof MediaRecorder === 'undefined') return '';
  if (MediaRecorder.isTypeSupported('audio/mp4')) return 'audio/mp4';
  if (MediaRecorder.isTypeSupported('audio/webm')) return 'audio/webm';
  return '';
}

function mensajeErrorMicro(err) {
  switch (err.name) {
    case 'NotAllowedError':
      return 'Permiso de micrófono denegado. Actívalo en Ajustes > Safari > Micrófono y vuelve a intentarlo.';
    case 'NotFoundError':
      return 'No se ha encontrado ningún micrófono.';
    case 'NotReadableError':
      return 'El micrófono está ocupado por otra aplicación.';
    default:
      return 'No se pudo acceder al micrófono: ' + err.name;
  }
}

function botonGrabando(grabando) {
  boton.classList.toggle('grabando', grabando);
  boton.setAttribute('aria-label', grabando ? 'Parar' : 'Grabar');
  $('nivel').classList.toggle('escuchando', grabando);
}

async function empezar() {
  mime = elegirMime();
  if (!navigator.mediaDevices || !mime) {
    estado('Este navegador no puede grabar audio.', true);
    return;
  }

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (err) {
    estado(mensajeErrorMicro(err), true);
    return;
  }

  if (!$('anadir').open) return stream.getTracks().forEach((t) => t.stop());   // se cerró el panel mientras pedía permiso
  trozos = [];
  cancelada = false;
  grabador = new MediaRecorder(stream, { mimeType: mime });
  grabador.ondataavailable = (e) => { if (e.data.size > 0) trozos.push(e.data); };
  grabador.onstop = () => {
    stream.getTracks().forEach((t) => t.stop()); // libera el micrófono
    if (cancelada) return;
    const blob = new Blob(trozos, { type: mime });
    if (!blob.size) estado('No se ha grabado nada. Inténtalo de nuevo.', true);
    else dictar(blob); // si solo hay silencio, lo rechaza el filtro del servidor
  };
  grabador.start();

  botonGrabando(true);
  estado(corrigiendo ? 'Grabando la corrección…' : 'Te escucho…');
}

function parar() {
  botonGrabando(false);
  grabador.stop();
}

/* ---------- Panel «Añadir» (fase 30) ---------- */

let cancelada = false;   // la grabación se corta sin enviar: se cerró el panel

function abrirAnadir() {
  if (!$('anadir').open) $('anadir').showModal();
  $('anadir').scrollTop = 0;
  $('anadir-titulo').focus({ preventScroll: true });
  if (!ultima && !boton.disabled) estado('Toca y di tu gasto');
}

function cerrarAnadir() {
  if ($('anadir').open) $('anadir').close();
}

function alCerrarAnadir() {
  if (!grabador || grabador.state !== 'recording') return;
  cancelada = true;
  parar();
}

// Lo que se acaba de añadir ya se ve: se cierra el panel, se avisa con su Deshacer y se piden los datos otra vez.
function trasAnadir(texto) {
  cerrarAnadir();
  notificar(texto, true);
  refrescarTodo();
}

// Blob → base64 sin el prefijo "data:...;base64,".
function aBase64(blob) {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = () => resolve(lector.result.split(',')[1]);
    lector.onerror = () => reject(lector.error);
    lector.readAsDataURL(blob);
  });
}

/* ---------- Acciones ---------- */

async function dictar(blob) {
  const inicio = performance.now();
  boton.disabled = true;
  boton.setAttribute('aria-busy', 'true');
  estado('Interpretando…');
  try {
    const params = { audio: await aBase64(blob), mime };
    dato('kb-audio', Math.round(params.audio.length / 1024) + ' KB');   // lo que viaja: el audio en base64
    // Fuera del modo pruebas se usan los valores por defecto del servidor.
    if (modoPruebas()) {
      params.modelo = $('modelo').value;
      params.vocabulario = $('vocabulario').checked;
    }
    // En una corrección se manda la frase original y la interpretación anterior.
    if (corrigiendo && ultima) {
      let anterior = ultima.interpretacion;
      try { anterior = JSON.parse(anterior); } catch (e) { /* se manda tal cual */ }
      params.corrige = { frase: ultima.frase, anterior };
    }

    const v = await api('dictar', params);
    pintarTiempos(v, inicio);
    ultima = v;
    pintarPrevia(v);

    // Si el modelo tiene preguntas, la próxima grabación será la respuesta.
    corrigiendo = v.preguntas && v.preguntas.length > 0;
    estado(corrigiendo ? 'Responde grabando: ' + v.preguntas[0] : 'Revisa y guarda.');
    if (!$('anadir').open && !$('panel').open) abrirAnadir();   // se cerró mientras se interpretaba: la propuesta no se pierde
  } catch (err) {
    pintarTiempos(err.datos || {}, inicio); // en el silencio llegan prob_sin_voz y ms_servidor con el error
    estado(err.message, true);
    if (!$('anadir').open) notificar(err.message, false, true);
  } finally {
    boton.disabled = false;
    boton.removeAttribute('aria-busy');
  }
}

// Desactiva el botón mientras dura la acción; solo se reactiva si falla (para reintentar).
async function ejecutar(btn, mensajeEspera, fn) {
  btn.disabled = true;
  estado(mensajeEspera);
  try {
    await fn();
  } catch (err) {
    estado(err.message, true);
    btn.disabled = false;
  }
}

/* ---------- Notificación flotante con Deshacer ---------- */

// Una sola para las dos vistas: el servidor solo puede deshacer la última acción.
let temporizador = 0;

let finNotificacion = 0;   // cuándo se oculta sola (para reanudar la cuenta tras un deslizamiento a medias)

function notificar(texto, conDeshacer, esError = false) {
  $('notificacion-texto').textContent = texto;
  $('notificacion-texto').classList.toggle('error', esError);
  mostrar('deshacer', conDeshacer);
  $('deshacer').disabled = false;
  const n = $('notificacion');
  n.classList.remove('saliendo', 'volviendo');
  n.style.transform = '';
  n.style.opacity = '';
  mostrar('notificacion', true);
  programarCierre(conDeshacer ? MS_NOTIFICACION : 3000);
}

function programarCierre(ms) {
  clearTimeout(temporizador);
  finNotificacion = Date.now() + ms;
  temporizador = setTimeout(cerrarNotificacion, ms);
}

function cerrarNotificacion() {
  clearTimeout(temporizador);
  const n = $('notificacion');
  mostrar('notificacion', false);
  n.classList.remove('saliendo', 'volviendo');
  n.style.transform = '';
  n.style.opacity = '';
}

/*
 * Fase 18.1: la notificación se quita deslizándola hacia abajo. Sigue al dedo solo hacia abajo y se va apagando; al
 * soltar pasados 40 px (o con un gesto rápido) sale del todo, si no vuelve a su sitio. Mientras el dedo está encima, la
 * cuenta atrás se para y luego sigue (mínimo 1,5 s). Quitarla no deshace nada. Si el gesto empezó en «Deshacer» y el
 * dedo se ha movido, ese toque no deshace.
 */
const SALIDA_PX = 40;
const SALIDA_VELOCIDAD = 0.5;   // px/ms hacia abajo
const MOVIMIENTO_PX = 10;       // a partir de aquí ya no es un toque, es un deslizamiento
let gesto = null;               // { id, y0, t0, dy, movido, restante }

function iniciarGesto(e) {
  if (gesto) return;
  ignorarClic = false;   // un deslizamiento anterior que no llegó a dar «click» no puede comerse este toque
  gesto = { id: e.pointerId, y0: e.clientY, t0: Date.now(), dy: 0, movido: false,
            restante: Math.max(1500, finNotificacion - Date.now()) };
  clearTimeout(temporizador);   // la cuenta se para mientras el dedo está encima
  const n = $('notificacion');
  n.classList.remove('volviendo', 'saliendo');
  n.setPointerCapture(e.pointerId);
}

function moverGesto(e) {
  if (!gesto || e.pointerId !== gesto.id) return;
  const dy = Math.max(0, e.clientY - gesto.y0);   // solo hacia abajo
  gesto.dy = dy;
  if (Math.abs(e.clientY - gesto.y0) > MOVIMIENTO_PX) gesto.movido = true;
  const n = $('notificacion');
  n.style.transform = 'translateY(' + dy + 'px)';
  n.style.opacity = String(Math.max(0, 1 - dy / 120));
}

function terminarGesto(e) {
  if (!gesto || e.pointerId !== gesto.id) return;
  const { dy, t0, restante, movido } = gesto;
  const velocidad = dy / Math.max(1, Date.now() - t0);
  const n = $('notificacion');
  if (n.hasPointerCapture(e.pointerId)) n.releasePointerCapture(e.pointerId);
  gesto = null;
  if (movido) ignorarClic = true;   // el «click» que llega tras soltar no es un toque en «Deshacer»
  if (e.type !== 'pointercancel' && (dy > SALIDA_PX || (movido && velocidad > SALIDA_VELOCIDAD))) {
    n.classList.add('saliendo');
    n.style.transform = 'translateY(120%)';
    n.style.opacity = '0';
    setTimeout(cerrarNotificacion, sinAnimaciones() ? 0 : 170);
    return;
  }
  n.classList.add('volviendo');
  n.style.transform = '';
  n.style.opacity = '';
  programarCierre(restante);
}

let ignorarClic = false;

function sinAnimaciones() {
  return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/* ---------- Nueva categoría (fase 7b) ---------- */

function estadoCategoria(mensaje, esError = false) {
  $('estado-categoria').textContent = mensaje;
  $('estado-categoria').classList.toggle('error', esError);
}

function textoHuecos(n) {
  if (n <= 0) return 'el Resumen ya está completo';
  return n === 1 ? 'queda 1 hueco' : 'quedan ' + n + ' huecos';
}

async function crearCategoria(e) {
  e.preventDefault();
  const nombre = $('categoria-nombre').value.trim();
  const descripcion = $('categoria-descripcion').value.trim();
  // Aviso rápido antes de enviar; quien decide de verdad es el servidor.
  if (!nombre) return estadoCategoria('Escribe un nombre para la categoría.', true);
  if (descripcion.length < 10) {
    return estadoCategoria('Describe en unas palabras qué gastos entran: así se clasifican bien los dictados.', true);
  }

  const btn = $('crear-categoria');
  btn.disabled = true;
  btn.textContent = 'Creando…';
  estadoCategoria('');
  try {
    const r = await api('categoria', { nombre, descripcion });
    $('form-categoria').reset();
    $('nueva-categoria').open = false;
    trasAnadir('✓ ' + r.desc + ' · ' + textoHuecos(r.huecos_libres));
  } catch (err) {
    estadoCategoria(err.message, true); // lo escrito se conserva para corregirlo
  } finally {
    btn.disabled = false;
    btn.textContent = 'Crear categoría';
  }
}

/* ---------- Nuevo gasto con formulario (fase 10) ---------- */

// Monta el mismo JSON que devuelve Haiku al dictar y lo guarda con «guardar» de la v1: la validación, el ID
// y el Deshacer son los de siempre. Al validador le da igual quién propone: el modelo o un formulario.

let mesesGasto = [];        // meses de la hoja (con su periodo, fase 13): para dejar un puntual pendiente en su mes

function estadoGasto(mensaje, esError = false) {
  $('estado-gasto').textContent = mensaje;
  $('estado-gasto').classList.toggle('error', esError);
}

// Cada vez que se abre, las categorías de la hoja (puede haber una nueva) y la fecha de hoy.
async function abrirGasto() {
  if (!$('nuevo-gasto').open) return;
  const btn = $('guardar-gasto');
  btn.disabled = true;
  estadoGasto('Cargando…');
  try {
    // Las categorías y la fecha de hoy, de «registros»; los meses, de «ingresos».
    const [r, i] = await Promise.all([api('registros'), api('ingresos')]);
    mesesGasto = i.meses;
    const select = $('gasto-categoria');
    const elegida = select.value;
    const vacia = crear('option', null, 'Elige una categoría');
    vacia.value = '';
    select.replaceChildren(vacia, ...r.categorias.map((c) => {
      const o = crear('option', null, c);
      o.value = c;
      return o;
    }));
    if (r.categorias.includes(elegida)) select.value = elegida;
    if (!$('gasto-fecha').value) $('gasto-fecha').value = r.hoy;
    actualizarGasto();
    estadoGasto('');
    btn.disabled = false;
  } catch (err) {
    estadoGasto(err.message, true);
  }
}

function frecuenciaGasto() {
  return document.querySelector('input[name="gasto-frecuencia"]:checked').value;
}

// Los campos de recurrente solo se ven cuando tocan.
function actualizarGasto() {
  const f = frecuenciaGasto();
  $('gasto-fecha-texto').textContent = f === 'puntual' ? 'Día del gasto' : 'Primer cargo';
  mostrar('campo-gasto-pagado', f === 'puntual');
  mostrar('campo-gasto-cada', f === 'mensual');
  mostrar('campo-gasto-veces', f === 'mensual');
  mostrar('campo-gasto-fin', f !== 'puntual');
}

// «Veces al mes» del 1 al 10 (fase 17): en «+ Nuevo gasto» y en el editor de un recurrente.
function opcionesVeces(select, elegida) {
  select.replaceChildren(...Array.from({ length: 10 }, (_, k) => {
    const o = crear('option', null, k === 0 ? '1 (una vez)' : String(k + 1));
    o.value = String(k + 1);
    o.selected = k + 1 === elegida;
    return o;
  }));
}
opcionesVeces($('gasto-veces'), 1);

async function guardarGasto(e) {
  e.preventDefault();
  const concepto = $('gasto-concepto').value.replace(/\s+/g, ' ').trim();
  const importe = Math.round(Number($('gasto-importe').value.replace(',', '.')) * 100) / 100;
  const categoria = $('gasto-categoria').value;
  const fecha = $('gasto-fecha').value;
  // Aviso rápido antes de enviar; quien decide de verdad es la validación de la v1.
  if (!concepto) return estadoGasto('Escribe el concepto.', true);
  if (!(importe > 0)) return estadoGasto('Escribe un importe válido.', true);
  if (!categoria) return estadoGasto('Elige una categoría.', true);
  if (!fecha) return estadoGasto('Pon la fecha.', true);

  const frecuencia = frecuenciaGasto();
  const recurrente = frecuencia !== 'puntual';
  const interpretacion = {
    concepto, importe, categoria, frecuencia,
    cada_meses: frecuencia === 'mensual' ? Number($('gasto-cada').value) : null,
    tipo: recurrente ? 'fijo' : null,
    fecha_referencia: fecha,
    dia_de_cobro: null, // la v1 usa el día de la fecha
    fecha_fin: recurrente && $('gasto-fin').value ? $('gasto-fin').value : null,
    reemplaza_id: null, supuestos: [], preguntas: []
  };
  // Un puntual sin pagar se guarda y luego se marca pendiente en su mes (fase 11.2).
  const pendiente = frecuencia === 'puntual' && !$('gasto-pagado').checked;
  // Su mes es el del periodo que contiene la fecha (desde la nómina), como en «Mes» (fase 13).
  const mes = pendiente ? mesesGasto.find((m) => m.periodo_inicio <= fecha && fecha <= m.periodo_fin) : null;
  if (pendiente && !mes) return estadoGasto('Ese mes no está en la hoja: no se puede dejar como pendiente.', true);

  // La v1 da prioridad a una categoría nombrada en la frase: aquí solo se nombra la elegida,
  // para que un concepto como «Regalo Nora» no la cambie.
  const frase = '(formulario) categoría ' + categoria;

  const btn = $('guardar-gasto');
  btn.disabled = true;
  btn.textContent = 'Guardando…';
  estadoGasto('');
  try {
    const r = await api('guardar', { interpretacion, frase });
    let texto = '✓ ' + r.datos.concepto + ' · ' + euros(r.datos.importe) + ' guardado en ' + r.hoja;
    // Fase 17: varias veces al mes. Sin su propio Deshacer: el de la notificación borra la regla, veces incluidas.
    const veces = frecuencia === 'mensual' ? Number($('gasto-veces').value) : 1;
    if (veces > 1) {
      try {
        await api('veces', { id: r.id, veces, conservar_deshacer: true });
        texto += ' · ' + veces + ' veces al mes';
      } catch (err) {
        texto += ' · no se han podido poner las ' + veces + ' veces: cámbialo en «Registros»';
      }
    }
    if (pendiente) {
      try {
        await api('pagar', { etiqueta: mes.etiqueta, id: r.id, pagado: false });
        texto += ' · pendiente de pagar';
      } catch (err) {
        texto += ' · no se ha podido dejar pendiente: desmárcalo en «Inicio»';
      }
    }
    $('form-gasto').reset();
    actualizarGasto();
    $('nuevo-gasto').open = false;
    trasAnadir(texto);
  } catch (err) {
    estadoGasto(err.message, true); // lo escrito se conserva para corregirlo
  } finally {
    btn.disabled = false;
    btn.textContent = 'Guardar gasto';
  }
}

/* ---------- Nuevo ingreso (fase 9) ---------- */

let datosIngresos = null;    // respuesta de "ingresos": { hoy, meses: [{ etiqueta, inicio, previsto, nomina }], ingresos }
let importeAuto = true;      // el importe lo puso la app (el previsto de la nómina): puede cambiarlo sola
let mesAMano = false;        // el mes lo eligió la persona: al abrir la tarjeta no se vuelve a proponer

const NOMBRES_MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre',
  'octubre', 'noviembre', 'diciembre'];

function estadoIngreso(mensaje, esError = false) {
  $('estado-ingreso').textContent = mensaje;
  $('estado-ingreso').classList.toggle('error', esError);
}

// Cada vez que se abre, datos frescos: la nómina de un mes puede haberse apuntado o borrado mientras tanto.
async function abrirIngreso() {
  if (!$('nuevo-ingreso').open) return;
  const btn = $('apuntar-ingreso');
  btn.disabled = true;
  estadoIngreso('Cargando…');
  try {
    datosIngresos = await api('ingresos');
    const select = $('ingreso-mes');
    const elegido = select.value;
    select.replaceChildren(...datosIngresos.meses.map((m) => {
      const o = crear('option', null, m.etiqueta);
      o.value = m.etiqueta;
      return o;
    }));
    if (!$('ingreso-fecha').value) $('ingreso-fecha').value = datosIngresos.hoy;
    if (mesAMano && datosIngresos.meses.some((m) => m.etiqueta === elegido)) select.value = elegido;
    else proponerMes();
    actualizarIngreso();
    estadoIngreso('');
    btn.disabled = false;
  } catch (err) {
    estadoIngreso(err.message, true);
  }
}

// Regla de la Guía de la hoja: si el dinero entra a partir del día 20, va al mes siguiente. Propone; tú decides.
function proponerMes() {
  const f = $('ingreso-fecha').value;
  if (!datosIngresos || !f) return;
  let [a, m, d] = f.split('-').map(Number);
  if (d >= 20) [a, m] = m === 12 ? [a + 1, 1] : [a, m + 1];
  const inicio = a + '-' + String(m).padStart(2, '0') + '-01';
  const mes = datosIngresos.meses.find((x) => x.inicio === inicio);
  if (mes) $('ingreso-mes').value = mes.etiqueta;
  mesAMano = false;
}

function tipoIngreso() {
  return document.querySelector('input[name="ingreso-tipo"]:checked').value;
}

// Importe propuesto, concepto por defecto y aviso, según el tipo, la fecha y el mes elegidos.
function actualizarIngreso() {
  if (!datosIngresos) return;
  const tipo = tipoIngreso();
  const mes = datosIngresos.meses.find((m) => m.etiqueta === $('ingreso-mes').value);
  const importe = $('ingreso-importe');
  // El importe propuesto es el previsto de ese tipo (fase 14: también las comisiones); los extras no tienen previsto.
  const previsto = !mes ? 0 : tipo === 'nómina' ? mes.previsto : tipo === 'comisiones' ? mes.previsto_comisiones : 0;
  if (importeAuto) importe.value = previsto ? String(previsto).replace('.', ',') : '';

  const f = $('ingreso-fecha').value;
  const nombre = tipo.charAt(0).toUpperCase() + tipo.slice(1);
  $('ingreso-concepto').placeholder = f ? nombre + ' ' + NOMBRES_MES[Number(f.slice(5, 7)) - 1] : nombre;

  // Con la regla por tipo (fase 14), unas comisiones sin nómina ya no dejan fuera la nómina prevista: solo queda este aviso.
  const aviso = mes && tipo === 'nómina' && mes.nomina ? 'Este mes ya tiene una nómina apuntada.' : '';
  $('aviso-ingreso').textContent = aviso;
  mostrar('aviso-ingreso', !!aviso);
}

async function apuntarIngreso(e) {
  e.preventDefault();
  const importe = Math.round(Number($('ingreso-importe').value.replace(',', '.')) * 100) / 100;
  const fecha = $('ingreso-fecha').value;
  // Aviso rápido antes de enviar; quien decide de verdad es el servidor.
  if (!(importe > 0)) return estadoIngreso('Escribe un importe válido.', true);
  if (!fecha) return estadoIngreso('Pon el día en que entra.', true);

  const btn = $('apuntar-ingreso');
  btn.disabled = true;
  btn.textContent = 'Apuntando…';
  estadoIngreso('');
  try {
    const r = await api('ingreso', { tipo: tipoIngreso(), importe, fecha, mes: $('ingreso-mes').value,
      concepto: $('ingreso-concepto').value.trim() });
    $('form-ingreso').reset();
    importeAuto = true;
    mesAMano = false;
    $('nuevo-ingreso').open = false;
    // Fase 15: al apuntar la nómina, el restante del mes anterior pasa a este (o el motivo de que no).
    const arrastre = r.arrastre ? ' · ' + conSigno(r.arrastre.importe) + ' del ' + r.arrastre.concepto.toLowerCase()
      : r.motivo_arrastre ? ' · sin arrastre: ' + r.motivo_arrastre : '';
    trasAnadir('✓ ' + r.desc + arrastre);
  } catch (err) {
    estadoIngreso(err.message, true); // lo escrito se conserva para corregirlo
  } finally {
    btn.disabled = false;
    btn.textContent = 'Apuntar ingreso';
  }
}

/* ---------- Mes (fase 7), casillas de pagado (8.3) y caché de meses (8.4) ---------- */

let mesDatos = null;    // mes en pantalla (una respuesta de "mes", del servidor o de la caché)
let mesDestino = null;  // mes al que apuntan las flechas: cambia en cada toque, antes de que llegue la respuesta
let esperaMes = 0;      // temporizador de la petición
let peticionMes = 0;    // red de seguridad: si llegan respuestas desordenadas, solo vale la última

// Caché solo en memoria, mientras la app está abierta: un mes ya visto se pinta al instante y, a la vez,
// se pide al servidor; cuando llega, se repinta (enseña lo que tienes mientras compruebas si ha cambiado).
const cacheMes = new Map();   // etiqueta → respuesta de "mes"
const pagosMes = new Map();   // etiqueta → { cambios, enVuelo }: una respuesta pedida antes de marcar no pisa la casilla

// Los toques seguidos se agrupan: la petición sale cuando dejas de tocar. Cada petición reescribe
// Resumen!B1 en el servidor y espera su turno, así que pedir los meses intermedios solo retrasaría el final.
const MS_ESPERA_MES = 300;

const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function estadoMes(mensaje, esError = false) {
  $('estado-mes').textContent = mensaje;
  $('estado-mes').classList.toggle('error', esError);
}

// Pide un mes y lo guarda en la caché. Si mientras tanto se marcó una casilla de ese mes, la respuesta puede no traerla: manda la
// caché (vieja). Sin etiqueta, el servidor devuelve el mes por defecto.
async function pedirMes(etiqueta) {
  const cambios = etiqueta ? pagosDe(etiqueta).cambios : 0;
  const r = await api('mes', etiqueta ? { etiqueta } : {});
  const pagos = pagosDe(r.etiqueta);
  const vieja = !!etiqueta && cacheMes.has(r.etiqueta) && (pagos.cambios !== cambios || pagos.enVuelo > 0);
  if (!vieja) cacheMes.set(r.etiqueta, r);
  return { datos: cacheMes.get(r.etiqueta), vieja };
}

// Si el mes ya está en la caché, se ve al instante.
async function cargarMes(etiqueta) {
  clearTimeout(esperaMes);
  const n = ++peticionMes;
  const guardado = etiqueta ? cacheMes.get(etiqueta) : null;
  if (guardado) mostrarGuardado(guardado);
  else atenuarMes(true);
  try {
    const { datos, vieja } = await pedirMes(etiqueta);
    if (n !== peticionMes) return;
    mesDatos = datos;
    mesDestino = datos.etiqueta;
    estadoMes('');
    pintarMes(vieja ? 'caché' : 'servidor');
  } catch (err) {
    if (n !== peticionMes) return;
    estadoMes((guardado ? 'No se ha podido actualizar: ' : '') + err.message, true);
    // Vuelve al mes que se está viendo: el título no puede quedarse en uno que no ha cargado.
    mesDestino = mesDatos ? mesDatos.etiqueta : null;
    if (mesDatos) pintarTituloMes(mesDatos.etiqueta);
  } finally {
    if (n === peticionMes) {
      atenuarMes(false);
      actualizarNavMes();
    }
  }
}

// Flechas y «Hoy»: el título (o el mes entero, si está en la caché) cambia al instante y la petición
// sale al dejar de tocar.
function irAMes(etiqueta) {
  cerrarEditor(false);
  cortarMudanza();
  peticionMes++; // la respuesta que esté en camino ya no es la del mes que quieres ver
  mesDestino = etiqueta;
  const guardado = cacheMes.get(etiqueta);
  if (guardado) mostrarGuardado(guardado);
  else {
    pintarTituloMes(etiqueta);
    actualizarNavMes();
    atenuarMes(true);
  }
  clearTimeout(esperaMes);
  esperaMes = setTimeout(() => cargarMes(etiqueta), MS_ESPERA_MES);
}

function mostrarGuardado(datos) {
  mesDatos = datos;
  pintarMes('caché');
  atenuarMes(false);
  estadoMes('Actualizando…');
}

function pagosDe(etiqueta) {
  if (!pagosMes.has(etiqueta)) pagosMes.set(etiqueta, { cambios: 0, enVuelo: 0 });
  return pagosMes.get(etiqueta);
}

function moverMes(paso) {
  const i = mesDatos.meses.indexOf(mesDestino);
  const destino = mesDatos.meses[i + paso];
  if (destino) irAMes(destino);
}

// Las flechas nunca se bloquean mientras carga; solo en los extremos de la lista de meses.
function actualizarNavMes() {
  const meses = mesDatos ? mesDatos.meses : [];
  const i = meses.indexOf(mesDestino);
  $('mes-anterior').disabled = i <= 0;
  $('mes-siguiente').disabled = i < 0 || i >= meses.length - 1;
  mostrar('mes-hoy', !!mesDatos && mesDestino !== mesDatos.por_defecto);
}

function atenuarMes(activo) {
  if (activo) estadoMes('Cargando…');
  $('mes-restante').classList.toggle('cargando', activo);
  $('mes-cifras').classList.toggle('cargando', activo);
  $('zona-depositos').classList.toggle('cargando', activo);
}

function pintarTituloMes(etiqueta) {
  const [nombre, nomina] = partirEtiqueta(etiqueta);
  $('mes-nombre').textContent = nombre;
  $('mes-nomina').textContent = nomina;
}

// "Noviembre 2026 (nómina de octubre)" → ["Noviembre 2026", "nómina de octubre"]
function partirEtiqueta(etiqueta) {
  const m = /^(.*?)\s*\((.*)\)\s*$/.exec(etiqueta);
  return m ? [m[1], m[2]] : [etiqueta, ''];
}

// "2026-11-01" → "1 nov"
function fechaCorta(iso) {
  const [, mes, dia] = iso.split('-');
  return Number(dia) + ' ' + MESES_CORTOS[Number(mes) - 1];
}

function pintarMes(origen) {
  $('vista-inicio').classList.remove('sin-datos');   // fuera las siluetas de la primera carga
  const r = mesDatos;
  const c = r.cabecera;
  pintarTituloMes(r.etiqueta);
  actualizarNavMes();

  $('mes-ingreso').textContent = euros(c.ingreso);
  $('mes-origen').textContent = c.origen;
  $('mes-previsto').textContent = euros(c.total_previsto);
  $('mes-pendiente').textContent = euros(c.pendiente);
  // Fase 16: lo que apartas a ahorro sale de tu mes (o vuelve, si retiras más de lo que apartas). Ya viene restado.
  const ahorro = c.ahorro_mes || 0;
  mostrar('mes-ahorro', ahorro !== 0);
  $('mes-ahorro-texto').textContent = ahorro > 0 ? 'Apartado a ahorro' : 'Sacado del ahorro';
  $('mes-ahorro-importe').textContent = (ahorro > 0 ? '−' : '+') + euros(Math.abs(ahorro));
  cifraGrande($('mes-restante'), euros(c.restante));
  $('mes-restante').classList.toggle('negativo', c.restante < 0);
  nivelar('marea-mes', c.ingreso > 0 ? c.restante / c.ingreso : 0);   // la parte del ingreso que queda
  pintarReparto(r);

  // Moviendo los depósitos (fase 29) no se repintan: se perdería el que llevas en el dedo. Se repintan al terminar.
  if (depositosMoviendose()) repintarMesPendiente = origen;
  else pintarDepositos();
  repintarListaPanel();

  $('mes-pruebas').textContent = (origen === 'caché' ? 'desde caché' : 'del servidor') + ' · ' + r.ms + ' ms · cuadra ' +
    (r.cuadra ? '✅' : '❌');
  mostrar('mes-pruebas', modoPruebas());
}

/* ---------- Reparto del ingreso y comisiones previstas (fase 14) ---------- */

// Cerrado por defecto: se abre al tocar la cifra de Ingreso. Dentro, cada tipo (lo que cuenta: cobrado si hay, si no,
// previsto) y debajo cada ingreso apuntado (fase 12). La app no calcula: el reparto viene de la hoja (Resumen H2:K4).
const NOMBRES_TIPO = { 'nómina': ['Nómina', 'prevista', 'cobrada'], comisiones: ['Comisiones', 'previstas', 'cobradas'],
  extra: ['Extras', 'previstos', 'cobrados'], arrastre: ['Arrastre', '', ''] };
let repartoAbierto = false;
let editandoPrevisto = null;   // etiqueta del mes cuyo previsto se está cambiando

function pintarReparto(r) {
  const c = r.cabecera;
  $('mes-ingreso').setAttribute('aria-expanded', String(repartoAbierto));
  mostrar('mes-reparto', repartoAbierto && !!c.desglose);
  if (!c.desglose) return;   // backend anterior a la fase 14
  // Mientras se escribe un previsto no se repinta: una actualización de la caché borraría lo escrito.
  if (editandoPrevisto !== r.etiqueta) {
    $('reparto-tipos').replaceChildren(...c.desglose
      .filter((d) => d.tipo !== 'extra' || d.cobrado > 0)      // los extras no tienen previsto: solo si hay
      .filter((d) => d.tipo !== 'arrastre' || d.cobrado !== 0)  // el arrastre (fase 15), solo si hay; puede ser negativo
      .map((d) => d.tipo === 'arrastre' ? lineaArrastre(d, r) : lineaTipo(d, r.etiqueta)));
  }
  $('reparto-lineas').replaceChildren(...(r.ingresos || []).map((i) =>
    lineaMes(i.concepto || i.tipo, i.fecha ? fechaCorta(i.fecha) : '', i.importe)));
}

// «Nómina · prevista 1.000 € · cobrada 1.000 € ✓». Las comisiones salen siempre: desde aquí se pone su previsto.
// La nómina y las comisiones llevan «Cambiar previsto» (los extras no tienen previsto).
function lineaTipo(d, etiqueta) {
  const [nombre, prevista, cobrada] = NOMBRES_TIPO[d.tipo] || [d.tipo, 'previsto', 'cobrado'];
  const linea = crear('div', 'reparto-tipo');
  const detalle = [];
  if (d.tipo !== 'extra') detalle.push(prevista + ' ' + euros(d.previsto));
  detalle.push(d.cobrado > 0 ? cobrada + ' ' + euros(d.cobrado) : 'sin cobrar');
  linea.append(crear('span', 'reparto-nombre', nombre),
    crear('span', 'reparto-cuenta', euros(d.cuenta) + (d.cobrado > 0 ? ' ✓' : '')),
    crear('span', 'reparto-detalle', detalle.join(' · ')));
  if (d.tipo === 'nómina' || d.tipo === 'comisiones') {
    const cambiar = crear('button', 'reparto-cambiar', 'Cambiar previsto');
    cambiar.type = 'button';
    cambiar.addEventListener('click', () => linea.append(formPrevisto(d, etiqueta, cambiar)));
    linea.append(cambiar);
  }
  return linea;
}

// Campo de importe con Guardar y Cancelar. 0 quita el previsto. Si el servidor rechaza, el mensaje sale aquí mismo.
// En la nómina, «También los meses siguientes» (una subida de sueldo dura). Un formulario a la vez.
function formPrevisto(d, etiqueta, boton) {
  editandoPrevisto = etiqueta;
  const botones = document.querySelectorAll('.reparto-cambiar');
  botones.forEach((b) => { b.disabled = true; });
  const form = crear('form', 'reparto-editar');
  const campo = crear('input', 'campo-importe');
  campo.inputMode = 'decimal';
  campo.autocomplete = 'off';
  campo.value = d.previsto ? String(d.previsto).replace('.', ',') : '';
  campo.placeholder = '0';
  const nombre = d.tipo === 'nómina' ? 'Nómina prevista' : 'Comisiones previstas';
  campo.setAttribute('aria-label', nombre);
  const guardar = crear('button', 'btn-suave', 'Guardar');
  guardar.type = 'submit';
  const cancelar = crear('button', 'btn-suave', 'Cancelar');
  cancelar.type = 'button';
  const mensaje = crear('p', 'estado error');
  form.append(campo, guardar, cancelar);
  const siguientes = crear('input');
  if (d.tipo === 'nómina') {
    siguientes.type = 'checkbox';
    const etiquetaSiguientes = crear('label', 'reparto-siguientes');
    etiquetaSiguientes.append(siguientes, crear('span', null, 'También los meses siguientes'));
    form.append(etiquetaSiguientes);
  }
  form.append(mensaje);
  const cerrar = () => {
    editandoPrevisto = null;
    form.remove();
    botones.forEach((b) => { b.disabled = false; });
  };
  cancelar.addEventListener('click', cerrar);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const texto = campo.value.trim();
    if (!texto) return (mensaje.textContent = 'Escribe un importe (0 para quitarlo).');
    guardar.disabled = true;
    guardar.textContent = 'Guardando…';
    mensaje.textContent = '';
    // Cuenta como un cambio del mes: una respuesta de «mes» pedida antes ya no vale (como al marcar un pago, 8.4).
    const cambios = pagosDe(etiqueta);
    cambios.cambios++;
    cambios.enVuelo++;
    try {
      const params = { etiqueta, tipo: d.tipo, importe: texto };
      if (siguientes.checked) params.siguientes = true;
      const r = await api('previsto', params);
      cerrar();
      const mes = partirEtiqueta(etiqueta)[0].split(' ')[0].toLowerCase();
      const otros = (r.meses_cambiados || 1) - 1;
      notificar(nombre + ' de ' + mes + ': ' + euros(r.anterior) + ' → ' + euros(r.importe) +
        (otros ? ' (y ' + (otros === 1 ? 'el mes siguiente' : 'los ' + otros + ' meses siguientes') + ')' : ''), false);
      // Los meses siguientes guardados en la caché ya no valen: se vuelven a pedir al visitarlos.
      if (otros && r.mes) r.mes.meses.slice(r.mes.meses.indexOf(etiqueta) + 1).forEach((m) => cacheMes.delete(m));
      ponerMesRecalculado(etiqueta, r.mes);
    } catch (err) {
      mensaje.textContent = err.message;   // lo escrito se conserva para corregirlo
      guardar.disabled = false;
      guardar.textContent = 'Guardar';
    } finally {
      cambios.enVuelo--;
    }
  });
  setTimeout(() => campo.focus(), 0);
  return form;
}

// El mes ya recalculado que trae la respuesta (previsto y arrastre): a la caché y, si es el que se ve, a la pantalla.
function ponerMesRecalculado(etiqueta, mes) {
  if (mes) {
    cacheMes.set(etiqueta, mes);
    if (mesDestino === etiqueta) {
      mesDatos = mes;
      pintarMes('servidor');
    }
  } else if (mesDestino === etiqueta) {
    cargarMes(etiqueta);
  }
}

// «Arrastre · Restante de octubre · +86,00 €» con «Recalcular» (fase 15). El importe lo calcula la hoja, no la app:
// es una foto del restante real del mes anterior al apuntar la nómina; si luego cambia un gasto de ese mes, se recalcula.
function lineaArrastre(d, r) {
  const fila = (r.ingresos || []).filter((i) => i.tipo === 'arrastre')[0];
  const linea = crear('div', 'reparto-tipo');
  linea.append(crear('span', 'reparto-nombre', 'Arrastre'),
    crear('span', 'reparto-cuenta' + (d.cuenta < 0 ? ' negativo' : ''), conSigno(d.cuenta)),
    crear('span', 'reparto-detalle', fila ? fila.concepto : 'del mes anterior'));
  const boton = crear('button', 'reparto-cambiar', 'Recalcular');
  boton.type = 'button';
  const mensaje = crear('p', 'estado error reparto-mensaje');
  boton.addEventListener('click', async () => {
    boton.disabled = true;
    boton.textContent = 'Recalculando…';
    mensaje.textContent = '';
    const cambios = pagosDe(r.etiqueta);   // cuenta como un cambio del mes, como guardar un previsto
    cambios.cambios++;
    cambios.enVuelo++;
    try {
      const x = await api('arrastre', { etiqueta: r.etiqueta });
      notificar(x.concepto + ': ' + (x.anterior === x.importe ? euros(x.importe) + ' (sin cambios)'
        : conSigno(x.anterior) + ' → ' + conSigno(x.importe)), false);
      ponerMesRecalculado(r.etiqueta, x.mes);
    } catch (err) {
      mensaje.textContent = err.message;
      boton.disabled = false;
      boton.textContent = 'Recalcular';
    } finally {
      cambios.enVuelo--;
    }
  });
  linea.append(boton, mensaje);
  return linea;
}

// 86 → «+86,00 €»; −50 → «-50,00 €» (el arrastre puede ser de los dos signos).
function conSigno(n) {
  return (n > 0 ? '+' : '') + euros(n);
}

function alternarReparto() {
  repartoAbierto = !repartoAbierto;
  if (mesDatos) pintarReparto(mesDatos);
}

// Fase 17: una regla con varias veces en el mes llega como una línea por vez («1.ª vez», «2.ª semana»), cada una con su
// casilla y el importe de una vez. Las de una sola vez no llevan nada (o «× N» si viniera de un backend anterior).
function textoVez(g) {
  if (g.vez) return g.vez + '.ª ' + (g.frecuencia === 'semanal' ? 'semana' : 'vez');
  return g.veces > 1 ? '× ' + g.veces : '';
}

/* ---------- Depósitos (fase 29) ---------- */

// Cada categoría es un depósito: el agua es lo ya gastado de lo previsto. Al tocarlo sube el panel con sus gastos por días. Fase 30: el
// ahorro (siempre) y las categorías con presupuesto van fijos; el resto son frascos en una fila que se desliza. El icono, el orden y
// el movimiento están en depositos.js.
const AGUA_ATRAS = 'M0 14C70 0 130 0 200 14S330 28 400 14V400H0Z';
const AGUA_DELANTE = 'M0 10C60 22 140 22 200 10S340-2 400 10V400H0Z';
const NIVEL_LLENO = 61;       // % de la altura con todo gastado: el agua no llega a tapar el nombre. Si te pasas, se desborda.

// Sin orden guardado: el ahorro, las categorías con presupuesto y el resto, como en la hoja.
function depositosPorDefecto() {
  const ks = mesDatos.categorias;
  return [ID_AHORRO, ...ks.filter((k) => k.presupuesto > 0).map((k) => k.nombre), ...ks.filter((k) => !(k.presupuesto > 0)).map((k) => k.nombre)];
}

function pintarDepositos() {
  const zona = $('zona-depositos');
  const foco = zona.contains(document.activeElement) ? document.activeElement.closest('.deposito') : null;
  const items = ordenarDepositos(depositosPorDefecto()).map((id) => {
    const k = mesDatos.categorias.find((x) => x.nombre === id);
    return { id, k, fijo: !k || k.presupuesto > 0 };
  });
  $('depositos-fijos').replaceChildren(...items.filter((x) => x.fijo).map((x) => {
    const d = x.k ? depositoCategoria(x.k) : depositoAhorro();
    d.dataset.ancho = 'si';
    d.classList.add('entero');
    return d;
  }));
  const fila = items.filter((x) => !x.fijo).map((x) => x.k);
  $('depositos-fila').replaceChildren(...fila.map(depositoCategoria));
  mostrar('titulo-fila', fila.length > 0);
  $('suma-fila').textContent = euros(Math.round(fila.reduce((s, k) => s + k.total, 0) * 100) / 100);
  if (!mesDatos.categorias.length) $('depositos-fijos').append(crear('p', 'vacio', 'Este mes no tiene gastos previstos.'));
  if (foco) {
    const nuevo = zona.querySelector('.deposito[data-deposito="' + CSS.escape(foco.dataset.deposito) + '"] .deposito-boton');
    if (nuevo) nuevo.focus({ preventScroll: true });
  }
}

// La parte común: agua hasta el nivel (en %), icono, nombre, cifra y nota.
function deposito(id, nombre, icono, cifra, nota, nivel) {
  const d = crear('article', 'deposito');
  d.dataset.deposito = id;
  d.dataset.nombre = nombre;
  // Fuera, dónde está (lo mueve depositos.js); dentro, lo que se ve (tiembla y crece con CSS).
  const cuerpo = crear('div', 'deposito-cuerpo');
  const boton = crear('button', 'deposito-boton');
  boton.type = 'button';
  boton.setAttribute('aria-haspopup', 'dialog');
  boton.append(cabezaDeposito(nombre, icono), pieDeposito(cifra, nota));
  cuerpo.append(aguaDeposito(nivel), boton);
  d.append(cuerpo);
  return d;
}

function aguaDeposito(nivel) {
  const agua = crear('div', 'agua');
  agua.setAttribute('aria-hidden', 'true');
  agua.style.setProperty('--nivel-deposito', Math.max(5, nivel).toFixed(1) + '%');
  agua.append(trazoSvg(AGUA_ATRAS, '0 0 400 400'), trazoSvg(AGUA_DELANTE, '0 0 400 400'));
  return agua;
}

function cabezaDeposito(nombre, icono) {
  const cabeza = crear('span', 'deposito-nombre');
  cabeza.append(icono ? trazoSvg(ICONOS_DEPOSITO[icono], '0 0 24 24') : crear('span', 'deposito-inicial', nombre[0].toUpperCase()),
    crear('span', null, nombre));
  return cabeza;
}

function pieDeposito(cifra, nota) {
  const pie = crear('span', 'deposito-pie');
  pie.append(crear('strong', null, cifra), crear('span', 'deposito-nota', nota));
  return pie;
}

function sumaImportes(l) {
  return Math.round(l.reduce((s, x) => s + x.importe, 0) * 100) / 100;
}

// Lo que enseña el depósito de una categoría: { gastado, notas, nivel, pasado }.
function resumenCategoria(k) {
  const lineas = [...k.reglas.filter((g) => g.tipo !== 'presupuesto' && !g.sin_cargo), ...k.movimientos];
  const suma = sumaImportes;
  const gastado = suma(lineas);
  const porPagar = lineas.filter((x) => !x.pagado).length;
  const conTope = k.presupuesto > 0;
  const pasado = conTope && k.puntuales > k.presupuesto;

  const notas = [];
  if (pasado) notas.push('Te has pasado ' + euros(Math.round((k.puntuales - k.presupuesto) * 100) / 100));
  else if (conTope) notas.push('Quedan ' + euros(k.disponible) + ' de ' + euros(k.presupuesto));
  if (porPagar) notas.push(porPagar + ' por pagar');
  if (!notas.length) notas.push(lineas.length ? lineas.length + (lineas.length === 1 ? ' gasto' : ' gastos') : 'Este mes no');

  // Con presupuesto, lo gastado de lo previsto; sin él, lo pagado de lo que hay.
  const parte = conTope ? gastado / k.total : gastado > 0 ? suma(lineas.filter((x) => x.pagado)) / gastado : 0;
  return { gastado, nota: notas.join(' · '), nivel: pasado ? 100 : NIVEL_LLENO * Math.min(1, parte), pasado };
}

function depositoCategoria(k) {
  const { icono, tono } = aspectoDeposito(k.nombre);
  const { gastado, nota, nivel, pasado } = resumenCategoria(k);
  const d = deposito(k.nombre, k.nombre, icono, euros(gastado), nota, nivel);
  d.classList.add('tono-' + tono);
  d.classList.toggle('pasado', pasado);
  d.querySelector('button').addEventListener('click', () => abrirCategoria(k.nombre));
  return d;
}

// Sus gastos, en el panel. Se busca la categoría cada vez que se pinta: los datos pueden haber cambiado debajo.
function abrirCategoria(nombre) {
  const actual = () => mesDatos.categorias.find((k) => k.nombre === nombre);
  abrirListaPanel({
    titulo: nombre,
    sub: () => {
      if (!actual()) return 'Este mes no';
      const { gastado, nota } = resumenCategoria(actual());
      return euros(gastado) + ' · ' + nota;
    },
    contenido: () => (actual() ? dentroDeposito(actual(), mesDatos) : crear('p', 'vacio', 'Este mes no tiene gastos.'))
  });
}

// Lo que hay dentro: el presupuesto, los cargos fijos y los gastos por días, del más reciente al más antiguo.
function dentroDeposito(k, datos) {
  const dentro = crear('div', 'panel-lista');
  const grupo = (titulo, filas, total) => {
    const g = crear('section', 'dia-mes');
    const cab = crear('h4', null, titulo);
    if (total != null) cab.append(crear('span', null, euros(total)));
    g.append(cab, ...filas);
    dentro.append(g);
  };
  const suma = sumaImportes;
  const presupuestos = k.reglas.filter((g) => g.tipo === 'presupuesto');
  if (presupuestos.length) grupo('Presupuesto del mes', presupuestos.map((g) => lineaGasto(g, '', () => editorReglaMes(g, datos), datos, false)));

  // Fase 17: una regla de varias veces trae una línea por vez, con su casilla; todas abren el editor de la regla.
  const fijos = k.reglas.filter((g) => g.tipo !== 'presupuesto');
  if (fijos.length) grupo('Cargos fijos', fijos.map((g) => lineaGasto(g,
    [g.fecha_cargo ? fechaCorta(g.fecha_cargo) : (g.vez ? '' : 'cada semana'), textoVez(g), textoNotaMes(g)].filter((x) => x).join(' · '),
    () => editorReglaMes(g, datos), datos)), fijos.length > 1 ? suma(fijos) : null);

  const porDia = new Map();
  k.movimientos.slice().reverse().forEach((m) => porDia.set(m.fecha, [...(porDia.get(m.fecha) || []), m]));
  porDia.forEach((ms, fecha) => grupo(nombreDia(fecha), ms.map((m) => lineaGasto(m, '', () => editorMovimientoMes(m, k.nombre), datos)),
    ms.length > 1 ? suma(ms) : null));
  return dentro;
}

function editorMovimientoMes(m, categoria) {
  return editorRegistro({ id: m.id, concepto: m.concepto, importe: m.importe, categoria, fecha: m.fecha }, 'Movimientos');
}

// "2026-12-26" → «Hoy», «Ayer» o «Sábado 26 dic».
function nombreDia(iso) {
  const [a, m, d] = iso.split('-').map(Number);
  const dia = new Date(a, m - 1, d);
  const hoy = new Date();
  const dias = Math.round((new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()) - dia) / 864e5);
  if (dias === 0) return 'Hoy';
  if (dias === 1) return 'Ayer';
  const semana = dia.toLocaleDateString('es-ES', { weekday: 'long' });
  return semana[0].toUpperCase() + semana.slice(1) + ' ' + fechaCorta(iso);
}

// Un gasto: tocarlo abre su editor. Solo lo que falta por pagar lleva casilla; lo pagado se desmarca desde el editor.
// datos: la respuesta de «mes» de la que sale (en el calendario puede ser la del mes siguiente).
function lineaGasto(g, detalle, crearEditor, datos, pagable = !g.sin_cargo) {
  const linea = crear('div', 'gasto-mes');
  if (pagable && (!g.pagado || g.guardando)) {
    const zona = crear('label', 'gasto-casilla');
    const casilla = entrada('checkbox', '');
    casilla.checked = g.pagado;
    casilla.disabled = !!g.guardando;
    casilla.setAttribute('aria-label', 'Marcar ' + g.concepto + ' como pagado');
    casilla.addEventListener('change', () => marcarPago(datos, g, casilla.checked));
    zona.append(casilla);
    linea.append(zona);
    linea.classList.add('por-pagar');
  }
  const boton = crear('button');
  boton.type = 'button';
  const nombre = crear('span', 'gasto-nombre', g.concepto);
  if (detalle) nombre.append(crear('small', null, detalle));
  boton.append(nombre, crear('span', 'gasto-importe', g.sin_cargo ? '—' : euros(g.importe)));
  boton.addEventListener('click', () => abrirEditorMes(g, crearEditor, datos, pagable));
  linea.append(boton);
  return linea;
}

/* ---------- El depósito del ahorro ---------- */

// Los totales, el progreso y la cuota vienen de la hoja (acción «ahorros»), como en la pestaña Ahorro. En una cuenta conjunta
// los dos ven el mismo depósito.
let ahorroFallo = false;

async function pedirAhorroMes() {
  try {
    datosAhorro = await api('ahorros');
    ahorroFallo = false;
    pintarAhorro();
  } catch (err) {
    ahorroFallo = true;   // se queda lo que hubiera: el mes no depende del ahorro
  }
  repintarDepositos();
}

// Si «Inicio» está a la vista. Moviéndolos, al terminar.
function repintarDepositos() {
  if (!mesDatos || vistaActual !== 'inicio') return;
  if (depositosMoviendose()) repintarMesPendiente = repintarMesPendiente || 'caché';
  else pintarDepositos();
}

function depositoAhorro() {
  const a = datosAhorro;
  const o = a && a.objetivo;
  const nota = !a ? (ahorroFallo ? 'No se ha podido cargar' : 'Cargando…')
    : o ? Math.round(o.progreso || 0) + ' % de ' + euros(o.importe) : 'Ponte un objetivo';
  const d = deposito(ID_AHORRO, 'Ahorro' + (o ? ' · ' + o.nombre : ''), 'hucha', a ? euros(a.total) : '—', nota,
    o ? Math.min(100, o.progreso || 0) : a ? 30 : 0);
  d.classList.add('deposito-ahorro');
  if (o) d.firstChild.append(marcasDeposito());
  d.querySelector('button').addEventListener('click', () => (datosAhorro ? abrirAhorroMes() : pedirAhorroMes()));
  return d;
}

function marcasDeposito() {
  const marcas = crear('div', 'marcas');
  marcas.setAttribute('aria-hidden', 'true');
  [25, 50, 75].forEach((n) => {
    const m = crear('i', n === 50 ? 'media' : null, n === 50 ? '50 %' : null);
    m.style.setProperty('--altura', n + '%');
    marcas.append(m);
  });
  return marcas;
}

// El panel del ahorro: lo de cada uno, lo que falta y aportar (la acción «ahorro», como en la pestaña).
function abrirAhorroMes() {
  const a = datosAhorro;
  const o = a.objetivo;
  const cuerpo = crear('div', 'editor');

  const cifras = crear('dl', 'panel-cifras');
  [['Inicial', a.inicial], ['Tú', a.yo], [a.conjunta ? a.conjunta.otro_visible : 'Pareja', a.pareja]].forEach(([texto, n]) => {
    const c = crear('div');
    c.append(crear('dt', null, texto), crear('dd', null, euros(n)));
    cifras.append(c);
  });
  const frases = [];
  if (o) frases.push(o.falta > 0 ? 'Faltan ' + euros(o.falta) + (o.al_mes ? ': ' + euros(o.al_mes) + ' al mes hasta el ' + fecha(o.fecha) : '') + '.' : 'Objetivo conseguido.');
  if (a.programado) frases.push('Programado: ' + conSigno(a.programado) + '.');
  cuerpo.append(cifras);
  if (frases.length) cuerpo.append(crear('p', 'ahorro-explica', frases.join(' ')));

  const importe = entrada('text', '');
  importe.inputMode = 'decimal';
  const mensaje = crear('p', 'estado');
  mensaje.setAttribute('role', 'status');
  const aportar = crear('button', 'btn-primario', 'Aportar hoy');
  aportar.type = 'button';
  aportar.addEventListener('click', async () => {
    const n = Math.round(Number(importe.value.replace(',', '.')) * 100) / 100;
    if (!(n > 0)) return avisarEn(mensaje, 'Escribe un importe válido.', true);
    aportar.disabled = true;
    avisarEn(mensaje, 'Apuntando…');
    try {
      const r = await api('ahorro', { tipo: 'aportación', quien: 'yo', importe: n, fecha: a.hoy, concepto: '' });
      cerrarPanel();
      notificar('✓ ' + r.desc + (r.mes ? ' · cuenta en ' + partirEtiqueta(r.mes)[0] : ''), true);
      aplicarAhorro(r);
      repintarDepositos();
      if (vistaActual === 'inicio') await cargarMes(mesDestino);   // lo aportado sale de tu mes
    } catch (err) {
      avisarEn(mensaje, err.message, true);
      aportar.disabled = false;
    }
  });
  const ver = crear('button', 'btn-borde', 'Ver movimientos y objetivo');
  ver.type = 'button';
  ver.addEventListener('click', () => irA('ahorro'));
  cuerpo.append(campo('Aportar (€)', importe), aportar, ver, mensaje);
  abrirPanel('Ahorro', o ? o.nombre + ' · ' + euros(a.total) + ' de ' + euros(o.importe) : euros(a.total) + ' en total', cuerpo);
}

/* ---------- Panel que sube desde abajo (fase 29) ---------- */

// volver: a dónde lleva la flecha de la cabecera (de un gasto, a la lista de la que salió); sin ella, no hay flecha.
let volverPanel = null;
let listaPanel = null;   // la lista que se ve: { titulo, sub(), contenido() }

function abrirPanel(titulo, sub, contenido, volver = null) {
  listaPanel = null;
  volverPanel = volver;
  mostrar('panel-volver', !!volver);
  $('panel-titulo').textContent = titulo;
  $('panel-sub').textContent = sub;
  $('panel-cuerpo').replaceChildren(contenido);
  const p = $('panel');
  if (!p.open) p.showModal();
  p.scrollTop = 0;
  $('panel-titulo').focus({ preventScroll: true });   // el foco, en el título: en un campo abriría el teclado
}

// Los gastos de una categoría o de un día. Marcar uno como pagado, o que lleguen datos nuevos, la repinta en su sitio.
function abrirListaPanel(lista) {
  abrirPanel(lista.titulo, lista.sub(), lista.contenido());
  listaPanel = lista;
}

function repintarListaPanel() {
  if (!listaPanel || !$('panel').open) return;
  $('panel-sub').textContent = listaPanel.sub();
  $('panel-cuerpo').replaceChildren(listaPanel.contenido());
}

function cerrarPanel() {
  listaPanel = null;
  if ($('panel').open) $('panel').close();
}

// Un panel (dialog) se cierra con su botón, tocando fuera, con Escape o deslizándolo hacia abajo desde la cabecera.
const CIERRE_PANEL_PX = 90;

function prepararPanel(panel, agarre, alCerrar) {
  let inicio = null;   // y donde empezó el gesto
  const soltar = (e) => {
    if (inicio == null) return;
    const cerrar = e.type === 'pointerup' && e.clientY - inicio > CIERRE_PANEL_PX;
    inicio = null;
    panel.classList.remove('arrastrando');
    if (cerrar) panel.close();
    panel.style.removeProperty('--bajada');
  };
  agarre.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    inicio = e.clientY;
    panel.classList.add('arrastrando');
    agarre.setPointerCapture(e.pointerId);
  });
  agarre.addEventListener('pointermove', (e) => {
    if (inicio != null) panel.style.setProperty('--bajada', Math.max(0, e.clientY - inicio) + 'px');
  });
  agarre.addEventListener('pointerup', soltar);
  agarre.addEventListener('pointercancel', soltar);
  agarre.querySelector('[data-cerrar]').addEventListener('click', () => panel.close());
  panel.addEventListener('click', (e) => { if (e.target === panel) panel.close(); });
  // El aviso llega un poco después: si entre medias se abrió otra cosa, no es para ella.
  panel.addEventListener('close', () => { if (!panel.open) alCerrar(); });
  sujetarFondo(panel);
}

// Con un panel abierto, la página de detrás no se mueve. Sin teclado basta con cortar el gesto que el panel no puede usar. Con el
// teclado de iOS, no: cualquier gesto que se le deje al navegador puede mover también la página. Ahí no se le deja ninguno, y el
// panel lo desliza este código, con su inercia.
const FRENO_MS = 325;   // cuánto dura la inercia; la de iOS es parecida

function sujetarFondo(panel) {
  let inicio = null;   // { y, posicion } al apoyar el dedo
  let ultimo = null;   // { y, t } del último movimiento
  let velocidad = 0;   // px por ms
  let bucle = 0;

  panel.addEventListener('touchstart', (e) => {
    cancelAnimationFrame(bucle);
    const y = e.touches[0].clientY;
    inicio = { y, posicion: panel.scrollTop };
    ultimo = { y, t: e.timeStamp };
    velocidad = 0;
  }, { passive: true });

  panel.addEventListener('touchmove', (e) => {
    if (!inicio || !e.cancelable) return;
    const y = e.touches[0].clientY;
    const fuera = inicio.y < panel.getBoundingClientRect().top || e.target.closest('.panel-agarre');
    if (!document.documentElement.classList.contains('con-teclado')) {
      const queda = y < inicio.y ? panel.scrollHeight - panel.clientHeight - panel.scrollTop : panel.scrollTop;
      if (fuera || queda < 1) e.preventDefault();
      return;
    }
    e.preventDefault();
    if (fuera) return;
    panel.scrollTop = inicio.posicion + inicio.y - y;
    const ms = e.timeStamp - ultimo.t;
    if (ms > 0) velocidad = (ultimo.y - y) / ms;
    ultimo = { y, t: e.timeStamp };
  }, { passive: false });

  panel.addEventListener('touchend', (e) => {
    const parado = !ultimo || e.timeStamp - ultimo.t > 60;   // se detuvo antes de levantar el dedo
    inicio = null;
    if (parado || !velocidad) return;
    let posicion = panel.scrollTop;
    let antes = performance.now();
    const seguir = (ahora) => {
      const ms = Math.max(0, ahora - antes);
      antes = ahora;
      posicion += velocidad * ms;
      velocidad *= Math.exp(-ms / FRENO_MS);
      panel.scrollTop = posicion;
      const tope = posicion < 0 || posicion > panel.scrollHeight - panel.clientHeight;
      if (panel.open && !tope && Math.abs(velocidad) > 0.02) bucle = requestAnimationFrame(seguir);
    };
    bucle = requestAnimationFrame(seguir);
  });
}

// El teclado de iOS se pone encima de la página sin encogerla. El panel se ajusta a lo que queda a la vista, para poder llegar a
// todos sus campos y a «Guardar» deslizando solo el panel.
const MIN_TECLADO_PX = 120;

function ajustarAlTeclado() {
  const v = window.visualViewport;
  const raiz = document.documentElement;
  const hay = v.scale === 1 && raiz.clientHeight - v.height > MIN_TECLADO_PX;
  const antes = raiz.classList.contains('con-teclado');
  raiz.classList.toggle('con-teclado', hay);
  if (!hay) return;
  raiz.style.setProperty('--visto-arriba', v.offsetTop + 'px');
  raiz.style.setProperty('--visto-alto', v.height + 'px');
  const campo = document.activeElement;
  if (!antes && campo.closest('.panel')) campo.scrollIntoView({ block: 'nearest' });   // al encoger, pudo quedar fuera
}

if (window.visualViewport) ['resize', 'scroll'].forEach((t) => window.visualViewport.addEventListener(t, ajustarAlTeclado));

/* ---------- Editar, en el panel (fases 22 y 31) ---------- */

// Un gasto, una regla, un ingreso, un movimiento de ahorro o uno del banco: el editor siempre sube en el panel, y los avisos salen
// debajo de él. Al terminar se cierra y se piden los datos otra vez.
let mensajeEditor = null;         // el <p> de los avisos del editor abierto; null si no hay ninguno
let repintarMesPendiente = null;  // el origen del último pintado que se saltó mientras se movían los depósitos

// crearEditor se llama con los datos de «Registros» ya cargados (categorías, «hoy» del servidor, reglas), salvo que diga que no los
// necesita. antes: lo que va encima del editor. volver: a dónde lleva la flecha.
async function abrirEditor({ titulo, sub, crearEditor, antes = [], volver = null, conRegistros = true }) {
  const mensaje = crear('p', 'estado editor-mensaje');
  mensaje.setAttribute('role', 'status');
  mensajeEditor = mensaje;
  abrirPanel(titulo, sub, crear('p', 'estado', 'Cargando…'), volver);
  if (conRegistros && !registros) {
    try {
      await pedirRegistros();
    } catch (err) {
      if (mensajeEditor === mensaje) $('panel-cuerpo').replaceChildren(crear('p', 'estado error', err.message));
      return;
    }
    if (mensajeEditor !== mensaje) return;   // se cerró mientras cargaba
  }
  $('panel-cuerpo').replaceChildren(...antes, crearEditor(), mensaje);
}

function avisarEditor(texto, esError = false) {
  if (!mensajeEditor) return;
  avisarEn(mensajeEditor, texto, esError);
  if (texto) mensajeEditor.scrollIntoView({ block: 'nearest' });
}

// Lo que hace un botón de un editor: avisa, llama al servidor y, si va bien, cierra el panel con su Deshacer. Si falla, lo escrito
// se queda para corregirlo.
async function ejecutarEditor(btn, mensajeEspera, fn) {
  btn.disabled = true;
  avisarEditor(mensajeEspera);
  try {
    const r = await fn();
    cerrarEditor(false);
    repintarMesPendiente = null;
    notificar(r.desc, true);
    aplicarAhorro(r);   // si trae los totales del ahorro, ya se ven
    await refrescarTodo();
  } catch (err) {
    avisarEditor(err.message, true);
    btn.disabled = false;
  }
}

// Un gasto de «Inicio» o de «Mes»: desde la lista de su categoría o de su día, a la que vuelve la flecha.
function abrirEditorMes(g, crearEditor, datos, pagable) {
  const lista = listaPanel;
  abrirEditor({
    titulo: g.concepto,
    sub: g.fecha ? nombreDia(g.fecha) : g.tipo === 'presupuesto' ? 'Presupuesto de cada mes' : 'Cargo fijo' + (g.vez ? ' · ' + textoVez(g) : ''),
    antes: pagable ? [casillaPagado(g, datos)] : [],
    crearEditor,
    volver: lista && (() => {
      mensajeEditor = null;
      abrirListaPanel(lista);
    })
  });
}

// Marcar o desmarcar como pagado, al momento y sin «Guardar cambios».
function casillaPagado(g, datos) {
  const etiqueta = crear('label', 'ajuste panel-pagado', 'Pagado');
  const casilla = entrada('checkbox', '');
  casilla.checked = g.pagado;
  casilla.disabled = !!g.guardando;
  casilla.dataset.pago = g.id;
  casilla.addEventListener('change', () => marcarPago(datos, g, casilla.checked));
  etiqueta.append(casilla);
  return etiqueta;
}

// repintar = false cuando enseguida se va a pintar otra cosa (otro mes, otra pestaña).
function cerrarEditor(repintar = true) {
  mensajeEditor = null;
  cerrarPanel();
  if (repintar) repintarLoPendiente();
}

function repintarLoPendiente() {
  if (!repintarMesPendiente || !mesDatos || depositosMoviendose()) return;
  const origen = repintarMesPendiente;
  repintarMesPendiente = null;
  pintarMes(origen);
}

// La regla con sus datos de siempre (importe de cada vez, veces, categoría), los de «Mis registros». Fase 24: en «Mes», un
// cambio de importe es «Desde <mes> en adelante» (un cambio de precio desde el cargo de la regla en el mes visto; las
// semanales, desde el día 1) o «Estaba mal desde el principio» (la corrección), sin casilla de fecha. Una regla que ya
// terminó no está en esa lista: no se edita aquí.
function editorReglaMes(g, datos) {
  const id = g.base || g.id;
  const regla = registros.recurrentes.filter((x) => x.id === id)[0];
  if (!regla) {
    const aviso = crear('div', 'editor');
    aviso.append(crear('p', 'aviso', 'Esta regla ya terminó: solo se editan aquí las que siguen activas. Para cambiarla, ' +
      'búscala en la pestaña Recurrentes de la hoja.'));
    return aviso;
  }
  // Fases 23 y 24: en los mensuales que no son presupuesto (traen veces_normales), las veces y el importe solo de este mes.
  const soloMes = g.veces_normales != null ? { etiqueta: datos.etiqueta, linea: g } : null;
  const desdeMes = { etiqueta: datos.etiqueta, fecha: g.fecha_cargo || datos.mes_inicio };
  return editorRegistro(regla, 'Recurrentes', { desdeMes, soloMes });
}

// "2026-11-12" + 3 → "2026-11-15" (días de calendario, sin zona horaria).
function sumarDias(iso, dias) {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

// Un ingreso en el reparto de la cabecera.
function lineaMes(concepto, cuando, importe) {
  const linea = crear('div', 'linea-mes');
  linea.append(crear('span', 'linea-concepto', concepto), crear('span', 'linea-fecha', cuando), crear('span', 'linea-importe', euros(importe)));
  return linea;
}

// Fases 23 y 24: bajo el nombre, solo en la primera línea de una regla con excepción este mes: «1 vez este mes · normalmente
// 2», «65 € este mes · normalmente 40 €» o, con las dos cosas, «1 × 15 € este mes · normalmente 2 × 12 €» (corta: sin
// «,00» en los importes redondos).
function textoNotaMes(g) {
  if (g.sin_cargo) return 'este mes no · normalmente ' + g.veces_normales;   // excepción de 0 veces (fase 23)
  if ((g.excepcion == null && g.importe_excepcion == null) || (g.vez && g.vez > 1)) return '';
  const corto = (n) => (Number.isInteger(n) ? n + ' €' : euros(n));
  if (g.importe_excepcion == null) return textoVecesMes(g.excepcion) + ' este mes · normalmente ' + g.veces_normales;
  if (g.excepcion == null) return corto(g.importe_excepcion) + ' este mes · normalmente ' + corto(g.importe_normal);
  return g.excepcion + ' × ' + corto(g.importe_excepcion) + ' este mes · normalmente ' + g.veces_normales + ' × ' + corto(g.importe_normal);
}

function textoVecesMes(n) {
  return n + (n === 1 ? ' vez' : ' veces');
}

// Marcado optimista: la casilla y el pendiente cambian al instante; si el servidor falla, vuelven atrás.
// Se cambian los datos del mes (los de la caché) y desde ellos la pantalla, que puede haberse repintado.
async function marcarPago(datos, g, pagado) {
  // La línea que se tocó puede ser de una respuesta anterior: se cambian los datos que se ven ahora.
  datos = cacheMes.get(datos.etiqueta) || datos;
  g = datos.categorias.flatMap((k) => [...k.reglas, ...k.movimientos]).find((x) => x.id === g.id) || g;
  const pagos = pagosDe(datos.etiqueta);
  pagos.cambios++;
  pagos.enVuelo++;
  g.guardando = true; // una petición por casilla: dos toques rápidos podrían llegar desordenados
  aplicarPago(datos, g, pagado);
  try {
    await api('pagar', { etiqueta: datos.etiqueta, id: g.id, pagado });
  } catch (err) {
    aplicarPago(datos, g, !pagado);
    cerrarPanel();   // el aviso saldría por debajo
    notificar('No se ha podido marcar «' + g.concepto + '»: ' + err.message, false, true);
  } finally {
    g.guardando = false;
    pagos.cambios++;
    pagos.enVuelo--;
    pintarPago(datos, g);
  }
}

function aplicarPago(datos, g, pagado) {
  g.pagado = pagado;
  const c = datos.cabecera;
  c.pendiente = Math.round((c.pendiente + (pagado ? -g.importe : g.importe)) * 100) / 100;
  pintarPago(datos, g);
}

// Cambian el pendiente, el agua y la línea; y en el panel, la lista o la casilla del editor.
function pintarPago(datos, g) {
  const casilla = $('panel').querySelector('input[data-pago="' + CSS.escape(g.id) + '"]');
  if (casilla) {
    casilla.checked = g.pagado;
    casilla.disabled = !!g.guardando;
  }
  repintarListaPanel();
  if (vistaActual === 'calendario') pintarCalendario();
  if (datos !== mesDatos) return; // el pago es de otro mes: «Inicio» no cambia
  $('mes-pendiente').textContent = euros(datos.cabecera.pendiente);
  repintarDepositos();
}

/* ---------- Ahorro (fase 16) ---------- */

// La cuenta es conjunta: lo mío sale de mi mes (Resumen E8) y lo de la pareja solo suma al total. La app no calcula:
// totales, progreso y cuota al mes vienen de la hoja (pestaña Objetivos, H1:I10).
let datosAhorro = null;     // respuesta de "ahorros"
let editandoObjetivo = false;

function estadoAhorro(id, mensaje, esError = false) {
  $(id).textContent = mensaje;
  $(id).classList.toggle('error', esError);
}

async function cargarAhorro() {
  if (!datosAhorro) estadoAhorro('estado-ahorro', 'Cargando…');
  try {
    datosAhorro = await api('ahorros');
    estadoAhorro('estado-ahorro', '');
    pintarAhorro();
  } catch (err) {
    estadoAhorro('estado-ahorro', err.message, true);
  }
}

// Respuesta de ahorro, borrar_ahorro u objetivo: trae los totales ya recalculados y, si cambia, el mes afectado,
// que se quita de la caché de «Mes» para que no se vea con el restante de antes.
function aplicarAhorro(r) {
  if (r.mes) cacheMes.delete(r.mes);
  if (r.ahorros) {
    datosAhorro = r.ahorros;
    pintarAhorro();
  }
}

function pintarAhorro() {
  $('vista-ahorro').classList.remove('sin-datos');
  const a = datosAhorro;
  cifraGrande($('ahorro-total'), euros(a.total));
  nivelar('marea-ahorro', a.objetivo ? (a.objetivo.progreso || 0) / 100 : 0.3);   // sin objetivo, un nivel fijo
  $('ahorro-inicial').textContent = euros(a.inicial);
  $('ahorro-yo').textContent = euros(a.yo);
  $('ahorro-pareja').textContent = euros(a.pareja);
  // Fase 21: en una cuenta conjunta, la otra columna lleva el nombre de la otra persona y cada uno apunta lo suyo.
  const conjunta = a.conjunta || null;
  $('ahorro-pareja-nombre').textContent = conjunta ? conjunta.otro_visible : 'Pareja';
  mostrar('ahorro-quien-campo', !conjunta);
  if (conjunta) document.querySelector('input[name="ahorro-quien"][value="yo"]').checked = true;
  // Fase 19: lo programado (fecha futura) va aparte; el total solo cuenta lo que ya ha pasado.
  const hayProgramado = a.programado != null && a.programado !== 0;
  if (hayProgramado) {
    $('ahorro-programado').replaceChildren('Programado ', crear('strong', null, conSigno(a.programado)),
      ' · Con lo programado ', crear('strong', null, euros(a.con_programado)));
  }
  mostrar('ahorro-programado', hayProgramado);
  $('ahorro-fecha').max = unAnoDespues(a.hoy);
  if (!editandoObjetivo) pintarObjetivo();
  mostrar('saldo-inicial', !a.hay_inicial && (!conjunta || conjunta.titular));   // el saldo inicial es del titular
  $('lista-ahorros').replaceChildren(...(a.movimientos.length
    ? a.movimientos.map(tarjetaAhorro)
    : [crear('p', 'vacio', 'Todavía no hay movimientos de ahorro.')]));
  explicarAhorro();
}

// Tarjeta del objetivo activo: nombre, barra, porcentaje, lo que falta y, con fecha, cuánto al mes hasta entonces.
function pintarObjetivo() {
  const o = datosAhorro.objetivo;
  const t = $('ahorro-objetivo');
  const boton = crear('button', 'reparto-cambiar', o ? 'Cambiar objetivo' : 'Crear objetivo');
  boton.type = 'button';
  boton.addEventListener('click', () => formObjetivo(o));
  if (!o) {
    t.replaceChildren(crear('h3', null, 'Ponte un objetivo'),
      crear('p', 'ahorro-explica', 'Un nombre, un importe y, si quieres, una fecha: verás cuánto te falta y cuánto ahorrar al mes.'), boton);
    return;
  }
  const cab = crear('div', 'categoria-cabecera');
  cab.append(crear('h3', null, o.nombre), crear('span', 'categoria-total', euros(o.importe)));
  const progreso = o.progreso || 0;
  const barra = crear('div', 'presupuesto-barra');
  barra.setAttribute('role', 'progressbar');
  barra.setAttribute('aria-valuemin', '0');
  barra.setAttribute('aria-valuemax', '100');
  barra.setAttribute('aria-valuenow', String(Math.min(100, progreso)));
  const relleno = crear('span');
  relleno.style.width = Math.min(100, progreso) + '%';
  barra.append(relleno);
  // Fase 19: lo programado, como un tramo más claro a continuación de lo ya ahorrado.
  const conProgramado = o.progreso_con_programado;
  const tramo = conProgramado != null && conProgramado > progreso ? Math.min(100, conProgramado) - Math.min(100, progreso) : 0;
  if (tramo > 0) {
    const programado = crear('span', 'tramo-programado');
    programado.style.width = tramo + '%';
    if (progreso <= 0) programado.style.borderRadius = '999px';   // sin nada ahorrado aún, el tramo empieza en el borde
    barra.classList.add('con-programado');
    barra.append(programado);
  }
  const lineas = [progreso.toLocaleString('es-ES') + ' % · ' + (o.falta > 0 ? 'faltan ' + euros(o.falta) : '¡conseguido!')];
  if (conProgramado != null && conProgramado !== progreso) {
    lineas.push('Con lo programado: ' + conProgramado.toLocaleString('es-ES') + ' %');
  }
  if (o.fecha && o.falta > 0) {
    lineas.push(o.al_mes != null ? euros(o.al_mes) + '/mes hasta el ' + fecha(o.fecha) : 'La fecha (' + fecha(o.fecha) + ') ya ha pasado');
  }
  const caja = crear('div', 'presupuesto');
  caja.append(barra, ...lineas.map((l) => crear('p', 'presupuesto-texto', l)));
  t.replaceChildren(cab, caja, boton);
}

// Crear o cambiar el objetivo. Sin Deshacer (como los previstos): la notificación dice el antes y el después.
function formObjetivo(o) {
  editandoObjetivo = true;
  const form = crear('form', 'form-categoria');
  form.noValidate = true;
  const nombre = entrada('text', o ? o.nombre : '');
  nombre.maxLength = 40;
  nombre.autocomplete = 'off';
  const importe = entrada('text', o ? String(o.importe).replace('.', ',') : '');
  importe.inputMode = 'decimal';
  importe.autocomplete = 'off';
  const fechaObj = entrada('date', o && o.fecha ? o.fecha : '');
  const mensaje = crear('p', 'estado error reparto-mensaje');
  const guardar = crear('button', 'btn-primario', 'Guardar objetivo');
  guardar.type = 'submit';
  const cancelar = crear('button', 'btn-suave', 'Cancelar');
  cancelar.type = 'button';
  const botones = crear('div', 'objetivo-botones');
  botones.append(cancelar, guardar);
  form.append(crear('h3', null, o ? 'Cambiar objetivo' : 'Nuevo objetivo'), campo('Nombre', nombre), campo('Importe (€)', importe),
    campo('Fecha (opcional)', fechaObj), mensaje, botones);
  const cerrar = () => {
    editandoObjetivo = false;
    pintarObjetivo();
  };
  cancelar.addEventListener('click', cerrar);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!nombre.value.trim()) return (mensaje.textContent = 'Ponle un nombre al objetivo.');
    if (!importe.value.trim()) return (mensaje.textContent = 'Pon un importe.');
    guardar.disabled = true;
    guardar.textContent = 'Guardando…';
    mensaje.textContent = '';
    try {
      const r = await api('objetivo', { nombre: nombre.value.trim(), importe: importe.value.trim(), fecha: fechaObj.value || null });
      const texto = (x) => '«' + x.nombre + '» ' + euros(x.importe) + (x.fecha ? ' (' + fecha(x.fecha) + ')' : '');
      notificar(r.anterior ? 'Objetivo: ' + texto(r.anterior) + ' → ' + texto(r.objetivo) : 'Objetivo creado: ' + texto(r.objetivo), false);
      editandoObjetivo = false;
      aplicarAhorro(r);
    } catch (err) {
      mensaje.textContent = err.message;   // lo escrito se conserva para corregirlo
      guardar.disabled = false;
      guardar.textContent = 'Guardar objetivo';
    }
  });
  $('ahorro-objetivo').replaceChildren(form);
  setTimeout(() => nombre.focus(), 0);
}

function valorRadio(nombre) {
  return document.querySelector('input[name="' + nombre + '"]:checked').value;
}

// Debajo de «Quién»: qué le pasa a tu mes con este movimiento.
function explicarAhorro() {
  const tipo = valorRadio('ahorro-tipo');
  const quien = valorRadio('ahorro-quien');
  $('ahorro-explica').textContent = quien === 'pareja'
    ? 'Lo de tu pareja no toca tu mes: solo cambia el total ahorrado.'
    : tipo === 'aportación' ? 'Sale de tu mes: baja el restante y no pasa al mes siguiente.'
      : 'Vuelve a tu mes: sube el restante.';
  // Fase 19: con fecha futura queda programado.
  if (datosAhorro && $('ahorro-fecha').value > datosAhorro.hoy) {
    $('ahorro-explica').textContent += ' Con fecha futura queda programado: no suma al total hasta ese día' +
      (quien === 'yo' ? ', pero ya cuenta en el mes de esa fecha.' : '.');
  }
}

// Fase 19: el mismo día del año siguiente (el 29 de febrero, en un año no bisiesto, el 28). Igual que en el servidor.
function unAnoDespues(iso) {
  const ano = Number(iso.slice(0, 4)) + 1;
  const bisiesto = (ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0;
  return ano + iso.slice(4, 8) + (iso.slice(5) === '02-29' && !bisiesto ? '28' : iso.slice(8, 10));
}

function abrirMovimiento() {
  if (!$('nuevo-movimiento').open) return;
  if (!$('ahorro-fecha').value && datosAhorro) $('ahorro-fecha').value = datosAhorro.hoy;
  estadoAhorro('estado-movimiento', '');
}

async function apuntarMovimiento(e) {
  e.preventDefault();
  const importe = Math.round(Number($('ahorro-importe').value.replace(',', '.')) * 100) / 100;
  if (!(importe > 0)) return estadoAhorro('estado-movimiento', 'Escribe un importe válido.', true);
  if (!$('ahorro-fecha').value) return estadoAhorro('estado-movimiento', 'Pon la fecha.', true);
  const btn = $('apuntar-ahorro');
  btn.disabled = true;
  btn.textContent = 'Apuntando…';
  estadoAhorro('estado-movimiento', '');
  try {
    const r = await api('ahorro', { tipo: valorRadio('ahorro-tipo'), quien: valorRadio('ahorro-quien'), importe,
      fecha: $('ahorro-fecha').value, concepto: $('ahorro-concepto').value.trim() });
    $('form-ahorro').reset();
    $('nuevo-movimiento').open = false;
    notificar('✓ ' + r.desc + (r.mes ? ' · cuenta en ' + partirEtiqueta(r.mes)[0] : ''), true);
    aplicarAhorro(r);
  } catch (err) {
    estadoAhorro('estado-movimiento', err.message, true);   // lo escrito se conserva para corregirlo
  } finally {
    btn.disabled = false;
    btn.textContent = 'Apuntar';
  }
}

async function apuntarInicial(e) {
  e.preventDefault();
  const importe = Math.round(Number($('inicial-importe').value.replace(',', '.')) * 100) / 100;
  if (!(importe > 0)) return estadoAhorro('estado-inicial', 'Escribe un importe válido.', true);
  const btn = $('apuntar-inicial');
  btn.disabled = true;
  estadoAhorro('estado-inicial', '');
  try {
    const r = await api('ahorro', { tipo: 'inicial', importe, fecha: datosAhorro ? datosAhorro.hoy : '' });
    $('form-inicial').reset();
    $('saldo-inicial').open = false;
    notificar('✓ ' + r.desc, true);
    aplicarAhorro(r);
  } catch (err) {
    estadoAhorro('estado-inicial', err.message, true);
  } finally {
    btn.disabled = false;
  }
}

const NOMBRES_AHORRO = { inicial: 'Saldo inicial', 'aportación': 'Aportación', retirada: 'Retirada' };

// Movimiento de ahorro: la retirada se ve en negativo. Para corregirlo, se borra y se vuelve a apuntar.
function tarjetaAhorro(m) {
  const chips = [crear('span', 'chip', fecha(m.fecha)), crear('span', 'chip chip-prim', NOMBRES_AHORRO[m.tipo] || m.tipo)];
  // Fase 21: con cuenta conjunta, el servidor dice de quién es cada movimiento («Tú» o su nombre).
  const quien = m.quien_visible !== undefined ? m.quien_visible : (m.quien ? (m.quien === 'yo' ? 'Tú' : 'Pareja') : '');
  if (quien) chips.push(crear('span', 'chip chip-acento', quien));
  if (m.programado) chips.push(crear('span', 'chip chip-programado', 'programado'));
  return tarjetaLista(m.concepto, m.tipo === 'retirada' ? -m.importe : m.importe, chips, {
    sub: [NOMBRES_AHORRO[m.tipo] || m.tipo, quien, fecha(m.fecha)].filter((x) => x).join(' · '),
    crearEditor: () => (m.tuyo === false ? editorAjeno(m) : editorAhorro(m)),
    conRegistros: false
  });
}

// Fase 21: un movimiento que apuntó la otra persona se ve, pero solo lo cambia o lo borra ella desde su app.
function editorAjeno(m) {
  const editor = crear('div', 'editor');
  editor.append(crear('p', 'aviso', 'Lo apuntó ' + m.de_visible + ': solo lo puede cambiar o borrar desde su app.'));
  return editor;
}

/*
 * Fase 18.3: editar un movimiento de ahorro (editar_ahorro). Concepto, importe, fecha y quién; del saldo inicial, solo
 * el concepto y el importe. El tipo nunca. Un solo Deshacer para todo.
 */
function editorAhorro(m) {
  const editor = crear('div', 'editor');
  const esInicial = m.tipo === 'inicial';
  const concepto = entrada('text', m.concepto);
  concepto.maxLength = 60;
  concepto.autocapitalize = 'sentences';
  const importe = entrada('text', String(m.importe).replace('.', ','));
  importe.inputMode = 'decimal';
  editor.append(campo('Concepto', concepto), campo('Importe (€)', importe));
  let dia = null;
  let quien = null;
  if (esInicial) {
    editor.append(campoFijo('Fecha', fecha(m.fecha) + ' · no se cambia (no cuenta en ningún mes)'));
  } else {
    dia = entrada('date', m.fecha);
    if (datosAhorro) dia.max = unAnoDespues(datosAhorro.hoy);
    if (datosAhorro && datosAhorro.conjunta) {
      // Fase 21: en la cuenta conjunta cada uno apunta lo suyo; «quién» no se cambia.
      editor.append(campo('Fecha', dia), crear('p', 'aviso', 'Si cambias la fecha, cambia el mes al que resta.'));
    } else {
      quien = document.createElement('select');
      [['yo', 'Yo'], ['pareja', 'Pareja']].forEach(([v, t]) => {
        const o = crear('option', null, t);
        o.value = v;
        o.selected = v === m.quien;
        quien.append(o);
      });
      editor.append(campo('Fecha', dia), campo('Quién', quien),
        crear('p', 'aviso', 'Si cambias la fecha o quién, cambia el mes al que resta: solo lo tuyo cuenta en tu mes.'));
    }
  }
  editor.append(campoFijo('Tipo', (NOMBRES_AHORRO[m.tipo] || m.tipo) + ' · no se cambia'));

  const guardar = crear('button', 'btn-primario', 'Guardar cambios');
  guardar.type = 'button';
  guardar.addEventListener('click', () => ejecutarEditor(guardar, 'Guardando…', async () => {
    const params = m.de ? { id: m.id, de: m.de } : { id: m.id };   // fase 21: de quién es (los IDs se repiten)
    const c = concepto.value.replace(/\s+/g, ' ').trim();
    if (!c) throw new Error('Escribe el concepto.');
    if (c !== m.concepto) params.concepto = c;
    const n = Math.round(Number(importe.value.replace(',', '.')) * 100) / 100;
    if (!(n > 0)) throw new Error('Escribe un importe válido.');
    if (n !== m.importe) params.importe = n;
    if (dia && dia.value && dia.value !== m.fecha) params.fecha = dia.value;
    if (quien && quien.value !== m.quien) params.quien = quien.value;
    if (Object.keys(params).length === 1) throw new Error('No hay cambios que guardar.');
    return api('editar_ahorro', params);
  }));
  const eliminar = crear('button', 'btn-peligro', 'Eliminar');
  eliminar.type = 'button';
  dosToques(eliminar, () => ejecutarEditor(eliminar, 'Eliminando…', () => api('borrar_ahorro', m.de ? { id: m.id, de: m.de } : { id: m.id })));
  editor.append(guardar, eliminar);
  return editor;
}

/* ---------- Mis registros ---------- */

let registros = null; // "registros" ({ recurrentes, movimientos, categorias, hoy }) + los ingresos de "ingresos"

function estadoRegistros(mensaje, esError = false) {
  $('estado-registros').textContent = mensaje;
  $('estado-registros').classList.toggle('error', esError);
}

// Los gastos, las categorías y los ingresos: para «Mis registros» y para editar desde «Mes» (fase 22).
async function pedirRegistros() {
  const [r, i] = await Promise.all([api('registros'), api('ingresos')]);
  registros = Object.assign(r, { ingresos: i.ingresos, meses: i.meses });
}

async function cargarRegistros() {
  estadoRegistros('Cargando…');
  try {
    await pedirRegistros();
    estadoRegistros('');
    pintarRegistros();
  } catch (err) {
    estadoRegistros(err.message, true);
  }
}

function pintarRegistros() {
  $('vista-registros').classList.remove('sin-datos');
  pintarLista('lista-recurrentes', registros.recurrentes, 'Recurrentes', 'No tienes gastos recurrentes activos.');
  pintarLista('lista-movimientos', registros.movimientos, 'Movimientos', 'Todavía no hay gastos puntuales.');
  $('lista-ingresos').replaceChildren(...(registros.ingresos.length
    ? registros.ingresos.map(tarjetaIngreso)
    : [crear('p', 'vacio', 'Todavía no hay ingresos apuntados.')]));
}

function pintarLista(id, items, hoja, textoVacio) {
  $(id).replaceChildren(...(items.length
    ? items.map((r) => tarjetaRegistro(r, hoja))
    : [crear('p', 'vacio', textoVacio)]));
}

function tarjetaRegistro(r, hoja) {
  const esRec = hoja === 'Recurrentes';
  const chips = [];
  if (esRec) chips.push(crear('span', 'chip chip-prim', textoFrecuencia({ frecuencia: r.frecuencia, cada_meses: r.cada_meses, veces: r.veces })));
  else chips.push(crear('span', 'chip', fecha(r.fecha)));
  if (r.categoria) chips.push(crear('span', 'chip chip-acento', r.categoria));
  if (esRec && r.tipo === 'presupuesto') chips.push(crear('span', 'chip', 'Presupuesto'));
  if (esRec) chips.push(crear('span', 'chip', 'Desde ' + fecha(r.inicio)));
  if (esRec && r.fin) chips.push(crear('span', 'chip', 'Hasta ' + fecha(r.fin)));
  return tarjetaLista(r.concepto, r.importe, chips, {
    sub: [esRec ? (r.tipo === 'presupuesto' ? 'Presupuesto' : 'Cargo fijo') : nombreDia(r.fecha), r.categoria].filter((x) => x).join(' · '),
    crearEditor: () => editorRegistro(r, hoja)
  });
}

// Ingreso (fase 9): se ve con su tipo y el mes al que va. Desde la 18.3 se edita (editorIngreso).
function tarjetaIngreso(i) {
  const chips = [crear('span', 'chip', fecha(i.fecha)), crear('span', 'chip chip-prim', i.tipo),
    crear('span', 'chip chip-acento', partirEtiqueta(i.mes)[0])];
  return tarjetaLista(i.concepto, i.importe, chips, { sub: 'Ingreso de ' + partirEtiqueta(i.mes)[0], crearEditor: () => editorIngreso(i) });
}

// Un dato que no se edita en este registro: se ve como texto, no como campo.
function campoFijo(etiqueta, texto) {
  const p = crear('p', 'campo-fijo');
  p.append(crear('span', 'campo-fijo-etiqueta', etiqueta), crear('span', null, texto));
  return p;
}

/*
 * Fase 18.3: editar un ingreso (editar_ingreso). Concepto, importe, fecha y mes; de una nómina, no el mes; de un
 * arrastre, nada (se corrige con «Recalcular»). El tipo nunca. Un solo Deshacer para todo. Si el cambio puede haber
 * dejado viejo un arrastre, la notificación lo dice.
 */
function editorIngreso(i) {
  const editor = crear('div', 'editor');
  const eliminar = crear('button', 'btn-peligro', 'Eliminar');
  eliminar.type = 'button';
  dosToques(eliminar, () => ejecutarEditor(eliminar, 'Eliminando…', () => api('borrar_ingreso', { id: i.id })));
  if (i.tipo === 'arrastre') {
    editor.append(crear('p', 'aviso', 'El arrastre no se edita: se corrige con «Recalcular» en «Inicio» (toca el Ingreso del mes).'), eliminar);
    return editor;
  }
  const esNomina = i.tipo === 'nómina';
  const concepto = entrada('text', i.concepto);
  concepto.maxLength = 60;
  concepto.autocapitalize = 'sentences';
  const importe = entrada('text', String(i.importe).replace('.', ','));
  importe.inputMode = 'decimal';
  const dia = entrada('date', i.fecha);
  editor.append(campo('Concepto', concepto), campo('Importe (€)', importe), campo('Día en que entra', dia));
  let mes = null;
  if (esNomina) {
    editor.append(campoFijo('Mes', partirEtiqueta(i.mes)[0] + ' · no se cambia (bórrala y vuelve a apuntarla)'));
  } else {
    mes = document.createElement('select');
    (registros.meses || []).forEach((m) => {
      const o = crear('option', null, m.etiqueta);
      o.value = m.etiqueta;
      o.selected = m.etiqueta === i.mes;
      mes.append(o);
    });
    editor.append(campo('Mes al que va', mes));
  }
  editor.append(campoFijo('Tipo', i.tipo + ' · no se cambia'));
  if (esNomina) editor.append(crear('p', 'aviso', 'Cambiar la fecha mueve el inicio del mes: algún gasto puntual puede pasar de un mes a otro.'));

  const guardar = crear('button', 'btn-primario', 'Guardar cambios');
  guardar.type = 'button';
  guardar.addEventListener('click', () => ejecutarEditor(guardar, 'Guardando…', async () => {
    const params = { id: i.id };
    const c = concepto.value.replace(/\s+/g, ' ').trim();
    if (!c) throw new Error('Escribe el concepto.');
    if (c !== i.concepto) params.concepto = c;
    const n = Math.round(Number(importe.value.replace(',', '.')) * 100) / 100;
    if (!(n > 0)) throw new Error('Escribe un importe válido.');
    if (n !== i.importe) params.importe = n;
    if (dia.value && dia.value !== i.fecha) params.fecha = dia.value;
    if (mes && mes.value !== i.mes) params.mes = mes.value;
    if (Object.keys(params).length === 1) throw new Error('No hay cambios que guardar.');
    const x = await api('editar_ingreso', params);
    cacheMes.clear();   // la fecha de una nómina mueve el periodo de dos meses: mejor pedirlos todos otra vez
    if (x.aviso) x.desc += ' · ' + x.aviso;
    return x;
  }));
  editor.append(guardar, eliminar);
  return editor;
}

// Tarjeta de una lista (concepto, importe y chips): al tocarla sube su editor en el panel.
function tarjetaLista(concepto, importe, chips, editor) {
  const tarjeta = crear('article', 'registro');
  const cabecera = crear('button', 'registro-cabecera');
  cabecera.type = 'button';
  cabecera.setAttribute('aria-haspopup', 'dialog');
  const fila = crear('span', 'registro-fila');
  fila.append(crear('span', 'registro-concepto', concepto), crear('span', 'registro-importe', euros(importe)));
  const meta = crear('span', 'registro-meta');
  meta.append(...chips);
  cabecera.append(fila, meta);
  cabecera.addEventListener('click', () => abrirEditor({ titulo: concepto, ...editor }));
  tarjeta.append(cabecera);
  return tarjeta;
}

function campo(texto, control) {
  const label = crear('label', 'campo', texto);
  label.append(control);
  return label;
}

function entrada(tipo, valor) {
  const input = document.createElement('input');
  input.type = tipo;
  input.value = valor;
  return input;
}

function opcion(nombre, valor, titulo, ayuda, marcada) {
  const label = crear('label', 'opcion');
  const radio = entrada('radio', valor);
  radio.name = nombre;
  radio.checked = marcada;
  const texto = crear('span', null, titulo);
  texto.append(document.createElement('br'), crear('small', null, ayuda));
  label.append(radio, texto);
  return { label, radio };
}

// Editor de un gasto o de una regla, el mismo en «Registros», «Inicio» y «Mes».
// opciones.desdeMes (fase 24, desde «Mes»): { etiqueta, fecha } — el cambio de importe, por el mes visto y sin fecha libre.
// opciones.soloMes (fases 23 y 24): las veces y el importe solo de ese mes.
function editorRegistro(r, hoja, opciones = {}) {
  const esRec = hoja === 'Recurrentes';
  const editor = crear('div', 'editor');

  // Fase 18.2: un solo «Guardar cambios» para todo (nombre, importe, categoría y veces), con un Deshacer que lo
  // revierte todo junto (guardar_registro, Guardar.gs). Antes, el nombre y las veces tenían su propio botón.
  const nombre = entrada('text', r.concepto);
  nombre.maxLength = 60;
  nombre.autocapitalize = 'sentences';
  editor.append(campo('Nombre', nombre));

  // Fase 17: veces al mes de un mensual (no presupuesto).
  let veces = null;
  if (esRec && r.veces != null) {
    veces = document.createElement('select');
    opcionesVeces(veces, r.veces);
    editor.append(campo('Veces al mes', veces),
      crear('small', 'ayuda-veces', 'El importe es el de cada vez, y cada una lleva su casilla.'));
  }

  const importe = entrada('text', String(r.importe).replace('.', ','));
  importe.inputMode = 'decimal';
  const categoria = document.createElement('select');
  registros.categorias.forEach((c) => {
    const o = crear('option', null, c);
    o.value = c;
    o.selected = c === r.categoria;
    categoria.append(o);
  });
  editor.append(campo('Importe (€)', importe), campo('Categoría', categoria));

  // Fase 22: la fecha de un gasto puntual (la de un recurrente es un cambio de precio o una baja). El mismo rango que al
  // crearlo (dos años antes o después de hoy); si cae en otro mes, el gasto pasa a ese mes.
  let fecha = null;
  if (!esRec && r.fecha) {
    fecha = entrada('date', r.fecha);
    fecha.min = sumarDias(registros.hoy, -730);
    fecha.max = sumarDias(registros.hoy, 730);
    editor.append(campo('Fecha', fecha), crear('small', 'ayuda-veces', 'Si la cambias a otro mes, el gasto pasa a ese mes.'));
  }

  // Recurrentes: un cambio de importe puede ser una corrección o un cambio de precio desde una fecha.
  let esCambioPrecio = () => false;
  let desde = null;
  if (esRec && opciones.desdeMes) {
    // Fase 24: desde «Mes», en palabras del mes visto. «Desde» es el día del cargo de ese mes: ese cargo ya va con el precio
    // nuevo (si es el primero de la regla, el servidor lo trata como corrección).
    const mes = partirEtiqueta(opciones.desdeMes.etiqueta)[0];
    const grupo = document.createElement('fieldset');
    grupo.append(crear('legend', null, 'Si cambia el importe…'));
    const adelante = opcion('modo-' + r.id, 'cambioPrecio', 'Desde ' + mes + ' en adelante',
      'Desde el cargo del ' + fechaCorta(opciones.desdeMes.fecha) + '; los meses anteriores se quedan como estaban.', true);
    const principio = opcion('modo-' + r.id, 'correccion', 'Estaba mal desde el principio',
      'Cambia también los meses pasados.', false);
    grupo.append(adelante.label, principio.label,
      crear('small', 'ayuda-veces', 'El nombre y la categoría cambian en todos los meses.'));
    editor.append(grupo);
    desde = { value: opciones.desdeMes.fecha };
    esCambioPrecio = () => adelante.radio.checked;
  } else if (esRec) {
    const grupo = document.createElement('fieldset');
    grupo.append(crear('legend', null, 'Si cambia el importe…'));
    const correccion = opcion('modo-' + r.id, 'correccion', 'Corrección',
      'El importe siempre fue este; cambia también los meses pasados.', true);
    const cambio = opcion('modo-' + r.id, 'cambioPrecio', 'Cambio de precio',
      'Desde una fecha; los meses anteriores se quedan como estaban.', false);
    desde = entrada('date', opciones.desde || registros.hoy);
    const campoDesde = campo('Desde', desde);
    campoDesde.classList.add('oculto');
    grupo.addEventListener('change', () => campoDesde.classList.toggle('oculto', !cambio.radio.checked));
    grupo.append(correccion.label, cambio.label, campoDesde);
    editor.append(grupo);
    esCambioPrecio = () => cambio.radio.checked;
  }

  if (opciones.soloMes) editor.prepend(seccionSoloMes(r, opciones.soloMes), crear('hr', 'separador'),
    crear('p', 'editor-titulo', 'Todos los meses'));

  const guardar = crear('button', 'btn-primario', 'Guardar cambios');
  guardar.type = 'button';
  guardar.addEventListener('click', () => ejecutarEditor(guardar, 'Guardando…', async () => {
    const params = { hoja, id: r.id };
    const concepto = nombre.value.replace(/\s+/g, ' ').trim();
    if (!concepto) throw new Error('Escribe el nombre.');
    if (concepto !== r.concepto) params.concepto = concepto;
    const cambios = {};
    const nuevo = Math.round(Number(importe.value.replace(',', '.')) * 100) / 100;
    if (!(nuevo > 0)) throw new Error('Escribe un importe válido.');
    if (nuevo !== r.importe) cambios.importe = nuevo;
    if (categoria.value !== r.categoria) cambios.categoria = categoria.value;
    if (cambios.importe != null && esCambioPrecio()) {
      cambios.modo = 'cambioPrecio';
      cambios.desde = desde.value;
    }
    if (fecha && fecha.value && fecha.value !== r.fecha) cambios.fecha = fecha.value;
    if (Object.keys(cambios).length) params.cambios = cambios;
    if (veces && Number(veces.value) !== r.veces) params.veces = Number(veces.value);
    if (!params.concepto && !params.cambios && !params.veces) throw new Error('No hay cambios que guardar.');
    const x = await api('guardar_registro', params);
    cacheMes.clear();   // el nombre, el importe, las veces o la fecha salen en «Mes»
    if (x.aviso) x.desc += ' · ' + x.aviso;   // un arrastre que puede haber cambiado (fase 22)
    return x;
  }));
  editor.append(guardar);

  const acciones = crear('div', 'fila');
  if (esRec) {
    const fechaBaja = entrada('date', registros.hoy);
    editor.append(campo('Fecha de baja', fechaBaja));
    const baja = crear('button', 'btn-borde', 'Dar de baja');
    baja.type = 'button';
    dosToques(baja, () => ejecutarEditor(baja, 'Dando de baja…',
      () => api('baja', { id: r.id, fecha_fin: fechaBaja.value })));
    acciones.append(baja);
  }
  const eliminar = crear('button', 'btn-peligro', 'Eliminar');
  eliminar.type = 'button';
  dosToques(eliminar, () => ejecutarEditor(eliminar, 'Eliminando…', async () => {
    const x = await api('eliminar', { hoja, id: r.id });
    if (x.aviso) x.desc += ' · ' + x.aviso;   // fase 22
    return x;
  }));
  acciones.append(eliminar);
  editor.append(acciones);
  return editor;
}

/*
 * Fases 23 y 24: «Solo este mes» en el editor de una regla mensual abierto desde «Mes»: las veces de ese mes (0–10; 0 = este
 * mes no se cobra) y el importe de cada vez, sin tocar los demás, y «Volver a lo habitual» si ya tiene excepción. Se guarda
 * con guardar_registro (excepcion_mes: se mandan las dos cosas y el servidor quita lo que vuelva a ser lo habitual), con su
 * Deshacer; las marcas de pagado que sobran ese mes se borran.
 */
function seccionSoloMes(r, { etiqueta, linea }) {
  const caja = crear('div', 'solo-mes');
  const habituales = linea.veces_normales;
  const ahora = linea.excepcion != null ? linea.excepcion : habituales;
  const normal = linea.importe_normal != null ? linea.importe_normal : r.importe;
  const importeAhora = linea.importe_excepcion != null ? linea.importe_excepcion : normal;
  const conExcepcion = linea.excepcion != null || linea.importe_excepcion != null;
  caja.append(crear('p', 'editor-titulo', 'Solo ' + partirEtiqueta(etiqueta)[0]));
  const veces = document.createElement('select');
  veces.replaceChildren(...Array.from({ length: 11 }, (_, k) => {
    const o = crear('option', null, k === 0 ? '0 (este mes no)' : String(k));
    o.value = String(k);
    o.selected = k === ahora;
    return o;
  }));
  const importe = entrada('text', String(importeAhora).replace('.', ','));
  importe.inputMode = 'decimal';
  const campoImporte = campo('Importe este mes (€)', importe);
  const ayudaVeces = () => { importe.disabled = veces.value === '0'; };
  veces.addEventListener('change', ayudaVeces);
  ayudaVeces();
  caja.append(campo('Veces este mes', veces), campoImporte, crear('small', 'ayuda-veces', 'Lo habitual: ' + textoVecesMes(habituales) +
    ' a ' + euros(normal) + (habituales > 1 ? ' cada vez' : '') + '. Solo cambia este mes; los demás siguen igual.'));
  const botones = crear('div', 'fila');
  const guardarMes = crear('button', 'btn-suave', 'Guardar este mes');
  guardarMes.type = 'button';
  guardarMes.addEventListener('click', () => ejecutarEditor(guardarMes, 'Guardando…', () => {
    const n = Number(veces.value);
    const nuevo = Math.round(Number(importe.value.replace(',', '.')) * 100) / 100;
    if (n > 0 && !(nuevo > 0)) throw new Error('Escribe un importe válido.');
    if (n === ahora && (n === 0 || nuevo === importeAhora)) throw new Error('Este mes ya va así.');
    if (n === habituales && (n === 0 || nuevo === normal) && !conExcepcion) throw new Error('Eso es lo habitual: no hay nada que cambiar.');
    return guardarVecesMes(r.id, n === 0 ? { etiqueta, veces: 0 } : { etiqueta, veces: n, importe: nuevo });
  }));
  botones.append(guardarMes);
  if (conExcepcion) {
    const habitual = crear('button', 'btn-borde', 'Volver a lo habitual');
    habitual.type = 'button';
    habitual.addEventListener('click', () => ejecutarEditor(habitual, 'Guardando…',
      () => guardarVecesMes(r.id, { etiqueta, habitual: true })));
    botones.append(habitual);
  }
  caja.append(botones);
  return caja;
}

async function guardarVecesMes(id, excepcion) {
  const x = await api('guardar_registro', { hoja: 'Recurrentes', id, excepcion_mes: excepcion });
  cacheMes.clear();
  if (x.aviso) x.desc += ' · ' + x.aviso;   // el arrastre de un mes cerrado (fase 22)
  return x;
}

// Acciones con consecuencias: el primer toque pide confirmación y el segundo la ejecuta.
function dosToques(boton, accion) {
  const texto = boton.textContent;
  let espera = 0;
  const restaurar = () => {
    boton.classList.remove('confirmar');
    boton.textContent = texto;
  };
  boton.addEventListener('click', () => {
    if (boton.classList.contains('confirmar')) {
      clearTimeout(espera);
      restaurar();
      accion();
      return;
    }
    boton.classList.add('confirmar');
    boton.textContent = '¿Seguro? Toca otra vez';
    espera = setTimeout(restaurar, 4000);
  });
}

/* ---------- Por revisar: los gastos que llegan del banco (fase 28) ---------- */

let bandeja = null;           // respuesta de "banco"
let peticionBandeja = 0;      // si llegan respuestas desordenadas, solo vale la última
let tokenSinBanco = null;     // la persona de este token no tiene banco: no se vuelve a preguntar mientras la app siga abierta
const DIAS_AVISO_PERMISO = 14;

async function cargarBandeja() {
  const token = leer(CLAVE_TOKEN);
  if (!token || token === tokenSinBanco) return mostrar('bandeja', false);
  const mia = ++peticionBandeja;
  let r;
  try {
    r = await api('banco');
  } catch (err) {
    return;   // se queda lo que hubiera: dictar no depende del banco
  }
  if (mia !== peticionBandeja || leer(CLAVE_TOKEN) !== token) return;
  if (!r.conectado) tokenSinBanco = token;
  bandeja = r;
  pintarBandeja();
}

function pintarBandeja() {
  mostrar('bandeja', bandeja.conectado);
  if (!bandeja.conectado) return;
  const { pendientes, resueltos } = bandeja;
  $('bandeja-titulo').textContent = pendientes.length ? 'Por revisar' : 'Banco al día';
  $('bandeja-cuantos').textContent = pendientes.length;
  $('bandeja-cuantos').setAttribute('aria-label', pendientes.length + ' por revisar');
  mostrar('bandeja-cuantos', pendientes.length > 0);

  const caduca = bandeja.hasta && bandeja.hasta <= sumarDias(bandeja.hoy, DIAS_AVISO_PERMISO);
  const aviso = bandeja.error ? 'La última lectura del banco falló: ' + bandeja.error
    : caduca ? 'El permiso del banco termina el ' + fecha(bandeja.hasta) + '. Para renovarlo: conectarBanco() en Apps Script.' : '';
  $('bandeja-aviso').textContent = aviso;
  mostrar('bandeja-aviso', !!aviso);

  // Fase 30: en «Inicio», solo cuando hay algo que hacer. Al día, espera en «Mis registros», por si hay que corregir uno resuelto solo.
  const sitio = $(pendientes.length || aviso ? 'bandeja-inicio' : 'bandeja-registros');
  if ($('bandeja').parentElement !== sitio) sitio.append($('bandeja'));

  $('bandeja-lista').replaceChildren(...pendientes.map(tarjetaMovimiento));
  $('bandeja-pie').textContent = bandeja.ultima
    ? 'Última lectura: ' + fecha(bandeja.ultima.slice(0, 10)) + ' a las ' + bandeja.ultima.slice(11) : 'Todavía no se ha leído el banco.';
  $('bandeja-solos').replaceChildren(...resueltos.map(filaResuelta));
  mostrar('bandeja-resueltos', resueltos.length > 0);
}

// Un movimiento: lo que dice el banco, lo que propone la app y, a un toque, aceptarlo.
function tarjetaMovimiento(m) {
  const p = m.propuesta || {};
  const caja = crear('article', 'movimiento');
  const fila = crear('div', 'registro-fila');
  const titulo = p.que === 'fijo' || p.que === 'apuntado' ? p.concepto : m.concepto;
  fila.append(crear('span', 'registro-concepto', titulo), crear('span', 'registro-importe', euros(m.importe)));
  const meta = crear('div', 'registro-meta');
  meta.append(crear('span', 'chip', fechaCorta(m.fecha)));
  if (p.que === 'fijo') {
    meta.append(crear('span', 'chip chip-prim', 'Cargo fijo'));
    if (p.importe !== m.importe) meta.append(crear('span', 'chip', 'previsto ' + euros(p.importe)));
  } else if (p.que === 'apuntado') meta.append(crear('span', 'chip chip-prim', 'Ya apuntado'));
  else if (p.que === 'ignorar') meta.append(crear('span', 'chip', 'Lo ignoraste antes'));
  else if (m.categoria) meta.append(crear('span', 'chip ' + (m.por_ia ? 'chip-ia' : 'chip-prim'), m.categoria + (m.por_ia ? ' · IA' : '')));
  caja.append(fila, meta);
  if (titulo !== m.texto) caja.append(crear('span', 'movimiento-banco', 'En el banco: ' + m.texto));

  const mensaje = crear('p', 'estado');
  mensaje.setAttribute('role', 'status');
  const [texto, params] = p.que === 'fijo' ? ['Es este cargo', { que: 'fijo', clave: p.clave }]
    : p.que === 'apuntado' ? ['Ya lo tenía', { que: 'apuntado', enlace: p.enlace }]
      : p.que === 'ignorar' ? ['Ignorar', { que: 'ignorar' }]
        : ['Guardar', { que: 'gasto', concepto: m.concepto, categoria: m.categoria }];
  const botones = crear('div', 'fila');
  const hayPropuesta = !!(p.que || m.categoria);   // sin propuesta no hay nada que aceptar: se elige
  if (hayPropuesta) {
    const aceptar = crear('button', 'btn-suave', texto);
    aceptar.type = 'button';
    aceptar.addEventListener('click', () => resolverMovimiento(m, params, aceptar, mensaje));
    botones.append(aceptar);
  }
  const otra = crear('button', 'btn-borde', hayPropuesta ? 'Cambiar' : 'Elegir qué es');
  otra.type = 'button';
  otra.setAttribute('aria-haspopup', 'dialog');
  otra.addEventListener('click', () => abrirEditor({
    titulo: m.texto,
    sub: nombreDia(m.fecha) + ' · ' + euros(m.importe),
    crearEditor: () => editorMovimiento(m, mensajeEditor),
    conRegistros: false
  }));
  botones.append(otra);
  caja.append(botones);
  caja.append(mensaje);
  return caja;
}

function editorMovimiento(m, mensaje) {
  const editor = crear('div', 'editor');
  const concepto = entrada('text', m.concepto);
  concepto.maxLength = 60;
  const categoria = document.createElement('select');
  categoria.append(new Option('Elige una categoría', ''), ...bandeja.categorias.map((c) => new Option(c, c)));
  categoria.value = m.categoria || '';
  const guardar = crear('button', 'btn-primario', 'Guardar gasto');
  guardar.type = 'button';
  guardar.addEventListener('click', () => {
    if (!concepto.value.trim() || !categoria.value) return avisarEn(mensaje, concepto.value.trim() ? 'Elige una categoría.' : 'Escribe el concepto.', true);
    resolverMovimiento(m, { que: 'gasto', concepto: concepto.value, categoria: categoria.value }, guardar, mensaje);
  });

  const fila = crear('div', 'fila');
  const tenia = crear('button', 'btn-borde', 'Ya lo tenía');
  const ignorar = crear('button', 'btn-borde', 'Ignorar');
  const p = m.propuesta || {};
  tenia.addEventListener('click', () => resolverMovimiento(m, { que: 'apuntado', enlace: p.enlace }, tenia, mensaje));
  ignorar.addEventListener('click', () => resolverMovimiento(m, { que: 'ignorar' }, ignorar, mensaje));
  tenia.type = ignorar.type = 'button';
  fila.append(tenia, ignorar);

  const fijo = crear('button', 'btn-suave', 'Es un cargo fijo');
  fijo.type = 'button';
  fijo.addEventListener('click', () => elegirCargo(m, fijo, mensaje));
  editor.append(campo('Concepto', concepto), campo('Categoría', categoria), guardar, crear('hr', 'separador'), fijo, fila);
  return editor;
}

// Los cargos fijos de ese mes que aún no tienen movimiento; primero, los de importe más parecido.
async function elegirCargo(m, boton, mensaje) {
  boton.disabled = true;
  avisarEn(mensaje, 'Buscando los cargos del mes…');
  try {
    const { cargos } = await api('banco_cargos', { id: m.id });
    avisarEn(mensaje, '');
    if (!cargos.length) return avisarEn(mensaje, 'Todos los cargos fijos de este mes ya tienen su movimiento.', true);
    const lista = document.createElement('select');
    lista.append(...cargos.map((c, i) => new Option(c.concepto + ' · ' + euros(c.importe) + ' · ' + c.mes, i)));
    const nota = crear('small', 'aviso');
    const explicar = () => {
      const c = cargos[lista.value];
      nota.textContent = c.importe === m.importe ? 'Se marcará como pagado.'
        : c.ajusta ? 'Se marcará como pagado y, solo en ' + c.mes + ', costará ' + euros(m.importe) + '.'
          : 'Se marcará como pagado. Su importe seguirá siendo ' + euros(c.importe) + ': cámbialo en «Inicio» si hace falta.';
    };
    lista.addEventListener('change', explicar);
    explicar();
    const si = crear('button', 'btn-suave', 'Es este cargo');
    si.type = 'button';
    si.addEventListener('click', () => resolverMovimiento(m, { que: 'fijo', clave: cargos[lista.value].clave }, si, mensaje));
    boton.replaceWith(campo('Qué cargo fijo es', lista), nota, si);
    lista.focus();
  } catch (err) {
    avisarEn(mensaje, err.message, true);
  } finally {
    boton.disabled = false;
  }
}

// Uno que la app resolvió sola, por si se equivocó.
function filaResuelta(m) {
  const caja = crear('article', 'movimiento');
  const fila = crear('div', 'registro-fila');
  fila.append(crear('span', 'registro-concepto', m.con || m.texto), crear('span', 'registro-importe', euros(m.importe)));
  const mensaje = crear('p', 'estado');
  mensaje.setAttribute('role', 'status');
  const no = crear('button', 'btn-borde', 'No es este');
  no.type = 'button';
  no.addEventListener('click', () => resolverMovimiento(m, { que: 'reabrir' }, no, mensaje));
  caja.append(fila, crear('span', 'movimiento-banco', fechaCorta(m.fecha) + ' · ' + m.texto + ' · ' + (m.estado === 'fijo' ? 'cargo fijo pagado' : 'ya estaba apuntado')),
    no, mensaje);
  return caja;
}

function avisarEn(el, texto, esError = false) {
  el.textContent = texto;
  el.classList.toggle('error', esError);
}

async function resolverMovimiento(m, params, boton, mensaje) {
  boton.disabled = true;
  avisarEn(mensaje, 'Guardando…');
  try {
    const r = await api('banco_resolver', { id: m.id, ...params });
    // Desaparece ya; la lista entera (otro cargo puede haber quedado cubierto) llega con cargarBandeja.
    bandeja.pendientes = bandeja.pendientes.filter((x) => x.id !== m.id);
    bandeja.resueltos = bandeja.resueltos.filter((x) => x.id !== m.id);
    cerrarEditor(false);
    pintarBandeja();
    notificar('✓ ' + r.desc + (r.aviso ? ' · ' + r.aviso : ''), true);
    refrescarTodo();
  } catch (err) {
    avisarEn(mensaje, err.message, true);
    boton.disabled = false;
  }
}

/* ---------- Eventos ---------- */

boton.addEventListener('click', () => {
  if (grabador && grabador.state === 'recording') parar();
  else empezar();
});

$('guardar').addEventListener('click', () => ejecutar($('guardar'), 'Guardando…', async () => {
  const r = await api('guardar', { interpretacion: ultima.interpretacion, frase: ultima.frase });
  ultima = null;
  corrigiendo = false;
  mostrar('previa', false);
  estado('Toca y di tu gasto');
  trasAnadir('✓ ' + r.datos.concepto + ' · ' + euros(r.datos.importe) + ' guardado en ' + r.hoja);
}));

$('corregir').addEventListener('click', () => {
  corrigiendo = true;
  estado('Graba qué cambio: «no, es anual», «son 12,99»…');
});

$('descartar').addEventListener('click', () => {
  ultima = null;
  corrigiendo = false;
  mostrar('previa', false);
  estado('Descartado. No se ha guardado nada.');
});

$('notificacion').addEventListener('pointerdown', iniciarGesto);
$('notificacion').addEventListener('pointermove', moverGesto);
$('notificacion').addEventListener('pointerup', terminarGesto);
$('notificacion').addEventListener('pointercancel', terminarGesto);

$('deshacer').addEventListener('click', async (e) => {
  if (ignorarClic) {   // fue un deslizamiento que empezó en el botón, no un toque
    ignorarClic = false;
    e.preventDefault();
    return;
  }
  clearTimeout(temporizador); // no se oculta mientras se deshace
  $('deshacer').disabled = true;
  $('notificacion-texto').textContent = 'Deshaciendo…';
  try {
    const r = await api('deshacer');
    notificar('↩︎ Deshecho: ' + r.desc, false);
    cerrarEditor(false);   // fase 22: sus datos ya no valen
    repintarMesPendiente = null;
    await refrescarTodo();   // lo deshecho puede ser de cualquier mes: un cargo del banco, una aportación…
  } catch (err) {
    notificar(err.message, true, true); // se puede reintentar
  }
});

$('form-token').addEventListener('submit', (e) => {
  e.preventDefault();
  const token = $('campo-token').value.trim();
  if (!token) return;
  escribir(CLAVE_TOKEN, token);
  $('campo-token').value = '';
  pantallaInicial();
});

$('borrar-token').addEventListener('click', () => {
  escribir(CLAVE_TOKEN, null);
  pantallaInicial();
});

$('tema').addEventListener('click', () => {
  const nuevo = document.documentElement.dataset.tema === 'oscuro' ? 'claro' : 'oscuro';
  escribir(CLAVE_TEMA, nuevo); // elegirlo a mano lo fija; si no, se sigue el del iPhone
  aplicarTema(nuevo);
});

if (prefiereOscuro && prefiereOscuro.addEventListener) {
  prefiereOscuro.addEventListener('change', () => {
    if (!leer(CLAVE_TEMA)) aplicarTema(temaDelSistema());
  });
}

$('modo-pruebas').addEventListener('change', (e) => {
  escribir(CLAVE_PRUEBAS, e.target.checked ? '1' : null);
  aplicarModoPruebas();
});

$('form-categoria').addEventListener('submit', crearCategoria);

$('nuevo-gasto').addEventListener('toggle', abrirGasto);
$('form-gasto').addEventListener('submit', guardarGasto);
$('form-gasto').addEventListener('change', actualizarGasto);

$('nuevo-ingreso').addEventListener('toggle', abrirIngreso);
$('nuevo-movimiento').addEventListener('toggle', abrirMovimiento);
$('form-ahorro').addEventListener('submit', apuntarMovimiento);
$('form-inicial').addEventListener('submit', apuntarInicial);
document.querySelectorAll('input[name="ahorro-tipo"], input[name="ahorro-quien"]').forEach((r) => r.addEventListener('change', explicarAhorro));
$('ahorro-fecha').addEventListener('input', explicarAhorro);
$('form-ingreso').addEventListener('submit', apuntarIngreso);
$('form-ingreso').addEventListener('change', (e) => {
  if (e.target.id === 'ingreso-fecha') proponerMes();
  if (e.target.id === 'ingreso-mes') mesAMano = true;
  actualizarIngreso();
});
$('ingreso-importe').addEventListener('input', () => { importeAuto = $('ingreso-importe').value === ''; });

// Depósitos (fase 29): moverlos y el panel.
prepararMudanza($('zona-depositos'), [{ caja: $('depositos-fijos'), fila: false }, { caja: $('depositos-fila'), fila: true }], () => {
  repintarMesPendiente = null;
  if (mesDatos) pintarMes('caché');
});
$('mover-depositos').addEventListener('click', () => {
  if (!mesDatos) return;
  empezarMudanza();
  $('depositos-fijos').querySelector('.deposito-boton').focus({ preventScroll: true });
});
$('mover-listo').addEventListener('click', terminarMudanza);
$('mover-restablecer').addEventListener('click', () => restablecerOrden(depositosPorDefecto()));

prepararPanel($('panel'), $('panel-agarre'), cerrarEditor);
$('panel-volver').addEventListener('click', () => volverPanel && volverPanel());

// Fase 30: dictar y añadir, en el botón central.
prepararPanel($('anadir'), $('anadir-agarre'), alCerrarAnadir);
$('abrir-anadir').addEventListener('click', abrirAnadir);

$('cal-anterior').addEventListener('click', () => moverCalendario(-1));
$('cal-siguiente').addEventListener('click', () => moverCalendario(1));
$('cal-hoy').addEventListener('click', () => {
  calEtiqueta = etiquetaDeHoy();
  cargarCalendario();
});

$('mes-anterior').addEventListener('click', () => moverMes(-1));
$('mes-ingreso').addEventListener('click', alternarReparto);
$('mes-siguiente').addEventListener('click', () => moverMes(1));
$('mes-hoy').addEventListener('click', () => irAMes(mesDatos.por_defecto));

document.querySelectorAll('.barra [data-vista]').forEach((b) => {
  b.addEventListener('click', () => irA(b.dataset.vista));
});

// La portada no puede enseñar cifras de ayer: si la app llevaba un rato en segundo plano, al volver se piden los datos otra vez.
const MS_AUSENCIA = 5 * 60 * 1000;
let ausenteDesde = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    ausenteDesde = Date.now();
    return;
  }
  buscarVersion();
  if (ausenteDesde && Date.now() - ausenteDesde > MS_AUSENCIA && !$('anadir').open && !$('panel').open && !depositosMoviendose()) cargarVista();
});

/* ---------- Versión (fase 32) ---------- */

// GitHub Pages deja al navegador usar la página guardada hasta 10 minutos. Al abrir la app o volver a ella se mira cuál sirve la web:
// si es otra, se recarga. El número es el ?v= de index.html, no hay otro que mantener.
const VERSION = /app\.js\?v=([\d.]+)/.exec(document.querySelector('script[src^="app.js"]').src)[1];

// Recargar borraría lo que se está escribiendo o grabando: se deja para la próxima vez.
function aMedias() {
  return !!document.querySelector('dialog[open], main details[open]') || depositosMoviendose() ||
    document.activeElement.matches('input, select, textarea');
}

async function buscarVersion() {
  try {
    // cache: 'reload' la pide a la red y, de paso, renueva la guardada, que es la que usará la recarga.
    const r = await fetch(location.pathname + location.search, { cache: 'reload' });
    const nueva = r.ok && /app\.js\?v=([\d.]+)/.exec(await r.text());
    if (!nueva || nueva[1] === VERSION || aMedias()) return;
    // Una sola vez por versión: si la recarga trajera aún la vieja, no se queda dando vueltas.
    if (sessionStorage.getItem('gastos_recargada') === nueva[1]) return;
    sessionStorage.setItem('gastos_recargada', nueva[1]);
    location.reload();
  } catch (err) {
    // Sin conexión: se sigue con la que hay.
  }
}

/* ---------- Inicio ---------- */

['marea-mes', 'marea-ahorro'].forEach((id) => crearMarea($(id)));
addEventListener('scroll', moverOlas, { passive: true });
aplicarTema(document.documentElement.dataset.tema || temaDelSistema());
aplicarModoPruebas();
pintarNivelReposo();
$('version').textContent = 'Versión ' + VERSION;
pantallaInicial();
buscarVersion();

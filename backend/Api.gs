/**
 * Api.gs — Fase 6.1: API para la app externa (GitHub Pages).
 * Archivo nuevo. doPost es un enrutador: comprueba el token y llama a las
 * funciones que ya existen en la v1 (Código.gs, Registros.gs) sin modificarlas.
 * Fase 20: el token decide la persona y su hoja (Usuarios.gs); doPost la fija para toda la petición.
 *
 * Petición: { "t": token, "accion": "...", ...parámetros }
 * Respuesta: { "ok": true, ... } o { "ok": false, "error": "...", "mensaje"?: "..." }
 */

// Cada acción recibe los parámetros de la petición y el token de siempre (la persona ya está identificada).
const ACCIONES_ = {
  transcribir: (p) => transcribirConVocabulario_(p),
  dictar: (p, t) => dictar_(p, t),
  interpretar: (p, t) => interpretar(t, p.frase, p.correccion || null),
  guardar: (p, t) => guardar(t, p.interpretacion, p.frase),
  deshacer: (p, t) => deshacerTodo_(t),   // v1 deshacer + la marca de Pagos de un cargo del banco (fase 28, Bandeja.gs)
  registros: (p, t) => conVeces_(listarRegistros(t)),   // fase 17: + las veces al mes de cada recurrente (Veces.gs)
  editar: (p, t) => editarRegistro(t, p.hoja, p.id, p.cambios || {}),
  baja: (p, t) => darDeBaja(t, p.id, p.fecha_fin),
  eliminar: (p, t) => eliminarConAviso_(p, t),   // v1 eliminarRegistro + aviso de arrastre (fase 22, Guardar.gs)
  mes: (p) => mes_(p),   // Fase 7: Mes.gs
  categoria: (p) => crearCategoria_(p),   // Fase 7b: Categorias.gs
  renombrar: (p) => renombrar_(p),   // Fase 8.1: Renombrar.gs
  pagar: (p) => pagar_(p),   // Fase 8.2: Pagos.gs
  ingresos: () => ingresos_(),   // Fase 9.1: Ingresos.gs
  ingreso: (p) => apuntarIngreso_(p),
  borrar_ingreso: (p) => borrarIngreso_(p),
  previsto: (p) => previsto_(p),   // Fase 14: Previstos.gs
  arrastre: (p) => arrastre_(p),   // Fase 15: Ingresos.gs
  ahorros: () => ahorros_(),   // Fase 16: Ahorros.gs
  ahorro: (p) => apuntarAhorro_(p),
  borrar_ahorro: (p) => borrarAhorro_(p),
  objetivo: (p) => objetivo_(p),
  veces: (p) => veces_(p),   // Fase 17: Veces.gs
  guardar_registro: (p, t) => guardarRegistro_(p, t),   // Fase 18.2: Guardar.gs
  editar_ingreso: (p) => editarIngreso_(p),             // Fase 18.3: Ingresos.gs
  editar_ahorro: (p) => editarAhorro_(p),               // Fase 18.3: Ahorros.gs
  banco: () => bandeja_(),                              // Fase 28: Bandeja.gs
  banco_cargos: (p) => cargosParaBanco_(p),
  banco_resolver: (p, t) => resolverBanco_(p, t)
};

// Las acciones que pagan a Groq o a Anthropic, y su tope diario por persona: limita el gasto si alguien consigue un token.
const USAN_IA_ = ['dictar', 'transcribir', 'interpretar'];
const MAX_IA_DIA_ = 150;

function doPost(e) {
  const inicio = Date.now();
  try {
    let p;
    try {
      p = JSON.parse(e.postData.contents);
    } catch (err) {
      return respuesta_({ ok: false, error: 'entrada' });
    }

    if (!p || typeof p !== 'object') return respuesta_({ ok: false, error: 'entrada' });

    // Fase 20: el token decide la persona y su hoja (Usuarios.gs). Se comprueba antes de cualquier otra cosa.
    const persona = identificar_(p.t);
    if (!persona) return respuesta_({ ok: false, error: 'token' });
    // La persona se fija para toda la petición (libro_ abre su hoja, el Deshacer es el suyo) y al final se deja
    // como estaba: en el editor, una prueba puede llamar a doPost varias veces en la misma ejecución.
    const antes = fijarPersona_(persona);
    try {
      return respuesta_(atender_(p, inicio));
    } finally {
      restaurarPersona_(antes);
    }
  } catch (err) {
    console.error(err); // queda en el registro de ejecuciones
    return respuesta_(clasificarError_(err));
  }
}

// Las que solo leen: se pueden pedir junto a otra acción (fase 35).
const LECTURAS_ = ['mes', 'ahorros', 'registros', 'ingresos', 'banco'];
const MAX_LECTURAS_ = 3;

/**
 * La petición de una persona ya identificada: enruta y devuelve el objeto de la respuesta. Fase 35: con `con: [{ accion, ...parámetros }]`
 * devuelve además esas lecturas, hechas después de la acción, en el mismo orden y cada una con su `ok`: la app se ahorra otro viaje.
 */
function atender_(p, inicio) {
  const r = atenderUna_(p, inicio);
  if (r.ok && Array.isArray(p.con)) {
    r.con = p.con.slice(0, MAX_LECTURAS_).map((x) => (x && LECTURAS_.indexOf(x.accion) >= 0 ? atenderUna_(x, inicio) : { ok: false, error: 'entrada' }));
  }
  return r;
}

function atenderUna_(p, inicio) {
  try {
    if (!Object.prototype.hasOwnProperty.call(ACCIONES_, p.accion)) return { ok: false, error: 'entrada' };
    const accion = ACCIONES_[p.accion];
    if (USAN_IA_.indexOf(p.accion) >= 0) contarUsoIA_();   // antes de llamar a nadie: lanza un Error si se pasa del tope

    // Las funciones de la v1 exigen el token de siempre (exigirToken_). La persona ya está identificada y su hoja
    // fijada, así que reciben el del servidor, que nunca sale de Apps Script (fase 20).
    const resultado = accion(p, tokenInterno_());
    // Fase 11.3: un gasto borrado no puede dejar marcas en Pagos que heredaría el siguiente con su ID (Pagos.gs).
    if (resultado.ok !== false && (p.accion === 'eliminar' || p.accion === 'deshacer')) {
      limpiarPagosTrasBorrar_();
      limpiarExcepcionesTrasBorrar_();   // Fase 23: las excepciones de reglas que ya no existen (Excepciones.gs)
      limpiarEnlacesBanco_();   // Fase 28: los movimientos del banco enlazados a un gasto que ya no existe (Bandeja.gs)
    }
    // Fase 17: un cambio de precio (v1) crea la regla nueva copiando 13 columnas, sin las veces al mes (Veces.gs).
    if (resultado.ok !== false && p.accion === 'editar' && p.hoja === 'Recurrentes' && p.cambios && p.cambios.modo === 'cambioPrecio') {
      const id = String(p.id);
      copiarVecesTrasCambioDePrecio_(id);
      moverExcepcionesTrasCambioDePrecio_(libro_(), id, reglaNuevaTrasCambio_(libro_(), id));   // Fase 23 (Excepciones.gs, Guardar.gs)
    }
    // Fase B.1: tiempo dentro de doPost. El móvil lo resta del total para ver la red y el arranque de Apps Script.
    if (p.accion === 'dictar') resultado.ms_servidor = Date.now() - inicio;
    // Las funciones de la v1 no siempre devuelven "ok": se añade aquí.
    return resultado.ok === false ? resultado : Object.assign({ ok: true }, resultado);
  } catch (err) {
    console.error(err); // queda en el registro de ejecuciones
    return clasificarError_(err);
  }
}

/**
 * Suma un uso de la IA a la persona de la petición; al llegar al tope del día, lanza un Error que la app enseña.
 * El cerrojo evita que muchas peticiones a la vez cuenten como una.
 */
function contarUsoIA_() {
  const cerrojo = LockService.getScriptLock();
  if (!cerrojo.tryLock(10000)) throw new Error('El servidor está ocupado. Prueba otra vez.');
  try {
    const props = PropertiesService.getScriptProperties();
    const clave = 'USOS_IA:' + personaActual_();   // Usuarios.gs
    const hoy = Utilities.formatDate(new Date(), CONFIG.ZONA, 'yyyy-MM-dd');   // v1
    const antes = String(props.getProperty(clave) || '').split(' ');   // «2026-12-25 12»
    const usos = antes[0] === hoy ? Number(antes[1]) || 0 : 0;
    if (usos >= MAX_IA_DIA_) throw new Error('Has llegado al tope de ' + MAX_IA_DIA_ + ' dictados de hoy. Puedes apuntarlo con el formulario.');
    props.setProperty(clave, hoy + ' ' + (usos + 1));
  } finally {
    cerrojo.releaseLock();
  }
}

/** Audio → texto (Groq) → interpretación (v1). Una sola petición para pagar una vez el viaje. */
function dictar_(p, token) {
  const tr = transcribirConVocabulario_(p);
  if (!tr.ok) return tr;
  if (!tr.texto) {
    return { ok: false, error: 'rechazado', mensaje: 'No se ha entendido nada en el audio.', prob_sin_voz: tr.prob_sin_voz };
  }

  // Sin "corrige": lo dictado es la frase. Con "corrige": lo dictado es el cambio pedido.
  const c = p.corrige;
  const v = c
    ? interpretar(token, c.frase, { anterior: c.anterior, texto: tr.texto })
    : interpretar(token, tr.texto, null);

  const ms = v.ms;
  delete v.ms;
  return Object.assign(v, tr, { ms_interpretar: ms });
}

/** Transcribe sin vocabulario salvo que llegue "vocabulario: true" (en la 6.2 empeoró a large-v3). */
function transcribirConVocabulario_(p) {
  const inicio = Date.now();
  let usar = p.vocabulario === true;
  let prompt = '';
  try {
    if (usar) prompt = vocabulario_();
  } catch (err) {
    console.error(err); // si falla la hoja, se transcribe igual, sin vocabulario
    usar = false;
  }
  const msVocabulario = Date.now() - inicio;

  const tr = transcribir_(p.audio, p.mime, p.modelo, prompt);
  if (!tr.ok) return tr;
  return Object.assign(tr, { vocabulario: usar, ms_vocabulario: msVocabulario });
}

/**
 * Traduce una excepción a un error del contrato:
 *  - llm:       falló la llamada a Anthropic (su mensaje puede traer texto de la API: no se devuelve)
 *  - rechazado: regla de negocio de la v1 (mensaje pensado para el usuario: se devuelve)
 *  - interno:   cualquier otra cosa (errores de programación o de servicios de Google)
 */
function clasificarError_(err) {
  const msg = String(err && err.message || '');
  if (/^(Error de la API|Falta ANTHROPIC|La respuesta del modelo|El modelo no)/.test(msg)) {
    return { ok: false, error: 'llm' };
  }
  if (err && err.name === 'Error' && msg) return { ok: false, error: 'rechazado', mensaje: msg };
  return { ok: false, error: 'interno' };
}

function respuesta_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

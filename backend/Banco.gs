/**
 * Banco.gs — Fase 27: prueba de conexión con el banco (solo lectura, solo desde el editor). Archivo nuevo.
 *  - Lee los movimientos de la cuenta con Enable Banking (Open Banking, PSD2) y los compara con lo que ya sabe la hoja: cargos
 *    fijos y gastos apuntados. Es un informe en el registro: no escribe ni un movimiento en la hoja ni da nada por pagado.
 *  - No hay acción en la API: doPost no cambia. La clave del banco se escribe en la web del banco; aquí solo llega un permiso de
 *    lectura, que caduca (180 días como mucho) y se puede retirar con quitarBanco().
 *  - Propiedades del script: BANCO_NOMBRE (como sale en Enable Banking; no se escribe aquí porque el repo es público), BANCO_APP_ID
 *    y BANCO_CLAVE (las pone Pau; la clave privada no sale de Apps Script), BANCO_CODIGO (el código de vuelta, de usar y tirar) y,
 *    escritas por el código, BANCO_ESTADO y BANCO_SESION.
 *  - El banco deja unas 4 consultas automáticas al día: por eso el emparejado va aparte (emparejarBanco_, sin red) y tiene su
 *    propia prueba con datos inventados, probarEmparejado().
 */

const BAN_API_ = 'https://api.enablebanking.com';
const BAN_PAIS_ = 'ES';
// Tiene que ser idéntica a la registrada en Enable Banking. La página solo enseña el código para copiarlo (banco.html).
const BAN_VUELTA_ = 'https://pauumartiiin-bot.github.io/gastos-por-voz/banco.html';
const BAN_DIAS_PERMISO_ = 180;
const BAN_MIN_ESTADO_ = 60;        // minutos que vale un enlace de conectarBanco()
const BAN_DIAS_ = 60;              // lo que lee probarBanco()
const BAN_MARGEN_FIJO_ = 5;        // días entre el movimiento y el cargo de la regla
const BAN_MARGEN_APUNTADO_ = 3;    // días entre el movimiento y un gasto apuntado a mano
const BAN_MARGEN_CASI_ = 10;       // hasta aquí se enseña como «casi», para ajustar el margen con datos
const BAN_MAX_PAGINAS_ = 10;

/* ---------- Conectar ---------- */

/** Paso 1: comprueba la clave, busca el banco y deja en el registro el enlace para dar permiso (vale una hora). */
function conectarBanco() {
  try {
    const nombre = String(PropertiesService.getScriptProperties().getProperty('BANCO_NOMBRE') || '').trim();
    if (!nombre) throw new Error('Falta la propiedad BANCO_NOMBRE.');
    const bancos = pedirBanco_('get', '/aspsps?country=' + BAN_PAIS_ + '&psu_type=personal&service=AIS').aspsps || [];
    const banco = bancos.filter((b) => b.name === nombre)[0];
    if (!banco) {
      return Logger.log('❌ «' + nombre + '» no está en la lista de Enable Banking. Parecidos: ' +
        (bancos.map((b) => b.name).filter((n) => normalizar(n).indexOf(normalizar(nombre)) >= 0).join(', ') || 'ninguno'));
    }
    const segundos = Math.min(Number(banco.maximum_consent_validity) || Infinity, BAN_DIAS_PERMISO_ * 86400);
    const estado = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
    const r = pedirBanco_('post', '/auth', {
      access: { valid_until: new Date(Date.now() + segundos * 1000 - 3600000).toISOString() },   // una hora menos que el máximo
      aspsp: { name: nombre, country: BAN_PAIS_ },
      state: estado, redirect_url: BAN_VUELTA_, psu_type: 'personal'
    });
    if (!/^https:\/\//.test(String(r.url || ''))) throw new Error('Enable Banking no ha devuelto el enlace.');
    PropertiesService.getScriptProperties().setProperty('BANCO_ESTADO', JSON.stringify({ estado: estado, creado: Date.now() }));
    Logger.log('✅ La clave funciona y ' + nombre + ' está disponible (permiso de ' + Math.round(segundos / 86400) + ' días).');
    Logger.log('Abre este enlace en el navegador, da permiso en la web del banco y copia el código que verás al volver:');
    Logger.log(r.url);
    Logger.log('Después: propiedad BANCO_CODIGO = ese código, y ejecuta terminarConexionBanco(). El enlace vale una hora.');
  } catch (err) {
    Logger.log('❌ ' + err.message);
  }
}

/** Paso 2: con BANCO_CODIGO puesto, cambia el código por el permiso de lectura y borra el código. */
function terminarConexionBanco() {
  const props = PropertiesService.getScriptProperties();
  try {
    const pendiente = JSON.parse(props.getProperty('BANCO_ESTADO') || 'null');
    const codigo = codigoDeVuelta_(props.getProperty('BANCO_CODIGO'), pendiente, Date.now());
    const s = pedirBanco_('post', '/sessions', { code: codigo });
    // Las cuentas llegan como objetos con «uid» o como textos, según el banco.
    const cuentas = (s.accounts || []).map((c) => (c && typeof c === 'object' ? c.uid : c)).filter((c) => c).map(String);
    if (!s.session_id || !cuentas.length) {
      throw new Error('El banco ha dado permiso pero no ha devuelto ninguna cuenta: ¿la enlazaste en Enable Banking?');
    }
    const hasta = s.access && s.access.valid_until ? String(s.access.valid_until).slice(0, 10) : '';
    props.setProperty('BANCO_SESION', JSON.stringify({ id: String(s.session_id), cuentas: cuentas, hasta: hasta }));
    props.deleteProperty('BANCO_CODIGO');
    props.deleteProperty('BANCO_ESTADO');
    Logger.log('✅ Conectado: ' + cuentas.length + ' cuenta(s), solo lectura' + (hasta ? ', hasta el ' + textoDia_(hasta) : '') +   // Guardar.gs
               '. Ahora, probarBanco().');
  } catch (err) {
    Logger.log('❌ ' + err.message);
  }
}

/** Retira el permiso en Enable Banking y borra lo que guardó la conexión. La app y la hoja no cambian. */
function quitarBanco() {
  const props = PropertiesService.getScriptProperties();
  const sesion = JSON.parse(props.getProperty('BANCO_SESION') || 'null');
  if (!sesion) return Logger.log('· No hay ninguna conexión que quitar.');
  try {
    pedirBanco_('delete', '/sessions/' + encodeURIComponent(sesion.id));
  } catch (err) {
    return Logger.log('❌ No se ha podido retirar el permiso: ' + err.message + ' Puedes retirarlo también desde la web de tu banco.');
  }
  quitarActivadoresBanco_();   // Bandeja.gs (fase 28)
  ['BANCO_SESION', 'BANCO_ESTADO', 'BANCO_CODIGO', 'BANCO_DESDE', 'BANCO_ULTIMA'].forEach((p) => props.deleteProperty(p));
  Logger.log('✅ Permiso retirado y conexión borrada. BANCO_APP_ID y BANCO_CLAVE siguen: bórralas si no vas a volver a conectar.');
}

/** «estado.código» que enseña banco.html → el código, si el estado es el de este conectarBanco() y no ha caducado. */
function codigoDeVuelta_(texto, pendiente, ahora) {
  const limpio = String(texto || '').replace(/\s+/g, '');
  if (!limpio) throw new Error('Falta la propiedad BANCO_CODIGO: es el código que enseña la página al volver del banco.');
  if (!pendiente) throw new Error('No hay ninguna conexión empezada: ejecuta antes conectarBanco().');
  const punto = limpio.indexOf('.');
  if (punto < 1 || limpio.slice(0, punto) !== pendiente.estado) {
    throw new Error('Ese código no es de la última conexión: ejecuta conectarBanco() y usa el enlace nuevo.');
  }
  if (ahora - pendiente.creado > BAN_MIN_ESTADO_ * 60000) throw new Error('El enlace ha caducado: ejecuta otra vez conectarBanco().');
  return limpio.slice(punto + 1);
}

/* ---------- Hablar con Enable Banking ---------- */

/** Una petición firmada. Los errores dicen qué pasa, sin la clave ni el cuerpo completo de la respuesta. */
function pedirBanco_(metodo, ruta, cuerpo) {
  const opciones = { method: metodo, headers: { Authorization: 'Bearer ' + firmaBanco_(Date.now()) }, muteHttpExceptions: true };
  if (cuerpo) {
    opciones.contentType = 'application/json';
    opciones.payload = JSON.stringify(cuerpo);
  }
  const r = UrlFetchApp.fetch(BAN_API_ + ruta, opciones);
  const estado = r.getResponseCode();
  let datos = null;
  try { datos = JSON.parse(r.getContentText('UTF-8') || '{}'); } catch (err) { datos = null; }
  if (estado >= 200 && estado < 300 && datos) return datos;
  const detalle = datos ? String(datos.message || datos.error || '').slice(0, 200) : '';
  const motivo = estado === 401 || estado === 403
    ? 'Enable Banking no acepta la clave o el permiso. Revisa BANCO_APP_ID y BANCO_CLAVE, y que la aplicación esté activada enlazando tu cuenta.'
    : estado === 429 ? 'El banco ya no admite más consultas por hoy (unas 4 al día). Prueba dentro de 6 horas.'
    : estado >= 500 ? 'El banco o Enable Banking no responden. Prueba más tarde.'
    : 'Enable Banking ha rechazado la petición.';
  throw new Error(motivo + ' (HTTP ' + estado + (detalle ? ': ' + detalle : '') + ')');
}

/** El JWT de cada petición (RS256): lo firma la clave privada y vale 10 minutos. */
function firmaBanco_(ahora) {
  const props = PropertiesService.getScriptProperties();
  const app = String(props.getProperty('BANCO_APP_ID') || '').trim();
  if (!app) throw new Error('Falta la propiedad BANCO_APP_ID.');
  const clave = clavePem_(props.getProperty('BANCO_CLAVE'));
  const b64 = (x) => Utilities.base64EncodeWebSafe(x).replace(/=+$/, '');
  const seg = Math.floor(ahora / 1000);
  const base = b64(JSON.stringify({ typ: 'JWT', alg: 'RS256', kid: app })) + '.' +
               b64(JSON.stringify({ iss: 'enablebanking.com', aud: 'api.enablebanking.com', iat: seg, exp: seg + 600 }));
  return base + '.' + b64(Utilities.computeRsaSha256Signature(base, clave));
}

/** La clave tal como la necesita Google: el campo de Propiedades puede haberse comido los saltos de línea del .pem. */
function clavePem_(texto) {
  const t = String(texto || '').replace(/\\n/g, '\n').trim();
  if (!t) throw new Error('Falta la propiedad BANCO_CLAVE: es el contenido entero del archivo .pem.');
  const m = /-----BEGIN ([A-Z ]+)-----([\s\S]+?)-----END \1-----/.exec(t);
  if (!m) throw new Error('BANCO_CLAVE no parece un .pem entero: tiene que incluir las líneas BEGIN y END.');
  if (m[1] !== 'PRIVATE KEY') throw new Error('La clave es «' + m[1] + '» y tiene que ser «PRIVATE KEY» (la que genera la web de Enable Banking).');
  return '-----BEGIN PRIVATE KEY-----\n' + m[2].replace(/\s+/g, '').match(/.{1,64}/g).join('\n') + '\n-----END PRIVATE KEY-----\n';
}

/* ---------- Movimientos ---------- */

/**
 * Los movimientos desde una fecha, de todas las cuentas: { movs, consultas, incompleto }. Enable Banking cuenta los días en UTC y
 * rechaza una fecha futura (HTTP 422): pasada la medianoche en España, allí aún es ayer durante una o dos horas.
 */
function leerMovimientosBanco_(sesion, desde) {
  const hoyUtc = Utilities.formatDate(new Date(), 'UTC', 'yyyy-MM-dd');
  if (desde > hoyUtc) desde = hoyUtc;
  const movs = [];
  let consultas = 0;
  let incompleto = false;
  sesion.cuentas.forEach((cuenta) => {
    let sigue = null;
    let paginas = 0;
    do {
      const r = pedirBanco_('get', '/accounts/' + encodeURIComponent(cuenta) + '/transactions?date_from=' + desde +
        (sigue ? '&continuation_key=' + encodeURIComponent(sigue) : ''));
      (r.transactions || []).forEach((t) => { const m = movimientoBanco_(t); if (m) movs.push(m); });
      sigue = r.continuation_key || null;
      consultas++;
      paginas++;
    } while (sigue && paginas < BAN_MAX_PAGINAS_);
    if (sigue) incompleto = true;
  });
  return { movs: sinRepetirBanco_(movs), consultas: consultas, incompleto: incompleto };
}

/**
 * El texto del banco, limpio: viene de fuera y acaba en una celda, donde algo que empiece por =, +, - o @ sería una fórmula.
 */
function textoBanco_(texto) {
  return String(texto || '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').replace(/^[\s=+\-@]+/, '').trim().slice(0, 80);
}

/**
 * El comercio, sin lo que lo rodea. Un pago reciente llega como «PAGO CON TARJETA EN SUPERMERCADOS // PAGO CON TARJETA // COMERCIO CIUDAD»
 * y, al asentarse, solo como «COMERCIO». Un detalle sin letras es un número de contrato o de cuenta: se deja el tipo de movimiento.
 */
function comercioBanco_(texto) {
  const partes = String(texto || '').split('//').map((p) => p.trim()).filter((p) => p);
  if (partes.length < 3) return String(texto || '');
  return partes.slice(2).filter((p) => /\p{L}/u.test(p))[0] || partes[1];
}

/** El mismo comercio escrito más corto o más largo: «TIENDA UNO» y «Tienda Uno, Barcelona». */
function mismoComercio_(a, b) {
  const [x, y] = [a, b].map((t) => normalizar(t).replace(/[^a-z0-9ñ]+/g, ''));   // v1
  return x.indexOf(y) === 0 || y.indexOf(x) === 0;
}

/** Si un pago llega a la vez con sus dos textos, queda el corto. De dos pagos iguales a medio asentar, el segundo entra cuando se asiente. */
function sinRepetirBanco_(movs) {
  const usados = [];
  return movs.filter((m) => {
    if (!m.largo) return true;
    const corto = movs.filter((x) => !x.largo && usados.indexOf(x) < 0 && x.fecha === m.fecha && x.centimos === m.centimos && mismoComercio_(x.texto, m.texto))[0];
    if (corto) usados.push(corto);
    return !corto;
  });
}

/**
 * Un movimiento de la API → { fecha, centimos (negativo si sale dinero), texto, largo, pendiente, referencia, privado } o null si no tiene
 * fecha o importe. largo: aún trae el texto de un pago reciente (comercioBanco_). privado: un Bizum o una transferencia, que lleva el nombre de una persona (fase 28: no se envía a la IA).
 */
function movimientoBanco_(t) {
  const fecha = String(t.booking_date || t.value_date || t.transaction_date || '').slice(0, 10);
  const importe = Number(t.transaction_amount && t.transaction_amount.amount);
  if (!fechaValida(fecha) || !isFinite(importe) || importe === 0) return null;   // v1
  const sale = t.credit_debit_indicator === 'DBIT' || (t.credit_debit_indicator !== 'CRDT' && importe < 0);
  const otra = (sale ? t.creditor : t.debtor) || {};
  const notas = [].concat(t.remittance_information || []).join(' ');
  return { fecha: fecha, centimos: (sale ? -1 : 1) * Math.round(Math.abs(importe) * 100),
           texto: textoBanco_(comercioBanco_(otra.name)) || textoBanco_(comercioBanco_(notas)) || '(sin texto)',
           largo: (otra.name || notas).split('//').length > 2,
           pendiente: t.status === 'PDNG', referencia: !!t.entry_reference,
           privado: /bizum|transfer|traspaso/.test(normalizar(notas + ' ' + (otra.name || ''))) };   // v1
}

/* ---------- Emparejar (sin red: solo compara listas) ---------- */

/**
 * movs: los del banco. cargos: [{ base, clave, concepto, centimos, fecha (o null), desde, hasta }], una entrada por vez cobrada.
 * apuntados: [{ id, concepto, centimos, fecha }]. Importe exacto siempre. Devuelve { fijos, apuntados, dudas, nuevos, casi, sinMovimiento }.
 *  - Cargo fijo: a 5 días como mucho y con una sola regla posible (una regla de varias veces admite tantos movimientos como veces).
 *  - Ya apuntado: a 3 días como mucho. Entre varios iguales, el más cercano: da lo mismo cuál es cuál, cuenta que estén todos.
 *  - Duda: puede ser más de una regla, hay más movimientos que cargos, o encaja a la vez con una regla y con un gasto apuntado.
 */
function emparejarBanco_(movs, cargos, apuntados) {
  const gastos = movs.filter((m) => m.centimos < 0).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const lejos = (m, x) => (x.fecha ? Math.abs(diasEntre(x.fecha, m.fecha)) : m.fecha >= x.desde && m.fecha <= x.hasta ? 0 : Infinity);   // v1
  const encajan = (m, lista, margen) => lista.filter((x) => x.centimos === -m.centimos && lejos(m, x) <= margen);
  const r = { fijos: [], apuntados: [], dudas: [], nuevos: [], casi: [], sinMovimiento: [] };

  const fichas = gastos.map((m) => ({ m: m, claves: encajan(m, cargos, BAN_MARGEN_FIJO_).map((c) => c.clave).filter((c, i, l) => l.indexOf(c) === i) }));
  const usados = [];   // gastos apuntados que ya tienen movimiento
  const deClave = (clave) => cargos.filter((c) => c.clave === clave);

  // 1. Gastos apuntados, del par más cercano al más lejano. Los que también encajan con una regla son una duda.
  const libres = fichas.filter((f) => !f.claves.length);
  const pares = [];
  libres.forEach((f) => encajan(f.m, apuntados, BAN_MARGEN_APUNTADO_).forEach((a) => pares.push({ f: f, a: a, d: lejos(f.m, a) })));
  pares.sort((x, y) => x.d - y.d).forEach((p) => {
    if (p.f.hecho || usados.indexOf(p.a) >= 0) return;
    p.f.hecho = true;
    usados.push(p.a);
    r.apuntados.push({ m: p.f.m, a: p.a });
  });

  // 2. Cargos fijos: una sola regla posible y sitio para todos los movimientos que la reclaman.
  const vistos = {};
  fichas.filter((f) => f.claves.length).forEach((f) => {
    const clave = f.claves[0];
    const reclaman = fichas.filter((x) => x.claves.indexOf(clave) >= 0).length;
    const tambien = encajan(f.m, apuntados.filter((a) => usados.indexOf(a) < 0), BAN_MARGEN_APUNTADO_).length > 0;
    if (f.claves.length > 1 || reclaman > deClave(clave).length || tambien) {
      r.dudas.push({ m: f.m, con: f.claves.map((c) => deClave(c)[0].concepto).concat(tambien ? ['un gasto ya apuntado'] : []) });
    } else {
      vistos[clave] = (vistos[clave] || 0) + 1;
      r.fijos.push({ m: f.m, c: deClave(clave)[0] });
    }
  });

  // 3. Lo demás es nuevo. Aparte, los que encajan en importe pero no en fecha, para saber si el margen se queda corto.
  libres.filter((f) => !f.hecho).forEach((f) => {
    const c = encajan(f.m, cargos.concat(apuntados.filter((a) => usados.indexOf(a) < 0)), BAN_MARGEN_CASI_)[0];
    if (c) r.casi.push({ m: f.m, c: c, dias: lejos(f.m, c) });
    r.nuevos.push(f.m);
  });
  cargos.forEach((c, i) => { if (cargos.slice(0, i).filter((x) => x.clave === c.clave).length >= (vistos[c.clave] || 0)) r.sinMovimiento.push(c); });
  return r;
}

/* ---------- Informe ---------- */

/**
 * Lee los últimos 60 días del banco y los compara con la hoja. No guarda nada. Gasta una consulta de las ~4 diarias por cada
 * página de movimientos: al final dice cuántas.
 */
function probarBanco() {
  const sesion = JSON.parse(PropertiesService.getScriptProperties().getProperty('BANCO_SESION') || 'null');
  if (!sesion) return Logger.log('❌ Todavía no hay conexión: conectarBanco() y después terminarConexionBanco().');
  try {
    const libro = libro_();   // v1
    const zona = libro.getSpreadsheetTimeZone();
    const hoy = Utilities.formatDate(new Date(), zona, 'yyyy-MM-dd');
    const desde = sumarDias_(hoy, -BAN_DIAS_);   // Ingresos.gs
    const banco = leerMovimientosBanco_(sesion, desde);
    Logger.log('Consultas al banco gastadas ahora: ' + banco.consultas + ' (de unas 4 al día).');
    if (!banco.movs.length) return Logger.log('⚠️ El banco no ha devuelto ningún movimiento desde el ' + textoDia_(desde) + '.');
    const hoja = loQueSabeLaHoja_(libro, zona, desde, hoy);
    informeBanco_(banco, hoja, emparejarBanco_(banco.movs, hoja.cargos, hoja.apuntados), hoy);
  } catch (err) {
    Logger.log('❌ ' + err.message);
  }
}

/**
 * Los cargos fijos de los meses que tocan ese intervalo (con mes_, Mes.gs: traen las veces, los importes y los pagos de cada mes) y
 * los gastos apuntados cerca de él. ajusta: si se puede cambiar su importe solo ese mes (fase 24: mensual y de una vez).
 */
function loQueSabeLaHoja_(libro, zona, desde, hasta) {
  const cargos = [];
  const meses = mesesDeLaHoja_(libro, zona);   // Mes.gs
  meses.forEach((mes, i) => {
    const fin = meses[i + 1] ? sumarDias_(meses[i + 1].inicio, -1) : sumarDias_(mes.inicio, 30);
    // Con el margen: un cargo del día 1 puede salir del banco unos días antes.
    if (mes.inicio > sumarDias_(hasta, BAN_MARGEN_CASI_) || fin < desde) return;
    const r = mes_({ etiqueta: mes.etiqueta });
    [].concat(...r.categorias.map((c) => c.reglas)).filter((g) => g.tipo !== 'presupuesto' && !g.sin_cargo).forEach((g) => {
      const base = g.base || g.id;
      cargos.push({ base: base, id: g.id, etiqueta: mes.etiqueta, clave: mes.etiqueta + '|' + base, concepto: g.concepto,
                    centimos: Math.round(g.importe * 100), fecha: g.fecha_cargo, desde: mes.inicio, hasta: fin,
                    pagado: g.pagado, ajusta: g.frecuencia === 'mensual' && g.veces === 1 });
    });
  });
  // Los gastos, por su fecha y no por su mes: el periodo de un mes empieza con la nómina, que puede llegar mucho antes del día 1.
  const h = libro.getSheetByName('Movimientos');
  const apuntados = h.getLastRow() < 2 ? [] : h.getRange(2, 1, h.getLastRow() - 1, COLM.IMPORTE).getValues()   // v1
    .filter((f) => f[0] && f[COLM.FECHA - 1] instanceof Date)
    .map((f) => ({ id: String(f[0]), concepto: String(f[COLM.CONCEPTO - 1]), centimos: Math.round(Number(f[COLM.IMPORTE - 1]) * 100),
                   fecha: textoFecha_(f[COLM.FECHA - 1], zona) }))
    .filter((a) => a.fecha >= sumarDias_(desde, -BAN_MARGEN_CASI_) && a.fecha <= sumarDias_(hasta, BAN_MARGEN_CASI_));
  return { cargos: cargos, apuntados: apuntados };
}

function informeBanco_(banco, hoja, r, hoy) {
  const movs = banco.movs;
  const euros = (c) => textoEuros_(Math.abs(c) / 100);   // Ingresos.gs
  const linea = (m) => textoDia_(m.fecha) + ' · ' + m.texto + ' · ' + euros(m.centimos) + (m.pendiente ? ' (pendiente)' : '');
  const fechas = movs.map((m) => m.fecha).sort();
  const gastos = movs.filter((m) => m.centimos < 0).length;
  const ultimo = fechas[fechas.length - 1];
  const bloque = (titulo, lista) => Logger.log(titulo + ': ' + lista.length + (lista.length ? '\n   ' + lista.join('\n   ') : ''));

  Logger.log('== ' + movs.length + ' movimientos, del ' + textoDia_(fechas[0]) + ' al ' + textoDia_(ultimo) + ': ' + gastos + ' gastos y ' +
             (movs.length - gastos) + ' entradas · ' + movs.filter((m) => m.pendiente).length + ' pendientes · ' +
             movs.filter((m) => m.referencia).length + ' con referencia única' + (banco.incompleto ? ' · ⚠️ lista incompleta' : ''));
  Logger.log('El último movimiento es de hace ' + diasEntre(ultimo, hoy) + ' día(s).');   // v1
  bloque('✅ Cargos fijos reconocidos', r.fijos.map((x) => x.c.concepto + ' ← ' + linea(x.m)));
  bloque('✅ Ya apuntados a mano', r.apuntados.map((x) => x.a.concepto + ' ← ' + linea(x.m)));
  bloque('❓ Dudas (irían a revisar)', r.dudas.map((x) => linea(x.m) + ' → ' + x.con.join(' / ')));
  bloque('🆕 Nuevos', r.nuevos.map(linea));
  bloque('📏 De esos nuevos, los que encajan en importe pero no en fecha', r.casi.map((x) => linea(x.m) + ' → ' + x.c.concepto + ', a ' + x.dias + ' días'));
  // Solo los que ya deberían haber salido del banco y dentro de lo leído.
  bloque('🔎 Cargos fijos sin su movimiento', r.sinMovimiento.filter((c) => c.fecha && c.fecha >= fechas[0] && c.fecha <= hoy)
    .map((c) => textoDia_(c.fecha) + ' · ' + c.concepto + ' · ' + euros(c.centimos)));
  Logger.log('== RESUMEN (esto es lo que puedes pegar): ' + gastos + ' gastos = ' + r.fijos.length + ' cargos fijos + ' + r.apuntados.length +
             ' ya apuntados + ' + r.dudas.length + ' dudas + ' + r.nuevos.length + ' nuevos (' + r.casi.length + ' casi) · último hace ' +
             diasEntre(ultimo, hoy) + ' día(s) · no se ha guardado nada');
}

/** Prueba desde el editor, sin banco ni hoja: el emparejado, el código de vuelta y la clave, con datos inventados. */
function probarEmparejado() {
  const log = (bien, texto) => Logger.log((bien ? '✅ ' : '❌ ') + texto);
  const mov = (fecha, euros, texto) => ({ fecha: fecha, centimos: Math.round(-euros * 100), texto: texto || 'Tienda' });
  const cargo = (concepto, euros, fecha, mes) => ({ base: concepto, clave: (mes || 'M') + '|' + concepto, concepto: concepto,
    centimos: Math.round(euros * 100), fecha: fecha, desde: '2030-02-01', hasta: '2030-02-28' });
  const gasto = (id, euros, fecha) => ({ id: id, concepto: id, centimos: Math.round(euros * 100), fecha: fecha });
  const cuenta = (r) => [r.fijos, r.apuntados, r.dudas, r.nuevos, r.casi, r.sinMovimiento].map((l) => l.length).join(',');
  // [caso, movimientos, cargos, apuntados, fijos,apuntados,dudas,nuevos,casi,sin movimiento]
  const casos = [
    ['cargo fijo 5 días antes, en el mes anterior', [mov('2030-01-27', 50)], [cargo('Luz', 50, '2030-02-01')], [], '1,0,0,0,0,0'],
    ['a 6 días ya no (pero sale como «casi»)', [mov('2030-01-26', 50)], [cargo('Luz', 50, '2030-02-01')], [], '0,0,0,1,1,1'],
    ['un céntimo de diferencia no encaja', [mov('2030-02-01', 50.01)], [cargo('Luz', 50, '2030-02-01')], [], '0,0,0,1,0,1'],
    ['dos reglas iguales → duda', [mov('2030-02-01', 50)], [cargo('Luz', 50, '2030-02-01'), cargo('Agua', 50, '2030-02-02')], [], '0,0,1,0,0,2'],
    ['regla de 2 veces, 2 movimientos', [mov('2030-02-01', 12), mov('2030-02-03', 12)], [cargo('Pádel', 12, '2030-02-01'), cargo('Pádel', 12, '2030-02-01')], [], '2,0,0,0,0,0'],
    ['más movimientos que cargos → duda', [mov('2030-02-01', 50), mov('2030-02-02', 50)], [cargo('Luz', 50, '2030-02-01')], [], '0,0,2,0,0,1'],
    ['la misma regla en dos meses', [mov('2030-02-01', 50), mov('2030-03-01', 50)], [cargo('Luz', 50, '2030-02-01', 'F'), cargo('Luz', 50, '2030-03-01', 'M')], [], '2,0,0,0,0,0'],
    ['semanal sin fecha, dentro de su mes', [mov('2030-02-17', 7)], [cargo('Clase', 7, null)], [], '1,0,0,0,0,0'],
    ['ya apuntado a 3 días', [mov('2030-02-10', 4)], [], [gasto('Café', 4, '2030-02-07')], '0,1,0,0,0,0'],
    ['ya apuntado a 4 días → nuevo y «casi»', [mov('2030-02-11', 4)], [], [gasto('Café', 4, '2030-02-07')], '0,0,0,1,1,0'],
    ['3 iguales en el banco y 2 apuntados → 1 nuevo', [mov('2030-02-10', 4), mov('2030-02-11', 4), mov('2030-02-12', 4)], [], [gasto('A', 4, '2030-02-10'), gasto('B', 4, '2030-02-12')], '0,2,0,1,0,0'],
    ['encaja con una regla y con un apuntado → duda', [mov('2030-02-01', 50)], [cargo('Luz', 50, '2030-02-01')], [gasto('X', 50, '2030-02-01')], '0,0,1,0,0,1'],
    ['una entrada de dinero no es un gasto', [{ fecha: '2030-02-01', centimos: 5000, texto: 'Bizum' }], [cargo('Luz', 50, '2030-02-01')], [], '0,0,0,0,0,1']
  ];
  casos.forEach(([caso, movs, cargos, apuntados, esperado]) => {
    const r = cuenta(emparejarBanco_(movs, cargos, apuntados));
    log(r === esperado, caso + ' → ' + r + (r === esperado ? '' : ' (esperado ' + esperado + ')'));
  });

  const falla = (fn, parte) => { try { fn(); return false; } catch (err) { return err.message.indexOf(parte) >= 0; } };
  const pend = { estado: 'abc', creado: 1000 };
  log(codigoDeVuelta_(' abc.xy.z\n', pend, 2000) === 'xy.z', 'Código de vuelta: se separa del estado');
  log(falla(() => codigoDeVuelta_('otro.xyz', pend, 2000), 'última conexión'), 'Un código de otra conexión se rechaza');
  log(falla(() => codigoDeVuelta_('abc.xyz', pend, 1001 + BAN_MIN_ESTADO_ * 60000), 'caducado'), 'Un código caducado se rechaza');
  const cuerpo = 'A'.repeat(70);
  const buena = '-----BEGIN PRIVATE KEY-----\n' + 'A'.repeat(64) + '\n' + 'A'.repeat(6) + '\n-----END PRIVATE KEY-----\n';
  log(clavePem_('-----BEGIN PRIVATE KEY----- ' + cuerpo + ' -----END PRIVATE KEY-----') === buena, 'Una clave sin saltos de línea se recompone');
  log(falla(() => clavePem_('-----BEGIN RSA PRIVATE KEY-----' + cuerpo + '-----END RSA PRIVATE KEY-----'), 'PRIVATE KEY') &&
      falla(() => clavePem_(cuerpo), 'BEGIN y END'), 'Una clave de otro tipo o cortada se rechaza');
  const m = movimientoBanco_({ booking_date: '2030-02-01', transaction_amount: { amount: '12.30', currency: 'EUR' }, credit_debit_indicator: 'DBIT',
                               creditor: { name: 'Tienda' }, status: 'BOOK', entry_reference: 'r1' });
  log(textoBanco_('=IMPORTXML("x")') === 'IMPORTXML("x")' && textoBanco_(' +-@ Tienda\n 1 ') === 'Tienda 1', 'Un texto del banco no puede ser una fórmula');
  const largo = (detalle, euros) => movimientoBanco_({ booking_date: '2030-02-01', transaction_amount: { amount: euros || '12.30' }, credit_debit_indicator: 'DBIT',
                                                      remittance_information: ['PAGO CON TARJETA EN TIENDAS // PAGO CON TARJETA // ' + detalle] });
  log(largo('TIENDA & CIA, BCN').texto === 'TIENDA & CIA, BCN' && largo('0182-0000-11').texto === 'PAGO CON TARJETA' && comercioBanco_('Tienda // 2') === 'Tienda // 2',
      'De un texto largo queda el comercio, y nunca un número de contrato');
  log(sinRepetirBanco_([largo('TIENDA, BCN'), m]).length === 1 && sinRepetirBanco_([largo('TIENDA, BCN'), largo('TIENDA, BCN'), m]).length === 2 &&
      sinRepetirBanco_([largo('OTRA'), m]).length === 2 && sinRepetirBanco_([largo('TIENDA', '9.00'), m]).length === 2, 'El mismo pago con sus dos textos es uno solo');
  log(m.centimos === -1230 && m.texto === 'Tienda' && !m.pendiente && m.referencia && movimientoBanco_({ booking_date: 'mal' }) === null,
      'Un movimiento del banco se traduce, y uno sin fecha se salta');
}

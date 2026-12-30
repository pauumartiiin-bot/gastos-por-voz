/**
 * Mes.gs — Fase 7.1: el mes elegido, tal como lo calculan las fórmulas de la hoja.
 * Archivo nuevo. La app no recalcula nada (arquitectura A+, «leer y restaurar»): se pone el mes en
 * Resumen!B1, se leen los resultados y B1 vuelve a su valor original aunque algo falle.
 *
 * Acoplamiento: depende de las posiciones de Resumen, Cálculo, Movimientos, Meses e Ingresos.
 * Si cambia el Resumen, hay que revisar este archivo.
 *
 * Fase 13: los gastos puntuales van al periodo del mes (Meses E:F), que empieza el día en que se cobra su nómina
 * (nunca después del día 1) y acaba la víspera de la nómina siguiente. Los recurrentes siguen por mes natural (B2:B3).
 * Fase 14: el ingreso se reparte por tipo en Resumen H2:K4 (previsto · cobrado · cuenta): lo cobrado de un tipo
 * sustituye a su previsto. B4 suma «cuenta» y E6 dice previsto, parcial o cobrado.
 * Fase 15: fila 5 del reparto, el arrastre del mes anterior (solo cobrado, puede ser negativo), y E7 «Restante real»
 * (cobrado − fijos − gastos puntuales): lo que pasa al mes siguiente al apuntar su nómina (Ingresos.gs).
 * Fase 16: E8 «Ahorro del mes» (lo que aparto yo − lo que retiro yo, por fecha dentro del periodo E2:E3). El Restante
 * (B6) y el Restante real (E7) ya lo restan: lo apartado no se arrastra. Lo de la pareja y el saldo inicial no cuentan.
 */

const MES_REPARTO_ = 'H2:K5';                                       // Resumen: una fila por tipo, de I a K previsto · cobrado · cuenta
const MES_TIPOS_ = ['nómina', 'comisiones', 'extra', 'arrastre'];   // el orden de esas filas
const MES_RESTANTE_REAL_ = 'E7';                                    // fase 15
const MES_AHORRO_ = 'E8';                                           // fase 16

const MES_CELDA_ = 'B1';            // Resumen: etiqueta del mes elegido
const MES_PRIMERA_FILA_ = 10;       // Resumen: tabla por categoría, filas 10–129
const MES_ULTIMA_FILA_ = 129;
const MES_COLS_CALCULO_ = 16;       // Cálculo: de A (ID) a P (Importe_en_mes)
const MES_COL_IMPORTE_MES_ = 19;    // Cálculo: S Importe_mes (fase 24: el importe de una vez ese mes)

/** Acción "mes" de la API: { etiqueta? } → el mes con su cabecera y sus categorías. */
function mes_(p) {
  const inicio = Date.now();
  const libro = libro_();   // v1
  const zona = libro.getSpreadsheetTimeZone();
  const meses = mesesDeLaHoja_(libro, zona);
  const porDefecto = mesPorDefecto_(libro, meses, zona);

  // Sin etiqueta, el mes por defecto. Una etiqueta que no está en Meses es un error de entrada
  // (se devuelve, no se lanza: clasificarError_ enviaría el mensaje de un Error al cliente).
  const etiqueta = p.etiqueta == null ? porDefecto.etiqueta : p.etiqueta;
  const elegido = meses.filter((m) => m.etiqueta === etiqueta)[0];
  if (!elegido) return { ok: false, error: 'entrada' };

  const hoja = conBloqueo_(() => leerMesEnHoja_(libro, elegido.etiqueta));   // v1: un acceso a la vez
  return Object.assign(
    { etiqueta: elegido.etiqueta, mes_inicio: elegido.inicio, por_defecto: porDefecto.etiqueta,
      meses: meses.map((m) => m.etiqueta) },
    construirMes_(hoja, zona, pagosDelMes_(libro, elegido.etiqueta, zona),   // Pagos.gs (fases 8.2 y 11.1)
                  vecesDelMes_(libro, elegido.etiqueta)),                     // fase 23
    { ingresos: ingresosDelMes_(libro, elegido.etiqueta, zona), ms: Date.now() - inicio });
}

/**
 * Ingresos apuntados para ese mes, por fecha: los que forman el «cobrado» del Resumen (E5 suma Ingresos por Mes).
 * Como los pagos, no depende de B1: se lee fuera del bloqueo.
 */
function ingresosDelMes_(libro, etiqueta, zona) {
  return leerIngresos_(libro.getSheetByName(ING_HOJA_), zona)   // Ingresos.gs
    .filter((i) => i.mes === etiqueta)
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id))
    .map((i) => ({ id: i.id, fecha: i.fecha, concepto: i.concepto, tipo: i.tipo, importe: i.importe }));
}

/** Filas de Meses en orden: { inicio, etiqueta, periodo_inicio, periodo_fin } (fechas 'yyyy-MM-dd'; E y F, fase 13). */
function mesesDeLaHoja_(libro, zona) {
  const h = libro.getSheetByName('Meses');
  if (h.getLastRow() < 2) return [];
  return h.getRange(2, 1, h.getLastRow() - 1, 6).getValues()
    .filter((f) => f[0] instanceof Date && String(f[1]).trim())
    .map((f) => ({ inicio: textoFecha_(f[0], zona), etiqueta: String(f[1]),
                   periodo_inicio: textoFecha_(f[4], zona) || null, periodo_fin: textoFecha_(f[5], zona) || null }));
}

/**
 * Mes en curso, salvo que la nómina del siguiente ya esté apuntada en Ingresos (cobro la última
 * semana y sigo gastando el mes en curso hasta entonces). Si hoy no está en Meses, el más cercano.
 * Devuelve { etiqueta, motivo }; el motivo solo lo usa probarMes().
 */
function mesPorDefecto_(libro, meses, zona) {
  if (!meses.length) return { etiqueta: null, motivo: 'Meses está vacía' };
  const hoy = Utilities.formatDate(new Date(), zona, 'yyyy-MM') + '-01';
  let i = 0;
  meses.forEach((m, k) => { if (m.inicio <= hoy) i = k; });   // el último que ya ha empezado

  const siguiente = meses[i + 1];
  if (siguiente && nominaApuntada_(libro, siguiente.etiqueta)) {
    return { etiqueta: siguiente.etiqueta, motivo: 'la nómina de «' + siguiente.etiqueta + '» ya está apuntada' };
  }
  const motivo = meses[i].inicio === hoy ? 'mes en curso' : 'hoy no está en Meses: el más cercano';
  return { etiqueta: meses[i].etiqueta, motivo: motivo };
}

/** ¿Hay en Ingresos una fila de tipo «nómina» para ese mes? Las comisiones y los extras no cuentan. */
function nominaApuntada_(libro, etiqueta) {
  const h = libro.getSheetByName('Ingresos');
  if (h.getLastRow() < 2) return false;
  return h.getRange(2, 3, h.getLastRow() - 1, 3).getValues()   // C Mes, D Concepto, E Tipo
    .some((f) => String(f[0]) === etiqueta && normalizar(f[2]) === 'nomina');   // normalizar es de la v1
}

/**
 * Patrón A+: pone el mes en B1, ejecuta leer(resumen) con las fórmulas ya recalculadas y deja B1 como estaba (también
 * si algo falla). No toma el bloqueo: quien lo llama ya lo tiene (mes_, o apuntarIngreso_ al calcular el arrastre).
 */
function enMes_(libro, etiqueta, leer) {
  const resumen = libro.getSheetByName('Resumen');
  const celda = resumen.getRange(MES_CELDA_);
  const original = celda.getValue();
  const cambia = original !== etiqueta;   // si ya es ese mes, no hace falta recalcular
  try {
    if (cambia) celda.setValue(etiqueta);
    SpreadsheetApp.flush();   // también si no cambia: puede haber una escritura reciente (la nómina del arrastre)
    return leer(resumen);
  } finally {
    if (cambia) {
      celda.setValue(original);
      SpreadsheetApp.flush();
    }
  }
}

/** Lee lo que calculan las fórmulas para ese mes (con enMes_). */
function leerMesEnHoja_(libro, etiqueta) {
  return enMes_(libro, etiqueta, (resumen) => {
    const calculo = libro.getSheetByName('Cálculo');
    const movs = libro.getSheetByName('Movimientos');
    return {
      cabecera: resumen.getRange('B2:B6').getValues().map((f) => f[0]),   // inicio, fin, ingreso, previsto, restante
      periodo: resumen.getRange('E2:E3').getValues().map((f) => f[0]),    // periodo de los puntuales (fase 13)
      ingreso: resumen.getRange('E4:E6').getValues().map((f) => f[0]),    // previsto, cobrado, origen
      reparto: resumen.getRange(MES_REPARTO_).getValues(),                // fases 14 y 15: el ingreso por tipo
      ahorro: resumen.getRange(MES_AHORRO_).getValue(),                   // fase 16: vacía antes de aplicarFase16 → 0
      tabla: resumen.getRange(MES_PRIMERA_FILA_, 1, MES_ULTIMA_FILA_ - MES_PRIMERA_FILA_ + 1, 7).getValues(),
      calculo: calculo.getLastRow() < 2 ? []
        : calculo.getRange(2, 1, calculo.getLastRow() - 1, calculo.getLastColumn() >= MES_COL_IMPORTE_MES_ &&
            calculo.getRange(1, MES_COL_IMPORTE_MES_).getValue() === 'Importe_mes' ? MES_COL_IMPORTE_MES_ : MES_COLS_CALCULO_).getValues(),
      movimientos: movs.getLastRow() < 2 ? []
        : movs.getRange(2, 1, movs.getLastRow() - 1, 5).getValues()
    };
  });
}

/**
 * Valores leídos → cabecera, categorías (orden del Resumen) y control «cuadra». Solo transforma, no calcula.
 * pagos = lo que se aparta de lo normal ese mes, { id: { estado, el } } (Pagos.gs): un cargo fijo está pendiente
 * salvo que se marque «pagado»; un gasto puntual está pagado salvo que se marque «pendiente» (fase 11.1).
 */
function construirMes_(h, zona, pagos, veces) {
  pagos = pagos || {};
  veces = veces || { excepciones: {}, habituales: {} };
  // Los puntuales van por el periodo del mes (Resumen E2:E3), no por el mes natural (fase 13).
  const desde = textoFecha_(h.periodo[0], zona);
  const hasta = textoFecha_(h.periodo[1], zona);

  // Cálculo: A ID, B Concepto, C Categoría, D Tipo, E Frecuencia, F Importe, N Fecha_cargo, O Veces_en_mes, P Importe_en_mes.
  // Las semanales no tienen Fecha_cargo en la hoja: van con null. Fase 17: una regla con varias veces en el mes (mensual
  // con Veces_mes o semanal) sale como una línea por vez, «R011#1»…, con el importe de una vez (F) y su casilla.
  // Fase 23: una regla con 0 veces ese mes (excepción) también sale, como «este mes no», para poder volver a lo habitual.
  // Fase 24: el importe de una vez es Cálculo!S (el de la excepción del mes, o el de la regla); sin S, F.
  const reglas = agrupar_([].concat(...h.calculo.filter((f) => f[0] && (Number(f[14]) > 0 || (veces.excepciones[String(f[0])] === 0 &&
    f[13] instanceof Date))).map((f) => lineasRegla_(f, zona, pagos, veces))));

  // Movimientos: A ID, B Fecha, C Concepto, D Importe, E Categoría; solo los del periodo.
  const movimientos = agrupar_(h.movimientos.filter((f) => f[0] && f[1] instanceof Date).map((f) => ({
    categoria: String(f[4]).trim(),
    id: String(f[0]), fecha: textoFecha_(f[1], zona), concepto: String(f[2]), importe: redondear2_(f[3]),
    pagado: estadoPago_(pagos, f[0], true)
  })).filter((m) => m.fecha >= desde && m.fecha <= hasta));

  // Resumen, filas «cat»: A nombre, B fijos, C presupuesto, D puntuales, E total, F disponible, G nivel.
  const categorias = h.tabla.filter((f) => f[6] === 'cat' && String(f[0]).trim()).map((f) => {
    const nombre = String(f[0]).trim();
    return {
      nombre: nombre, fijos: redondear2_(f[1]), presupuesto: redondear2_(f[2]), puntuales: redondear2_(f[3]),
      total: redondear2_(f[4]), disponible: redondear2_(f[5]),
      reglas: (reglas[nombre] || []).sort((a, b) =>
        (a.fecha_cargo || '9999').localeCompare(b.fecha_cargo || '9999') || a.concepto.localeCompare(b.concepto) ||
        (a.base || a.id).localeCompare(b.base || b.id) || (a.vez || 0) - (b.vez || 0)),
      movimientos: (movimientos[nombre] || []).sort((a, b) => a.fecha.localeCompare(b.fecha))
    };
  }).filter((c) => c.total > 0 || c.movimientos.length || c.reglas.some((g) => g.sin_cargo));

  const totalPrevisto = redondear2_(h.cabecera[3]);
  const suma = categorias.reduce((s, c) => s + c.total, 0);
  // Pendiente de pagar: cargos fijos sin marcar y gastos puntuales marcados como pendientes (los presupuestos no cuentan).
  const pendiente = categorias.reduce((s, c) => s +
    c.reglas.filter((g) => g.tipo !== 'presupuesto' && !g.pagado).reduce((t, g) => t + g.importe, 0) +
    c.movimientos.filter((m) => !m.pagado).reduce((t, m) => t + m.importe, 0), 0);
  return {
    cabecera: {
      ingreso: redondear2_(h.cabecera[2]), previsto_ingreso: redondear2_(h.ingreso[0]),
      cobrado: redondear2_(h.ingreso[1]), origen: String(h.ingreso[2]),
      desglose: MES_TIPOS_.map((tipo, i) => ({ tipo: tipo, previsto: redondear2_(h.reparto[i][1]),
                                              cobrado: redondear2_(h.reparto[i][2]), cuenta: redondear2_(h.reparto[i][3]) })),
      total_previsto: totalPrevisto, restante: redondear2_(h.cabecera[4]), pendiente: redondear2_(pendiente),
      ahorro_mes: redondear2_(h.ahorro)
    },
    categorias: categorias,
    cuadra: Math.round(suma * 100) === Math.round(totalPrevisto * 100)
  };
}

/**
 * Las líneas de una fila de Cálculo. Una sola vez: { id: 'R011', importe: P }, pagada por «R011» o «R011#1» (la marca que
 * queda al bajar a 1 vez). Varias (y no es presupuesto, que se pinta como barra): una por vez, { id: 'R011#2', base, vez,
 * importe: F }, pagada por «R011#2» o por una fila antigua «R011» (antes, una sola casilla: todo pagado).
 */
function lineasRegla_(f, zona, pagos, vecesMes) {
  const base = String(f[0]);
  const veces = Number(f[14]);
  const unaVez = f.length > MES_COL_IMPORTE_MES_ - 1 && typeof f[MES_COL_IMPORTE_MES_ - 1] === 'number' ? f[MES_COL_IMPORTE_MES_ - 1] : f[5];
  const comun = { categoria: String(f[2]).trim(), concepto: String(f[1]), tipo: String(f[3]), frecuencia: String(f[4]),
                  fecha_cargo: f[13] instanceof Date ? textoFecha_(f[13], zona) : null, veces: veces };
  // Fase 23: en los mensuales que no son presupuesto, las veces habituales y la excepción de este mes (o null). Fases 24 y 33: en
  // toda regla, el importe habitual de una vez (Cálculo F), el de la excepción y, si cada vez es distinta, el de cada una (o null).
  if (vecesMes && comun.frecuencia === 'mensual' && comun.tipo !== 'presupuesto') {
    comun.veces_normales = vecesMes.habituales[base] || 1;
    comun.excepcion = base in vecesMes.excepciones ? vecesMes.excepciones[base] : null;
  }
  const detalle = (vecesMes && vecesMes.detalles && vecesMes.detalles[base]) || null;
  const deCadaVez = detalle && detalle.length === veces ? detalle : null;
  if (vecesMes) {
    comun.importe_normal = redondear2_(f[5]);
    comun.importe_excepcion = vecesMes.importes && base in vecesMes.importes ? redondear2_(vecesMes.importes[base]) : null;
    comun.importes_excepcion = deCadaVez;
  }
  if (comun.excepcion === 0) {   // este mes no se cobra: sin importe ni casilla
    return [Object.assign({}, comun, { id: base, importe: 0, sin_cargo: true, pagado: false, pagado_el: null })];
  }
  const marca = (ids) => ids.map((id) => pagos[id]).filter((p) => p)[0];
  const linea = (extra, p) => Object.assign({}, comun, extra,
    { pagado: p ? p.estado === 'pagado' : false, pagado_el: p && p.estado === 'pagado' ? p.el : null });
  if (veces > 1 && comun.tipo !== 'presupuesto') {
    return Array.from({ length: veces }, (_, k) => linea({ id: base + '#' + (k + 1), base: base, vez: k + 1,
      importe: redondear2_(deCadaVez ? deCadaVez[k] : unaVez) }, marca([base + '#' + (k + 1), base])));
  }
  return [linea({ id: base, importe: redondear2_(f[15]) }, marca([base, base + '#1']))];
}

/**
 * Fases 23, 24 y 33: { excepciones: { regla: veces }, importes: { regla: importe }, detalles: { regla: [importes] } de ese mes (Excepciones.gs), habituales:
 * { regla: Veces_mes } } para lineasRegla_.
 */
function vecesDelMes_(libro, etiqueta) {
  const habituales = {};
  const rec = libro.getSheetByName('Recurrentes');
  if (rec.getLastRow() > 1 && rec.getLastColumn() >= VEC_COL_) {   // Veces.gs
    rec.getRange(2, 1, rec.getLastRow() - 1, VEC_COL_).getValues().forEach((f) => { habituales[String(f[0])] = vecesDe_(f[VEC_COL_ - 1]); });
  }
  const exc = excepcionesDelMes_(libro, etiqueta);
  return { excepciones: exc.veces, importes: exc.importes, detalles: exc.detalles, habituales: habituales };
}

/** ¿Está pagado? Sin fila en Pagos, el estado normal; con fila, el que dice su Estado. */
function estadoPago_(pagos, id, normal) {
  const p = pagos[String(id)];
  return p ? p.estado === 'pagado' : normal;
}

/** { categoría: [elementos sin el campo categoria] } */
function agrupar_(lista) {
  const grupos = {};
  lista.forEach((x) => {
    const k = x.categoria;
    delete x.categoria;
    (grupos[k] = grupos[k] || []).push(x);
  });
  return grupos;
}

/** Fecha como texto con la zona de la hoja (un objeto Date puede mover el día al serializarse). */
function textoFecha_(d, zona) {
  return d instanceof Date ? Utilities.formatDate(d, zona, 'yyyy-MM-dd') : '';
}

function redondear2_(x) {
  const n = Number(x);
  return isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

/**
 * Evaluación 7.3: tres meses elegidos a propósito, con las reglas que deben estar o no (por ID, que no cambia
 * aunque se renombre el concepto). Fallo = no cuadra, falta/sobra una regla, los ingresos no suman el «cobrado» o el
 * reparto por tipo no suma el ingreso (fase 14).
 * El total es solo una referencia:
 * cambia cada vez que se apunta un gasto real, así que si no coincide es ⚠️, no ❌.
 */
// Sin `total`: el repositorio es público y los importes son reales. Para comparar uno, añadir `total` solo en Apps Script.
// Fase 24: la R009 es la R028 desde diciembre (un cambio de precio): las reglas, por la R028.
const MES_CASOS_ = [
  { prefijo: 'Noviembre 2026', estan: ['R008', 'R010', 'R012'], faltan: [],
    motivo: 'todo activo, incluida la última cuota de un pago a plazos' },
  { prefijo: 'Enero 2027', estan: ['R028', 'R012'], faltan: ['R008', 'R010', 'R009'],
    motivo: 'termina otra cuota; sin el cargo trimestral' },
  { prefijo: 'Febrero 2027', estan: ['R010'], faltan: ['R009', 'R028', 'R012'],
    motivo: 'vuelve el cargo trimestral; sin las cuotas terminadas' }
];

/** Desde el editor (sin la app): mes por defecto, los 3 meses de la evaluación, una etiqueta inventada y B1. */
function probarMes() {
  const libro = libro_();
  const celda = libro.getSheetByName('Resumen').getRange(MES_CELDA_);
  const antes = celda.getValue();
  Logger.log('B1 antes: ' + antes);

  const zona = libro.getSpreadsheetTimeZone();
  const meses = mesesDeLaHoja_(libro, zona);
  const def = mesPorDefecto_(libro, meses, zona);
  Logger.log('Mes por defecto: ' + def.etiqueta + ' (' + def.motivo + ')');

  let aciertos = 0;
  MES_CASOS_.forEach((caso) => {
    const etiqueta = meses.map((m) => m.etiqueta).filter((e) => e.indexOf(caso.prefijo) === 0)[0];
    if (!etiqueta) { Logger.log('❌ ' + caso.prefijo + ': no está en Meses'); return; }
    const r = mes_({ etiqueta: etiqueta });
    logMes_(r);
    if (r.ok === false) return;
    if (comprobarCasoMes_(caso, r)) aciertos++;
  });

  const malo = mes_({ etiqueta: 'Mes inventado' });
  const maloOk = malo.ok === false && malo.error === 'entrada';
  Logger.log('Etiqueta inventada → ' + (maloOk ? '✅ error entrada' : '❌ ' + JSON.stringify(malo)));

  const despues = celda.getValue();
  const restaurado = despues === antes;
  Logger.log('B1 después: ' + despues + (restaurado ? '  ✅ restaurado' : '  ❌ NO coincide con el de antes'));
  Logger.log('== Evaluación del mes: ' + aciertos + '/' + MES_CASOS_.length + (aciertos === MES_CASOS_.length ? ' ✅' : ' ❌') +
             ' · etiqueta inventada ' + (maloOk ? '✅' : '❌') + ' · B1 restaurado ' + (restaurado ? '✅' : '❌'));
}

/** Comprueba un mes contra lo esperado y lo deja en el registro. Devuelve si acierta. */
function comprobarCasoMes_(caso, r) {
  const ids = [];
  let movimientos = 0;
  r.categorias.forEach((k) => {
    k.reglas.forEach((g) => ids.push(g.id));
    movimientos += k.movimientos.length;
  });
  const fallos = [];
  if (!r.cuadra) fallos.push('no cuadra');
  caso.estan.filter((id) => ids.indexOf(id) < 0).forEach((id) => fallos.push('falta ' + id));
  caso.faltan.filter((id) => ids.indexOf(id) >= 0).forEach((id) => fallos.push('sobra ' + id));
  // Invariante: la lista de ingresos es justo lo que suma el Resumen como «cobrado» (con Ingresos vacío, 0 = 0).
  const ingresos = redondear2_(r.ingresos.reduce((s, i) => s + i.importe, 0));
  if (ingresos !== r.cabecera.cobrado) fallos.push('ingresos ' + ingresos + ' ≠ cobrado ' + r.cabecera.cobrado);
  // Fase 14: el ingreso del mes es justo la suma de lo que cuenta de cada tipo (cobrado si hay, si no previsto).
  const cuenta = redondear2_(r.cabecera.desglose.reduce((s, d) => s + d.cuenta, 0));
  if (cuenta !== r.cabecera.ingreso) fallos.push('reparto ' + cuenta + ' ≠ ingreso ' + r.cabecera.ingreso);
  // Fase 16: el restante es el ingreso menos lo previsto menos lo apartado a ahorro ese mes.
  const restante = redondear2_(r.cabecera.ingreso - r.cabecera.total_previsto - (r.cabecera.ahorro_mes || 0));
  if (restante !== r.cabecera.restante) fallos.push('restante ' + r.cabecera.restante + ' ≠ ' + restante);
  // El total depende de los datos reales (reglas nuevas, gastos puntuales): avisa, pero no es un fallo.
  const aviso = caso.total == null || r.cabecera.total_previsto === caso.total ? ''
    : ' ⚠️ total ' + r.cabecera.total_previsto + ' (referencia ' + caso.total + ' sin gastos puntuales; este mes tiene ' +
      movimientos + '): ¿has apuntado gastos o reglas nuevas?';
  Logger.log((fallos.length ? '❌ ' : '✅ ') + caso.prefijo + ' (' + caso.motivo + ') · ' + r.ms + ' ms' +
             (fallos.length ? ' → ' + fallos.join(' · ') : '') + aviso);
  return !fallos.length;
}

function logMes_(r) {
  if (r.ok === false) { Logger.log('ERROR ' + r.error); return; }
  const c = r.cabecera;
  Logger.log('== ' + r.etiqueta + ' (inicio ' + r.mes_inicio + ') · ' + r.ms + ' ms');
  Logger.log('Ingreso ' + c.ingreso + ' (' + c.origen + '; previsto ' + c.previsto_ingreso + ', cobrado ' + c.cobrado +
             ') · Total previsto ' + c.total_previsto + ' · Ahorro del mes ' + c.ahorro_mes + ' · Restante ' + c.restante +
             ' · Pendiente de pagar ' + c.pendiente);
  r.categorias.forEach((k) => {
    Logger.log('  ' + k.nombre + ': total ' + k.total + ' (fijos ' + k.fijos + ', presupuesto ' + k.presupuesto +
               ', puntuales ' + k.puntuales + ', disponible ' + k.disponible + ')');
    k.reglas.forEach((g) => Logger.log('      ' + g.id + ' ' + g.concepto + ' · ' + g.tipo + ' · ' + g.importe +
                                       ' · ' + (g.fecha_cargo || 'semanal') + (g.veces > 1 ? ' × ' + g.veces : '') +
                                       (g.pagado ? ' · ✓ pagado' : '')));
    k.movimientos.forEach((m) => Logger.log('      ' + m.id + ' ' + m.concepto + ' · ' + m.fecha + ' · ' + m.importe +
                                            (m.pagado ? '' : ' · pendiente')));
  });
  r.ingresos.forEach((i) => Logger.log('  Ingreso ' + i.id + ' ' + i.concepto + ' · ' + i.tipo + ' · ' + i.fecha + ' · ' + i.importe));
  c.desglose.forEach((d) => Logger.log('  Reparto ' + d.tipo + ': previsto ' + d.previsto + ' · cobrado ' + d.cobrado + ' · cuenta ' + d.cuenta));
  Logger.log('Cuadra: ' + (r.cuadra ? '✅' : '❌') + ' (suma de categorías = total previsto)');
}

/**
 * Fase 13, desde el editor: los periodos de Meses (E:F) encadenan sin huecos ni solapes, y un gasto puntual cae en
 * el mes de la nómina. En el último mes con nómina apuntada, un gasto de prueba el primer día del periodo va a ese
 * mes y otro de la víspera, al anterior. Los dos se borran en el finally (no tocan ULTIMO ni Pagos).
 */
function probarPeriodos() {
  const libro = libro_();
  const zona = libro.getSpreadsheetTimeZone();
  const meses = mesesDeLaHoja_(libro, zona);

  const fallos = [];
  meses.forEach((m, i) => {
    if (!m.periodo_inicio || !m.periodo_fin) return fallos.push(m.etiqueta + ': sin periodo (¿faltan E y F?)');
    if (m.periodo_inicio > m.inicio) fallos.push(m.etiqueta + ': empieza después del día 1 (' + m.periodo_inicio + ')');
    if (m.periodo_inicio > m.periodo_fin) fallos.push(m.etiqueta + ': periodo vacío o al revés (' + m.periodo_inicio + ' → ' + m.periodo_fin + ')');
    const anterior = meses[i - 1];
    if (anterior && anterior.periodo_fin && sumarDias_(anterior.periodo_fin, 1) !== m.periodo_inicio) {   // Ingresos.gs
      fallos.push(m.etiqueta + ': no empieza justo después de ' + anterior.etiqueta + ' (' + anterior.periodo_fin + ')');
    }
  });
  fallos.forEach((f) => Logger.log('❌ ' + f));
  Logger.log((fallos.length ? '❌ ' : '✅ ') + 'Periodos: ' + (meses.length - fallos.length) + '/' + meses.length +
             ' meses sin huecos ni solapes');

  // El último mes con nómina apuntada (y con un mes anterior en la hoja).
  const conNomina = {};
  leerIngresos_(libro.getSheetByName(ING_HOJA_), zona)   // Ingresos.gs
    .filter((x) => normalizar(x.tipo) === 'nomina').forEach((x) => { conNomina[x.mes] = x.fecha; });   // v1
  const i = meses.map((m, k) => (conNomina[m.etiqueta] && k > 0 ? k : -1)).filter((k) => k >= 0).pop();
  if (i == null) { Logger.log('⚠️ No hay ninguna nómina apuntada: no se puede probar el cambio de mes.'); return; }
  const mes = meses[i];
  const previo = meses[i - 1];
  const dia = mes.periodo_inicio;
  const vispera = sumarDias_(dia, -1);
  Logger.log('== ' + mes.etiqueta + ': nómina el ' + conNomina[mes.etiqueta] + ' → periodo ' + mes.periodo_inicio +
             ' a ' + mes.periodo_fin);

  const movs = libro.getSheetByName('Movimientos');
  const cat = nombresCategorias_(libro.getSheetByName('Categorías'));   // Categorias.gs
  const categoria = cat.indexOf('Otros') >= 0 ? 'Otros' : cat[0];
  const formatos = { 2: 'dd/mm/yyyy', 4: '#,##0.00 "€"', 7: 'dd/mm/yyyy hh:mm' };
  const ids = [];
  try {
    [[dia, 1.11], [vispera, 2.22]].forEach(([fecha, importe]) => {
      const id = siguienteId_(movs, 'M');   // v1
      escribirFila_(movs, [id, fechaSerial_(fecha), 'Prueba 13', importe, categoria, 'probarPeriodos', ahoraSerial_()], formatos);
      ids.push(id);
    });
    const enMes = (r) => [].concat(...r.categorias.map((k) => k.movimientos)).map((m) => m.id);
    const a = mes_({ etiqueta: mes.etiqueta });
    const b = mes_({ etiqueta: previo.etiqueta });
    const bienA = enMes(a).indexOf(ids[0]) >= 0 && enMes(a).indexOf(ids[1]) < 0;
    const bienB = enMes(b).indexOf(ids[1]) >= 0 && enMes(b).indexOf(ids[0]) < 0;
    Logger.log((bienA ? '✅ ' : '❌ ') + ids[0] + ' del ' + dia + ' (día de la nómina) → en ' + mes.etiqueta +
               ' · cuadra ' + (a.cuadra ? '✅' : '❌'));
    Logger.log((bienB ? '✅ ' : '❌ ') + ids[1] + ' del ' + vispera + ' (víspera) → en ' + previo.etiqueta +
               ' · cuadra ' + (b.cuadra ? '✅' : '❌'));
  } finally {
    ids.forEach((id) => {
      let f;
      while ((f = buscarFilaPorId_(movs, id)) > 0) movs.deleteRow(f);   // v1
    });
    Logger.log((ids.every((id) => buscarFilaPorId_(movs, id) < 0) ? '✅ ' : '❌ ') + 'Limpieza: Movimientos como estaba');
  }
}

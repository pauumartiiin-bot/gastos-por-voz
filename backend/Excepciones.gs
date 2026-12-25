/**
 * Excepciones.gs — Fase 23: las veces de un recurrente solo en un mes (el barbero, 1 vez en noviembre aunque normalmente
 * son 2; 0 = ese mes no se cobra). Fase 24: también el importe de cada vez solo en un mes (la tarjeta, 65 € en enero
 * aunque normalmente son 40 €). Archivo nuevo en la fase 23.
 *  - Pestaña «Excepciones»: ID (X001) · Creado · Mes (etiqueta de Meses) · Regla (R…) · Veces (0–10; vacía = las
 *    habituales) · Importe (fase 24; vacío = el habitual). Una fila por mes y regla. El ID va en la columna A porque el
 *    Deshacer de la v1 busca las filas por ella (pasos «borrar» y «celda»); al recuperar una fila («fila») formatea las
 *    columnas 2, 4 y 7 como las de Movimientos: aquí son Creado (fecha), Regla (texto: el formato de euros no le hace nada)
 *    y una vacía.
 *  - La hoja calcula: Cálculo!R usa las veces de la excepción del mes de Resumen!B1 si las hay (aplicarFase23) y Cálculo!S
 *    su importe (aplicarFase24), con P = S × O. El Resumen, «Mes» y `cuadra` salen solos.
 *  - Solo mensuales que no son presupuesto (los que tienen «Veces al mes») y solo en un mes en que la regla tiene cargo.
 *    Poner lo habitual es quitar esa parte; sin ninguna parte, la fila se borra.
 *  - Lo que depende de las veces de un mes: Pagos (al bajar, se borran las marcas que sobran; la limpieza y «pagar» usan
 *    las veces del mes, no las de la regla), el cambio de precio (las excepciones desde el primer cargo de la regla nueva
 *    pasan a ella, con su importe) y los IDs reutilizados (tras eliminar o deshacer, se borran las excepciones de reglas
 *    que no existen). El importe no cambia el número de marcas: Pagos no se toca.
 */

const EXC_HOJA_ = 'Excepciones';
const EXC_COL_ = { ID: 1, CREADO: 2, MES: 3, REGLA: 4, VECES: 5, IMPORTE: 6 };

/**
 * Las filas de Excepciones: [{ fila, id, mes, regla, veces, importe }]; veces e importe, null si la celda está vacía (fase 24:
 * una fila solo de importe no es «0 veces»). Sin la pestaña (antes de la fase 23), ninguna; sin la columna F, sin importe.
 */
function leerExcepciones_(libro) {
  const h = libro.getSheetByName(EXC_HOJA_);
  if (!h || h.getLastRow() < 2) return [];
  const cols = Math.min(Math.max(h.getLastColumn(), EXC_COL_.VECES), EXC_COL_.IMPORTE);
  const num = (v) => (v === '' || v == null ? null : Number(v));
  return h.getRange(2, 1, h.getLastRow() - 1, cols).getValues()
    .map((f, i) => ({ fila: i + 2, id: String(f[0]), mes: String(f[EXC_COL_.MES - 1]), regla: String(f[EXC_COL_.REGLA - 1]),
                      veces: num(f[EXC_COL_.VECES - 1]), importe: cols >= EXC_COL_.IMPORTE ? num(f[EXC_COL_.IMPORTE - 1]) : null }))
    .filter((x) => x.id && x.mes && x.regla);
}

/** { veces: { regla: veces }, importes: { regla: importe } } de un mes (solo las partes que tiene cada fila). */
function excepcionesDelMes_(libro, etiqueta) {
  const r = { veces: {}, importes: {} };
  leerExcepciones_(libro).filter((x) => x.mes === etiqueta).forEach((x) => {
    if (x.veces != null) r.veces[x.regla] = x.veces;
    if (x.importe != null) r.importes[x.regla] = x.importe;
  });
  return r;
}

/** { 'mes|regla': veces } de todos los meses, solo las filas con veces (para Pagos). */
function excepcionesPorMes_(libro) {
  const r = {};
  leerExcepciones_(libro).filter((x) => x.veces != null).forEach((x) => { r[x.mes + '|' + x.regla] = x.veces; });
  return r;
}

/** «2 veces a 12,00 €», «40 €» (una vez) o «no se cobra». */
function textoExcepcion_(veces, importe, conVeces) {
  if (veces === 0) return 'no se cobra';
  return conVeces ? textoVeces_(veces) + ' a ' + textoEuros_(importe) : textoEuros_(importe);   // Veces.gs, Ingresos.gs
}

/**
 * Lo que hay que hacer con `excepcion_mes: { etiqueta, veces?, importe? }` o `{ etiqueta, habitual: true }` (la fase 23 lo
 * llamaba `veces_mes`: se acepta igual). Una parte que no viene se queda como está; `importe: null` o '' es el habitual;
 * una parte igual a lo habitual se quita; con 0 veces, el importe no cuenta. Devuelve { excepcionMes } o { error }.
 * Comprueba en la hoja (enMes_, ~1,5 s si B1 no está ya en ese mes) que ese mes la regla tiene cargo.
 */
function planExcepcionMes_(libro, em, esRec, actual, filaRegla, meses) {
  if (!esRec) return { error: 'Solo los gastos recurrentes cambian en un mes concreto.' };
  if (!em || typeof em !== 'object') return { error: 'Indica el mes y lo que cambia.' };
  const etiqueta = String(em.etiqueta == null ? '' : em.etiqueta);
  if (!meses.some((m) => m.etiqueta === etiqueta)) return { error: 'Ese mes no está en la pestaña Meses.' };
  if (String(actual[COL.TIPO - 1]).trim() === 'presupuesto') return { error: 'Un presupuesto no cambia solo en un mes: cámbialo para todos los meses.' };   // COL, v1
  if (String(actual[COL.FREC - 1]).trim() !== 'mensual') {
    return { error: 'Solo los gastos mensuales cambian en un mes concreto (los semanales ya llevan una casilla por semana).' };
  }
  const habVeces = vecesDe_(actual[VEC_COL_ - 1]);   // Veces.gs
  const habImporte = Math.round(Number(actual[COL.IMPORTE - 1]) * 100) / 100;
  const regla = String(actual[0]);
  const exc = leerExcepciones_(libro).filter((x) => x.mes === etiqueta && x.regla === regla)[0] || null;
  const antes = { veces: exc ? exc.veces : null, importe: exc ? exc.importe : null };
  let veces = antes.veces;
  let importe = antes.importe;
  if (em.habitual === true) {
    if (!exc) return { error: 'Ese mes ya va con lo habitual.' };
    veces = null;
    importe = null;
  } else {
    if ('veces' in em) {
      if (!(typeof em.veces === 'number' && Number.isInteger(em.veces) && em.veces >= 0 && em.veces <= VEC_MAX_)) {
        return { error: 'Las veces de un mes tienen que ser un número entero del 0 al ' + VEC_MAX_ + '.' };
      }
      veces = em.veces === habVeces ? null : em.veces;
    }
    if ('importe' in em) {
      const h = libro.getSheetByName(EXC_HOJA_);
      if (em.importe != null && em.importe !== '' && (!h || h.getRange(1, EXC_COL_.IMPORTE).getValue() !== 'Importe')) {
        return { error: 'Esta hoja aún no admite el importe de un solo mes (falta aplicarFase24).' };
      }
      if (em.importe == null || em.importe === '') importe = null;
      else {
        const n = Number(String(em.importe).replace(',', '.'));
        if (!(n > 0) || n > LIMITES.importeMax) return { error: 'El importe de este mes tiene que ser mayor que 0 y como mucho ' + LIMITES.importeMax + ' €.' };   // v1
        importe = Math.round(n * 100) / 100 === habImporte ? null : Math.round(n * 100) / 100;
      }
    }
    if (veces === 0) importe = null;   // este mes no se cobra: el importe no cuenta
    if (veces === antes.veces && importe === antes.importe) {
      const v = veces == null ? habVeces : veces;
      return { error: 'Ese mes ya va con ' + textoExcepcion_(v, importe == null ? habImporte : importe, v > 1 || habVeces > 1) +
                      (exc ? '' : ' (lo habitual)') + '.' };
    }
  }
  // Ese mes, ¿tiene cargo? Cálculo va por número de fila (la de Recurrentes): su N es la fecha del cargo del mes de B1.
  const cargo = conBloqueo_(() => enMes_(libro, etiqueta, () => libro.getSheetByName('Cálculo').getRange(filaRegla, 14).getValue()));   // v1, Mes.gs
  if (!(cargo instanceof Date)) return { error: 'En ' + etiqueta.split(' (')[0] + ' no hay cargo de «' + actual[COL.CONCEPTO - 1] + '».' };
  return { excepcionMes: { etiqueta: etiqueta, regla: regla, veces: veces, importe: importe, antes: antes, excepcion: exc,
                           habVeces: habVeces, habImporte: habImporte,
                           accion: veces == null && importe == null ? 'quitar' : exc ? 'cambiar' : 'crear' } };
}

/**
 * El texto de la notificación, solo con lo que cambia: «Enero: 40 € → 65 €, solo este mes», «Noviembre: 2 veces → 1 vez,
 * solo este mes», «… 1 vez a 25,00 € → 2 veces a 15,00 €…» o «Noviembre: vuelve a lo habitual (2 veces)».
 */
function textoExcepcionMes_(em) {
  const mes = em.etiqueta.split(' (')[0];
  const v = (x) => (x == null ? em.habVeces : x);
  const i = (x) => (x == null ? em.habImporte : x);
  const conVeces = v(em.antes.veces) !== v(em.veces) || v(em.antes.veces) === 0 || v(em.veces) === 0;
  const conImporte = i(em.antes.importe) !== i(em.veces === 0 ? null : em.importe) && v(em.veces) !== 0 && v(em.antes.veces) !== 0;
  const texto = (vx, ix) => (v(vx) === 0 ? 'no se cobra'
    : [conVeces || !conImporte ? textoVeces_(v(vx)) : '', conImporte ? textoEuros_(i(ix)) : ''].filter((x) => x).join(' a '));   // Veces.gs, Ingresos.gs
  if (em.accion === 'quitar') {
    const partes = [em.antes.veces != null || em.habVeces > 1 ? textoVeces_(em.habVeces) : '', em.antes.importe != null ? textoEuros_(em.habImporte) : ''];
    return mes + ': vuelve a lo habitual (' + partes.filter((x) => x).join(' a ') + ')';
  }
  return mes + ': ' + texto(em.antes.veces, em.antes.importe) + ' → ' + texto(em.veces, em.importe) + ', solo este mes';
}

/**
 * Escribe la excepción (crear, cambiar o quitar) y borra las marcas de Pagos que sobran ese mes. Devuelve los pasos de
 * Deshacer de la excepción (las marcas borradas no vuelven: como al bajar las veces en la fase 17).
 */
function aplicarExcepcionMes_(em) {
  return conBloqueo_(() => {   // v1
    const libro = libro_();   // v1
    const h = libro.getSheetByName(EXC_HOJA_);
    if (!h) throw new Error('Falta la pestaña «Excepciones» (aplicarFase23).');
    const conImporte = h.getRange(1, EXC_COL_.IMPORTE).getValue() === 'Importe';
    if (em.importe != null && !conImporte) throw new Error('Falta la columna «Importe» en Excepciones (aplicarFase24).');
    const celda = (v) => (v == null ? '' : v);
    let pasos;
    if (em.accion === 'crear') {
      const id = siguienteId_(h, 'X');   // v1
      const fila = [id, ahoraSerial_(), em.etiqueta, em.regla, celda(em.veces)];
      if (conImporte) fila.push(celda(em.importe));
      escribirFila_(h, fila, { 2: 'dd/mm/yyyy hh:mm' });   // v1
      pasos = [{ op: 'borrar', hoja: EXC_HOJA_, id: id }];
    } else {
      const fila = buscarFilaPorId_(h, em.excepcion.id);   // v1
      if (fila < 0) throw new Error('Esa excepción ya no existe. Recarga el mes.');
      if (em.accion === 'cambiar') {
        pasos = [];
        if (em.veces !== em.antes.veces) {
          h.getRange(fila, EXC_COL_.VECES).setValue(celda(em.veces));
          pasos.push({ op: 'celda', hoja: EXC_HOJA_, id: em.excepcion.id, col: EXC_COL_.VECES, valor: celda(em.antes.veces) });
        }
        if (em.importe !== em.antes.importe) {
          h.getRange(fila, EXC_COL_.IMPORTE).setValue(celda(em.importe));
          pasos.push({ op: 'celda', hoja: EXC_HOJA_, id: em.excepcion.id, col: EXC_COL_.IMPORTE, valor: celda(em.antes.importe) });
        }
      } else {
        const valores = h.getRange(fila, 1, 1, conImporte ? EXC_COL_.IMPORTE : EXC_COL_.VECES).getValues()[0].map(aJSON_);   // v1
        h.deleteRow(fila);
        pasos = [{ op: 'fila', hoja: EXC_HOJA_, valores: valores }];
      }
    }
    const v = (x) => (x == null ? em.habVeces : x);
    ajustarPagosDelMes_(libro, em.etiqueta, em.regla, v(em.antes.veces), v(em.veces));
    return pasos;
  });
}

/**
 * Las marcas de Pagos de una regla en un mes cuando sus veces pasan de `antes` a `despues`: con 0, ninguna; con menos, se
 * borran las «#n» que sobran; de 1 a más, una marca «R011» (una sola vez, pagada) pasa a «R011#1» (si no, como marca
 * antigua de la fase 17, daría por pagadas todas las veces).
 */
function ajustarPagosDelMes_(libro, etiqueta, regla, antes, despues) {
  const hoja = libro.getSheetByName(PAG_HOJA_);   // Pagos.gs
  if (!hoja || hoja.getLastRow() < 2) return;
  const filas = hoja.getRange(2, 1, hoja.getLastRow() - 1, 2).getValues();
  for (let i = filas.length - 1; i >= 0; i--) {   // de abajo arriba, para no mover las que quedan por mirar
    if (String(filas[i][0]) !== etiqueta) continue;
    const { base, vez } = partirId_(filas[i][1]);   // Veces.gs
    if (base !== regla) continue;
    if (despues === 0 || (vez != null && vez > despues)) hoja.deleteRow(i + 2);
    else if (vez == null && antes <= 1 && despues > 1) hoja.getRange(i + 2, 2).setValue(regla + '#1');
  }
}

/** Las veces que puede tener una regla (fila de Recurrentes A–N) en un mes: su excepción si la hay; si no, maxVecesRegla_. */
function maxVecesEnMes_(f, etiqueta, excepciones) {
  const clave = etiqueta + '|' + String(f[0]);
  return clave in excepciones ? excepciones[clave] : maxVecesRegla_(f);   // Veces.gs
}

/**
 * Tras un cambio de precio (la v1 cierra la regla y crea otra), las excepciones de la regla vieja en los meses desde el
 * primer cargo de la nueva pasan a la nueva. Devuelve sus pasos de Deshacer (Regla vuelve a la vieja).
 */
function moverExcepcionesTrasCambioDePrecio_(libro, id, idNuevo) {
  return conBloqueo_(() => {   // v1
    const exc = leerExcepciones_(libro).filter((x) => x.regla === id);
    if (!exc.length || !idNuevo) return [];
    const zona = libro.getSpreadsheetTimeZone();
    const rec = libro.getSheetByName('Recurrentes');
    const fila = buscarFilaPorId_(rec, idNuevo);   // v1
    if (fila < 0) return [];
    const desde = textoFecha_(rec.getRange(fila, COL.INICIO).getValue(), zona).slice(0, 7);   // Mes.gs; COL, v1
    const inicioDe = {};
    mesesDeLaHoja_(libro, zona).forEach((m) => { inicioDe[m.etiqueta] = m.inicio; });   // Mes.gs
    const h = libro.getSheetByName(EXC_HOJA_);
    const pasos = [];
    exc.filter((x) => inicioDe[x.mes] && inicioDe[x.mes].slice(0, 7) >= desde).forEach((x) => {
      h.getRange(x.fila, EXC_COL_.REGLA).setValue(idNuevo);
      pasos.push({ op: 'celda', hoja: EXC_HOJA_, id: x.id, col: EXC_COL_.REGLA, valor: id });
    });
    return pasos;
  });
}

/**
 * Borra las excepciones de reglas que ya no existen: la v1 numera desde el ID más alto y la siguiente regla heredaría las
 * de una borrada (como las marcas de Pagos, fase 11.3). Llamar dentro de conBloqueo_. Devuelve los IDs borrados.
 */
function limpiarExcepcionesHuerfanas_(libro) {
  const h = libro.getSheetByName(EXC_HOJA_);
  if (!h || h.getLastRow() < 2) return [];
  const rec = libro.getSheetByName('Recurrentes');
  const existen = {};
  if (rec.getLastRow() > 1) rec.getRange(2, 1, rec.getLastRow() - 1, 1).getValues().forEach((f) => { existen[String(f[0])] = true; });
  const filas = h.getRange(2, 1, h.getLastRow() - 1, EXC_COL_.REGLA).getValues();
  const borrados = [];
  for (let i = filas.length - 1; i >= 0; i--) {
    if (filas[i][0] && !existen[String(filas[i][EXC_COL_.REGLA - 1])]) {
      h.deleteRow(i + 2);
      borrados.unshift(String(filas[i][0]));
    }
  }
  return borrados;
}

/** Lo llama doPost (Api.gs) tras «eliminar» y «deshacer». La acción ya está hecha: si la limpieza falla, solo se apunta. */
function limpiarExcepcionesTrasBorrar_() {
  try {
    conBloqueo_(() => limpiarExcepcionesHuerfanas_(libro_()));   // v1
  } catch (err) {
    console.error(err);
  }
}

/**
 * Prueba desde el editor (fases 23 y 24), con una regla mensual de prueba de 2 veces a 10 € desde el penúltimo mes de Meses
 * (sin fin: el cambio de precio de la v1 exige que queden cargos después). Las veces van con `veces_mes` (el nombre de la
 * fase 23, que se sigue aceptando) y el importe con `excepcion_mes`. Limpieza en finally: Recurrentes, Cálculo,
 * Excepciones, Pagos y el Deshacer pendiente como estaban.
 */
function probarExcepciones() {
  const libro = libro_();   // v1
  const zona = libro.getSpreadsheetTimeZone();
  const rec = libro.getSheetByName('Recurrentes');
  const calc = libro.getSheetByName('Cálculo');
  const exc = libro.getSheetByName(EXC_HOJA_);
  if (!exc) return Logger.log('❌ Falta la pestaña «Excepciones»: ejecuta antes aplicarFase23().');
  if (exc.getRange(1, EXC_COL_.IMPORTE).getValue() !== 'Importe') return Logger.log('❌ Falta la columna «Importe» en Excepciones: ejecuta antes aplicarFase24().');
  const props = PropertiesService.getScriptProperties();
  const token = props.getProperty('TOKEN');
  const ultimo = props.getProperty('ULTIMO');
  const filasRec = rec.getLastRow();
  const filasCalc = calc.getLastRow();
  const filasExc = exc.getLastRow();
  const meses = mesesDeLaHoja_(libro, zona);   // Mes.gs
  if (meses.length < 3) return Logger.log('❌ Hacen falta al menos 3 meses en la pestaña Meses.');
  const n = meses[meses.length - 2];   // el mes de las excepciones
  const n1 = meses[meses.length - 1];  // el siguiente, sin excepciones
  const cat = nombresCategorias_(libro.getSheetByName('Categorías'));   // Categorias.gs
  const categoria = cat.indexOf('Otros') >= 0 ? 'Otros' : cat[0];
  const ids = [];
  const log = (bien, texto) => Logger.log((bien ? '✅ ' : '❌ ') + texto);
  const nombreMes = (m) => m.etiqueta.split(' (')[0];
  // Las líneas de la regla de prueba en «Mes» y la suma de las cifras que interesan.
  const enMes = (m, id) => {
    const r = mes_({ etiqueta: m.etiqueta });   // Mes.gs
    const lineas = [].concat(...r.categorias.map((k) => k.reglas)).filter((g) => (g.base || g.id) === id);
    return { r: r, lineas: lineas, total: lineas.reduce((t, g) => t + g.importe, 0) };
  };
  const guardar = (params) => guardarRegistro_(Object.assign({ hoja: 'Recurrentes' }, params), token);   // Guardar.gs
  const filaExc = (id, m) => leerExcepciones_(libro).filter((x) => x.regla === id && x.mes === m.etiqueta)[0] || null;
  try {
    const regla = siguienteId_(rec, 'R');   // v1
    escribirFila_(rec, [regla, 'Prueba 23', 10, categoria, 'fijo', 'mensual', '', fechaSerial_(n.inicio), '', '', 'Sí',
                        'probarExcepciones', ahoraSerial_()], FORMATOS_REC);   // v1
    ids.push(regla);
    rec.getRange(buscarFilaPorId_(rec, regla), VEC_COL_).setValue(2);   // Veces.gs: 2 veces al mes
    asegurarFilasCalculo_();   // v1

    // Validaciones: nada se escribe.
    const casos = [
      ['11 veces', { etiqueta: n.etiqueta, veces: 11 }],
      ['−1 veces', { etiqueta: n.etiqueta, veces: -1 }],
      ['texto', { etiqueta: n.etiqueta, veces: 'una' }],
      ['mes inventado', { etiqueta: 'Mes inventado', veces: 1 }],
      ['las mismas veces (2)', { etiqueta: n.etiqueta, veces: 2 }],
      ['volver a lo habitual sin excepción', { etiqueta: n.etiqueta, habitual: true }],
      ['un mes sin cargo (antes del inicio)', { etiqueta: meses[meses.length - 3].etiqueta, veces: 1 }],
      ['importe 0', { etiqueta: n.etiqueta, importe: 0 }],               // fase 24
      ['importe negativo', { etiqueta: n.etiqueta, importe: -5 }],
      ['importe texto', { etiqueta: n.etiqueta, importe: 'diez' }],
      ['importe de un mes inventado', { etiqueta: 'Mes inventado', importe: 25 }],
      ['el importe habitual (10) sin excepción', { etiqueta: n.etiqueta, importe: 10 }]
    ];
    const anuladas = [['semanal', 'semanal', 'fijo', { veces: 1 }], ['presupuesto', 'mensual', 'presupuesto', { veces: 1 }],
                      ['semanal (importe)', 'semanal', 'fijo', { importe: 25 }], ['presupuesto (importe)', 'mensual', 'presupuesto', { importe: 25 }]];
    let ok = 0;
    casos.forEach(([caso, vm]) => {
      const antes = props.getProperty('ULTIMO');
      const r = guardar({ id: regla, excepcion_mes: vm });
      const bien = r.ok === false && r.error === 'rechazado' && exc.getLastRow() === filasExc && props.getProperty('ULTIMO') === antes;
      if (bien) ok++;
      log(bien, caso + ' → ' + (r.mensaje || r.error || 'se guardó (no debería)'));
    });
    anuladas.forEach(([caso, frecuencia, tipo, cambio]) => {   // la misma regla, como semanal o presupuesto, un momento
      const fila = buscarFilaPorId_(rec, regla);
      rec.getRange(fila, COL.FREC).setValue(frecuencia);
      rec.getRange(fila, COL.TIPO).setValue(tipo);
      const r = guardar({ id: regla, excepcion_mes: Object.assign({ etiqueta: n.etiqueta }, cambio) });
      rec.getRange(fila, COL.FREC).setValue('mensual');
      rec.getRange(fila, COL.TIPO).setValue('fijo');
      const bien = r.ok === false && r.error === 'rechazado' && exc.getLastRow() === filasExc;
      if (bien) ok++;
      log(bien, 'un ' + caso + ' → ' + (r.mensaje || r.error || 'se guardó (no debería)'));
    });
    Logger.log('Validaciones: ' + ok + '/' + (casos.length + anuladas.length));

    // 1 vez en N → una línea de 10 €; N+1 sigue con 2 veces y 20 €; cuadra en los dos.
    const a = guardar({ id: regla, veces_mes: { etiqueta: n.etiqueta, veces: 1 } });
    const a1 = enMes(n, regla);
    const a2 = enMes(n1, regla);
    log(a.ok !== false && a1.lineas.length === 1 && a1.total === 10 && a1.lineas[0].excepcion === 1 && a1.lineas[0].veces_normales === 2 &&
        a2.lineas.length === 2 && a2.total === 20 && a1.r.cuadra && a2.r.cuadra,
        '1 vez en ' + nombreMes(n) + ' → ' + (a.desc || a.mensaje) + ' · ' + nombreMes(n) + ': ' + a1.lineas.length + ' línea(s), ' + a1.total +
        ' € · ' + nombreMes(n1) + ': ' + a2.lineas.length + ' líneas, ' + a2.total + ' € · cuadra ' + a1.r.cuadra + '/' + a2.r.cuadra);

    // Deshacer → sin excepción (vuelve a 2).
    const d = deshacer(token);   // v1
    const d1 = enMes(n, regla);
    log(!filaExc(regla, n) && d1.lineas.length === 2, 'Deshacer → ' + d.desc + ' · ' + nombreMes(n) + ' vuelve a ' + d1.lineas.length + ' líneas');

    // 0 veces → la regla sale como «este mes no», sin importe y sin casilla; cuadra.
    guardar({ id: regla, veces_mes: { etiqueta: n.etiqueta, veces: 0 } });
    const c1 = enMes(n, regla);
    log(c1.lineas.length === 1 && c1.lineas[0].sin_cargo === true && c1.total === 0 && c1.r.cuadra,
        '0 veces → ' + c1.lineas.length + ' línea «este mes no» (sin_cargo ' + (c1.lineas[0] && c1.lineas[0].sin_cargo) + ', ' + c1.total + ' €) · cuadra ' + c1.r.cuadra);

    // 3 veces (de 0 a 3: cambiar la excepción) → tres líneas, y la 3.ª se puede marcar.
    const b = guardar({ id: regla, veces_mes: { etiqueta: n.etiqueta, veces: 3 } });
    const b1 = enMes(n, regla);
    const marcar3 = pagar_({ etiqueta: n.etiqueta, id: regla + '#3', pagado: true });   // Pagos.gs
    log(b1.lineas.length === 3 && b1.total === 30 && marcar3.ok !== false && b1.r.cuadra,
        '3 veces → ' + b.desc + ' · ' + b1.lineas.length + ' líneas, ' + b1.total + ' € · marcar la 3.ª: ' + (marcar3.ok === false ? marcar3.mensaje : 'sí'));

    // La limpieza de Pagos no borra la «#3» (vale por la excepción); bajar a 1 sí (y la «#2»).
    pagar_({ etiqueta: n.etiqueta, id: regla + '#2', pagado: true });
    limpiarPagosHuerfanos_(libro);   // Pagos.gs
    const marcas = () => enMes(n, regla).lineas.filter((g) => g.pagado).map((g) => g.id).join(',');
    const m1 = marcas();
    guardar({ id: regla, veces_mes: { etiqueta: n.etiqueta, veces: 1 } });
    const m2 = enMes(n, regla);
    log(m1 === regla + '#2,' + regla + '#3' && m2.lineas.length === 1 && !m2.lineas[0].pagado,
        'Marcas: con 3 veces, la limpieza respeta ' + m1 + ' · al bajar a 1, la línea única sin marca (' + m2.lineas.map((g) => g.id + (g.pagado ? ' pagada' : '')).join(',') + ')');

    // De 1 vez a 2 con la línea única pagada (marca «R…») en un mes de 1 vez habitual: la marca pasa a «#1».
    rec.getRange(buscarFilaPorId_(rec, regla), VEC_COL_).clearContent();   // 1 vez habitual
    guardar({ id: regla, veces_mes: { etiqueta: n.etiqueta, habitual: true } });
    pagar_({ etiqueta: n.etiqueta, id: regla, pagado: true });
    guardar({ id: regla, veces_mes: { etiqueta: n.etiqueta, veces: 2 } });
    const u = enMes(n, regla).lineas.map((g) => g.id + (g.pagado ? ' pagada' : '')).join(',');
    log(u === regla + '#1 pagada,' + regla + '#2', 'De 1 a 2 veces con la única pagada → ' + u);
    rec.getRange(buscarFilaPorId_(rec, regla), VEC_COL_).setValue(2);

    // Volver a lo habitual → sin fila (con 2 habituales y la excepción de 2… se quita) y Deshacer la devuelve.
    guardar({ id: regla, veces_mes: { etiqueta: n.etiqueta, veces: 1 } });
    const h = guardar({ id: regla, veces_mes: { etiqueta: n.etiqueta, habitual: true } });
    const h1 = !filaExc(regla, n);
    deshacer(token);
    const h2 = filaExc(regla, n);
    log(h1 && h2 && h2.veces === 1, 'Volver a lo habitual → ' + h.desc + ' · Deshacer → vuelve la excepción de ' + (h2 && h2.veces));

    // Fase 24: el importe solo en un mes. Con 1 vez habitual (como la tarjeta) y sin excepción en N.
    guardar({ id: regla, veces_mes: { etiqueta: n.etiqueta, habitual: true } });
    rec.getRange(buscarFilaPorId_(rec, regla), VEC_COL_).clearContent();
    const lineas = (x) => x.lineas.map((g) => g.importe).join('+') + ' = ' + Math.round(x.total * 100) / 100 + ' €';
    const i1 = guardar({ id: regla, excepcion_mes: { etiqueta: n.etiqueta, importe: 25 } });
    const i1n = enMes(n, regla);
    const i1s = enMes(n1, regla);
    log(i1.ok !== false && i1n.total === 25 && i1n.lineas.length === 1 && i1n.lineas[0].importe_excepcion === 25 && i1n.lineas[0].importe_normal === 10 &&
        i1s.total === 10 && i1n.r.cuadra && i1s.r.cuadra,
        'Importe 25 € en ' + nombreMes(n) + ' → ' + (i1.desc || i1.mensaje) + ' · ' + nombreMes(n) + ': ' + lineas(i1n) + ' · ' + nombreMes(n1) + ': ' +
        lineas(i1s) + ' · cuadra ' + i1n.r.cuadra + '/' + i1s.r.cuadra);
    const i2 = guardar({ id: regla, excepcion_mes: { etiqueta: n.etiqueta, veces: 2, importe: 15 } });
    const i2n = enMes(n, regla);
    log(i2n.lineas.length === 2 && i2n.total === 30 && i2n.r.cuadra, '2 veces y 15 € → ' + (i2.desc || i2.mensaje) + ' · ' + lineas(i2n));
    const i3 = guardar({ id: regla, excepcion_mes: { etiqueta: n.etiqueta, importe: null } });
    const i3n = enMes(n, regla);
    const i3f = filaExc(regla, n);
    log(i3f && i3f.veces === 2 && i3f.importe === null && i3n.total === 20, 'Quitar solo el importe → ' + (i3.desc || i3.mensaje) + ' · quedan las veces: ' +
        lineas(i3n));
    const i4 = guardar({ id: regla, excepcion_mes: { etiqueta: n.etiqueta, veces: 1, importe: 25 } });
    const i4n = enMes(n, regla);
    const i4f = filaExc(regla, n);
    log(i4f && i4f.veces === null && i4f.importe === 25 && i4n.lineas.length === 1 && i4n.total === 25,
        'Una fila solo de importe no es «0 veces» → ' + (i4.desc || i4.mensaje) + ' · ' + lineas(i4n));
    const i5 = deshacer(token);   // v1
    const i5f = filaExc(regla, n);
    log(i5f && i5f.veces === 2 && i5f.importe === null && enMes(n, regla).total === 20, 'Deshacer → ' + i5.desc + ' · vuelve a 2 veces sin importe');
    const i6 = guardar({ id: regla, excepcion_mes: { etiqueta: n.etiqueta, habitual: true } });
    log(!filaExc(regla, n) && enMes(n, regla).total === 10, 'Volver a lo habitual → ' + (i6.desc || i6.mensaje));

    // Fase 24 (B): un cambio de precio «Desde» el inicio de la regla es una corrección (la v1 lo rechazaría), con un Deshacer.
    const cp = guardar({ id: regla, cambios: { importe: 12, modo: 'cambioPrecio', desde: n.inicio } });
    const cpn = enMes(n, regla);
    const cpd = deshacer(token);
    log(cp.ok !== false && !cp.id_nuevo && cpn.total === 12 && enMes(n, regla).total === 10,
        '«Desde» el inicio de la regla → ' + (cp.desc || cp.mensaje) + ' · ' + nombreMes(n) + ': ' + lineas(cpn) + ' · Deshacer → ' + cpd.desc);
    rec.getRange(buscarFilaPorId_(rec, regla), VEC_COL_).setValue(2);

    // Cambio de precio desde el cargo de N+1 (día 1): ese cargo ya va con el precio nuevo y N no cambia; la excepción de N se
    // queda en la regla vieja y la de N+1 (veces e importe) pasa a la nueva; Deshacer las devuelve.
    guardar({ id: regla, veces_mes: { etiqueta: n.etiqueta, veces: 1 } });
    guardar({ id: regla, excepcion_mes: { etiqueta: n1.etiqueta, veces: 1, importe: 12 } });
    const e = guardar({ id: regla, cambios: { importe: 11, modo: 'cambioPrecio', desde: n1.inicio } });
    const nueva = e.id_nuevo;
    if (nueva) ids.push(nueva);
    const e1 = [filaExc(regla, n), filaExc(nueva, n1)];
    const en = enMes(n, regla);
    const en1 = enMes(n1, nueva);
    deshacer(token);
    const e2 = [filaExc(regla, n), filaExc(regla, n1)];
    log(nueva && e1[0] && e1[1] && e1[1].importe === 12 && e2[0] && e2[1] && en.total === 10 && en1.lineas.length === 1 &&
        en1.lineas[0].importe === 12 && en1.lineas[0].importe_normal === 11,
        'Cambio de precio → ' + e.desc + ' · ' + nombreMes(n) + ' en ' + regla + ': ' + !!e1[0] + ' (' + lineas(en) + '), ' +
        nombreMes(n1) + ' en ' + nueva + ': ' + !!e1[1] + ' con ' + (e1[1] && e1[1].importe) + ' € (normal ' + (en1.lineas[0] && en1.lineas[0].importe_normal) +
        ' €) · Deshacer → las dos en ' + regla + ': ' + (!!e2[0] && !!e2[1]));

    // Huérfanas: borrar la regla (v1) deja sus excepciones sin regla → la limpieza las borra.
    eliminarRegistro(token, 'Recurrentes', regla);   // v1
    const borradas = limpiarExcepcionesHuerfanas_(libro);
    log(borradas.length === 2 && !leerExcepciones_(libro).some((x) => x.regla === regla),
        'Excepciones huérfanas tras eliminar la regla → borradas ' + borradas.join(', '));
  } finally {
    ids.slice().reverse().forEach((id) => { let f; while ((f = buscarFilaPorId_(rec, id)) > 0) rec.deleteRow(f); });
    if (calc.getLastRow() > filasCalc) calc.deleteRows(filasCalc + 1, calc.getLastRow() - filasCalc);
    leerExcepciones_(libro).filter((x) => ids.indexOf(x.regla) >= 0).reverse().forEach((x) => exc.deleteRow(x.fila));
    limpiarPagosHuerfanos_(libro);   // Pagos.gs
    if (ultimo === null) props.deleteProperty('ULTIMO');
    else props.setProperty('ULTIMO', ultimo);
    const igual = rec.getLastRow() === filasRec && calc.getLastRow() === filasCalc && exc.getLastRow() === filasExc &&
                  props.getProperty('ULTIMO') === ultimo;
    log(igual, 'Limpieza: Recurrentes, Cálculo, Excepciones, Pagos y el Deshacer pendiente como estaban');
  }
}

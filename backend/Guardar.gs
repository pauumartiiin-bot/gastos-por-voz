/**
 * Guardar.gs — Fase 18.2: un solo «Guardar cambios» en el editor de un gasto (nombre, importe, categoría y, en los
 * mensuales, las veces al mes), con un Deshacer que lo revierte todo junto. Archivo nuevo.
 * La v1 guarda una sola acción para deshacer (propiedad ULTIMO, que apuntarDeshacer_ sobrescribe) y editarRegistro (v1),
 * renombrar_ y veces_ escriben cada una la suya. Aquí se ejecutan una tras otra, se recoge lo que cada una apunta y al
 * final se escribe un único ULTIMO con todos los pasos, en orden inverso (el deshacer de la v1 los recorre todos).
 * Primero se valida todo lo que se puede sin escribir; después va la v1 (la única que aún puede rechazar algo, como las
 * fechas de un cambio de precio) y, si falla, no se ha tocado nada. Si algo fallara a mitad, se deshace lo hecho.
 * Cada función toma su propio conBloqueo_ (no se anidan bloqueos).
 * Fase 22: también la fecha de un gasto puntual (la v1 no la edita), con el mismo rango que al crearlo (LIMITES de la v1)
 * y en un mes que esté en Meses. La respuesta dice en qué mes estaba y en cuál queda, y si algún arrastre puede haber
 * cambiado (son fotos, fase 15).
 * Fase 37: cada cuántos meses se cobra un recurrente (cambiarRitmo_). Vale desde una fecha: lo ya cobrado no cambia.
 */

/**
 * Acción "guardar_registro": { hoja, id, concepto?, cambios?: { importe?, categoria?, modo?, desde?, fecha? }, veces?,
 * excepcion_mes?: { etiqueta, veces?, importe? | importes? } | { etiqueta, habitual: true } } (fases 23, 24 y 33: solo ese mes, Excepciones.gs;
 * la fase 23 lo llamaba `veces_mes` y se acepta igual), ritmo?: { cada (meses, 12 = cada año), desde } (fase 37: el importe y las veces que
 * lleguen con él son los de la regla nueva; el nombre y la categoría cambian en las dos).
 * Fase 24: un cambio de precio con «Desde» igual o anterior al inicio de la regla es una corrección (todos sus cargos son
 * desde esa fecha). La v1 lo rechaza («usa Corrección»); pasa con las reglas que nacen de otro cambio de precio, que
 * empiezan justo en un día de cargo.
 */
function guardarRegistro_(p, token) {
  const hoja = String(p.hoja == null ? '' : p.hoja);
  if (hoja !== 'Recurrentes' && hoja !== 'Movimientos') return { ok: false, error: 'entrada' };
  const esRec = hoja === 'Recurrentes';
  const id = String(p.id == null ? '' : p.id);
  const libro = libro_();   // v1
  const h = libro.getSheetByName(hoja);
  const fila = buscarFilaPorId_(h, id);   // v1
  if (fila < 0) return { ok: false, error: 'rechazado', mensaje: 'Ese gasto ya no existe (¿se borró a mano?). Recarga la lista.' };
  const C = esRec ? COL : COLM;   // v1
  const actual = h.getRange(fila, 1, 1, esRec ? VEC_COL_ : 7).getValues()[0];   // Veces.gs
  const nombreActual = String(actual[C.CONCEPTO - 1]);

  // 1. Qué cambia, y validarlo todo antes de escribir nada.
  const zona = libro.getSpreadsheetTimeZone();
  const meses = mesesDeLaHoja_(libro, zona);   // Mes.gs
  const plan = planGuardado_(p, esRec, actual, C, meses, zona, libro, fila);
  if (plan.error) return { ok: false, error: 'rechazado', mensaje: plan.error };
  if (!plan.nombre && !plan.editar && !plan.veces && !plan.fecha && !plan.excepcionMes && !plan.ritmo) return { ok: false, error: 'rechazado', mensaje: 'No hay cambios que guardar.' };

  // 2. Escribir: la v1 primero; después el nombre (también en la regla nueva de un cambio de precio) y las veces.
  const props = PropertiesService.getScriptProperties();
  // Fase 20: el Deshacer es de cada persona (claveUltimo_, Usuarios.gs).
  const pasosDe = () => { const u = JSON.parse(props.getProperty(claveUltimo_()) || 'null'); return u && u.pasos ? u.pasos : []; };
  const tandas = [];   // los pasos de deshacer de cada escritura, en el orden en que se hicieron
  const partes = [];
  let idNuevo = null;
  try {
    if (plan.editar) {
      editarRegistro(token, hoja, id, plan.editar);   // v1: lanza un Error con mensaje si lo rechaza (aún no hay nada escrito)
      tandas.push(pasosDe());
      if (plan.editar.importe != null) {
        partes.push(textoEuros_(Number(actual[C.IMPORTE - 1])) + ' → ' + textoEuros_(plan.editar.importe) +   // Ingresos.gs
                    (plan.editar.modo === 'cambioPrecio' ? ' desde el ' + plan.editar.desde.split('-').reverse().join('/')
                      : plan.desdeInicio ? ' en todos sus cargos (empieza el ' + textoDia_(plan.desdeInicio) + ')' : ''));
      }
      if (plan.editar.categoria) partes.push(String(actual[C.CATEGORIA - 1]) + ' → ' + plan.editar.categoria);
      if (plan.editar.modo === 'cambioPrecio') idNuevo = reglaNuevaTrasCambio_(libro, id);
    }
    if (plan.ritmo) {
      const x = plan.ritmo;
      const hecho = cambiarRitmo_(id, x);
      idNuevo = hecho.idNuevo;
      tandas.push(hecho.pasos);
      partes.push(textoRitmo_(x.antes) + ' → ' + textoRitmo_(x.cada) + ' desde el ' + textoDia_(x.desde));
      if (x.importe != null) partes.push(textoEuros_(Number(actual[COL.IMPORTE - 1])) + ' → ' + textoEuros_(x.importe));   // Ingresos.gs
      if (x.veces != null) partes.push(textoVeces_(vecesDe_(actual[VEC_COL_ - 1])) + ' → ' + textoVeces_(x.veces) + ' al mes');
    }
    if (plan.fecha) {
      tandas.push(cambiarFecha_(id, plan.fecha));
      const f = plan.fecha;
      partes.push(textoDia_(f.antes) + ' → ' + textoDia_(f.nueva) +
                  (f.mesNuevo !== f.mesAntes ? ' · movido a ' + f.mesNuevo.split(' (')[0] : ''));
    }
    if (plan.nombre) {
      [id, idNuevo].filter((x) => x).forEach((x) => {
        const r = renombrar_({ hoja: hoja, id: x, concepto: plan.nombre });   // Renombrar.gs
        if (r.ok === false) throw new Error(r.mensaje || 'No se ha podido cambiar el nombre.');
        tandas.push(pasosDe());
      });
      partes.unshift('«' + nombreActual + '» → «' + plan.nombre + '»');
    }
    if (plan.veces) {
      const r = veces_({ id: id, veces: plan.veces });   // Veces.gs
      if (r.ok === false) throw new Error(r.mensaje || 'No se han podido cambiar las veces.');
      tandas.push(pasosDe());
      partes.push(textoVeces_(vecesDe_(actual[VEC_COL_ - 1])) + ' → ' + textoVeces_(plan.veces) + ' al mes');
    }
    if (idNuevo && !plan.ritmo) {
      copiarVecesTrasCambioDePrecio_(id);   // Veces.gs: la regla nueva nace sin las veces (13 columnas)
      tandas.push(moverExcepcionesTrasCambioDePrecio_(libro, id, idNuevo));   // Excepciones.gs (fase 23)
    }
    if (plan.excepcionMes) {
      tandas.push(aplicarExcepcionMes_(plan.excepcionMes));   // Excepciones.gs
      partes.push(textoExcepcionMes_(plan.excepcionMes));
    }
  } catch (err) {
    if (!tandas.length) throw err;   // nada escrito: el error de la v1 llega tal cual (clasificarError_)
    // Algo ya escrito y un paso posterior falla: se deshace lo hecho para no dejar cambios a medias.
    apuntarDeshacer_('Cambios a medias', [].concat(...tandas.slice().reverse()));   // v1
    deshacer(token);   // v1
    return { ok: false, error: 'rechazado', mensaje: 'No se ha guardado nada: ' + String(err && err.message || err) };
  }

  // 3. Un solo Deshacer con todos los pasos, del último al primero.
  const final = plan.nombre || nombreActual;
  apuntarDeshacer_('Deshechos los cambios de «' + final + '»', [].concat(...tandas.slice().reverse()));   // v1
  const mesAntes = esRec ? null : mesDeFecha_(meses, textoFecha_(actual[COLM.FECHA - 1], zona));   // Mes.gs
  const mesNuevo = plan.fecha ? plan.fecha.mesNuevo : mesAntes;
  return { id: id, id_nuevo: idNuevo, desc: '«' + final + '»: ' + partes.join(' · '),
           mes_anterior: mesAntes, mes_nuevo: mesNuevo, aviso: avisoTrasGuardar_(libro, meses, plan, esRec, actual, mesAntes, mesNuevo) };
}

/**
 * Lo que cuenta en el mes es el importe, las veces y la fecha: el nombre y la categoría no cambian el restante. Las veces de
 * un solo mes (fase 23) tocan solo ese mes.
 */
function avisoTrasGuardar_(libro, meses, plan, esRec, actual, mesAntes, mesNuevo) {
  const cuenta = (plan.editar && plan.editar.importe != null) || plan.veces || plan.fecha || plan.ritmo;
  if (cuenta) {
    const desde = plan.ritmo ? plan.ritmo.desde : plan.editar && plan.editar.modo === 'cambioPrecio' ? plan.editar.desde : null;
    return avisoArrastreDe_(libro, meses, esRec, actual, [mesAntes, mesNuevo], desde);
  }
  if (plan.excepcionMes) return avisoArrastre_(libro.getSheetByName(ING_HOJA_), meses.map((m) => m.etiqueta), [plan.excepcionMes.etiqueta], false);   // Ingresos.gs
  return null;
}

/** Cada cuántos meses se cobra una fila de Recurrentes; vacío = 1, o 12 si es anual (como Cálculo!G). */
function cadaDe_(f) {
  return Number(f[COL.CADA - 1]) || (String(f[COL.FREC - 1]).trim() === 'anual' ? 12 : 1);
}

function textoRitmo_(cada) {
  return cada === 1 ? 'cada mes' : cada === 12 ? 'cada año' : 'cada ' + cada + ' meses';
}

/** El día en que cobra una regla k meses después de su inicio: el suyo o, si el mes es más corto, el último (como Cálculo!N). */
function cargoTras_(inicio, dia, k) {
  const [a, m] = inicio.split('-').map(Number);
  const ultimo = new Date(Date.UTC(a, m + k, 0)).getUTCDate();
  return new Date(Date.UTC(a, m - 1 + k, Math.min(dia, ultimo))).toISOString().slice(0, 10);
}

/** Los días en que cobra una regla { inicio, dia, cada } antes de una fecha. */
function cargosAntesDe_(regla, fecha) {
  const cargos = [];
  for (let k = 0; ; k += regla.cada) {
    const f = cargoTras_(regla.inicio, regla.dia, k);
    if (f >= fecha) return cargos;
    if (f >= regla.inicio) cargos.push(f);
  }
}

/**
 * Fase 37: cada cuántos meses se cobra, desde el día del primer cobro con el ritmo nuevo. Rellena plan.ritmo = { cada, antes, desde, dia,
 * enSitio, cierre } o devuelve el error. enSitio: la regla aún no ha cobrado nada antes de esa fecha y basta con corregirla.
 */
function planRitmo_(plan, ritmo, esRec, actual, zona) {
  if (!esRec) return 'Un gasto puntual se cobra una sola vez.';
  const frecuencia = String(actual[COL.FREC - 1]).trim();
  if (String(actual[COL.TIPO - 1]).trim() === 'presupuesto' || (frecuencia !== 'mensual' && frecuencia !== 'anual')) {
    return 'Solo se puede cambiar cada cuánto se cobra en los gastos mensuales y anuales.';
  }
  const cada = ritmo.cada;
  if (!(typeof cada === 'number' && Number.isInteger(cada) && cada >= 1 && cada <= LIMITES.maxCadaMeses)) {   // v1
    return 'Elige cada cuántos meses se cobra, del 1 al ' + LIMITES.maxCadaMeses + '.';
  }
  const antes = cadaDe_(actual);
  if (cada === antes) return null;
  const desde = fechaValida(String(ritmo.desde));   // v1
  if (!desde) return 'Indica el día del próximo cobro.';
  const hoy = Utilities.formatDate(new Date(), CONFIG.ZONA, 'yyyy-MM-dd');   // v1
  if (Math.abs(diasEntre(hoy, desde)) > LIMITES.diasFuturo) return 'Fecha fuera de rango: ' + textoDia_(desde) + ' (como mucho dos años antes o después de hoy).';   // v1
  const inicio = textoFecha_(actual[COL.INICIO - 1], zona);   // Mes.gs
  const fin = textoFecha_(actual[COL.FIN - 1], zona);
  if (desde < inicio && inicio <= hoy) return 'Ese gasto empieza el ' + textoDia_(inicio) + ': elige ese día o uno posterior.';
  if (fin && desde > fin) return 'Ese gasto termina el ' + textoDia_(fin) + ', antes de esa fecha.';
  const dia = Number(actual[COL.DIA - 1]) || Number(inicio.slice(8, 10));
  const hechos = cargosAntesDe_({ inicio: inicio, dia: dia, cada: antes }, desde);
  plan.ritmo = { cada: cada, antes: antes, desde: desde, enSitio: !hechos.length, cierre: hechos.length ? hechos[hechos.length - 1] : null,
                 dia: desde === cargoTras_(desde, dia, 0) ? dia : Number(desde.slice(8, 10)) };   // un «día 31» sigue siéndolo si empieza en febrero
  return null;
}

/**
 * Fase 37: cierra la regla el día de su último cobro con el ritmo de antes y abre otra igual con el nuevo, como un cambio de precio de la v1
 * (que solo sabe cambiar el importe). Si aún no había cobrado nada, la corrige en su sitio. Los meses con algo distinto (Excepciones)
 * pasan a la regla que cobre en ellos. Devuelve { idNuevo (o null), pasos de Deshacer }.
 */
function cambiarRitmo_(id, r) {
  return conBloqueo_(() => {   // v1
    const libro = libro_();   // v1
    const h = libro.getSheetByName('Recurrentes');
    const fila = buscarFilaPorId_(h, id);   // v1
    if (fila < 0) throw new Error('Ese gasto ya no existe.');
    const nueva = h.getRange(fila, 1, 1, VEC_COL_).getValues()[0].map(aJSON_).map(desdeJSON_);   // v1: las fechas, como número de serie
    const cambios = [[COL.FREC, r.cada === 12 ? 'anual' : 'mensual'], [COL.CADA, r.cada === 1 || r.cada === 12 ? '' : r.cada],
                     [COL.INICIO, fechaSerial_(r.desde)], [COL.DIA, r.dia]];   // v1
    if (r.importe != null) cambios.push([COL.IMPORTE, r.importe]);
    if (r.cada === 12) cambios.push([VEC_COL_, '']);
    else if (r.veces != null) cambios.push([VEC_COL_, r.veces === 1 ? '' : r.veces]);   // Veces.gs

    if (r.enSitio) {
      const pasos = cambios.map(([col, valor]) => {
        const celda = h.getRange(fila, col);
        const paso = { op: 'celda', hoja: 'Recurrentes', id: id, col: col, valor: aJSON_(celda.getValue()) };
        celda.setValue(valor);
        if (col === COL.INICIO) celda.setNumberFormat('dd/mm/yyyy');
        return paso;
      });
      return { idNuevo: null, pasos: pasos };
    }

    const idNuevo = siguienteId_(h, 'R');   // v1
    const celdaFin = h.getRange(fila, COL.FIN);
    const pasos = [{ op: 'borrar', hoja: 'Recurrentes', id: idNuevo },
                   { op: 'celda', hoja: 'Recurrentes', id: id, col: COL.FIN, valor: aJSON_(celdaFin.getValue()) }];
    celdaFin.setValue(fechaSerial_(r.cierre)).setNumberFormat('dd/mm/yyyy');
    cambios.concat([[COL.ID, idNuevo], [COL.NOTAS, 'Cambio de ritmo: sustituye a ' + id + ' desde ' + r.desde], [COL.REG, ahoraSerial_()]])
      .forEach(([col, valor]) => { nueva[col - 1] = valor; });
    escribirFila_(h, nueva, FORMATOS_REC);   // v1
    asegurarFilasCalculo_();   // v1

    const inicioDe = {};
    mesesDeLaHoja_(libro, libro.getSpreadsheetTimeZone()).forEach((m) => { inicioDe[m.etiqueta] = m.inicio.slice(0, 7); });   // Mes.gs
    leerExcepciones_(libro).filter((x) => x.regla === id && inicioDe[x.mes] > r.cierre.slice(0, 7)).forEach((x) => {   // Excepciones.gs
      libro.getSheetByName(EXC_HOJA_).getRange(x.fila, EXC_COL_.REGLA).setValue(idNuevo);
      pasos.unshift({ op: 'celda', hoja: EXC_HOJA_, id: x.id, col: EXC_COL_.REGLA, valor: id });
    });
    return { idNuevo: idNuevo, pasos: pasos };
  });
}

/** Fase 22: escribe la fecha nueva de un gasto puntual y devuelve su paso de Deshacer (la de antes, como número de serie). */
function cambiarFecha_(id, f) {
  return conBloqueo_(() => {   // v1
    const h = libro_().getSheetByName('Movimientos');
    const fila = buscarFilaPorId_(h, id);   // v1
    if (fila < 0) throw new Error('Ese gasto ya no existe.');
    const celda = h.getRange(fila, COLM.FECHA);
    const anterior = aJSON_(celda.getValue());   // v1
    celda.setValue(fechaSerial_(f.nueva)).setNumberFormat('dd/mm/yyyy');   // v1
    return [{ op: 'celda', hoja: 'Movimientos', id: id, col: COLM.FECHA, valor: anterior }];
  });
}

/**
 * Fase 22: «Eliminar» de la v1 (eliminarRegistro, sin tocar) y, si el gasto contaba en algún mes cerrado, el aviso de
 * arrastre. La fila se lee antes de borrarla: después ya no se sabe su fecha ni desde cuándo contaba.
 */
function eliminarConAviso_(p, token) {
  let previo = null;
  if (p.hoja === 'Recurrentes' || p.hoja === 'Movimientos') {
    const h = libro_().getSheetByName(p.hoja);
    const fila = buscarFilaPorId_(h, String(p.id == null ? '' : p.id));   // v1
    if (fila > 0) previo = h.getRange(fila, 1, 1, p.hoja === 'Recurrentes' ? COL.REG : COLM.REG).getValues()[0];   // v1
  }
  const r = eliminarRegistro(token, p.hoja, p.id);   // v1: valida la hoja y el ID y lanza un Error si no puede
  if (previo) {
    const libro = libro_();
    const zona = libro.getSpreadsheetTimeZone();
    const meses = mesesDeLaHoja_(libro, zona);
    const esRec = p.hoja === 'Recurrentes';
    const mes = esRec ? null : mesDeFecha_(meses, textoFecha_(previo[COLM.FECHA - 1], zona));
    r.aviso = avisoArrastreDe_(libro, meses, esRec, previo, [mes], null);
  }
  return r;
}

/** El mes de Meses cuyo periodo (fase 13) contiene la fecha; sin periodo, el mes natural. null si no está en ninguno. */
function mesDeFecha_(meses, fecha) {
  if (!fecha) return null;
  const m = meses.filter((x) => (x.periodo_inicio || x.inicio) <= fecha &&
                                fecha <= (x.periodo_fin || x.inicio.slice(0, 8) + '31'))[0];
  return m ? m.etiqueta : null;
}

/** "2026-11-03" → "03/11/2026" */
function textoDia_(iso) {
  return iso.split('-').reverse().join('/');
}

/**
 * Fase 22: arrastres que un cambio puede haber dejado viejos (avisoArrastre_, Ingresos.gs; son fotos, fase 15). Un gasto
 * puntual toca sus meses (mesesPuntual: el de antes y, si se mueve, el nuevo); una regla, todos los meses desde que empieza
 * (o desde la fecha de un cambio de precio) hasta el de hoy. Texto para la notificación, o null.
 */
function avisoArrastreDe_(libro, meses, esRec, fila, mesesPuntual, desde) {
  let tocados;
  if (esRec) {
    const zona = libro.getSpreadsheetTimeZone();
    const inicio = String(desde || textoFecha_(fila[COL.INICIO - 1], zona)).slice(0, 7);
    const hoy = Utilities.formatDate(new Date(), zona, 'yyyy-MM-dd');
    tocados = meses.filter((m) => m.inicio.slice(0, 7) >= inicio && m.inicio <= hoy).map((m) => m.etiqueta);
  } else {
    tocados = mesesPuntual.filter((x, i, a) => x && a.indexOf(x) === i);
  }
  if (!tocados.length) return null;
  return avisoArrastre_(libro.getSheetByName(ING_HOJA_), meses.map((m) => m.etiqueta), tocados, false);   // Ingresos.gs
}

/**
 * Lo que hay que hacer, ya validado: { nombre?, editar?: cambios para editarRegistro (v1), veces? } o { error }.
 * Los mensajes son los de la v1, renombrar y veces, para que digan lo mismo por cualquier camino.
 */
function planGuardado_(p, esRec, actual, C, meses, zona, libro, filaRegla) {
  const plan = {};
  if (p.concepto != null) {
    const concepto = String(p.concepto).replace(/\s+/g, ' ').trim();
    if (concepto !== String(actual[C.CONCEPTO - 1])) {
      const error = validarConcepto_(concepto, String(actual[C.CONCEPTO - 1]));   // Renombrar.gs
      if (error) return { error: error };
      plan.nombre = concepto;
    }
  }
  if (p.ritmo != null) {
    const error = planRitmo_(plan, p.ritmo, esRec, actual, zona);
    if (error) return { error: error };
  }
  const c = p.cambios || {};
  const editar = {};
  if (c.importe != null && c.importe !== '') {
    const importe = Number(String(c.importe).replace(',', '.'));
    if (!(importe > 0) || importe > LIMITES.importeMax) return { error: 'Importe no válido.' };   // v1: mismo límite y mensaje
    const redondeado = Math.round(importe * 100) / 100;
    if (redondeado !== Number(actual[C.IMPORTE - 1])) editar.importe = redondeado;
  }
  if (c.categoria) {
    const nombres = leerContexto_().categorias.map((x) => x.nombre);   // v1
    const categoria = buscarCategoria(c.categoria, nombres);            // v1
    if (!categoria) return { error: 'Categoría no válida: ' + c.categoria };
    if (categoria !== String(actual[C.CATEGORIA - 1])) editar.categoria = categoria;
  }
  if (plan.ritmo && editar.importe != null) {   // el importe nuevo es el de la regla nueva: lo ya cobrado no cambia
    plan.ritmo.importe = editar.importe;
    delete editar.importe;
  }
  if (Object.keys(editar).length) {
    editar.modo = esRec && editar.importe != null && c.modo === 'cambioPrecio' ? 'cambioPrecio' : 'correccion';
    if (editar.modo === 'cambioPrecio') {
      if (!c.desde) return { error: 'Indica desde qué fecha cambia el precio.' };
      editar.desde = String(c.desde);
      // Fase 24: «Desde» en el inicio de la regla o antes → todos sus cargos cambian: es una corrección (la v1 la rechazaría).
      const desde = fechaValida(editar.desde);   // v1
      const inicio = textoFecha_(actual[COL.INICIO - 1], zona);   // Mes.gs
      if (desde && inicio && desde <= inicio) {
        editar.modo = 'correccion';
        delete editar.desde;
        plan.desdeInicio = inicio;
      }
    }
    plan.editar = editar;
  }
  if (c.fecha != null && c.fecha !== '') {
    const error = planFecha_(plan, c.fecha, esRec, actual, meses, zona);
    if (error) return { error: error };
  }
  if (p.veces != null) {
    if (!esRec) return { error: 'Los gastos puntuales no tienen veces al mes.' };
    const veces = p.veces;
    if (!(typeof veces === 'number' && Number.isInteger(veces) && veces >= 1 && veces <= VEC_MAX_)) {
      return { error: 'Las veces al mes tienen que ser un número entero del 1 al ' + VEC_MAX_ + '.' };
    }
    if (veces !== vecesDe_(actual[VEC_COL_ - 1])) {
      if (String(actual[COL.TIPO - 1]).trim() === 'presupuesto') return { error: 'Un presupuesto no se cobra: no tiene veces al mes.' };
      if (String(actual[COL.FREC - 1]).trim() !== 'mensual') {
        return { error: 'Solo los gastos mensuales se cobran varias veces al mes (los semanales ya llevan una casilla por semana).' };
      }
      if (!plan.ritmo) plan.veces = veces;
      else if (plan.ritmo.cada === 12) return { error: 'Un gasto anual se cobra una sola vez.' };
      else plan.ritmo.veces = veces;
    }
  }
  // Fases 23 y 24: las veces y el importe de un solo mes (Excepciones.gs). Lo último: es lo único que lee la hoja en otro
  // mes (~1,5 s). Un cambio de precio cambia de regla a partir de una fecha: con él solo cabe quitar lo de ese mes (fase 33: si
  // no, taparía el precio nuevo). La excepción pasa a la regla nueva y se borra ahí: se busca por su ID.
  const em = p.excepcion_mes != null ? p.excepcion_mes : p.veces_mes;
  if (em != null) {
    if (plan.ritmo) return { error: 'Guarda cada cuánto se cobra y lo de este mes por separado.' };
    if (plan.editar && plan.editar.modo === 'cambioPrecio' && em.habitual !== true) return { error: 'Guarda el cambio de precio y lo de este mes por separado.' };
    const r = planExcepcionMes_(libro, em, esRec, actual, filaRegla, meses, { veces: plan.veces, importe: plan.editar && plan.editar.importe });
    if (r.error) return { error: r.error };
    plan.excepcionMes = r.excepcionMes;
  }
  return plan;
}

/**
 * Fase 22: la fecha nueva de un gasto puntual, con las reglas de la v1 al crearlo (fechaValida y LIMITES, ±730 días desde
 * hoy) y en un mes de Meses (si no, no saldría en ningún «Mes»). La de un recurrente no se edita aquí. Devuelve el error
 * o rellena plan.fecha = { nueva, antes, mesAntes, mesNuevo }.
 */
function planFecha_(plan, valor, esRec, actual, meses, zona) {
  if (esRec) return 'La fecha de un gasto recurrente no se edita: usa «Cambio de precio» o «Dar de baja».';
  const nueva = fechaValida(String(valor));   // v1
  if (!nueva) return 'Fecha no válida: ' + valor;
  const hoy = Utilities.formatDate(new Date(), CONFIG.ZONA, 'yyyy-MM-dd');   // v1: el mismo «hoy» que al crear
  const dif = diasEntre(hoy, nueva);   // v1
  if (dif < -LIMITES.diasPasado || dif > LIMITES.diasFuturo) {   // v1
    return 'Fecha fuera de rango: ' + textoDia_(nueva) + ' (como mucho dos años antes o después de hoy).';
  }
  const antes = textoFecha_(actual[COLM.FECHA - 1], zona);   // Mes.gs
  if (nueva === antes) return null;
  const mesNuevo = mesDeFecha_(meses, nueva);
  if (!mesNuevo) return 'Ese mes aún no está en la pestaña Meses: el gasto no saldría en «Mes».';
  plan.fecha = { nueva: nueva, antes: antes, mesAntes: mesDeFecha_(meses, antes), mesNuevo: mesNuevo };
  return null;
}

/** La regla que acaba de crear un cambio de precio de la v1: la última con la nota «Cambio de precio: sustituye a R011 …». */
function reglaNuevaTrasCambio_(libro, id) {
  const rec = libro.getSheetByName('Recurrentes');
  const nota = 'Cambio de precio: sustituye a ' + id + ' ';
  let nueva = null;
  rec.getRange(2, 1, rec.getLastRow() - 1, COL.NOTAS).getValues().forEach((f) => {
    if (String(f[COL.NOTAS - 1]).indexOf(nota) === 0) nueva = String(f[0]);
  });
  return nueva;
}

/**
 * Prueba desde el editor (fase 37): una regla de prueba de 10 € cada 2 meses, que empezó hace 5, pasa a cobrarse cada mes, cada 6 meses y cada
 * año. Limpieza en finally: Recurrentes, Cálculo, Excepciones, Pagos y el Deshacer pendiente como estaban.
 */
function probarRitmo() {
  const libro = libro_();
  const zona = libro.getSpreadsheetTimeZone();
  const hoy = Utilities.formatDate(new Date(), zona, 'yyyy-MM-dd');
  const rec = libro.getSheetByName('Recurrentes');
  const calc = libro.getSheetByName('Cálculo');
  const exc = libro.getSheetByName(EXC_HOJA_);
  const props = PropertiesService.getScriptProperties();
  const token = props.getProperty('TOKEN');
  const ultimo = props.getProperty('ULTIMO');
  const antes = [rec.getLastRow(), calc.getLastRow(), exc.getLastRow()];
  const meses = mesesDeLaHoja_(libro, zona);   // Mes.gs
  const cat = nombresCategorias_(libro.getSheetByName('Categorías'));   // Categorias.gs
  const categoria = cat.indexOf('Otros') >= 0 ? 'Otros' : cat[0];
  const inicio = cargoTras_(hoy.slice(0, 8) + '01', 5, -5);   // el día 5 de hace 5 meses: con «cada 2», el último cobro fue el mes pasado
  const pasado = cargoTras_(inicio, 5, 4);
  const proximo = cargoTras_(inicio, 5, 6);   // y el siguiente, el mes que viene
  const etiqueta = (iso) => { const m = meses.filter((x) => x.inicio.slice(0, 7) === iso.slice(0, 7))[0]; return m ? m.etiqueta : null; };
  const ids = [];
  const valor = (id, col) => { const f = buscarFilaPorId_(rec, id); return f > 0 ? rec.getRange(f, col).getValue() : null; };
  const dia = (id, col) => textoFecha_(valor(id, col), zona);
  const foto = (id) => rec.getRange(buscarFilaPorId_(rec, id), 1, 1, VEC_COL_).getValues()[0].map((v) => String(v)).join('|');
  const lineas = (iso, suyos) => [].concat(...mes_({ etiqueta: etiqueta(iso) }).categorias.map((k) => k.reglas)).filter((x) => suyos.indexOf(x.id) >= 0);
  const log = (bien, texto) => Logger.log((bien ? '✅ ' : '❌ ') + texto);
  const crear = (extra) => {
    const id = siguienteId_(rec, 'R');   // v1
    const f = Object.assign({ tipo: 'fijo', frec: 'mensual', cada: 2, inicio: inicio, fin: '', veces: '' }, extra);
    escribirFila_(rec, [id, 'Prueba 37', 10, categoria, f.tipo, f.frec, f.cada, fechaSerial_(f.inicio), f.fin && fechaSerial_(f.fin), '', 'Sí',
                        'probarRitmo', ahoraSerial_(), f.veces], FORMATOS_REC);   // v1
    ids.push(id);
    asegurarFilasCalculo_();   // v1
    return id;
  };
  try {
    const regla = crear({});
    const original = foto(regla);
    const guardarRitmo = (id, ritmo, resto) => {
      const r = guardarRegistro_(Object.assign({ hoja: 'Recurrentes', id: id, ritmo: ritmo }, resto), token);
      if (r.id_nuevo) ids.push(r.id_nuevo);
      return r;
    };

    // Validaciones: nada de esto escribe.
    const semanal = crear({ frec: 'semanal', cada: '' });
    const presupuesto = crear({ tipo: 'presupuesto', cada: '' });
    const conFin = crear({ fin: pasado });
    const casos = [['cada 0 meses', regla, 0, proximo], ['cada 25 meses', regla, 25, proximo], ['texto', regla, 'uno', proximo], ['sin fecha', regla, 1, null],
      ['fecha que no existe', regla, 1, '2027-02-30'], ['antes de que empezara', regla, 1, sumarDias_(inicio, -1)], ['a más de dos años', regla, 1, sumarDias_(hoy, 731)],
      ['después de terminar', conFin, 1, proximo], ['un semanal', semanal, 1, proximo], ['un presupuesto', presupuesto, 2, proximo], ['el mismo ritmo', regla, 2, proximo]];
    const filas = rec.getLastRow();
    const mal = casos.filter(([caso, id, cada, desde]) => { const r = guardarRitmo(id, { cada: cada, desde: desde }); return r.ok !== false || r.error !== 'rechazado' || rec.getLastRow() !== filas; });
    log(!mal.length && foto(regla) === original, 'Validaciones: ' + (casos.length - mal.length) + '/' + casos.length + (mal.length ? ' · falla: ' + mal.map((x) => x[0]).join(', ') : ''));

    // De cada 2 meses a cada mes: lo cobrado no cambia y el mes que viene y el otro se cobran.
    const a = guardarRitmo(regla, { cada: 1, desde: proximo });
    const n = a.id_nuevo;
    log(!!n && dia(regla, COL.FIN) === pasado && dia(n, COL.INICIO) === proximo && cadaDe_(rec.getRange(buscarFilaPorId_(rec, n), 1, 1, VEC_COL_).getValues()[0]) === 1 && valor(n, COL.IMPORTE) === 10,
        'De cada 2 meses a cada mes → ' + a.desc + ' · la de antes acaba el ' + textoDia_(dia(regla, COL.FIN) || '') + ' · aviso: ' + (a.aviso || 'ninguno'));
    const enMeses = [[pasado, 1], [cargoTras_(inicio, 5, 3), 0], [cargoTras_(inicio, 5, 5), 0], [proximo, 1], [cargoTras_(inicio, 5, 7), 1], [cargoTras_(inicio, 5, 8), 1]].filter(([d]) => etiqueta(d));
    const otros = enMeses.filter(([d, cuantos]) => lineas(d, [regla, n]).length !== cuantos);
    log(enMeses.length > 1 && !otros.length, 'En la hoja, ' + enMeses.length + ' meses: ' + enMeses.map(([d, x]) => etiqueta(d).split(' (')[0] + ' ' + x).join(' · ') + (otros.length ? ' · fallan ' + otros.map(([d]) => d).join(', ') : ''));
    deshacer(token);   // v1
    log(buscarFilaPorId_(rec, n) < 0 && foto(regla) === original, 'Deshacer → vuelve a cada 2 meses, sin rastro');

    // Con nombre, importe, veces y un mes con algo distinto; un solo Deshacer.
    if (etiqueta(proximo)) guardarRegistro_({ hoja: 'Recurrentes', id: regla, excepcion_mes: { etiqueta: etiqueta(proximo), importe: 33 } }, token);
    const b = guardarRitmo(regla, { cada: 1, desde: proximo }, { concepto: 'Prueba 37 B', cambios: { importe: 12.5 }, veces: 2 });
    const deQuien = () => leerExcepciones_(libro).filter((x) => x.mes === etiqueta(proximo) && x.importe === 33).map((x) => x.regla).join();   // Excepciones.gs
    const b1 = [valor(regla, COL.CONCEPTO), valor(regla, COL.IMPORTE), valor(b.id_nuevo, COL.CONCEPTO), valor(b.id_nuevo, COL.IMPORTE), vecesDe_(valor(b.id_nuevo, VEC_COL_)), deQuien() === (etiqueta(proximo) ? b.id_nuevo : '')].join();
    deshacer(token);
    log(b1 === 'Prueba 37 B,10,Prueba 37 B,12.5,2,true' && foto(regla) === original && deQuien() === (etiqueta(proximo) ? regla : ''), 'Con nombre, importe, veces y un mes distinto → ' + b.desc + ' · Deshacer → todo como estaba');

    // Cada 6 meses y cada año.
    const c = guardarRitmo(regla, { cada: 6, desde: proximo });
    const c1 = [valor(c.id_nuevo, COL.FREC), valor(c.id_nuevo, COL.CADA)].join();
    deshacer(token);
    const d = guardarRitmo(regla, { cada: 12, desde: proximo });
    const d1 = [valor(d.id_nuevo, COL.FREC), valor(d.id_nuevo, COL.CADA)].join();
    deshacer(token);
    log(c1 === 'mensual,6' && d1 === 'anual,' && foto(regla) === original, 'Cada 6 meses → ' + c1 + ' · cada año → ' + d1);

    // Una regla que aún no ha empezado: se corrige en su sitio.
    const futura = crear({ inicio: proximo });
    const futuraAntes = foto(futura);
    const e = guardarRitmo(futura, { cada: 1, desde: sumarDias_(proximo, -2) });
    const e1 = [e.id_nuevo === null, dia(futura, COL.INICIO) === sumarDias_(proximo, -2), cadaDe_(rec.getRange(buscarFilaPorId_(rec, futura), 1, 1, VEC_COL_).getValues()[0])].join();
    deshacer(token);
    log(e1 === 'true,true,1' && foto(futura) === futuraAntes, 'Sin empezar → se corrige en su sitio · Deshacer → como estaba');
  } finally {
    ids.slice().reverse().forEach((id) => { let f; while ((f = buscarFilaPorId_(rec, id)) > 0) rec.deleteRow(f); });
    limpiarPagosHuerfanos_(libro);   // Pagos.gs
    limpiarExcepcionesHuerfanas_(libro);   // Excepciones.gs
    if (calc.getLastRow() > antes[1]) calc.deleteRows(antes[1] + 1, calc.getLastRow() - antes[1]);
    if (ultimo === null) props.deleteProperty('ULTIMO');
    else props.setProperty('ULTIMO', ultimo);
    log([rec.getLastRow(), calc.getLastRow(), exc.getLastRow()].join() === antes.join() && props.getProperty('ULTIMO') === ultimo,
        'Limpieza: Recurrentes, Cálculo, Excepciones y el Deshacer pendiente como estaban');
  }
}

/**
 * Prueba desde el editor (fase 18.2), con una regla mensual de prueba (10 €, desde el último mes de Meses, sin fin) y un
 * gasto puntual de prueba (5 €, hoy). Fase 22: la fecha del gasto (validaciones, moverlo a otro mes con su marca
 * «pendiente», fecha + nombre + importe con un solo Deshacer, y eliminar con aviso).
 * Limpieza en finally: Recurrentes, Movimientos, Cálculo, Pagos y ULTIMO como estaban.
 */
function probarGuardarRegistro() {
  const libro = libro_();
  const zona = libro.getSpreadsheetTimeZone();
  const hoy = Utilities.formatDate(new Date(), zona, 'yyyy-MM-dd');
  const rec = libro.getSheetByName('Recurrentes');
  const movs = libro.getSheetByName('Movimientos');
  const calc = libro.getSheetByName('Cálculo');
  const props = PropertiesService.getScriptProperties();
  const token = props.getProperty('TOKEN');
  const ultimo = props.getProperty('ULTIMO');
  const filasRec = rec.getLastRow();
  const filasMov = movs.getLastRow();
  const filasCalc = calc.getLastRow();
  const meses = mesesDeLaHoja_(libro, zona);   // Mes.gs
  const mes = meses[meses.length - 1];
  const cat = nombresCategorias_(libro.getSheetByName('Categorías'));   // Categorias.gs
  const categoria = cat.indexOf('Otros') >= 0 ? 'Otros' : cat[0];
  const otra = cat.filter((c) => c !== categoria)[0];
  const ids = [];
  const valor = (h, id, col) => { const f = buscarFilaPorId_(h, id); return f > 0 ? h.getRange(f, col).getValue() : null; };
  const log = (bien, texto) => Logger.log((bien ? '✅ ' : '❌ ') + texto);
  try {
    const regla = siguienteId_(rec, 'R');   // v1
    escribirFila_(rec, [regla, 'Prueba 18', 10, categoria, 'fijo', 'mensual', '', fechaSerial_(mes.inicio), '', '', 'Sí',
                        'probarGuardarRegistro', ahoraSerial_()], FORMATOS_REC);   // v1
    ids.push(regla);
    asegurarFilasCalculo_();   // v1
    const gasto = siguienteId_(movs, 'M');
    escribirFila_(movs, [gasto, fechaSerial_(hoy), 'Prueba 18 gasto', 5, categoria, 'probarGuardarRegistro', ahoraSerial_()],
                  FORMATOS_MOV);   // v1
    ids.push(gasto);

    // Fase 22: el mes de hoy y el siguiente (para mover el gasto), y una fecha fuera de Meses si cabe en el rango de la v1.
    const iHoy = meses.findIndex((m) => m.etiqueta === mesDeFecha_(meses, hoy));
    const mesHoy = meses[iHoy];
    const mesSig = meses[iHoy + 1];
    const ultimoFin = meses[meses.length - 1].periodo_fin || sumarDias_(mes.inicio, 27);
    const fueraDeMeses = sumarDias_(ultimoFin, 1);
    const fechaGasto = () => { const f = buscarFilaPorId_(movs, gasto); return f > 0 ? textoFecha_(movs.getRange(f, COLM.FECHA).getValue(), zona) : null; };

    // Validaciones: sin cambios, el mismo nombre, veces en un puntual, importe no válido con un nombre válido y, fase 22,
    // las fechas (en un recurrente, no válida, fuera de rango, fuera de Meses y no válida junto a un nombre válido).
    const casos = [
      ['sin cambios', { hoja: 'Movimientos', id: gasto }],
      ['el mismo nombre y el mismo importe', { hoja: 'Movimientos', id: gasto, concepto: 'Prueba 18 gasto', cambios: { importe: 5 } }],
      ['veces en un gasto puntual', { hoja: 'Movimientos', id: gasto, veces: 2 }],
      ['nombre válido + importe no válido', { hoja: 'Recurrentes', id: regla, concepto: 'No debería', cambios: { importe: -5 } }],
      ['nombre válido + categoría inventada', { hoja: 'Recurrentes', id: regla, concepto: 'No debería', cambios: { categoria: 'Inventada' } }],
      ['fecha en un recurrente', { hoja: 'Recurrentes', id: regla, cambios: { fecha: hoy } }],
      ['fecha que no existe (30 de febrero)', { hoja: 'Movimientos', id: gasto, cambios: { fecha: '2027-02-30' } }],
      ['fecha a más de dos años', { hoja: 'Movimientos', id: gasto, cambios: { fecha: sumarDias_(hoy, LIMITES.diasFuturo + 1) } }],
      ['fecha de hace más de dos años', { hoja: 'Movimientos', id: gasto, cambios: { fecha: sumarDias_(hoy, -LIMITES.diasPasado - 1) } }],
      ['nombre válido + fecha no válida', { hoja: 'Movimientos', id: gasto, concepto: 'No debería', cambios: { fecha: 'mañana' } }]
    ].concat(diasEntre(hoy, fueraDeMeses) <= LIMITES.diasFuturo
      ? [['fecha fuera de Meses (' + fueraDeMeses + ')', { hoja: 'Movimientos', id: gasto, cambios: { fecha: fueraDeMeses } }]] : []);
    let ok = 0;
    casos.forEach(([caso, params]) => {
      const antes = props.getProperty('ULTIMO');
      const r = guardarRegistro_(params, token);
      const bien = r.ok === false && r.error === 'rechazado' && valor(rec, regla, COL.CONCEPTO) === 'Prueba 18' &&
                   valor(movs, gasto, COLM.CONCEPTO) === 'Prueba 18 gasto' && fechaGasto() === hoy &&
                   props.getProperty('ULTIMO') === antes;
      if (bien) ok++;
      log(bien, caso + ' → ' + (r.mensaje || r.error || 'se guardó (no debería)'));
    });
    Logger.log('Validaciones: ' + ok + '/' + casos.length);

    // Solo el nombre (gasto puntual) → cambia; Deshacer lo devuelve.
    const a = guardarRegistro_({ hoja: 'Movimientos', id: gasto, concepto: 'Prueba 18 renombrado' }, token);
    const a1 = valor(movs, gasto, COLM.CONCEPTO);
    const da = deshacer(token);   // v1
    log(a1 === 'Prueba 18 renombrado' && valor(movs, gasto, COLM.CONCEPTO) === 'Prueba 18 gasto',
        'Solo el nombre → ' + a.desc + ' · Deshacer → ' + da.desc + ' · vuelve a «' + valor(movs, gasto, COLM.CONCEPTO) + '»');

    // Nombre + importe + categoría (regla) → los tres; un Deshacer los devuelve todos.
    const b = guardarRegistro_({ hoja: 'Recurrentes', id: regla, concepto: 'Prueba 18 B', cambios: { importe: 12.5, categoria: otra } }, token);
    const b1 = [valor(rec, regla, COL.CONCEPTO), valor(rec, regla, COL.IMPORTE), valor(rec, regla, COL.CATEGORIA)];
    deshacer(token);
    const b2 = [valor(rec, regla, COL.CONCEPTO), valor(rec, regla, COL.IMPORTE), valor(rec, regla, COL.CATEGORIA)];
    log(b1.join() === ['Prueba 18 B', 12.5, otra].join() && b2.join() === ['Prueba 18', 10, categoria].join(),
        'Nombre + importe + categoría → ' + b.desc + ' · tras Deshacer: ' + b2.join(' · '));

    // Nombre + veces (mensual) → los dos; un Deshacer los devuelve.
    const c = guardarRegistro_({ hoja: 'Recurrentes', id: regla, concepto: 'Prueba 18 C', veces: 2 }, token);
    const c1 = [valor(rec, regla, COL.CONCEPTO), vecesDe_(valor(rec, regla, VEC_COL_))];
    deshacer(token);
    const c2 = [valor(rec, regla, COL.CONCEPTO), vecesDe_(valor(rec, regla, VEC_COL_))];
    log(c1.join() === 'Prueba 18 C,2' && c2.join() === 'Prueba 18,1', 'Nombre + veces → ' + c.desc + ' · tras Deshacer: ' + c2.join(' · '));

    // Cambio de precio con nombre nuevo y 2 veces → la regla nueva lleva el nombre, el importe y las veces; Deshacer la quita.
    veces_({ id: regla, veces: 2, conservar_deshacer: true });
    const desde = sumarDias_(mes.inicio, 10);   // Ingresos.gs
    const e = guardarRegistro_({ hoja: 'Recurrentes', id: regla, concepto: 'Prueba 18 E',
                                 cambios: { importe: 11, modo: 'cambioPrecio', desde: desde } }, token);
    const nueva = e.id_nuevo;
    if (nueva) ids.push(nueva);
    const e1 = nueva ? [valor(rec, nueva, COL.CONCEPTO), valor(rec, nueva, COL.IMPORTE), vecesDe_(valor(rec, nueva, VEC_COL_))] : [];
    const deE = deshacer(token);
    const e2 = [buscarFilaPorId_(rec, nueva || 'R999999') < 0, valor(rec, regla, COL.CONCEPTO), String(valor(rec, regla, COL.FIN))];
    log(e1.join() === 'Prueba 18 E,11,2' && e2[0] && e2[1] === 'Prueba 18' && e2[2] === '',
        'Cambio de precio con nombre → ' + e.desc + ' · regla nueva ' + nueva + ': ' + e1.join(' · ') + ' · Deshacer → ' + deE.desc +
        ' (nueva borrada: ' + e2[0] + ', nombre «' + e2[1] + '», sin fin: ' + (e2[2] === '') + ')');

    // Fase 22: fechas de un gasto puntual.
    if (!mesHoy || !mesSig) {
      log(false, 'Fecha: hoy (' + hoy + ') no está en Meses o es su último mes: no se puede probar el cambio de mes');
    } else {
      // Solo la fecha, dentro del mismo mes → cambia, mes_nuevo = mes_anterior; Deshacer la devuelve.
      const mismoMes = hoy === mesHoy.periodo_inicio ? sumarDias_(hoy, 1) : sumarDias_(hoy, -1);
      const f = guardarRegistro_({ hoja: 'Movimientos', id: gasto, cambios: { fecha: mismoMes } }, token);
      const f1 = fechaGasto();
      deshacer(token);   // v1
      log(f1 === mismoMes && f.mes_nuevo === mesHoy.etiqueta && f.mes_anterior === mesHoy.etiqueta && fechaGasto() === hoy,
          'Solo la fecha → ' + f.desc + ' · mes ' + String(f.mes_nuevo).split(' (')[0] + ' · Deshacer → ' + fechaGasto());

      // A otro mes con la marca «pendiente» → sale en el mes nuevo, pendiente, y no en el de antes; Deshacer lo devuelve.
      pagar_({ etiqueta: mesHoy.etiqueta, id: gasto, pagado: false });   // Pagos.gs
      const destino = mesSig.periodo_inicio || mesSig.inicio;
      const g = guardarRegistro_({ hoja: 'Movimientos', id: gasto, cambios: { fecha: destino } }, token);
      const buscar = (m) => [].concat(...m.categorias.map((k) => k.movimientos)).filter((x) => x.id === gasto)[0] || null;
      const enSig = buscar(mes_({ etiqueta: mesSig.etiqueta }));   // Mes.gs
      const enHoy = buscar(mes_({ etiqueta: mesHoy.etiqueta }));
      deshacer(token);
      log(g.mes_anterior === mesHoy.etiqueta && g.mes_nuevo === mesSig.etiqueta && /movido a/.test(g.desc) &&
          enSig && enSig.pagado === false && !enHoy && fechaGasto() === hoy,
          'A otro mes → ' + g.desc + ' · en ' + mesSig.etiqueta.split(' (')[0] + ': ' + (enSig ? (enSig.pagado ? 'pagado' : 'pendiente') : 'no sale') +
          ' · en ' + mesHoy.etiqueta.split(' (')[0] + ': ' + (enHoy ? 'sigue (no debería)' : 'ya no sale') + ' · aviso: ' + (g.aviso || 'ninguno') +
          ' · Deshacer → ' + fechaGasto());
      pagar_({ etiqueta: mesHoy.etiqueta, id: gasto, pagado: true });   // vuelve a lo normal (sin fila en Pagos)

      // Fecha + nombre + importe → los tres; un solo Deshacer los devuelve todos.
      const h = guardarRegistro_({ hoja: 'Movimientos', id: gasto, concepto: 'Prueba 22', cambios: { importe: 7.5, fecha: mismoMes } }, token);
      const h1 = [valor(movs, gasto, COLM.CONCEPTO), valor(movs, gasto, COLM.IMPORTE), fechaGasto()];
      deshacer(token);
      const h2 = [valor(movs, gasto, COLM.CONCEPTO), valor(movs, gasto, COLM.IMPORTE), fechaGasto()];
      log(h1.join() === ['Prueba 22', 7.5, mismoMes].join() && h2.join() === ['Prueba 18 gasto', 5, hoy].join(),
          'Fecha + nombre + importe → ' + h.desc + ' · tras Deshacer: ' + h2.join(' · '));
    }

    // Fase 22: eliminar (v1) devuelve el aviso de arrastre (texto o null) y el Deshacer de la v1 lo recupera.
    const el = eliminarConAviso_({ hoja: 'Movimientos', id: gasto }, token);
    const borrado = buscarFilaPorId_(movs, gasto) < 0;
    deshacer(token);
    log(borrado && 'aviso' in el && buscarFilaPorId_(movs, gasto) > 0,
        'Eliminar con aviso → ' + el.desc + ' · aviso: ' + (el.aviso || 'ninguno') + ' · Deshacer → vuelve');
  } finally {
    rec.getRange(2, 1, Math.max(rec.getLastRow() - 1, 1), COL.NOTAS).getValues().forEach((f) => {
      if (ids.length && String(f[COL.NOTAS - 1]).indexOf('sustituye a ' + ids[0] + ' ') >= 0 && ids.indexOf(String(f[0])) < 0) ids.push(String(f[0]));
    });
    ids.slice().reverse().forEach((id) => {
      [rec, movs].forEach((h) => { let f; while ((f = buscarFilaPorId_(h, id)) > 0) h.deleteRow(f); });
    });
    limpiarPagosHuerfanos_(libro);   // Pagos.gs
    if (calc.getLastRow() > filasCalc) calc.deleteRows(filasCalc + 1, calc.getLastRow() - filasCalc);
    if (ultimo === null) props.deleteProperty('ULTIMO');
    else props.setProperty('ULTIMO', ultimo);
    const igual = rec.getLastRow() === filasRec && movs.getLastRow() === filasMov && calc.getLastRow() === filasCalc &&
                  props.getProperty('ULTIMO') === ultimo;
    log(igual, 'Limpieza: Recurrentes, Movimientos, Cálculo y el Deshacer pendiente como estaban');
  }
}

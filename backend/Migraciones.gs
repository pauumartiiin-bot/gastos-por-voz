/**
 * Migraciones.gs — Cambios en la hoja que pide cada fase, para ejecutar UNA vez desde el editor (no los usa la app).
 * Archivo nuevo. Cada función comprueba antes de escribir: si algo no está como se espera, no toca nada y lo dice.
 * Si ya estaba aplicada, lo detecta y no la repite. Las fórmulas nuevas usan el separador de la hoja, que se deduce
 * de sus propias fórmulas: en la configuración regional de España es «;» (la coma es el decimal) y setFormula no
 * acepta comas.
 */

// Fase 13: el filtro de fechas de Movimientos en el Resumen («>=» con B2 y «<=» con B3; después, con E2 y E3).
// Tolera espacios y punto y coma: la fórmula que lee Apps Script no siempre se escribe igual que la del export.
const MIG_FILTRO_ = (col) => new RegExp('Movimientos!\\$B:\\$B(\\s*[,;]\\s*)"(>=|<=)"(\\s*&\\s*)\\$' + col + '\\$([23])(?![0-9])', 'g');
const MIG_APARICIONES_ = 37;   // B7 (1) + la D de los 12 bloques «cat» (12) + las 12 filas de detalle (2 cada una)

/** Fase 13: periodo de cada mes en Meses (E:F), Resumen D2:E3, el filtro de Movimientos y la Guía. */
function aplicarFase13() {
  const libro = libro_();   // v1
  conBloqueo_(() => {       // v1: que la app no escriba mientras tanto
    const meses = libro.getSheetByName('Meses');
    const resumen = libro.getSheetByName('Resumen');
    const guia = libro.getSheetByName('Guía');

    // 1. Comprobaciones: nada se escribe si algo no cuadra.
    const cabecera = meses.getRange('E1:F1').getValues()[0];
    const yaMeses = cabecera[0] === 'Inicio_periodo' && cabecera[1] === 'Fin_periodo';
    if (!yaMeses && (cabecera[0] !== '' || cabecera[1] !== '')) {
      return Logger.log('❌ Meses E1:F1 no están vacías (' + cabecera.join(' · ') + '). No se ha cambiado nada.');
    }
    const d2e3 = resumen.getRange('D2:E3').getValues();
    const yaResumen = d2e3[0][0] === 'Periodo desde';
    if (!yaResumen && d2e3.some((f) => f.some((v) => v !== ''))) {
      return Logger.log('❌ Resumen D2:E3 no están vacías. No se ha cambiado nada.');
    }
    const rango = resumen.getDataRange();
    const formulas = rango.getFormulas();
    // Apariciones de «>=» y de «<=» con la columna dada (B = antes del cambio, E = ya cambiado).
    const veces = (col) => [0, 0].map((_, k) => formulas.reduce((s, fila) => s + fila.reduce((t, f) =>
      t + (f.match(MIG_FILTRO_(col)) || []).filter((m) => m.indexOf(k ? '"<="' : '">="') >= 0).length, 0), 0));
    const cuenta = veces('B');
    const hecho = veces('E');
    if (cuenta.some((n) => n !== 0 && n !== MIG_APARICIONES_)) {
      return Logger.log('❌ El filtro de Movimientos aparece ' + cuenta.join(' y ') + ' veces (se esperaban ' +
                        MIG_APARICIONES_ + '). No se ha cambiado nada: revisa el Resumen.');
    }
    // El separador de argumentos, tal como lo usan las fórmulas del Resumen (por defecto, la coma).
    const ejemplo = formulas.reduce((a, fila) => a.concat(fila), []).map((f) => MIG_FILTRO_('B').exec(f) ||
      MIG_FILTRO_('E').exec(f)).filter((m) => m)[0];
    const sep = ejemplo ? ejemplo[1].trim() : ',';
    const local = (formula) => formula.replace(/,/g, sep);   // las fórmulas de aquí no llevan comas dentro de textos
    if (cuenta[0] === 0 && hecho[0] === 0) {
      const muestra = formulas.map((fila) => fila[3]).filter((f) => f.indexOf('Movimientos') >= 0)[0] || '(ninguna fórmula de la columna D usa Movimientos)';
      return Logger.log('❌ No encuentro el filtro de Movimientos en el Resumen (ni con B2 ni con E2). No se ha cambiado nada.\n' +
                        'Así ve Apps Script una fórmula de la columna D: ' + muestra);
    }

    // 2. Meses: Inicio_periodo (E) y Fin_periodo (F), una fórmula por fila.
    const ultima = meses.getLastRow();
    if (!yaMeses) {
      meses.getRange('E1:F1').setValues([['Inicio_periodo', 'Fin_periodo']]);
      const filas = [];
      for (let r = 2; r <= ultima; r++) {
        // Sin LET: Sheets no acepta nombres como «c» (se confunden con una columna) y así no depende de ella.
        const nomina = 'Ingresos!$C:$C, B' + r + ', Ingresos!$E:$E, "nómina"';
        filas.push([
          '=IF(COUNTIFS(' + nomina + ')>0, MIN(A' + r + ', MINIFS(Ingresos!$B:$B, ' + nomina + ')), A' + r + ')',
          '=IF(A' + (r + 1) + '="", EOMONTH(A' + r + ', 0), E' + (r + 1) + '-1)'
        ]);
      }
      meses.getRange(2, 5, filas.length, 2).setFormulas(filas.map((f) => f.map(local))).setNumberFormat('dd/mm/yyyy');
      SpreadsheetApp.flush();
      // Si la hoja no acepta la fórmula (daría un error en vez de una fecha), se deshace y no se sigue.
      const prueba = meses.getRange('E2:F2').getValues()[0];
      if (!(prueba[0] instanceof Date && prueba[1] instanceof Date)) {
        const visto = meses.getRange('E2:F2').getDisplayValues()[0].join(' · ');
        meses.getRange(1, 5, ultima, 2).clearContent();
        return Logger.log('❌ Las fórmulas de Meses E:F no dan una fecha (' + visto + '). Se han quitado: no se ha cambiado nada.\n' +
                          'Separador usado: «' + sep + '». Fórmula de E2: ' + local(filas[0][0]));
      }
      Logger.log('✅ Meses: E «Inicio_periodo» y F «Fin_periodo» en las filas 2–' + ultima + ' (separador «' + sep + '»)');
    } else {
      Logger.log('· Meses: E y F ya estaban');
    }

    // 3. Resumen D2:E3: el periodo del mes elegido.
    if (!yaResumen) {
      resumen.getRange('D2:D3').setValues([['Periodo desde'], ['Periodo hasta']]);
      resumen.getRange('E2:E3').setFormulas([[local('=INDEX(Meses!$E:$E, MATCH($B$1, Meses!$B:$B, 0))')],
                                             [local('=INDEX(Meses!$F:$F, MATCH($B$1, Meses!$B:$B, 0))')]])
        .setNumberFormat('dd/mm/yyyy');
      Logger.log('✅ Resumen: D2:E3 «Periodo desde / hasta»');
    } else {
      Logger.log('· Resumen: D2:E3 ya estaban');
    }

    // 4. Resumen: el filtro de Movimientos pasa de B2:B3 (mes natural) a E2:E3 (periodo). Solo las celdas que lo usan.
    let celdas = 0;
    formulas.forEach((fila, i) => fila.forEach((f, j) => {
      const nueva = f.replace(MIG_FILTRO_('B'), (m, s1, op, s2, n) => 'Movimientos!$B:$B' + s1 + '"' + op + '"' + s2 + '$E$' + n);
      if (nueva === f) return;
      resumen.getRange(i + 1, j + 1).setFormula(nueva);   // el resto de la fórmula, tal cual la devolvió Apps Script
      celdas++;
    }));
    Logger.log(cuenta[0] ? '✅ Resumen: filtro de Movimientos cambiado (' + cuenta.join(' + ') + ' apariciones en ' +
                           celdas + ' celdas)' : '· Resumen: el filtro ya usaba E2:E3');

    // 5. Guía: tres filas, si no están.
    const columnaB = guia.getRange(1, 2, guia.getLastRow(), 1).getValues().map((f) => String(f[0]));
    if (columnaB.indexOf('Inicio_periodo') < 0) {
      const nuevas = [
        ['Meses', 'Inicio_periodo', 'Primer día del mes para los gastos puntuales: el día en que se cobra su nómina (nunca después del día 1). Sin nómina apuntada, el día 1.', 'Solo fórmulas: no editar', '26/10/2026'],
        ['Meses', 'Fin_periodo', 'Último día: la víspera del inicio del mes siguiente (en la última fila, fin de mes).', 'Solo fórmulas: no editar', '30/11/2026'],
        ['Resumen', 'E2:E3 Periodo', 'Periodo del mes elegido. Los gastos puntuales cuentan por este periodo; los recurrentes, por B2:B3 (mes natural).', 'Solo fórmulas: no editar', '']
      ];
      guia.getRange(guia.getLastRow() + 1, 1, nuevas.length, 5).setValues(nuevas);
      Logger.log('✅ Guía: 3 filas nuevas');
    } else {
      Logger.log('· Guía: las filas ya estaban');
    }

    // 6. Comprobación final con la hoja ya recalculada.
    SpreadsheetApp.flush();
    const zona = libro.getSpreadsheetTimeZone();
    const control = resumen.getRange('B7').getValue();
    const periodo = resumen.getRange('E2:E3').getValues().map((f) => textoFecha_(f[0], zona));   // Mes.gs
    Logger.log((control === 0 ? '✅ ' : '❌ ') + 'Resumen B7 (Control) = ' + control);
    Logger.log((periodo.every((p) => p) ? '✅ ' : '❌ ') + resumen.getRange('B1').getValue() + ': periodo ' +
               periodo.join(' → ') + (periodo.every((p) => p) ? '' : ' (E2:E3 no dan una fecha: ' +
               resumen.getRange('E2:E3').getDisplayValues().map((f) => f[0]).join(' · ') + ')'));
    mesesDeLaHoja_(libro, zona).slice(0, 3).forEach((m) =>
      Logger.log('   ' + m.etiqueta + ': ' + m.periodo_inicio + ' → ' + m.periodo_fin));
  });
}

/** El separador de argumentos de la hoja, deducido de sus fórmulas: «;» en la configuración de España, «,» en inglés. */
function separadorDeHoja_(formulas) {
  return formulas.some((fila) => fila.some((f) => f.indexOf(';') >= 0)) ? ';' : ',';
}

/**
 * Fase 14: comisiones previstas (Meses D) y reparto del ingreso por tipo (Resumen H1:K4). B4 pasa a sumar lo que cuenta
 * de cada tipo (cobrado si hay; si no, previsto), E4 y E5 suman el reparto y E6 dice previsto, parcial o cobrado.
 * Si algo no da un número al escribirlo, se deshace todo (también las cuatro fórmulas de la cabecera) y se para.
 */
function aplicarFase14() {
  const libro = libro_();   // v1
  conBloqueo_(() => {       // v1
    const meses = libro.getSheetByName('Meses');
    const resumen = libro.getSheetByName('Resumen');
    const guia = libro.getSheetByName('Guía');
    const ultima = meses.getLastRow();
    const sep = separadorDeHoja_(resumen.getDataRange().getFormulas());
    const local = (formula) => formula.replace(/,/g, sep);   // estas fórmulas no llevan comas dentro de textos
    const sinEspacios = (f) => f.replace(/\s/g, '');

    // 1. Comprobaciones: nada se escribe si algo no cuadra.
    const columnaD = meses.getRange(1, 4, ultima, 1).getValues().map((f) => f[0]);
    const yaMeses = columnaD[0] === 'Comisiones_previstas';
    if (!yaMeses && columnaD.some((v) => v !== '')) {
      return Logger.log('❌ Meses D no está vacía (D1: «' + columnaD[0] + '»). No se ha cambiado nada.');
    }
    const reparto = resumen.getRange('H1:K4');
    const yaReparto = reparto.getValues()[0][0] === 'Ingreso';
    if (!yaReparto && reparto.getValues().some((f) => f.some((v) => v !== ''))) {
      return Logger.log('❌ Resumen H1:K4 no está vacía. No se ha cambiado nada.');
    }
    const cabecera = ['B4', 'E4', 'E5', 'E6'].map((a) => resumen.getRange(a));
    const antes = cabecera.map((c) => c.getFormula());
    const yaCabecera = sinEspacios(antes[0]).indexOf('K2:K4') >= 0;
    const esperado = [/E5>0/, /Meses!\$C:\$C/, /Ingresos!\$F:\$F/, /"cobrado"/];
    if (!yaCabecera && antes.some((f, i) => !esperado[i].test(sinEspacios(f)))) {
      return Logger.log('❌ Las fórmulas de la cabecera no son las esperadas. No se ha cambiado nada.\n' +
                        ['B4', 'E4', 'E5', 'E6'].map((a, i) => a + ': ' + antes[i]).join('\n'));
    }

    const deshacer = (motivo) => {
      if (!yaCabecera) cabecera.forEach((c, i) => c.setFormula(antes[i]));
      if (!yaReparto) reparto.clearContent();
      if (!yaMeses) meses.getRange('D1').clearContent();
      Logger.log('❌ ' + motivo + ' Se ha deshecho: no se ha cambiado nada (separador «' + sep + '»).');
    };

    // 2. Meses D: Comisiones_previstas (vacía = 0; se pone desde la app).
    if (!yaMeses) {
      meses.getRange('D1').setValue('Comisiones_previstas');
      meses.getRange(2, 4, ultima - 1, 1).setNumberFormat('#,##0.00 "€"');
      Logger.log('✅ Meses: D «Comisiones_previstas»');
    } else {
      Logger.log('· Meses: D ya estaba');
    }

    // 3. Resumen H1:K4: el reparto del mes elegido (B1), una fila por tipo.
    if (!yaReparto) {
      const sumar = (tipo) => local('=SUMIFS(Ingresos!$F:$F, Ingresos!$C:$C, $B$1, Ingresos!$E:$E, "' + tipo + '")');
      const cuenta = (r) => local('=IF(J' + r + '>0, J' + r + ', I' + r + ')');
      reparto.setValues([['Ingreso', 'Previsto', 'Cobrado', 'Cuenta'], ['Nómina', '', '', ''], ['Comisiones', '', '', ''],
                         ['Extras', 0, '', '']]);
      resumen.getRange('I2').setFormula(local('=IFERROR(INDEX(Meses!$C:$C, MATCH($B$1, Meses!$B:$B, 0)), 0)'));
      resumen.getRange('I3').setFormula(local('=IFERROR(N(INDEX(Meses!$D:$D, MATCH($B$1, Meses!$B:$B, 0))), 0)'));
      resumen.getRange('J2:K4').setFormulas([[sumar('nómina'), cuenta(2)], [sumar('comisiones'), cuenta(3)],
                                             [sumar('extra'), cuenta(4)]]);
      resumen.getRange('I2:K4').setNumberFormat('#,##0.00 "€"');
      SpreadsheetApp.flush();
      const valores = resumen.getRange('I2:K4').getValues();
      if (!valores.every((f) => f.every((v) => typeof v === 'number'))) {
        return deshacer('El reparto H2:K4 no da números (' + resumen.getRange('I2:K4').getDisplayValues().map((f) => f.join(' · ')).join(' | ') + ').');
      }
      Logger.log('✅ Resumen: reparto H1:K4');
    } else {
      Logger.log('· Resumen: el reparto ya estaba');
    }

    // 4. Cabecera: el ingreso, el previsto y el cobrado salen del reparto; el origen puede ser «parcial».
    if (!yaCabecera) {
      cabecera[0].setFormula(local('=SUM(K2:K4)'));
      cabecera[1].setFormula(local('=SUM(I2:I4)'));
      cabecera[2].setFormula(local('=SUM(J2:J4)'));
      cabecera[3].setFormula(local('=IF(E5=0, "previsto", IF(AND(OR(I2=0, J2>0), OR(I3=0, J3>0)), "cobrado", "parcial"))'));
      SpreadsheetApp.flush();
      const b4 = cabecera[0].getValue();
      const k = resumen.getRange('K2:K4').getValues().reduce((s, f) => s + f[0], 0);
      if (typeof b4 !== 'number' || Math.round(b4 * 100) !== Math.round(k * 100) ||
          ['previsto', 'parcial', 'cobrado'].indexOf(cabecera[3].getValue()) < 0) {
        return deshacer('La cabecera no da lo esperado (B4 «' + cabecera[0].getDisplayValue() + '», E6 «' +
                        cabecera[3].getDisplayValue() + '»).');
      }
      Logger.log('✅ Resumen: B4, E4, E5 y E6 calculan por tipo');
    } else {
      Logger.log('· Resumen: la cabecera ya calculaba por tipo');
    }

    // 5. Guía: filas nuevas y la descripción de B4.
    const filasGuia = guia.getRange(1, 1, guia.getLastRow(), 3).getValues();
    if (!filasGuia.some((f) => f[1] === 'Comisiones_previstas')) {
      const nuevas = [
        ['Meses', 'Comisiones_previstas', 'Comisiones que esperas cobrar ese mes. Se ponen desde la app («Mes» → toca el Ingreso → Cambiar previsto). Vacía = 0.', 'Número o vacío', '250'],
        ['Resumen', 'H1:K4 Reparto', 'El ingreso del mes elegido por tipo: previsto, cobrado y lo que cuenta (de cada tipo, lo cobrado si hay; si no, lo previsto). Los extras solo cuentan cobrados.', 'Solo fórmulas: no editar', '']
      ];
      guia.getRange(guia.getLastRow() + 1, 1, nuevas.length, 5).setValues(nuevas);
      const fb4 = filasGuia.map((f) => f[1]).indexOf('B4 Ingreso del mes');
      if (fb4 >= 0) {
        guia.getRange(fb4 + 1, 3).setValue('Suma de lo que cuenta de cada tipo (H2:K4): lo cobrado de un tipo sustituye a su previsto.');
      }
      Logger.log('✅ Guía: 2 filas nuevas' + (fb4 >= 0 ? ' y la descripción de B4 actualizada' : ''));
    } else {
      Logger.log('· Guía: las filas ya estaban');
    }

    // 6. Cómo queda el mes que tiene el Resumen.
    SpreadsheetApp.flush();
    const tabla = resumen.getRange('H2:K4').getValues();
    Logger.log('✅ ' + resumen.getRange('B1').getValue() + ': ingreso ' + resumen.getRange('B4').getValue() + ' (' +
               resumen.getRange('E6').getValue() + ') · B7 (Control) = ' + resumen.getRange('B7').getValue());
    tabla.forEach((f) => Logger.log('   ' + f[0] + ': previsto ' + f[1] + ' · cobrado ' + f[2] + ' · cuenta ' + f[3]));
  });
}

/**
 * Fase 15: arrastre del restante al mes siguiente. Resumen H5:K5 «Arrastre» (previsto 0; cuenta = cobrado, también si es
 * negativo: no vale IF(J>0, J, I)), B4/E4/E5 suman la fila 5, E6 no la mira (el arrastre no cambia el origen) y D7:E7
 * «Restante real» = cobrado − fijos − gastos puntuales (los presupuestos no reservan nada). En Ingresos, el Tipo admite
 * «arrastre» y el Importe puede ser negativo solo en él. Si algo no da lo esperado, se deshace y se para.
 */
function aplicarFase15() {
  const libro = libro_();   // v1
  conBloqueo_(() => {       // v1
    const resumen = libro.getSheetByName('Resumen');
    const ingresos = libro.getSheetByName('Ingresos');
    const guia = libro.getSheetByName('Guía');
    const sep = separadorDeHoja_(resumen.getDataRange().getFormulas());
    const local = (formula) => formula.replace(/,/g, sep);   // estas fórmulas no llevan comas dentro de textos
    const sinEspacios = (f) => f.replace(/\s/g, '');

    // 1. Comprobaciones: nada se escribe si algo no cuadra.
    const fila5 = resumen.getRange('H5:K5');
    const yaFila5 = fila5.getValues()[0][0] === 'Arrastre';
    if (!yaFila5 && fila5.getValues()[0].some((v) => v !== '')) {
      return Logger.log('❌ Resumen H5:K5 no está vacía. No se ha cambiado nada.');
    }
    const d7e7 = resumen.getRange('D7:E7');
    const yaReal = d7e7.getValues()[0][0] === 'Restante real';
    if (!yaReal && d7e7.getValues()[0].some((v) => v !== '')) {
      return Logger.log('❌ Resumen D7:E7 no está vacía. No se ha cambiado nada.');
    }
    const cabecera = ['B4', 'E4', 'E5', 'E6'].map((a) => resumen.getRange(a));
    const antes = cabecera.map((c) => c.getFormula());
    const yaCabecera = sinEspacios(antes[0]).indexOf('K2:K5') >= 0;
    const esperado = [/^=SUM\(K2:K4\)$/i, /^=SUM\(I2:I4\)$/i, /^=SUM\(J2:J4\)$/i, /^=IF\(E5=0[,;]"previsto"/i];
    if (!yaCabecera && antes.some((f, i) => !esperado[i].test(sinEspacios(f)))) {
      return Logger.log('❌ Las fórmulas de la cabecera no son las de la fase 14 (¿falta aplicarFase14?). No se ha cambiado nada.\n' +
                        ['B4', 'E4', 'E5', 'E6'].map((a, i) => a + ': ' + antes[i]).join('\n'));
    }
    const reglaTipo = ingresos.getRange('E2').getDataValidation();
    const reglaImporte = ingresos.getRange('F2').getDataValidation();
    if (!reglaTipo || reglaTipo.getCriteriaType() !== SpreadsheetApp.DataValidationCriteria.VALUE_IN_LIST) {
      return Logger.log('❌ Ingresos E2 no tiene la lista de tipos. No se ha cambiado nada.');
    }

    const deshacer = (motivo) => {
      if (!yaCabecera) cabecera.forEach((c, i) => c.setFormula(antes[i]));
      if (!yaFila5) fila5.clearContent();
      if (!yaReal) d7e7.clearContent();
      Logger.log('❌ ' + motivo + ' Se ha deshecho: no se ha cambiado nada (separador «' + sep + '»).');
    };

    // 2. Reparto, fila 5: el arrastre solo se cobra (lo apunta la app al cerrar el mes anterior).
    if (!yaFila5) {
      fila5.setValues([['Arrastre', 0, '', '']]);
      resumen.getRange('J5').setFormula(local('=SUMIFS(Ingresos!$F:$F, Ingresos!$C:$C, $B$1, Ingresos!$E:$E, "arrastre")'));
      resumen.getRange('K5').setFormula('=J5');   // con signo: un arrastre negativo resta
      resumen.getRange('I5:K5').setNumberFormat('#,##0.00 "€"');
      Logger.log('✅ Resumen: fila 5 del reparto, «Arrastre»');
    } else {
      Logger.log('· Resumen: la fila del arrastre ya estaba');
    }

    // 3. Cabecera: el arrastre suma al ingreso y al cobrado, pero no cambia el origen (E6 mira J2:J4).
    if (!yaCabecera) {
      cabecera[0].setFormula(local('=SUM(K2:K5)'));
      cabecera[1].setFormula(local('=SUM(I2:I5)'));
      cabecera[2].setFormula(local('=SUM(J2:J5)'));
      cabecera[3].setFormula(local('=IF(SUM(J2:J4)=0, "previsto", IF(AND(OR(I2=0, J2>0), OR(I3=0, J3>0)), "cobrado", "parcial"))'));
      Logger.log('✅ Resumen: B4, E4 y E5 suman el arrastre; E6 no lo mira');
    } else {
      Logger.log('· Resumen: la cabecera ya sumaba el arrastre');
    }

    // 4. Restante real: lo cobrado (con el arrastre) menos lo gastado de verdad. Es lo que pasa al mes siguiente.
    if (!yaReal) {
      resumen.getRange('D7').setValue('Restante real');
      resumen.getRange('E7').setFormula(local('=E5-B130-D130')).setNumberFormat('#,##0.00 "€"');
      Logger.log('✅ Resumen: D7:E7 «Restante real»');
    } else {
      Logger.log('· Resumen: el restante real ya estaba');
    }

    // 5. Comprobación con la hoja recalculada (antes de tocar Ingresos y la Guía).
    SpreadsheetApp.flush();
    const k = resumen.getRange('K2:K5').getValues().map((f) => f[0]);
    const b4 = resumen.getRange('B4').getValue();
    const real = resumen.getRange('E7').getValue();
    const [e5, b130, d130] = ['E5', 'B130', 'D130'].map((a) => resumen.getRange(a).getValue());
    if (!k.every((v) => typeof v === 'number') || typeof b4 !== 'number' ||
        Math.round(b4 * 100) !== Math.round(k.reduce((s, v) => s + v, 0) * 100) ||
        typeof real !== 'number' || Math.round(real * 100) !== Math.round((e5 - b130 - d130) * 100) ||
        ['previsto', 'parcial', 'cobrado'].indexOf(resumen.getRange('E6').getValue()) < 0) {
      return deshacer('La hoja no da lo esperado (K2:K5 «' + resumen.getRange('K2:K5').getDisplayValues().map((f) => f[0]).join(' · ') +
                      '», B4 «' + resumen.getRange('B4').getDisplayValue() + '», E7 «' + resumen.getRange('E7').getDisplayValue() +
                      '», E6 «' + resumen.getRange('E6').getDisplayValue() + '»).');
    }

    // 6. Ingresos: el Tipo admite «arrastre» y el Importe solo puede ser negativo en un arrastre.
    const columna = (c) => ingresos.getRange(2, c, ingresos.getMaxRows() - 1, 1);
    const tipos = reglaTipo.getCriteriaValues()[0];
    if (tipos.indexOf('arrastre') < 0) {
      columna(5).setDataValidation(reglaTipo.copy().requireValueInList(tipos.concat('arrastre'), true).build());
      Logger.log('✅ Ingresos: el Tipo admite «arrastre»');
    } else {
      Logger.log('· Ingresos: el Tipo ya admitía «arrastre»');
    }
    const formulaImporte = local('=OR(F2>0, E2="arrastre")');
    if (!reglaImporte || reglaImporte.getCriteriaType() !== SpreadsheetApp.DataValidationCriteria.CUSTOM_FORMULA) {
      const base = reglaImporte ? reglaImporte.copy() : SpreadsheetApp.newDataValidation().setAllowInvalid(false);
      columna(6).setDataValidation(base.requireFormulaSatisfied(formulaImporte)
        .setHelpText('Mayor que 0 (solo el arrastre puede ser negativo).').build());
      Logger.log('✅ Ingresos: el Importe puede ser negativo solo en un arrastre');
    } else {
      Logger.log('· Ingresos: la validación del Importe ya estaba');
    }

    // 7. Guía: dos filas nuevas y las descripciones que cambian.
    const filasGuia = guia.getRange(1, 1, guia.getLastRow(), 4).getValues();
    if (!filasGuia.some((f) => f[1] === 'E7 Restante real')) {
      const nuevas = [
        ['Ingresos', 'Tipo «arrastre»', 'Lo que quedó (o faltó, en negativo) del mes anterior. Lo apunta la app al apuntar la nómina de este mes, con la fecha de la nómina; se recalcula desde «Mes» (toca el Ingreso → Recalcular). No lo escribas a mano.', 'Solo la app', '86'],
        ['Resumen', 'E7 Restante real', 'Lo cobrado (E5, con el arrastre) − fijos (B130) − gastos puntuales (D130). Los presupuestos no reservan nada: lo no gastado también pasa. Es lo que se arrastra al mes siguiente.', 'Solo fórmulas: no editar', '']
      ];
      guia.getRange(guia.getLastRow() + 1, 1, nuevas.length, 5).setValues(nuevas);
      const cambiar = (pestana, columnaGuia, col, valor) => {
        const i = filasGuia.findIndex((f) => f[0] === pestana && f[1] === columnaGuia);
        if (i >= 0) guia.getRange(i + 1, col).setValue(valor);
      };
      cambiar('Ingresos', 'Tipo', 4, 'nómina | comisiones | extra | arrastre (solo la app)');
      cambiar('Ingresos', 'Importe', 3, 'Euros, positivo. Una fila por transferencia: la nómina y las comisiones van separadas. Solo el arrastre puede ser negativo.');
      cambiar('Resumen', 'H1:K4 Reparto', 3, 'El ingreso del mes elegido por tipo: previsto, cobrado y lo que cuenta (de cada tipo, lo cobrado si hay; si no, lo previsto). Los extras solo cuentan cobrados. Fila 5: el arrastre del mes anterior (puede ser negativo).');
      cambiar('Resumen', 'H1:K4 Reparto', 2, 'H1:K5 Reparto');
      Logger.log('✅ Guía: 2 filas nuevas y las descripciones de Tipo, Importe y Reparto');
    } else {
      Logger.log('· Guía: las filas ya estaban');
    }

    // 8. Cómo queda el mes que tiene el Resumen.
    SpreadsheetApp.flush();
    Logger.log('✅ ' + resumen.getRange('B1').getValue() + ': ingreso ' + resumen.getRange('B4').getValue() + ' (' +
               resumen.getRange('E6').getValue() + ') · restante ' + resumen.getRange('B6').getValue() + ' · restante real ' +
               resumen.getRange('E7').getValue() + ' (cobrado ' + e5 + ' − fijos ' + b130 + ' − puntuales ' + d130 + ') · B7 = ' +
               resumen.getRange('B7').getValue());
  });
}

/**
 * Fase 16: ahorro. Pestañas nuevas «Ahorros» (los movimientos; sin fórmulas, porque la v1 escribe tras getLastRow()) y
 * «Objetivos» (A:E los objetivos; H:I filas 1–10 los totales que calcula la hoja). Resumen D8:E8 «Ahorro del mes» = lo que
 * aparto yo − lo que retiro yo, con fecha dentro del periodo (E2:E3); B6 (Restante) y E7 (Restante real) lo restan.
 * Si algo no da lo esperado, se deshace todo (fórmulas del Resumen y pestañas creadas) y se para.
 */
function aplicarFase16() {
  const libro = libro_();   // v1
  conBloqueo_(() => {       // v1
    const resumen = libro.getSheetByName('Resumen');
    const guia = libro.getSheetByName('Guía');
    const sep = separadorDeHoja_(resumen.getDataRange().getFormulas());
    const local = (formula) => formula.replace(/,/g, sep);   // estas fórmulas no llevan comas dentro de textos
    const sinEspacios = (f) => f.replace(/\s/g, '');
    const CAB_AHORROS = ['ID', 'Fecha', 'Tipo', 'Quién', 'Concepto', 'Importe', 'Notas', 'Registrado'];
    const CAB_OBJETIVOS = ['Nombre', 'Importe', 'Fecha_objetivo', 'Activo', 'Creado'];

    // 1. Comprobaciones: nada se escribe si algo no cuadra.
    const existente = (nombre, cab) => {
      const h = libro.getSheetByName(nombre);
      if (!h) return { hoja: null, ya: false };
      const fila = h.getRange(1, 1, 1, cab.length).getValues()[0];
      return { hoja: h, ya: fila.join('|') === cab.join('|') };
    };
    const ah = existente('Ahorros', CAB_AHORROS);
    const ob = existente('Objetivos', CAB_OBJETIVOS);
    if (ah.hoja && !ah.ya) return Logger.log('❌ Ya hay una pestaña «Ahorros» con otra cabecera. No se ha cambiado nada.');
    if (ob.hoja && !ob.ya) return Logger.log('❌ Ya hay una pestaña «Objetivos» con otra cabecera. No se ha cambiado nada.');
    const d8e8 = resumen.getRange('D8:E8');
    const yaE8 = d8e8.getValues()[0][0] === 'Ahorro del mes';
    if (!yaE8 && d8e8.getValues()[0].some((v) => v !== '')) return Logger.log('❌ Resumen D8:E8 no está vacía. No se ha cambiado nada.');
    const b6 = resumen.getRange('B6');
    const e7 = resumen.getRange('E7');
    const antes = [b6.getFormula(), e7.getFormula()];
    const yaFormulas = sinEspacios(antes[0]).indexOf('E8') >= 0;
    if (!yaFormulas && (sinEspacios(antes[0]) !== '=B4-B5' || sinEspacios(antes[1]) !== '=E5-B130-D130')) {
      return Logger.log('❌ B6 o E7 no son las de antes (¿falta aplicarFase15?). No se ha cambiado nada.\nB6: ' + antes[0] + '\nE7: ' + antes[1]);
    }

    const deshacer = (motivo) => {
      if (!yaFormulas) { b6.setFormula(antes[0]); e7.setFormula(antes[1]); }
      if (!yaE8) d8e8.clearContent();
      if (!ah.hoja && libro.getSheetByName('Ahorros')) libro.deleteSheet(libro.getSheetByName('Ahorros'));
      if (!ob.hoja && libro.getSheetByName('Objetivos')) libro.deleteSheet(libro.getSheetByName('Objetivos'));
      Logger.log('❌ ' + motivo + ' Se ha deshecho: no se ha cambiado nada (separador «' + sep + '»).');
    };
    const lista = (valores) => SpreadsheetApp.newDataValidation().requireValueInList(valores, true).setAllowInvalid(false).build();
    const positivo = () => SpreadsheetApp.newDataValidation().requireNumberGreaterThan(0).setAllowInvalid(false).build();

    // 2. Ahorros: cabecera, formatos y validaciones. Ni una fórmula (la v1 escribe tras getLastRow()).
    if (!ah.hoja) {
      const h = libro.insertSheet('Ahorros');
      h.getRange(1, 1, 1, CAB_AHORROS.length).setValues([CAB_AHORROS]).setFontWeight('bold');
      h.setFrozenRows(1);
      const n = h.getMaxRows() - 1;
      h.getRange(2, 2, n, 1).setNumberFormat('dd/mm/yyyy');
      h.getRange(2, 6, n, 1).setNumberFormat('#,##0.00 "€"');
      h.getRange(2, 8, n, 1).setNumberFormat('dd/mm/yyyy hh:mm');
      h.getRange(2, 3, n, 1).setDataValidation(lista(['inicial', 'aportación', 'retirada']));
      h.getRange(2, 4, n, 1).setDataValidation(lista(['yo', 'pareja']));
      h.getRange(2, 6, n, 1).setDataValidation(positivo());
      Logger.log('✅ Pestaña «Ahorros» creada (cabecera, formatos y validaciones de Tipo, Quién e Importe)');
    } else {
      Logger.log('· La pestaña «Ahorros» ya estaba');
    }

    // 3. Objetivos: A:E los objetivos (uno activo) y H:I los totales que calcula la hoja.
    if (!ob.hoja) {
      const h = libro.insertSheet('Objetivos');
      h.getRange(1, 1, 1, CAB_OBJETIVOS.length).setValues([CAB_OBJETIVOS]).setFontWeight('bold');
      h.setFrozenRows(1);
      const n = h.getMaxRows() - 1;
      h.getRange(2, 2, n, 1).setNumberFormat('#,##0.00 "€"').setDataValidation(positivo());
      h.getRange(2, 3, n, 1).setNumberFormat('dd/mm/yyyy');
      h.getRange(2, 4, n, 1).setDataValidation(lista(['Sí', 'No']));
      h.getRange(2, 5, n, 1).setNumberFormat('dd/mm/yyyy hh:mm');
      const suma = (tipo, quien) => 'SUMIFS(Ahorros!$F:$F, Ahorros!$C:$C, "' + tipo + '"' + (quien ? ', Ahorros!$D:$D, "' + quien + '"' : '') + ')';
      const activo = (col) => 'INDEX($' + col + ':$' + col + ', MATCH("Sí", $D:$D, 0))';
      const totales = [
        ['Total ahorrado', '=' + suma('inicial') + '+' + suma('aportación') + '-' + suma('retirada')],
        ['Inicial', '=' + suma('inicial')],
        ['Mío (neto)', '=' + suma('aportación', 'yo') + '-' + suma('retirada', 'yo')],
        ['Pareja (neto)', '=' + suma('aportación', 'pareja') + '-' + suma('retirada', 'pareja')],
        ['Objetivo activo', '=IFERROR(' + activo('A') + ', "")'],
        ['Importe del objetivo', '=IFERROR(' + activo('B') + ', 0)'],
        ['Fecha del objetivo', '=IFERROR(IF(' + activo('C') + '="", "", ' + activo('C') + '), "")'],
        ['Progreso', '=IF(I6>0, MAX(0, I1)/I6, "")'],
        ['Falta', '=IF(I6>0, MAX(0, I6-I1), "")'],
        ['Al mes hasta la fecha', '=IF(OR(I7="", I6=0), "", IF(I7<TODAY(), "", I9/MAX(1, (YEAR(I7)-YEAR(TODAY()))*12+MONTH(I7)-MONTH(TODAY()))))']
      ];
      h.getRange(1, 8, totales.length, 1).setValues(totales.map((f) => [f[0]])).setFontWeight('bold');
      h.getRange(1, 9, totales.length, 1).setFormulas(totales.map((f) => [local(f[1])]));
      h.getRange('I1:I4').setNumberFormat('#,##0.00 "€"');
      h.getRange('I6').setNumberFormat('#,##0.00 "€"');
      h.getRange('I7').setNumberFormat('dd/mm/yyyy');
      h.getRange('I8').setNumberFormat('0.0%');
      h.getRange('I9:I10').setNumberFormat('#,##0.00 "€"');
      SpreadsheetApp.flush();
      const v = h.getRange('I1:I10').getValues().map((f) => f[0]);
      if (![0, 1, 2, 3, 5].every((i) => typeof v[i] === 'number')) {
        return deshacer('Los totales de Objetivos no dan números (' + h.getRange('I1:I10').getDisplayValues().map((f) => f[0]).join(' · ') + ').');
      }
      Logger.log('✅ Pestaña «Objetivos» creada (A:E objetivos, H1:I10 totales)');
    } else {
      Logger.log('· La pestaña «Objetivos» ya estaba');
    }

    // 4. Resumen: «Ahorro del mes» y el restante que lo resta.
    if (!yaE8) {
      const ahorro = (tipo) => 'SUMIFS(Ahorros!$F:$F, Ahorros!$C:$C, "' + tipo + '", Ahorros!$D:$D, "yo", Ahorros!$B:$B, ">="&$E$2, Ahorros!$B:$B, "<="&$E$3)';
      resumen.getRange('D8').setValue('Ahorro del mes');
      resumen.getRange('E8').setFormula(local('=' + ahorro('aportación') + '-' + ahorro('retirada'))).setNumberFormat('#,##0.00 "€"');
      Logger.log('✅ Resumen: D8:E8 «Ahorro del mes»');
    } else {
      Logger.log('· Resumen: el ahorro del mes ya estaba');
    }
    if (!yaFormulas) {
      b6.setFormula('=B4-B5-E8');
      e7.setFormula('=E5-B130-D130-E8');
      Logger.log('✅ Resumen: B6 (Restante) y E7 (Restante real) restan el ahorro del mes');
    } else {
      Logger.log('· Resumen: B6 y E7 ya restaban el ahorro');
    }

    // 5. Comprobación con la hoja recalculada.
    SpreadsheetApp.flush();
    const [b4, b5, vb6, e5, b130, d130, vE7, vE8] = ['B4', 'B5', 'B6', 'E5', 'B130', 'D130', 'E7', 'E8'].map((a) => resumen.getRange(a).getValue());
    const igual = (x, y) => typeof x === 'number' && Math.round(x * 100) === Math.round(y * 100);
    if (typeof vE8 !== 'number' || !igual(vb6, b4 - b5 - vE8) || !igual(vE7, e5 - b130 - d130 - vE8)) {
      return deshacer('El Resumen no da lo esperado (E8 «' + resumen.getRange('E8').getDisplayValue() + '», B6 «' +
                      resumen.getRange('B6').getDisplayValue() + '», E7 «' + resumen.getRange('E7').getDisplayValue() + '»).');
    }

    // 6. Guía: filas nuevas y la descripción de B6.
    const filasGuia = guia.getRange(1, 1, guia.getLastRow(), 3).getValues();
    if (!filasGuia.some((f) => f[0] === 'Ahorros')) {
      const nuevas = [
        ['Ahorros', 'ID', 'Identificador único. Lo genera la app.', 'S + número', 'S001'],
        ['Ahorros', 'Tipo', 'inicial = lo que ya había en la cuenta (uno solo; no afecta a ningún mes). aportación = suma. retirada = resta.', 'inicial | aportación | retirada', 'aportación'],
        ['Ahorros', 'Quién', 'La cuenta es conjunta. Lo tuyo (yo) sale de tu mes: lo apartado baja el Restante y no se arrastra; lo retirado lo sube. Lo de la pareja solo suma al total. Vacío en «inicial».', 'yo | pareja', 'yo'],
        ['Ahorros', 'Importe', 'Euros, siempre positivo: la retirada resta por su tipo. Una retirada no puede dejar el total en negativo.', 'Número > 0', '100'],
        ['Ahorros', '(regla)', 'Sin fórmulas en esta pestaña: la app escribe tras la última fila y una fórmula más abajo la desplazaría.', '', ''],
        ['Objetivos', 'A:E', 'Un objetivo por fila (Nombre, Importe, Fecha_objetivo opcional, Activo, Creado). Uno solo activo: al cambiarlo desde la app, el anterior queda con Activo = No.', 'Activo: Sí | No', ''],
        ['Objetivos', 'H1:I10', 'Totales: total ahorrado, inicial, lo tuyo neto, lo de la pareja neto y, del objetivo activo, progreso, lo que falta y cuánto ahorrar al mes hasta su fecha.', 'Solo fórmulas: no editar', ''],
        ['Resumen', 'E8 Ahorro del mes', 'Lo que apartas tú − lo que retiras tú, con fecha dentro del periodo del mes (E2:E3). B6 y E7 lo restan.', 'Solo fórmulas: no editar', '']
      ];
      guia.getRange(guia.getLastRow() + 1, 1, nuevas.length, 5).setValues(nuevas);
      Logger.log('✅ Guía: ' + nuevas.length + ' filas nuevas');
    } else {
      Logger.log('· Guía: las filas ya estaban');
    }

    // 7. Cómo queda el mes que tiene el Resumen.
    const r2 = (x) => Math.round(x * 100) / 100;
    Logger.log('✅ ' + resumen.getRange('B1').getValue() + ': restante ' + r2(vb6) + ' (= ' + r2(b4) + ' − ' + r2(b5) + ' − ahorro ' +
               r2(vE8) + ') · restante real ' + r2(vE7) + ' · total ahorrado ' + libro.getSheetByName('Objetivos').getRange('I1').getValue());
  });
}

// Fase 17: el «1» de los mensuales en Cálculo!O (`IF($N2<>"", 1, 0)`) y el mismo trozo ya cambiado (`IF($N2<>"", $R2, 0)`).
const MIG_O_ANTES_ = /IF\(\s*\$N(\d+)\s*<>\s*""\s*([,;])\s*1\s*[,;]\s*0\s*\)/;
const MIG_O_DESPUES_ = /IF\(\s*\$N(\d+)\s*<>\s*""\s*[,;]\s*\$R\1\s*[,;]\s*0\s*\)/;

/**
 * Fase 17: recurrentes de varias veces al mes. Recurrentes!N «Veces_mes» (un valor, entero 1–10 o vacío = 1), Cálculo!R
 * «Veces» (las veces de la regla; 1 en anuales, semanales y presupuestos, aunque N tenga algo) y, en los mensuales,
 * Cálculo!O = R cuando hay cargo (los semanales no cambian). Como nadie tiene todavía más de 1 vez, los totales no deben
 * moverse: se comprueba la suma de Cálculo!P y el Resumen (B5, B7) antes y después; si algo no cuadra, se deshace todo.
 */
function aplicarFase17() {
  const libro = libro_();   // v1
  conBloqueo_(() => {       // v1
    const rec = libro.getSheetByName('Recurrentes');
    const calc = libro.getSheetByName('Cálculo');
    const resumen = libro.getSheetByName('Resumen');
    const guia = libro.getSheetByName('Guía');
    const ultima = calc.getLastRow();
    const rangoO = calc.getRange(2, 15, ultima - 1, 1);
    const formulasO = rangoO.getFormulas().map((f) => f[0]);
    const sep = separadorDeHoja_(calc.getRange(2, 1, ultima - 1, 17).getFormulas());
    const local = (formula) => formula.replace(/,/g, sep);   // estas fórmulas no llevan comas dentro de textos

    // 1. Comprobaciones: nada se escribe si algo no cuadra.
    const n1 = rec.getRange(1, VEC_COL_).getValue();
    const yaN = n1 === 'Veces_mes';
    if (!yaN && n1 !== '') return Logger.log('❌ Recurrentes!N1 no está vacía («' + n1 + '»). No se ha cambiado nada.');
    const r1 = calc.getRange(1, 18).getValue();
    const yaR = r1 === 'Veces';
    if (!yaR && r1 !== '') return Logger.log('❌ Cálculo!R1 no está vacía («' + r1 + '»). No se ha cambiado nada.');
    const conFormula = formulasO.filter((f) => f);
    const porCambiar = conFormula.filter((f) => MIG_O_ANTES_.test(f)).length;
    const cambiadas = conFormula.filter((f) => MIG_O_DESPUES_.test(f)).length;
    if (porCambiar + cambiadas !== conFormula.length || !conFormula.length) {
      return Logger.log('❌ Cálculo!O no tiene la fórmula esperada en todas sus filas (' + porCambiar + ' por cambiar + ' + cambiadas +
                        ' ya cambiadas de ' + conFormula.length + '). No se ha cambiado nada.\nO2: ' + formulasO[0]);
    }
    SpreadsheetApp.flush();
    const sumaP = () => calc.getRange(2, 16, ultima - 1, 1).getValues().reduce((t, f) => t + (Number(f[0]) || 0), 0);
    const antes = { p: sumaP(), b5: resumen.getRange('B5').getValue(), b7: resumen.getRange('B7').getValue() };

    const reglaN = rec.getRange(2, VEC_COL_, rec.getMaxRows() - 1, 1);
    const deshacer = (motivo) => {
      rangoO.setFormulas(formulasO.map((f) => [f]));
      if (!yaR) calc.getRange(1, 18, ultima, 1).clearContent();
      if (!yaN) { rec.getRange(1, VEC_COL_).clearContent(); reglaN.setDataValidation(null); }
      Logger.log('❌ ' + motivo + ' Se ha deshecho: no se ha cambiado nada (separador «' + sep + '»).');
    };

    // 2. Recurrentes!N «Veces_mes»: un valor (nada de fórmulas: la v1 escribe tras getLastRow()).
    if (!yaN) {
      rec.getRange(1, VEC_COL_).setValue('Veces_mes').setFontWeight('bold');
      reglaN.setDataValidation(SpreadsheetApp.newDataValidation()
        .requireFormulaSatisfied(local('=AND(INT(N2)=N2, N2>=1, N2<=10)'))
        .setHelpText('Solo mensuales: veces al mes (entero del 1 al 10). Vacío = 1.').setAllowInvalid(false).build());
      Logger.log('✅ Recurrentes: N «Veces_mes» (entero 1–10 o vacío)');
    } else {
      Logger.log('· Recurrentes: N ya estaba');
    }

    // 3. Cálculo!R «Veces» y O de los mensuales = R. Solo se cambia ese trozo de O; el resto de la fórmula, tal cual.
    if (!yaR) {
      calc.getRange(1, 18).setValue('Veces');
      const filas = [];
      for (let r = 2; r <= ultima; r++) {
        filas.push([local('=IF(OR($A' + r + '="",$E' + r + '<>"mensual",$D' + r + '="presupuesto"),1,' +
                          'IF(INDEX(Recurrentes!$N:$N,ROW())="",1,INDEX(Recurrentes!$N:$N,ROW())))')]);
      }
      calc.getRange(2, 18, filas.length, 1).setFormulas(filas);
      Logger.log('✅ Cálculo: R «Veces» en las filas 2–' + ultima);
    } else {
      Logger.log('· Cálculo: R ya estaba');
    }
    if (porCambiar) {
      rangoO.setFormulas(formulasO.map((f) => [f.replace(MIG_O_ANTES_, (m, n, s1) => 'IF($N' + n + '<>""' + s1 + '$R' + n + s1 + '0)')]));
      Logger.log('✅ Cálculo: O de los mensuales usa R (' + porCambiar + ' filas)');
    } else {
      Logger.log('· Cálculo: O ya usaba R');
    }

    // 4. Comprobación: R y O con números y los totales iguales que antes (nadie tiene aún más de 1 vez).
    SpreadsheetApp.flush();
    const r = calc.getRange(2, 18, ultima - 1, 1).getValues().map((f) => f[0]);
    const o = rangoO.getValues().map((f) => f[0]);
    const despues = { p: sumaP(), b5: resumen.getRange('B5').getValue(), b7: resumen.getRange('B7').getValue() };
    const igual = (x, y) => Math.round(Number(x) * 100) === Math.round(Number(y) * 100);
    if (!r.every((v) => typeof v === 'number') || !o.every((v) => typeof v === 'number') ||
        !igual(despues.p, antes.p) || !igual(despues.b5, antes.b5) || despues.b7 !== 0) {
      return deshacer('Cálculo o el Resumen no dan lo esperado (R «' + calc.getRange(2, 18).getDisplayValue() + '», O «' +
                      calc.getRange(2, 15).getDisplayValue() + '», suma de P ' + antes.p + ' → ' + despues.p + ', B5 ' + antes.b5 +
                      ' → ' + despues.b5 + ', B7 ' + despues.b7 + ').');
    }

    // 5. Guía.
    const filasGuia = guia.getRange(1, 1, guia.getLastRow(), 2).getValues();
    if (!filasGuia.some((f) => f[1] === 'Veces_mes')) {
      const nuevas = [
        ['Recurrentes', 'Veces_mes', 'Solo mensuales que no son presupuesto: cuántas veces se cobra al mes (el importe es el de cada vez: 12 € y 2 veces = 24 €/mes). Vacío = 1. En «Mes», cada vez tiene su casilla de pagado. Se cambia en «Mis registros».', 'Entero 1–10 o vacío', '2'],
        ['Cálculo', 'R Veces', 'Las veces al mes de la regla (1 en anuales, semanales y presupuestos). Veces_en_mes (O) la usa en los mensuales.', 'Solo fórmulas: no editar', '']
      ];
      guia.getRange(guia.getLastRow() + 1, 1, nuevas.length, 5).setValues(nuevas);
      Logger.log('✅ Guía: 2 filas nuevas');
    } else {
      Logger.log('· Guía: las filas ya estaban');
    }
    Logger.log('✅ ' + resumen.getRange('B1').getValue() + ': total previsto ' + despues.b5 + ' (antes ' + antes.b5 + ') · suma de Cálculo!P ' +
               Math.round(despues.p * 100) / 100 + ' (antes ' + Math.round(antes.p * 100) / 100 + ') · B7 = ' + despues.b7);
  });
}


// Fase 23: Cálculo!R de la fase 17 y la nueva, con la excepción del mes de Resumen!B1 (pestaña Excepciones). Se comparan
// sin espacios y con «;» → «,» (la hoja puede guardarlas con «;», como en la configuración de España).
function migRFase17_(r) {
  return '=IF(OR($A' + r + '="",$E' + r + '<>"mensual",$D' + r + '="presupuesto"),1,' +
         'IF(INDEX(Recurrentes!$N:$N,ROW())="",1,INDEX(Recurrentes!$N:$N,ROW())))';
}
function migRFase23_(r) {
  const filtro = 'Excepciones!$C:$C,Resumen!$B$1,Excepciones!$D:$D,$A' + r;
  return '=IF(OR($A' + r + '="",$E' + r + '<>"mensual",$D' + r + '="presupuesto"),1,' +
         'IF(COUNTIFS(' + filtro + ')>0,SUMIFS(Excepciones!$E:$E,' + filtro + '),' +
         'IF(INDEX(Recurrentes!$N:$N,ROW())="",1,INDEX(Recurrentes!$N:$N,ROW()))))';
}
const MIG_EXC_COLUMNAS_ = ['ID', 'Creado', 'Mes', 'Regla', 'Veces'];

/**
 * Fase 23: las veces de un recurrente solo en un mes. Pestaña «Excepciones» (ID X001 · Creado · Mes · Regla · Veces; sin
 * fórmulas: se escribe tras getLastRow()) y Cálculo!R: si hay una excepción para ese ID en el mes de Resumen!B1, sus
 * veces; si no, las de la fase 17. O, P, el Resumen y «Mes» salen solos. Como nadie tiene excepciones todavía, los totales
 * no deben moverse: se comprueban la suma de Cálculo!P, B5 y B7 antes y después; si algo no cuadra, se deshace todo.
 * Mismas garantías que las anteriores: separador de la hoja, comprobar antes y la segunda vez no cambia nada.
 */
function aplicarFase23() {
  const libro = libro_();   // v1
  conBloqueo_(() => {       // v1
    const calc = libro.getSheetByName('Cálculo');
    const resumen = libro.getSheetByName('Resumen');
    const guia = libro.getSheetByName('Guía');
    const ultima = calc.getLastRow();
    const rangoR = calc.getRange(2, 18, ultima - 1, 1);
    const formulasR = rangoR.getFormulas().map((f) => f[0]);
    const sep = separadorDeHoja_(calc.getRange(2, 1, ultima - 1, 18).getFormulas());
    const local = (formula) => formula.replace(/,/g, sep);   // estas fórmulas no llevan comas dentro de textos
    const normal = (formula) => formula.replace(/\s+/g, '').replace(/;/g, ',');

    // 1. Comprobaciones: nada se escribe si algo no cuadra.
    if (calc.getRange(1, 18).getValue() !== 'Veces') return Logger.log('❌ Falta la fase 17 (Cálculo!R1 no es «Veces»). No se ha cambiado nada.');
    let exc = libro.getSheetByName('Excepciones');
    const yaHoja = !!exc;
    if (yaHoja && MIG_EXC_COLUMNAS_.some((c, i) => exc.getRange(1, i + 1).getValue() !== c)) {
      return Logger.log('❌ Ya hay una pestaña «Excepciones» con otra cabecera. No se ha cambiado nada.');
    }
    const filas = formulasR.map((f, i) => ({ fila: i + 2, f: normal(f) })).filter((x) => x.f);
    const porCambiar = filas.filter((x) => x.f === migRFase17_(x.fila)).length;
    const cambiadas = filas.filter((x) => x.f === migRFase23_(x.fila) || x.f === migRFase24_(x.fila)).length;   // la 24 ya la cambió después
    if (!filas.length || porCambiar + cambiadas !== filas.length) {
      return Logger.log('❌ Cálculo!R no tiene la fórmula de la fase 17 en todas sus filas (' + porCambiar + ' por cambiar + ' + cambiadas +
                        ' ya cambiadas de ' + filas.length + '). No se ha cambiado nada.\nR2: ' + formulasR[0]);
    }
    SpreadsheetApp.flush();
    const sumaP = () => calc.getRange(2, 16, ultima - 1, 1).getValues().reduce((t, f) => t + (Number(f[0]) || 0), 0);
    const antes = { p: sumaP(), b5: resumen.getRange('B5').getValue() };

    // 2. Pestaña «Excepciones»: cabecera, formatos y validaciones (Mes de la lista de Meses, Veces entero 0–10).
    if (!yaHoja) {
      exc = libro.insertSheet('Excepciones');
      exc.getRange(1, 1, 1, MIG_EXC_COLUMNAS_.length).setValues([MIG_EXC_COLUMNAS_]).setFontWeight('bold');
      exc.setFrozenRows(1);
      exc.getRange('B2:B').setNumberFormat('dd/mm/yyyy hh:mm');
      exc.getRange('C2:C').setDataValidation(SpreadsheetApp.newDataValidation()
        .requireValueInRange(libro.getSheetByName('Meses').getRange('B2:B'), true).setAllowInvalid(false).build());
      exc.getRange('E2:E').setDataValidation(SpreadsheetApp.newDataValidation()
        .requireFormulaSatisfied(local('=AND(INT(E2)=E2, E2>=0, E2<=10)'))
        .setHelpText('Veces ese mes: entero del 0 al 10 (0 = ese mes no se cobra).').setAllowInvalid(false).build());
      Logger.log('✅ Excepciones: pestaña nueva (ID · Creado · Mes · Regla · Veces)');
    } else {
      Logger.log('· Excepciones: ya estaba');
    }
    const deshacer = (motivo) => {
      rangoR.setFormulas(formulasR.map((f) => [f]));
      if (!yaHoja) libro.deleteSheet(exc);
      Logger.log('❌ ' + motivo + ' Se ha deshecho: no se ha cambiado nada (separador «' + sep + '»).');
    };

    // 3. Cálculo!R con la excepción del mes. Solo las filas que aún tienen la fórmula de la fase 17.
    if (porCambiar) {
      rangoR.setFormulas(formulasR.map((f, i) => [f && normal(f) === migRFase17_(i + 2) ? local(migRFase23_(i + 2)) : f]));
      Logger.log('✅ Cálculo: R con la excepción del mes (' + porCambiar + ' filas)');
    } else {
      Logger.log('· Cálculo: R ya usaba las excepciones');
    }

    // 4. Comprobación: R con números y los totales iguales que antes (nadie tiene excepciones todavía).
    SpreadsheetApp.flush();
    const r = rangoR.getValues().map((f) => f[0]);
    const despues = { p: sumaP(), b5: resumen.getRange('B5').getValue(), b7: resumen.getRange('B7').getValue() };
    const igual = (x, y) => Math.round(Number(x) * 100) === Math.round(Number(y) * 100);
    const vacia = exc.getLastRow() < 2;
    if (!r.every((v) => typeof v === 'number') ||
        (vacia && (!igual(despues.p, antes.p) || !igual(despues.b5, antes.b5))) || despues.b7 !== 0) {
      return deshacer('Cálculo o el Resumen no dan lo esperado (R2 «' + calc.getRange(2, 18).getDisplayValue() + '», suma de P ' + antes.p +
                      ' → ' + despues.p + ', B5 ' + antes.b5 + ' → ' + despues.b5 + ', B7 ' + despues.b7 + ').');
    }

    // 5. Guía.
    const filasGuia = guia.getRange(1, 1, guia.getLastRow(), 2).getValues();
    if (!filasGuia.some((f) => f[0] === 'Excepciones')) {
      const nuevas = [
        ['Excepciones', 'Mes · Regla · Veces', 'Las veces de un gasto mensual solo en un mes (el barbero, 1 vez en noviembre aunque normalmente son 2; 0 = ese mes no se cobra). Se ponen desde «Mes» (lápiz → «Solo este mes»). Una fila por mes y regla.', 'Se escribe desde la app: no editar a mano', 'X001 · Noviembre 2026 (nómina de octubre) · R011 · 1'],
        ['Cálculo', 'R Veces (fase 23)', 'Si el mes de Resumen!B1 tiene una excepción para la regla, sus veces; si no, las de Veces_mes.', 'Solo fórmulas: no editar', '']
      ];
      guia.getRange(guia.getLastRow() + 1, 1, nuevas.length, 5).setValues(nuevas);
      Logger.log('✅ Guía: 2 filas nuevas');
    } else {
      Logger.log('· Guía: las filas ya estaban');
    }
    Logger.log('✅ ' + resumen.getRange('B1').getValue() + ': total previsto ' + despues.b5 + ' (antes ' + antes.b5 + ') · suma de Cálculo!P ' +
               Math.round(despues.p * 100) / 100 + ' (antes ' + Math.round(antes.p * 100) / 100 + ') · B7 = ' + despues.b7);
  });
}

/** Fase 23 en la hoja de Pau, en la plantilla y en la de cada persona (Usuarios.gs). Primero, aplicarFase23() en la de Pau. */
function aplicarFase23EnTodas() {
  enTodasLasHojas_(aplicarFase23);
}

// Fase 24: Cálculo!R (solo las filas de Excepciones con Veces), S Importe_mes y P = S × O. Se comparan como las de la 23.
function migRFase24_(r) {
  const filtro = 'Excepciones!$C:$C,Resumen!$B$1,Excepciones!$D:$D,$A' + r;
  return '=IF(OR($A' + r + '="",$E' + r + '<>"mensual",$D' + r + '="presupuesto"),1,' +
         'IF(COUNTIFS(' + filtro + ',Excepciones!$E:$E,"<>")>0,SUMIFS(Excepciones!$E:$E,' + filtro + '),' +
         'IF(INDEX(Recurrentes!$N:$N,ROW())="",1,INDEX(Recurrentes!$N:$N,ROW()))))';
}
function migSFase24_(r) {
  const filtro = 'Excepciones!$C:$C,Resumen!$B$1,Excepciones!$D:$D,$A' + r;
  return '=IF($A' + r + '="",0,IF(AND($E' + r + '="mensual",$D' + r + '<>"presupuesto",COUNTIFS(' + filtro + ',Excepciones!$F:$F,"<>")>0),' +
         'SUMIFS(Excepciones!$F:$F,' + filtro + '),$F' + r + '))';
}
function migPAntes24_(r) { return '=$F' + r + '*$O' + r; }
function migPFase24_(r) { return '=$S' + r + '*$O' + r; }

/**
 * Fase 24: el importe de un recurrente solo en un mes. Excepciones!F «Importe» (vacía = el habitual; > 0); Cálculo!S
 * «Importe_mes» = el importe de la excepción del mes de Resumen!B1 si la hay (solo mensuales que no son presupuesto), si no
 * Cálculo!F; Cálculo!P = S × O (antes F × O); y Cálculo!R cuenta solo las filas con Veces (una fila solo de importe no es
 * «0 veces»). La v1 amplía Cálculo copiando la última fila hasta getLastColumn(): copia también S. Nadie tiene aún
 * excepciones de importe, así que la suma de P, B5 y B7 = 0 no deben moverse. Mismas garantías que las anteriores.
 */
function aplicarFase24() {
  const libro = libro_();   // v1
  conBloqueo_(() => {       // v1
    const calc = libro.getSheetByName('Cálculo');
    const resumen = libro.getSheetByName('Resumen');
    const guia = libro.getSheetByName('Guía');
    const exc = libro.getSheetByName('Excepciones');
    if (!exc || calc.getRange(1, 18).getValue() !== 'Veces') return Logger.log('❌ Falta la fase 23 (pestaña Excepciones). No se ha cambiado nada.');
    if (exc.getRange(1, 5).getValue() !== 'Veces') return Logger.log('❌ Excepciones no tiene la cabecera de la fase 23. No se ha cambiado nada.');
    const ultima = calc.getLastRow();
    const n = ultima - 1;
    const rangoP = calc.getRange(2, 16, n, 1);
    const rangoR = calc.getRange(2, 18, n, 1);
    const rangoS = calc.getRange(2, 19, n, 1);
    const fP = rangoP.getFormulas().map((f) => f[0]);
    const fR = rangoR.getFormulas().map((f) => f[0]);
    const fS = rangoS.getFormulas().map((f) => f[0]);
    const vS = rangoS.getValues().map((f) => f[0]);
    const sep = separadorDeHoja_(calc.getRange(2, 1, n, 18).getFormulas());
    const local = (formula) => formula.replace(/,/g, sep);   // estas fórmulas no llevan comas dentro de textos
    const normal = (formula) => formula.replace(/\s+/g, '').replace(/;/g, ',');

    // 1. Comprobaciones: nada se escribe si algo no cuadra.
    const s1 = calc.getRange(1, 19).getValue();
    const f1 = exc.getRange(1, 6).getValue();
    if ((s1 !== '' && s1 !== 'Importe_mes') || (f1 !== '' && f1 !== 'Importe')) {
      return Logger.log('❌ Cálculo!S1 o Excepciones!F1 ya tienen otra cosa («' + s1 + '», «' + f1 + '»). No se ha cambiado nada.');
    }
    const cuenta = (lista, antes, despues) => {
      const filas = lista.map((f, i) => ({ fila: i + 2, f: normal(f) })).filter((x) => x.f);
      return { total: filas.length, por: filas.filter((x) => x.f === antes(x.fila)).length, ya: filas.filter((x) => x.f === despues(x.fila)).length };
    };
    const cR = cuenta(fR, migRFase23_, migRFase24_);
    const cP = cuenta(fP, migPAntes24_, migPFase24_);
    if (!cR.total || cR.por + cR.ya !== cR.total || cP.total !== cR.total || cP.por + cP.ya !== cP.total) {
      return Logger.log('❌ Cálculo!R o P no tienen las fórmulas esperadas en todas sus filas (R: ' + cR.por + ' por cambiar + ' + cR.ya +
                        ' ya cambiadas de ' + cR.total + '; P: ' + cP.por + ' + ' + cP.ya + ' de ' + cP.total + '). No se ha cambiado nada.\nR2: ' +
                        fR[0] + '\nP2: ' + fP[0]);
    }
    const sOcupada = fS.some((f, i) => (f && normal(f) !== migSFase24_(i + 2)) || (!f && vS[i] !== ''));
    if (sOcupada) return Logger.log('❌ Cálculo!S tiene datos que no son de la fase 24. No se ha cambiado nada.');
    const yaTodo = cR.por === 0 && cP.por === 0 && s1 === 'Importe_mes' && f1 === 'Importe' && fS.every((f, i) => normal(f) === migSFase24_(i + 2));
    if (yaTodo) Logger.log('· Cálculo y Excepciones ya estaban: solo se comprueba');
    SpreadsheetApp.flush();
    const sumaP = () => rangoP.getValues().reduce((t, f) => t + (Number(f[0]) || 0), 0);
    const antes = { p: sumaP(), b5: resumen.getRange('B5').getValue() };

    const deshacer = (motivo) => {
      rangoP.setFormulas(fP.map((f) => [f]));
      rangoR.setFormulas(fR.map((f) => [f]));
      rangoS.setFormulas(fS.map((f) => [f]));
      if (s1 === '') calc.getRange(1, 19).clearContent();
      if (f1 === '') { exc.getRange(1, 6).clearContent(); exc.getRange('F2:F').clearDataValidations(); }
      Logger.log('❌ ' + motivo + ' Se ha deshecho: no se ha cambiado nada (separador «' + sep + '»).');
    };

    // 2. Excepciones!F «Importe»: cabecera, formato y validación (> 0; vacía = el habitual).
    if (f1 === '') {
      exc.getRange(1, 6).setValue('Importe').setFontWeight('bold');
      exc.getRange('F2:F').setNumberFormat('#,##0.00 "€"').setDataValidation(SpreadsheetApp.newDataValidation()
        .requireFormulaSatisfied('=F2>0').setHelpText('Importe de cada vez ese mes (> 0). Vacío = el habitual.').setAllowInvalid(false).build());
      Logger.log('✅ Excepciones: columna F «Importe»');
    }

    // 3. Cálculo: S nueva, P = S × O y R con «Veces no vacía». Solo las filas que aún tienen la fórmula de antes.
    if (s1 === '') calc.getRange(1, 19).setValue('Importe_mes').setFontWeight('bold');
    rangoS.setFormulas(fR.map((f, i) => [local(migSFase24_(i + 2))]));
    if (cP.por) rangoP.setFormulas(fP.map((f, i) => [normal(f) === migPAntes24_(i + 2) ? local(migPFase24_(i + 2)) : f]));
    if (cR.por) rangoR.setFormulas(fR.map((f, i) => [normal(f) === migRFase23_(i + 2) ? local(migRFase24_(i + 2)) : f]));
    if (!yaTodo) Logger.log('✅ Cálculo: S «Importe_mes», P = S × O (' + cP.por + ' filas) y R solo con las filas con Veces (' + cR.por + ' filas)');

    // 4. Comprobación: R y S con números y los totales iguales que antes (nadie tiene excepciones de importe todavía).
    SpreadsheetApp.flush();
    const r = rangoR.getValues().map((f) => f[0]);
    const sv = rangoS.getValues().map((f) => f[0]);
    const despues = { p: sumaP(), b5: resumen.getRange('B5').getValue(), b7: resumen.getRange('B7').getValue() };
    const igual = (x, y) => Math.round(Number(x) * 100) === Math.round(Number(y) * 100);
    const sinImportes = !leerExcepciones_(libro).some((x) => x.importe != null);   // Excepciones.gs
    if (!r.every((v) => typeof v === 'number') || !sv.every((v) => typeof v === 'number') ||
        (sinImportes && (!igual(despues.p, antes.p) || !igual(despues.b5, antes.b5))) || despues.b7 !== 0) {
      return deshacer('Cálculo o el Resumen no dan lo esperado (S2 «' + calc.getRange(2, 19).getDisplayValue() + '», suma de P ' + antes.p +
                      ' → ' + despues.p + ', B5 ' + antes.b5 + ' → ' + despues.b5 + ', B7 ' + despues.b7 + ').');
    }

    // 5. Guía.
    const filasGuia = guia.getRange(1, 1, guia.getLastRow(), 2).getValues();
    const nuevas = [
      ['Excepciones', 'Importe (fase 24)', 'El importe de cada vez de un gasto mensual solo en ese mes (la tarjeta, 65 € en enero aunque normalmente son 40 €). Vacío = el habitual. Una fila puede cambiar las veces, el importe o las dos cosas.', 'Se escribe desde la app: no editar a mano', '65'],
      ['Cálculo', 'S Importe_mes (fase 24)', 'El importe de una vez en el mes de Resumen!B1: el de la excepción si la hay; si no, el de la regla (F). P = S × O.', 'Solo fórmulas: no editar', '']
    ].filter((x) => !filasGuia.some((f) => f[0] === x[0] && f[1] === x[1]));
    if (nuevas.length) guia.getRange(guia.getLastRow() + 1, 1, nuevas.length, 5).setValues(nuevas);
    Logger.log(nuevas.length ? '✅ Guía: ' + nuevas.length + ' filas nuevas' : '· Guía: las filas ya estaban');
    Logger.log('✅ ' + resumen.getRange('B1').getValue() + ': total previsto ' + despues.b5 + ' (antes ' + antes.b5 + ') · suma de Cálculo!P ' +
               Math.round(despues.p * 100) / 100 + ' (antes ' + Math.round(antes.p * 100) / 100 + ') · B7 = ' + despues.b7);
  });
}

/** Fase 24 en la hoja de Pau, en la plantilla y en la de cada persona (Usuarios.gs). Primero, aplicarFase24() en la de Pau. */
function aplicarFase24EnTodas() {
  enTodasLasHojas_(aplicarFase24);
}

// Fase 33: Cálculo!S, para cualquier regla (la 24 la dejaba en los mensuales que no son presupuesto).
function migSFase33_(r) {
  const filtro = 'Excepciones!$C:$C,Resumen!$B$1,Excepciones!$D:$D,$A' + r;
  return '=IF($A' + r + '="",0,IF(COUNTIFS(' + filtro + ',Excepciones!$F:$F,"<>")>0,SUMIFS(Excepciones!$F:$F,' + filtro + '),$F' + r + '))';
}

/**
 * Fase 33: el importe de un solo mes, en cualquier recurrente (también los presupuestos) y, si se cobra varias veces, uno por vez.
 * Cálculo!S deja de mirar el tipo y la frecuencia, y Excepciones!G «Importes» guarda el de cada vez («13 + 12»; Importe lleva la
 * media, así que P = S × O no cambia). Nadie tiene aún excepciones de esas: la suma de P, B5 y B7 = 0 no deben moverse. Mismas
 * garantías que las anteriores; la segunda vez no cambia nada.
 */
function aplicarFase33() {
  const libro = libro_();   // v1
  conBloqueo_(() => {       // v1
    const calc = libro.getSheetByName('Cálculo');
    const resumen = libro.getSheetByName('Resumen');
    const guia = libro.getSheetByName('Guía');
    const exc = libro.getSheetByName('Excepciones');
    if (!exc || exc.getRange(1, 6).getValue() !== 'Importe' || calc.getRange(1, 19).getValue() !== 'Importe_mes') {
      return Logger.log('❌ Falta la fase 24 (Excepciones!F «Importe» y Cálculo!S). No se ha cambiado nada.');
    }
    const g1 = exc.getRange(1, 7).getValue();
    if (g1 !== '' && g1 !== 'Importes') return Logger.log('❌ Excepciones!G1 ya tiene otra cosa («' + g1 + '»). No se ha cambiado nada.');
    const n = calc.getLastRow() - 1;
    const rangoS = calc.getRange(2, 19, n, 1);
    const rangoP = calc.getRange(2, 16, n, 1);
    const fS = rangoS.getFormulas().map((f) => f[0]);
    const sep = separadorDeHoja_(calc.getRange(2, 1, n, 19).getFormulas());
    const local = (formula) => formula.replace(/,/g, sep);   // esta fórmula no lleva comas dentro de textos
    const normal = (formula) => formula.replace(/\s+/g, '').replace(/;/g, ',');
    const por = fS.filter((f, i) => normal(f) === migSFase24_(i + 2)).length;
    const ya = fS.filter((f, i) => normal(f) === migSFase33_(i + 2)).length;
    if (por + ya !== n) return Logger.log('❌ Cálculo!S no tiene la fórmula esperada en todas sus filas (' + por + ' por cambiar + ' + ya + ' ya cambiadas de ' + n + '). No se ha cambiado nada.\nS2: ' + fS[0]);
    SpreadsheetApp.flush();
    const sumaP = () => rangoP.getValues().reduce((t, f) => t + (Number(f[0]) || 0), 0);
    const antes = { p: sumaP(), b5: resumen.getRange('B5').getValue() };

    if (g1 === '') {
      exc.getRange(1, 7).setValue('Importes').setFontWeight('bold');
      exc.getRange('G2:G').setNumberFormat('@');   // texto
    }
    Logger.log(g1 === '' ? '✅ Excepciones: columna G «Importes»' : '· Excepciones: la columna G ya estaba');
    if (por) rangoS.setFormulas(fS.map((f, i) => [local(migSFase33_(i + 2))]));
    Logger.log(por ? '✅ Cálculo: S vale para cualquier recurrente (' + por + ' filas)' : '· Cálculo: S ya valía para cualquier recurrente');

    SpreadsheetApp.flush();
    const despues = { p: sumaP(), b5: resumen.getRange('B5').getValue(), b7: resumen.getRange('B7').getValue() };
    const igual = (x, y) => Math.round(Number(x) * 100) === Math.round(Number(y) * 100);
    if (!rangoS.getValues().every((f) => typeof f[0] === 'number') || !igual(despues.p, antes.p) || !igual(despues.b5, antes.b5) || despues.b7 !== 0) {
      rangoS.setFormulas(fS.map((f) => [f]));
      if (g1 === '') exc.getRange(1, 7).clearContent();
      return Logger.log('❌ Cálculo o el Resumen no dan lo esperado (S2 «' + calc.getRange(2, 19).getDisplayValue() + '», suma de P ' + antes.p + ' → ' + despues.p +
                        ', B5 ' + antes.b5 + ' → ' + despues.b5 + ', B7 ' + despues.b7 + '). Se ha deshecho: no se ha cambiado nada (separador «' + sep + '»).');
    }

    const filasGuia = guia.getRange(1, 1, guia.getLastRow(), 2).getValues();
    const nuevas = [
      ['Excepciones', 'Importes (fase 33)', 'Solo si ese mes cada vez cuesta distinto: el importe de cada una. Entonces Importe es la media, que por las veces da la suma.', 'Se escribe desde la app: no editar a mano', '13 + 12'],
      ['Cálculo', 'S Importe_mes (fase 33)', 'Desde la fase 33 vale para cualquier recurrente, también los presupuestos.', 'Solo fórmulas: no editar', '']
    ].filter((x) => !filasGuia.some((f) => f[0] === x[0] && f[1] === x[1]));
    if (nuevas.length) guia.getRange(guia.getLastRow() + 1, 1, nuevas.length, 5).setValues(nuevas);
    Logger.log(nuevas.length ? '✅ Guía: ' + nuevas.length + ' filas nuevas' : '· Guía: las filas ya estaban');
    Logger.log('✅ ' + resumen.getRange('B1').getValue() + ': el total previsto y la suma de Cálculo!P, iguales que antes · B7 = ' + despues.b7);
  });
}

/** Fase 33 en la hoja de Pau, en la plantilla y en la de cada persona (Usuarios.gs). Primero, aplicarFase33() en la de Pau. */
function aplicarFase33EnTodas() {
  enTodasLasHojas_(aplicarFase33);
}

/**
 * Fase 19: movimientos de ahorro programados (hasta un año vista). En Objetivos, el total y el desglose (I1:I4) pasan a
 * sumar solo lo ya ocurrido (fecha ≤ TODAY(), con la zona de la hoja); con ellos, el progreso, lo que falta y la cuota
 * (I8:I10). H11:I13: lo programado (fecha posterior a hoy), el total con lo programado y el progreso con él. Al llegar su
 * día, un movimiento pasa solo de programado a ahorrado. Mismas garantías que las anteriores: separador de la hoja,
 * comprobar antes y después y deshacer si algo no cuadra; la segunda vez no cambia nada.
 */
function aplicarFase19() {
  const libro = libro_();   // v1
  conBloqueo_(() => {       // v1
    const obj = libro.getSheetByName('Objetivos');
    const ahorros = libro.getSheetByName('Ahorros');
    const guia = libro.getSheetByName('Guía');
    if (!obj || !ahorros) return Logger.log('❌ Faltan las pestañas Ahorros u Objetivos (¿falta aplicarFase16?). No se ha cambiado nada.');
    const sep = separadorDeHoja_(libro.getSheetByName('Resumen').getDataRange().getFormulas());
    const local = (formula) => formula.replace(/,/g, sep);   // estas fórmulas no llevan comas dentro de textos
    const norma = (f) => String(f).replace(/\s/g, '').replace(/;/g, ',').toUpperCase();
    // fecha: '' (todas las filas, fase 16), '<=' (lo ya ocurrido) o '>' (lo programado).
    const suma = (tipo, quien, fecha) => 'SUMIFS(Ahorros!$F:$F, Ahorros!$C:$C, "' + tipo + '"' +
      (quien ? ', Ahorros!$D:$D, "' + quien + '"' : '') + (fecha ? ', Ahorros!$B:$B, "' + fecha + '"&TODAY()' : '') + ')';
    const totales = (fecha) => [
      '=' + suma('inicial', '', fecha) + '+' + suma('aportación', '', fecha) + '-' + suma('retirada', '', fecha),
      '=' + suma('inicial', '', fecha),
      '=' + suma('aportación', 'yo', fecha) + '-' + suma('retirada', 'yo', fecha),
      '=' + suma('aportación', 'pareja', fecha) + '-' + suma('retirada', 'pareja', fecha)
    ];
    const de16 = totales('');
    const de19 = totales('<=');
    const nuevas = [
      ['Programado', '=' + suma('inicial', '', '>') + '+' + suma('aportación', '', '>') + '-' + suma('retirada', '', '>')],
      ['Con lo programado', '=I1+I11'],
      ['Progreso con lo programado', '=IF(I6>0, MAX(0, I12)/I6, "")']
    ];

    // 1. Comprobaciones: nada se escribe si algo no cuadra.
    const i1i4 = obj.getRange('I1:I4');
    const antes = i1i4.getFormulas().map((f) => f[0]);
    const yaTotales = antes.every((f, i) => norma(f) === norma(de19[i]));
    if (!yaTotales && !antes.every((f, i) => norma(f) === norma(de16[i]))) {
      return Logger.log('❌ Objetivos I1:I4 no son las fórmulas de la fase 16 (¿se han tocado a mano?). No se ha cambiado nada.\n' + antes.join('\n'));
    }
    const zona = obj.getRange('H11:I13');
    const yaZona = zona.getValues().map((f) => f[0]).join('|') === nuevas.map((f) => f[0]).join('|');
    const ocupada = zona.getValues().some((f) => f.some((v) => v !== '')) || zona.getFormulas().some((f) => f.some((v) => v !== ''));
    if (!yaZona && ocupada) return Logger.log('❌ Objetivos H11:I13 no está vacía. No se ha cambiado nada.');
    if (yaTotales && yaZona) Logger.log('· Objetivos ya estaba: solo se comprueba');

    const deshacer = (motivo) => {
      if (!yaTotales) i1i4.setFormulas(antes.map((f) => [f]));
      if (!yaZona) zona.clearContent();
      Logger.log('❌ ' + motivo + ' Se ha deshecho: no se ha cambiado nada (separador «' + sep + '»).');
    };

    // 2. Objetivos: I1:I4 con el filtro de fecha y H11:I13 nuevas.
    if (!yaTotales) {
      i1i4.setFormulas(de19.map((f) => [local(f)]));
      Logger.log('✅ Objetivos I1:I4: el total y el desglose cuentan solo lo ya ocurrido (fecha ≤ hoy)');
    }
    if (!yaZona) {
      obj.getRange('H11:H13').setValues(nuevas.map((f) => [f[0]])).setFontWeight('bold');
      obj.getRange('I11:I13').setFormulas(nuevas.map((f) => [local(f[1])]));
      obj.getRange('I11:I12').setNumberFormat('#,##0.00 "€"');
      obj.getRange('I13').setNumberFormat('0.0%');
      Logger.log('✅ Objetivos H11:I13: programado, con lo programado y progreso con lo programado');
    }

    // 3. Comprobación con la hoja recalculada: números, y lo ya ocurrido + lo programado = todas las filas.
    SpreadsheetApp.flush();
    const v = obj.getRange('I1:I13').getValues().map((f) => f[0]);
    const mostrar = () => obj.getRange('I1:I13').getDisplayValues().map((f) => f[0]).join(' · ');
    if (![0, 1, 2, 3, 10, 11].every((i) => typeof v[i] === 'number')) return deshacer('Los totales de Objetivos no dan números (' + mostrar() + ').');
    if (v[5] > 0 ? typeof v[12] !== 'number' : v[12] !== '') return deshacer('El progreso con lo programado no da lo esperado (' + mostrar() + ').');
    const zonaHoja = libro.getSpreadsheetTimeZone();
    const hoy = Utilities.formatDate(new Date(), zonaHoja, 'yyyy-MM-dd');
    const signo = { inicial: 1, 'aportación': 1, retirada: -1 };
    const filas = ahorros.getLastRow() < 2 ? [] : ahorros.getRange(2, 2, ahorros.getLastRow() - 1, 5).getValues()
      .filter((f) => signo[f[1]] && f[0] instanceof Date);
    const sumar = (lista) => Math.round(lista.reduce((s, f) => s + signo[f[1]] * Number(f[4]), 0) * 100) / 100;
    const hechas = sumar(filas.filter((f) => textoFecha_(f[0], zonaHoja) <= hoy));   // Mes.gs
    const todas = sumar(filas);
    const igual = (x, y) => Math.round(x * 100) === Math.round(y * 100);
    if (!igual(v[0], hechas) || !igual(v[0] + v[10], todas) || !igual(v[11], todas)) {
      return deshacer('Las cuentas no cuadran: total ' + v[0] + ' (esperado ' + hechas + ') · total + programado ' + (v[0] + v[10]) +
                      ' · con lo programado ' + v[11] + ' (esperado ' + todas + ').');
    }

    // 4. Guía: H1:I10 dice que es lo ya ocurrido, la fila de Importe habla del saldo, y filas nuevas de Fecha y H11:I13.
    const filasGuia = guia.getRange(1, 1, guia.getLastRow(), 3).getValues();
    const textos = {
      'Objetivos|H1:I10': 'Totales de lo ya ocurrido (fecha ≤ hoy): total ahorrado, inicial, lo tuyo neto, lo de la pareja neto y, del objetivo activo, progreso, lo que falta y cuánto ahorrar al mes hasta su fecha. Lo programado no cuenta hasta su día.',
      'Ahorros|Importe': 'Euros, siempre positivo: la retirada resta por su tipo. El saldo no puede quedar en negativo en ninguna fecha (contando lo programado).'
    };
    let cambiadas = 0;
    filasGuia.forEach((f, i) => {
      const t = textos[f[0] + '|' + f[1]];
      if (t && f[2] !== t) { guia.getRange(i + 1, 3).setValue(t); cambiadas++; }
    });
    const nuevasGuia = [
      ['Ahorros', 'Fecha', 'Día del movimiento, hasta un año vista. Con fecha posterior a hoy es «programado»: no cuenta en el total hasta su día, pero si es tuyo ya resta en el mes de su fecha (ese mes tiene que estar en Meses). El saldo inicial, nunca en el futuro.', 'Fecha ≤ hoy + 1 año', '01/11/2027'],
      ['Objetivos', 'H11:I13', 'Lo programado (aportaciones − retiradas con fecha posterior a hoy), el total con lo programado y el progreso del objetivo con él.', 'Solo fórmulas: no editar', '']
    ].filter((n) => !filasGuia.some((f) => f[0] === n[0] && f[1] === n[1]));
    if (nuevasGuia.length) guia.getRange(guia.getLastRow() + 1, 1, nuevasGuia.length, 5).setValues(nuevasGuia);
    Logger.log(cambiadas || nuevasGuia.length ? '✅ Guía: ' + cambiadas + ' filas cambiadas y ' + nuevasGuia.length + ' nuevas' : '· Guía: ya estaba');

    // 5. ¿Llega Meses a un año vista? Lo tuyo programado en un mes que no esté se rechaza (no restaría de ningún mes).
    const meses = mesesDeLaHoja_(libro, zonaHoja);   // Mes.gs
    const ultimo = meses[meses.length - 1];
    const limite = unAnoDespues_(hoy);   // Ahorros.gs
    Logger.log((ultimo && ultimo.periodo_fin >= limite ? '✅ ' : '⚠️ ') + 'Meses llega hasta «' + (ultimo ? ultimo.etiqueta : '—') +
               '» (periodo hasta ' + (ultimo ? ultimo.periodo_fin : '—') + '); un año vista es ' + limite +
               (ultimo && ultimo.periodo_fin >= limite ? '' : ': lo tuyo programado después se rechazará hasta que añadas esos meses'));
    Logger.log('✅ Total ahorrado ' + v[0] + ' · programado ' + v[10] + ' · con lo programado ' + v[11] +
               (v[5] > 0 ? ' · progreso ' + Math.round(v[7] * 1000) / 10 + ' % (con lo programado ' + Math.round(v[12] * 1000) / 10 + ' %)' : ''));
  });
}

/**
 * Fase 28: pestaña «Banco», un movimiento del banco por fila (Bandeja.gs). No la lee ninguna fórmula, así que no cambia ningún
 * total. Se crea en todas las hojas para que tengan la misma estructura, aunque solo la usa quien tiene el banco conectado.
 */
function aplicarFase28() {
  const libro = libro_();   // v1
  conBloqueo_(() => {       // v1
    let h = libro.getSheetByName(BDJ_HOJA_);   // Bandeja.gs
    if (h) {
      if (BDJ_COLUMNAS_.some((c, i) => h.getRange(1, i + 1).getValue() !== c)) return Logger.log('❌ Ya hay una pestaña «Banco» con otra cabecera. No se ha cambiado nada.');
      Logger.log('· Banco: ya estaba');
    } else {
      h = libro.insertSheet(BDJ_HOJA_);
      h.getRange(1, 1, 1, BDJ_COLUMNAS_.length).setValues([BDJ_COLUMNAS_]).setFontWeight('bold');
      h.setFrozenRows(1);
      Logger.log('✅ Banco: pestaña nueva (' + BDJ_COLUMNAS_.join(' · ') + ')');
    }
    const guia = libro.getSheetByName('Guía');
    if (guia.getRange(1, 1, guia.getLastRow(), 1).getValues().some((f) => f[0] === 'Banco')) return Logger.log('· Guía: la fila ya estaba');
    guia.getRange(guia.getLastRow() + 1, 1, 1, 5).setValues([['Banco', 'Estado',
      'Los movimientos que llegan del banco. «revisar»: falta decidir; «fijo»: es un cargo de Recurrentes; «apuntado»: ya estaba en Movimientos; «gasto»: guardado desde la app; «ignorado»: no es un gasto. No suma en ningún total.',
      'Lo escribe la app: no editar ni borrar filas (volverían a entrar)', 'B001 · revisar']]);
    Logger.log('✅ Guía: 1 fila nueva');
  });
}

/** Fase 28 en la hoja de Pau, en la plantilla y en la de cada persona (Usuarios.gs). Primero, aplicarFase28() en la de Pau. */
function aplicarFase28EnTodas() {
  enTodasLasHojas_(aplicarFase28);
}

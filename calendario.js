// «Mes» (fase 30): un calendario. Cada día es un pequeño depósito: lila lo pagado, rosa lo que falta por pagar. No calcula nada nuevo:
// reparte por días lo que ya trae la acción «mes».

/*
 * El calendario va del 1 al 31, pero el mes de presupuesto va de nómina a nómina (fase 13): los gastos de los últimos días suelen ser del
 * mes siguiente. Por eso se piden dos meses y se junta lo que cae en el que se ve. Los cargos fijos ya van por mes natural.
 */
let calMeses = [];          // etiquetas de la hoja, en orden
let calEtiqueta = null;     // el mes que se ve
let calPeticion = 0;        // si llegan respuestas desordenadas, solo vale la última
let calPeriodos = [];       // meses de «ingresos», con el día en que empieza cada uno (la nómina)

function estadoCalendario(mensaje, esError = false) {
  $('estado-calendario').textContent = mensaje;
  $('estado-calendario').classList.toggle('error', esError);
}

// "Diciembre 2026 (nómina de noviembre)" → { ano: 2026, mes: 11 } (mes de 0 a 11), o null.
function mesNatural(etiqueta) {
  const [nombre, ano] = partirEtiqueta(etiqueta)[0].toLowerCase().split(/\s+/);
  const mes = NOMBRES_MES.indexOf(nombre);
  return mes >= 0 && ano ? { ano: Number(ano), mes } : null;
}

function isoDia({ ano, mes }, dia) {
  return ano + '-' + String(mes + 1).padStart(2, '0') + '-' + String(dia).padStart(2, '0');
}

// El de hoy, no el del presupuesto: con la nómina cobrada, «Inicio» ya enseña el mes siguiente.
function etiquetaDeHoy() {
  const hoy = new Date();
  return calMeses.find((e) => {
    const m = mesNatural(e);
    return m && m.ano === hoy.getFullYear() && m.mes === hoy.getMonth();
  }) || calMeses[0];
}

async function cargarCalendario() {
  const n = ++calPeticion;
  const vigente = () => n === calPeticion;
  estadoCalendario(calEtiqueta && cacheMes.has(calEtiqueta) ? 'Actualizando…' : 'Cargando…');
  if (!calMeses.length && !mesDatos) {   // aún no se sabe qué meses hay: se ven los días del de hoy, vacíos
    const hoy = new Date();
    calEtiqueta = NOMBRES_MES[hoy.getMonth()][0].toUpperCase() + NOMBRES_MES[hoy.getMonth()].slice(1) + ' ' + hoy.getFullYear();
    pintarCalendario();
  }
  try {
    if (!calMeses.length) calMeses = mesDatos ? mesDatos.meses : (await pedirMes()).datos.meses;
    if (!vigente()) return;
    if (!calMeses.includes(calEtiqueta)) calEtiqueta = etiquetaDeHoy();
    pintarCalendario();
    // El mes, el siguiente y los días de nómina llegan por separado: cada uno se pinta en cuanto llega.
    const pedir = async (peticion) => {
      await peticion;
      if (vigente()) pintarCalendario();
    };
    await Promise.all([
      ...calMeses.slice(calMeses.indexOf(calEtiqueta)).slice(0, 2).map((e) => pedir(pedirMes(e))),
      pedir(api('ingresos').then((r) => { calPeriodos = r.meses; }))
    ]);
    if (vigente()) estadoCalendario('');
  } catch (err) {
    if (vigente()) estadoCalendario(err.message, true);
  }
}

function moverCalendario(paso) {
  const destino = calMeses[calMeses.indexOf(calEtiqueta) + paso];
  if (!destino) return;
  calEtiqueta = destino;
  pintarCalendario();
  cargarCalendario();
}

// Lo del mes que se ve: { dias: Map(fecha → [apunte]), sinDia: [apunte] }. Apunte: { g, datos (la respuesta de la que sale), categoria }.
function apuntesCalendario() {
  const natural = mesNatural(calEtiqueta);
  const dias = new Map();
  const sinDia = [];
  const vistos = new Set();
  if (!natural) return { dias, sinDia };
  const prefijo = isoDia(natural, 1).slice(0, 8);
  const poner = (fecha, apunte) => {
    if (!fecha.startsWith(prefijo) || vistos.has(apunte.g.id)) return;
    vistos.add(apunte.g.id);
    dias.set(fecha, [...(dias.get(fecha) || []), apunte]);
  };
  const i = calMeses.indexOf(calEtiqueta);
  [calMeses[i], calMeses[i + 1]].forEach((etiqueta, siguiente) => {
    const datos = cacheMes.get(etiqueta);
    if (!datos) return;
    datos.categorias.forEach((k) => {
      if (!siguiente) k.reglas.filter((g) => g.tipo !== 'presupuesto' && !g.sin_cargo).forEach((g) => {
        const apunte = { g, datos, categoria: k.nombre };
        if (g.fecha_cargo) poner(g.fecha_cargo, apunte);
        else sinDia.push(apunte);   // los semanales no tienen un día en la hoja
      });
      k.movimientos.forEach((g) => poner(g.fecha, { g, datos, categoria: k.nombre }));
    });
  });
  return { dias, sinDia };
}

function sumaApuntes(apuntes, filtro = () => true) {
  return Math.round(apuntes.filter((a) => filtro(a.g)).reduce((s, a) => s + a.g.importe, 0) * 100) / 100;
}

function pintarCalendario() {
  if (!calEtiqueta) return;
  const natural = mesNatural(calEtiqueta);
  const i = calMeses.indexOf(calEtiqueta);
  $('cal-nombre').textContent = partirEtiqueta(calEtiqueta)[0];
  $('cal-anterior').disabled = i <= 0;
  $('cal-siguiente').disabled = i < 0 || i >= calMeses.length - 1;
  mostrar('cal-hoy', i >= 0 && calEtiqueta !== etiquetaDeHoy());

  const { dias, sinDia } = apuntesCalendario();
  const todos = [...dias.values()].flat();
  const cargado = cacheMes.has(calEtiqueta);
  const falta = sumaApuntes([...todos, ...sinDia], (g) => !g.pagado);
  $('cal-resumen').textContent = cargado ? euros(sumaApuntes([...todos, ...sinDia], (g) => g.pagado)) + ' gastados' +
    (falta ? ' · ' + euros(falta) + ' por pagar' : '') : '';

  const celdas = [];
  if (natural) {
    const hoy = new Date();
    const total = new Date(natural.ano, natural.mes + 1, 0).getDate();
    const hueco = (new Date(natural.ano, natural.mes, 1).getDay() + 6) % 7;   // la semana empieza en lunes
    const mayor = Math.max(1, ...[...dias.values()].map((a) => sumaApuntes(a)));
    const nomina = nominaEnCalendario();
    for (let k = 0; k < hueco; k++) celdas.push(crear('span'));
    for (let dia = 1; dia <= total; dia++) {
      const fecha = isoDia(natural, dia);
      const celda = celdaDia(dia, fecha, dias.get(fecha) || [], mayor);
      celda.classList.toggle('hoy', fecha === isoDia({ ano: hoy.getFullYear(), mes: hoy.getMonth() }, hoy.getDate()));
      celda.classList.toggle('empieza-mes', !!nomina && nomina.fecha === fecha);
      celdas.push(celda);
    }
    mostrar('cal-clave-nomina', !!nomina);
    if (nomina) $('cal-clave-nomina').lastChild.textContent = 'Empieza tu mes de ' + nomina.mes;
  }
  $('cal-dias').replaceChildren(...celdas);

  const porPagar = [...dias.keys()].sort().flatMap((f) => dias.get(f).filter((a) => !a.g.pagado));
  $('cal-viene-total').textContent = porPagar.length ? euros(sumaApuntes(porPagar)) : '';
  $('cal-viene').replaceChildren(...(porPagar.length ? porPagar.map((a) => lineaApunte(a, fechaCorta(a.g.fecha_cargo || a.g.fecha) + ' · ' + a.categoria))
    : [crear('p', 'vacio', cargado ? 'No queda nada por pagar este mes.' : 'Cargando…')]));
  mostrar('cal-semanales', sinDia.length > 0);
  $('cal-semanales-lista').replaceChildren(...sinDia.map((a) => lineaApunte(a, [textoVez(a.g), a.categoria].filter((x) => x).join(' · '))));
}

// El día del mes que se ve en que entra una nómina y empieza otro mes de presupuesto: { fecha, mes }, o null.
function nominaEnCalendario() {
  const prefijo = isoDia(mesNatural(calEtiqueta), 1).slice(0, 8);
  const p = calPeriodos.find((x) => x.etiqueta !== calEtiqueta && x.periodo_inicio && x.periodo_inicio.startsWith(prefijo) &&
    x.periodo_inicio !== prefijo + '01');
  return p ? { fecha: p.periodo_inicio, mes: partirEtiqueta(p.etiqueta)[0].split(' ')[0].toLowerCase() } : null;
}

function celdaDia(dia, fecha, apuntes, mayor) {
  const total = sumaApuntes(apuntes);
  const pagado = sumaApuntes(apuntes, (g) => g.pagado);
  const celda = crear('button', 'dia-calendario');
  celda.type = 'button';
  celda.setAttribute('aria-haspopup', 'dialog');
  celda.setAttribute('aria-label', nombreDia(fecha) + ': ' + (total ? euros(pagado) + ' gastados' +
    (total > pagado ? ' y ' + euros(Math.round((total - pagado) * 100) / 100) + ' por pagar' : '') : 'sin gastos'));
  if (total > 0) {
    // La raíz cuadrada acerca los extremos: con el día del alquiler lleno, un café aún se ve.
    const nivel = 20 + 62 * Math.sqrt(total / mayor);
    if (total > pagado) celda.append(aguaDia('por-pagar', nivel));
    if (pagado > 0) celda.append(aguaDia('pagado', nivel * pagado / total));
  } else {
    celda.classList.add('vacio-dia');
  }
  celda.append(crear('span', null, String(dia)),
    crear('span', 'dia-importe', total ? Math.max(1, Math.round(total)) + (total < 1000 ? ' €' : '') : ''));
  celda.addEventListener('click', () => abrirDia(fecha));
  return celda;
}

function aguaDia(clase, nivel) {
  const agua = crear('span', 'agua-dia ' + clase);
  agua.style.setProperty('--nivel-dia', nivel.toFixed(0) + '%');
  agua.append(trazoSvg('M0 20C100-8 180 48 400 16V400H0Z', '0 0 400 400'));
  return agua;
}

// Los gastos del día, en el panel. Se vuelve a calcular cada vez que se pinta: marcar uno como pagado lo cambia.
function abrirDia(fecha) {
  const delDia = () => apuntesCalendario().dias.get(fecha) || [];
  abrirListaPanel({
    titulo: nombreDia(fecha),
    sub: () => {
      const falta = sumaApuntes(delDia(), (g) => !g.pagado);
      return delDia().length ? euros(sumaApuntes(delDia())) + (falta ? ' · ' + euros(falta) + ' por pagar' : ' gastados') : 'Sin gastos';
    },
    contenido: () => {
      const caja = crear('div', 'panel-lista');
      caja.append(...(delDia().length ? delDia().map((a) => lineaApunte(a, [a.categoria, a.g.fecha ? '' : 'fijo', textoVez(a.g), textoNotaMes(a.g)]
        .filter((x) => x).join(' · '))) : [crear('p', 'vacio', 'Ese día no hay nada apuntado.')]));
      return caja;
    }
  });
}

// La misma línea y el mismo editor que en «Inicio», con los datos del mes al que pertenece.
function lineaApunte({ g, datos, categoria }, detalle) {
  return g.fecha ? lineaGasto(g, detalle, (pagado) => editorMovimientoMes(g, categoria, pagado), datos)
    : lineaGasto(g, detalle, (pagado) => editorReglaMes(g, datos, pagado), datos);
}

// «Registros» (fase 34): todo lo apuntado, en tres cajones (fijos, gastos e ingresos) que se abren por categoría o por mes, y un buscador
// que mira en los tres a la vez.

/* ---------- Los datos ---------- */

let registros = null; // «registros» ({ recurrentes, movimientos, categorias, hoy }) + los ingresos y los meses de «ingresos»

function estadoRegistros(mensaje, esError = false) {
  $('estado-registros').textContent = mensaje;
  $('estado-registros').classList.toggle('error', esError);
}

// También los usan los editores de «Inicio» y «Mes»: las categorías, el «hoy» del servidor y las reglas (fase 22).
// Si ya se están pidiendo, se espera a esos: «Inicio» los adelanta (precargar, en app.js).
let registrosAlDia = false;    // false: no hay, o son los de la copia de la última vez
let peticionRegistros = null;  // la que está en camino

function pedirRegistros() {
  if (peticionRegistros) return peticionRegistros;
  const mia = (async () => {
    const [r, i] = await Promise.all([api('registros'), api('ingresos')]);
    if (mia !== peticionRegistros) return pedirRegistros();   // algo cambió mientras venían: valen los siguientes
    registros = Object.assign(r, { ingresos: i.ingresos, meses: i.meses });
    calPeriodos = i.meses;   // calendario.js
    registrosAlDia = true;
    peticionRegistros = null;
    guardarCopia();
  })();
  peticionRegistros = mia;
  mia.catch(() => { if (mia === peticionRegistros) peticionRegistros = null; });
  return mia;
}

function olvidarRegistros(deltodo) {
  registrosAlDia = false;
  peticionRegistros = null;
  if (deltodo) registros = null;
}

async function cargarRegistros() {
  estadoRegistros(registros ? 'Actualizando…' : 'Cargando…');
  if (registros) pintarRegistros();
  try {
    await pedirRegistros();
    estadoRegistros('');
    pintarRegistros();
  } catch (err) {
    estadoRegistros(err.message, true);
  }
}

/* ---------- Un apunte ---------- */

// Los tres tipos, con la misma forma: { tipo, nombre, importe, categoria, fecha (null en los fijos), detalle, abrir, busca }.
function apuntesRegistro() {
  const deFijo = (r) => ({ tipo: 'fijo', nombre: r.concepto, importe: r.importe, categoria: r.categoria, fecha: null, alMes: alMes(r), detalle: cuandoSeCobra(r),
    abrir: () => abrirEditor({ titulo: r.concepto, sub: [r.tipo === 'presupuesto' ? 'Presupuesto' : 'Cargo fijo', r.categoria].join(' · '),
      crearEditor: () => editorRegistro(r, 'Recurrentes', dondeHoy(r)) }) });
  const deGasto = (m) => ({ tipo: 'gasto', nombre: m.concepto, importe: m.importe, categoria: m.categoria, fecha: m.fecha, detalle: fechaCorta(m.fecha),
    abrir: () => abrirEditor({ titulo: m.concepto, sub: [nombreDia(m.fecha), m.categoria].join(' · '), crearEditor: () => editorRegistro(m, 'Movimientos') }) });
  const deIngreso = (i) => ({ tipo: 'ingreso', nombre: i.concepto, importe: i.importe, categoria: '', fecha: i.fecha, detalle: fechaCorta(i.fecha) + ' · ' + i.tipo, extra: i.tipo + ' ' + partirEtiqueta(i.mes)[0],
    abrir: () => abrirEditor({ titulo: i.concepto, sub: 'Ingreso de ' + partirEtiqueta(i.mes)[0], crearEditor: () => editorIngreso(i) }) });
  const recientes = (a, b) => b.fecha.localeCompare(a.fecha);
  return [...registros.recurrentes.map(deFijo), ...registros.movimientos.map(deGasto).sort(recientes), ...registros.ingresos.map(deIngreso).sort(recientes)];
}

// Lo que sale un recurrente al mes de media, para hacerse una idea: un anual, su doceava parte. Las cifras de cada mes las da la hoja.
function alMes(r) {
  if (r.frecuencia === 'semanal') return r.importe * 52 / 12;
  if (r.frecuencia === 'anual') return r.importe / 12;
  return r.importe * (r.veces || 1) / (Number(r.cada_meses) || 1);
}

function cuandoSeCobra(r) {
  if (r.tipo === 'presupuesto') return 'presupuesto';
  const dia = r.dia || Number(r.inicio.slice(8));
  const cada = Number(r.cada_meses) || 1;
  const cuando = r.frecuencia === 'semanal' ? 'cada semana'
    : r.frecuencia === 'anual' ? 'cada año, el ' + fechaCorta(r.inicio)
      : r.veces > 1 ? r.veces + ' veces al mes' : 'el día ' + dia + (cada > 1 ? ', cada ' + cada + ' meses' : '');
  return cuando + (r.fin ? ' · hasta el ' + fecha(r.fin) : '');
}

function filaRegistro(a, conCategoria = true) {
  const boton = crear('button', 'fila-registro');
  boton.type = 'button';
  boton.setAttribute('aria-haspopup', 'dialog');
  const nombre = crear('span', 'fila-registro-nombre');
  const detalle = crear('small', null, a.detalle);
  if (conCategoria && a.categoria) detalle.append(' · ', resaltado(a.categoria));
  nombre.append(resaltado(a.nombre), detalle);
  const entra = a.tipo === 'ingreso';
  boton.append(emblemaDe(a), nombre, crear('span', 'fila-registro-importe' + (entra ? ' entra' : ''), (entra && a.importe > 0 ? '+' : '') + euros(a.importe)));
  boton.addEventListener('click', a.abrir);
  return boton;
}

function emblemaDe(a) {
  return a.tipo === 'ingreso' ? emblema({ icono: 'entra', tono: 1 }, '', 'chico entra') : emblema(aspectoDeposito(a.categoria), a.categoria[0], 'chico');
}

/* ---------- Los cajones ---------- */

const cajonesAbiertos = new Set();   // las claves de los que están abiertos, para que sigan así al actualizar
const MAX_RESULTADOS = 100;          // más filas de golpe frenan el móvil, y nadie las mira

// Un cajón se rellena al abrirlo: con cientos de gastos, pintarlos todos cada vez se notaría.
function cajon({ clave, clase, icono, titulo, detalle, importe, contenido }) {
  const d = crear('details', clase);
  const cabecera = crear('summary');
  const nombre = crear('span', 'fila-registro-nombre', titulo);
  nombre.append(crear('small', null, detalle));
  cabecera.append(...(icono ? [icono] : []), nombre, ...(importe ? [crear('span', 'fila-registro-importe', importe)] : []), crear('i', 'cajon-flecha'));
  const dentro = crear('div');
  const llenar = () => { if (!dentro.firstChild) dentro.append(...contenido()); };
  d.open = cajonesAbiertos.has(clave);
  if (d.open) llenar();
  d.addEventListener('toggle', () => {
    if (d.open) {
      cajonesAbiertos.add(clave);
      llenar();
    } else cajonesAbiertos.delete(clave);
  });
  d.append(cabecera, dentro);
  return d;
}

const cuantos = (n) => n + (n === 1 ? ' registro' : ' registros');
const sumaRegistros = (l) => Math.round(l.reduce((s, a) => s + a.importe, 0) * 100) / 100;

// [clave, [apuntes]] en el orden en que aparecen
function agrupadosPor(lista, claveDe) {
  const grupos = new Map();
  lista.forEach((a) => grupos.set(claveDe(a), [...(grupos.get(claveDe(a)) || []), a]));
  return [...grupos];
}

// "2026-12-19" → «Diciembre 2026»
function nombreMes(iso) {
  const mes = NOMBRES_MES[Number(iso.slice(5, 7)) - 1];
  return mes[0].toUpperCase() + mes.slice(1) + ' ' + iso.slice(0, 4);
}

function pintarCajones(apuntes) {
  const de = (tipo) => apuntes.filter((a) => a.tipo === tipo);
  const fijos = de('fijo');
  const vacio = (texto) => () => [crear('p', 'vacio', texto)];
  const media = (l) => 'unos ' + eurosCortos(Math.round(l.reduce((s, a) => s + a.alMes, 0))) + ' al mes';
  const porMeses = (tipo, lista) => () => agrupadosPor(lista, (a) => nombreMes(a.fecha)).map(([mes, l]) => cajon({ clave: tipo + mes, clase: 'subcajon', titulo: mes, detalle: cuantos(l.length),
    importe: euros(sumaRegistros(l)), contenido: () => l.map((a) => filaRegistro(a)) }));
  const ultimo = (lista) => {
    const hechos = lista.filter((a) => a.fecha <= registros.hoy);
    const futuros = lista.length - hechos.length;
    return cuantos(lista.length) + (hechos.length ? ' · el último, el ' + fechaCorta(hechos[0].fecha) : '') + (futuros ? ' · ' + futuros + ' por llegar' : '');
  };
  const conFecha = (tipo, titulo, icono, clase, textoVacio) => {
    const lista = de(tipo);
    return cajon({ clave: tipo, clase: 'cajon', icono: emblema(icono, '', clase), titulo, detalle: lista.length ? ultimo(lista) : 'Nada todavía', contenido: lista.length ? porMeses(tipo, lista) : vacio(textoVacio) });
  };
  $('registros-lista').replaceChildren(
    cajon({ clave: 'fijo', clase: 'cajon', icono: emblema({ icono: 'repetir', tono: 1 }, ''), titulo: 'Fijos', detalle: fijos.length ? cuantos(fijos.length) + ' · ' + media(fijos) : 'Nada todavía',
      contenido: fijos.length ? () => agrupadosPor(fijos, (a) => a.categoria).map(([categoria, l]) => cajon({ clave: 'fijo' + categoria, clase: 'subcajon', icono: emblemaDe(l[0]), titulo: categoria,
        detalle: cuantos(l.length) + (l.length > 1 ? ' · ' + media(l) : ''), importe: l.length > 1 ? '' : euros(l[0].importe), contenido: () => l.map((a) => filaRegistro(a, false)) }))
        : vacio('No tienes gastos fijos activos.') }),
    conFecha('gasto', 'Gastos', { icono: 'cesta', tono: 0 }, '', 'Todavía no hay gastos puntuales.'),
    conFecha('ingreso', 'Ingresos', { icono: 'entra', tono: 1 }, 'entra', 'Todavía no hay ingresos apuntados.'));
}

/* ---------- El buscador ---------- */

const sinTildes = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const palabrasBuscadas = () => sinTildes($('buscar').value).split(/\s+/).filter((p) => p);

// Se busca en el nombre, la categoría, el tipo, el mes, el año, el día (19/12) y el importe. Con varias palabras, tienen que estar todas:
// «super noviembre». Un número tiene que ser el importe desde el principio («12» o «12,6» encuentran 12,60; «2,6» no), el día o el año.
function encaja(a, palabras) {
  const texto = sinTildes([a.nombre, a.categoria, a.extra || '', a.tipo === 'fijo' ? 'fijo ' + a.detalle : a.tipo, a.fecha ? nombreMes(a.fecha) : ''].join(' '));
  const numeros = [Math.abs(a.importe).toFixed(2).replace('.', ','), ...(a.fecha ? [a.fecha.slice(0, 4), Number(a.fecha.slice(8)) + '/' + Number(a.fecha.slice(5, 7))] : [])];
  return palabras.every((p) => (/^\d/.test(p) ? numeros.some((n) => n.startsWith(p.replace('.', ','))) || sinTildes(a.nombre).includes(p) : texto.includes(p)));
}

// El texto con la primera palabra buscada que contenga, marcada.
function resaltado(texto) {
  const nodo = crear('span');
  const plano = sinTildes(texto);
  const p = plano.length === texto.length && palabrasBuscadas().find((x) => plano.includes(x));   // si quitar tildes cambia el largo, no se marca
  if (!p) {
    nodo.textContent = texto;
    return nodo;
  }
  const i = plano.indexOf(p);
  nodo.append(texto.slice(0, i), crear('mark', null, texto.slice(i, i + p.length)), texto.slice(i + p.length));
  return nodo;
}

function pintarResultados(apuntes, palabras) {
  const lista = apuntes.filter((a) => encaja(a, palabras));
  const zona = $('registros-lista');
  if (!lista.length) {
    zona.replaceChildren(crear('p', 'sin-resultados', 'Nada con «' + $('buscar').value.trim() + '». Prueba con un nombre, una categoría, un mes o un importe.'));
    return;
  }
  const gastos = lista.filter((a) => a.tipo === 'gasto');
  const resumen = crear('p', 'resumen-busqueda');
  resumen.append(crear('b', null, lista.length + (lista.length === 1 ? ' resultado' : ' resultados')), gastos.length ? ' · ' + euros(sumaRegistros(gastos)) + ' en gastos' : '');
  const bloque = (titulo, l) => {
    const s = crear('section', 'bloque-registros');
    const h = crear('h3', null, titulo);
    const suyos = l.filter((a) => a.tipo === 'gasto');
    if (suyos.length > 1) h.append(crear('span', null, euros(sumaRegistros(suyos))));
    const filas = crear('div', 'lista-filas');
    filas.append(...l.map((a) => filaRegistro(a)));
    s.append(h, filas);
    return s;
  };
  const vistos = lista.slice(0, MAX_RESULTADOS);
  const fijos = vistos.filter((a) => a.tipo === 'fijo');
  const meses = agrupadosPor(vistos.filter((a) => a.fecha).sort((a, b) => b.fecha.localeCompare(a.fecha)), (a) => nombreMes(a.fecha));
  zona.replaceChildren(resumen, ...(fijos.length ? [bloque('Fijos', fijos)] : []), ...meses.map(([mes, l]) => bloque(mes, l)),
    ...(lista.length > vistos.length ? [crear('p', 'sin-resultados', 'Se ven los ' + MAX_RESULTADOS + ' primeros. Añade otra palabra para afinar.')] : []));
}

function pintarRegistros() {
  mostrar('buscar-borrar', !!$('buscar').value);
  if (!registros) return;
  $('vista-registros').classList.remove('sin-datos');
  const apuntes = apuntesRegistro();
  const palabras = palabrasBuscadas();
  if (palabras.length) pintarResultados(apuntes, palabras);
  else pintarCajones(apuntes);
}

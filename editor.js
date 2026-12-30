// La ficha de editar (fase 33): un gasto, un recurrente, un ingreso o un movimiento de ahorro. La cifra, grande; debajo, una línea por
// dato; y lo que no se usa cada día (dar de baja, eliminar), recogido. Lo demás aparece cuando hace falta.

/* ---------- Piezas ---------- */

// «12,5» → 12.5; null si no es un importe mayor que 0.
function importeDe(texto) {
  const n = Math.round(Number(String(texto).trim().replace(',', '.')) * 100) / 100;
  return n > 0 ? n : null;
}

const conComa = (n) => String(n).replace('.', ',');
const sumaDe = (importes) => Math.round(importes.reduce((s, n) => s + n, 0) * 100) / 100;
const eurosCortos = (n) => (Number.isInteger(n) ? n + ' €' : euros(n));   // «12 €», sin «,00»

function botonRedondo(signo, que, accion, inactivo = false) {
  const b = crear('button', 'redondo', signo);
  b.type = 'button';
  b.setAttribute('aria-label', que);
  b.disabled = inactivo;
  b.addEventListener('click', accion);
  return b;
}

// Un importe que se escribe o se sube y baja con − y +. alCambiar(n) recibe null mientras lo escrito no valga.
function campoImporte({ id, valor, paso, que, clase, alCambiar }) {
  const input = entrada('text', conComa(valor));
  input.id = id;
  input.inputMode = 'decimal';
  input.autocomplete = 'off';
  input.setAttribute('aria-label', que + ', en euros');
  const ancho = () => {
    if (clase !== 'cifra') return;
    input.style.width = Math.max(1.2, input.value.length * 0.98) + 'ch';
    input.style.fontSize = input.value.length > 6 ? '40px' : '';   // «1234,56» no cabría entre los dos botones
  };
  ancho();
  input.addEventListener('focus', () => input.select());
  input.addEventListener('input', () => {
    ancho();
    alCambiar(importeDe(input.value));
  });
  const mover = (d) => () => {
    const n = Math.max(0.01, Math.round(((importeDe(input.value) || 0) + d) * 100) / 100);
    input.value = conComa(n);
    ancho();
    alCambiar(n);
  };
  const numero = crear('label', 'numero');
  numero.append(input, crear('span', null, '€'));
  const caja = crear('div', clase);
  caja.append(botonRedondo('−', 'Bajar ' + paso + ' €: ' + que, mover(-paso)), numero, botonRedondo('+', 'Subir ' + paso + ' €: ' + que, mover(paso)));
  return caja;
}

function botonesOpcion(opciones, elegida, alElegir, que) {
  const caja = crear('div', 'segmentos');
  caja.setAttribute('role', 'group');
  caja.setAttribute('aria-label', que);
  opciones.forEach(([valor, texto]) => {
    const b = crear('button', null, texto);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(valor === elegida));
    b.addEventListener('click', () => alElegir(valor));
    caja.append(b);
  });
  return caja;
}

function filaDato(titulo, control) {
  const esCampo = control.matches('input, select');
  const fila = crear(esCampo ? 'label' : 'div', 'fila-dato');
  fila.append(crear('span', null, titulo), control);
  return fila;
}

function listaFilas(filas) {
  const lista = crear('div', 'lista-filas');
  lista.append(...filas.filter((f) => f));
  return lista;
}

function selectorDe(id, opciones, elegida) {
  const s = document.createElement('select');
  s.id = id;
  s.append(...opciones.map(([valor, texto]) => new Option(texto, valor, false, valor === elegida)));
  return s;
}

function campoFecha(id, valor, min, max) {
  const f = entrada('date', valor);
  f.id = id;
  if (min) f.min = min;
  if (max) f.max = max;
  return f;
}

function masOpciones(titulo, ...contenido) {
  const d = crear('details', 'mas-opciones');
  const dentro = crear('div');
  dentro.append(...contenido);
  d.append(crear('summary', null, titulo), dentro);
  return d;
}

function botonEliminar(accion) {
  const b = crear('button', 'btn-peligro', 'Eliminar');
  b.type = 'button';
  dosToques(b, () => ejecutarEditor(b, 'Eliminando…', accion));
  return b;
}

// El botón de guardar, siempre a la vista al fondo del panel. texto(): lo que va a hacer, o '' si no hay nada que guardar.
function pieFicha(texto, guardar) {
  const pie = crear('div', 'ficha-pie');
  const b = crear('button', 'btn-primario');
  b.type = 'button';
  b.addEventListener('click', () => ejecutarEditor(b, 'Guardando…', guardar));
  pie.append(b);
  pie.actualizar = () => {
    b.disabled = !texto();
    b.textContent = texto() || 'Sin cambios';
  };
  pie.actualizar();
  return pie;
}

// La cabecera del panel, con el icono y el nombre para cambiarlo ahí mismo. Devuelve cómo cambiar el icono.
function cabeceraFicha({ nombre, aspecto, alCambiar }) {
  let icono = emblema(aspecto, nombre[0]);
  const ponerIcono = (otro, inicial) => {
    const nuevo = emblema(otro, inicial);
    icono.replaceWith(nuevo);
    icono = nuevo;
  };
  const input = entrada('text', nombre);
  input.id = 'ficha-nombre';
  input.maxLength = 60;
  input.autocapitalize = 'sentences';
  input.setAttribute('aria-label', 'Nombre');
  const ancho = () => { input.style.width = Math.max(3, input.value.length + 1) + 'ch'; };
  ancho();
  input.addEventListener('input', () => {
    ancho();
    alCambiar(input.value.replace(/\s+/g, ' ').trim());
  });
  const linea = crear('span', 'ficha-nombre');
  linea.append(input, trazoSvg('M12 20h9M16.4 3.6a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z', '0 0 24 24'));
  const texto = crear('label');
  texto.append(linea, crear('small', null, $('panel-sub').textContent));
  $('panel-nombre').replaceChildren(icono, texto);
  $('panel').classList.add('con-ficha');
  return ponerIcono;
}

/* ---------- Un gasto o un recurrente ---------- */

/*
 * r: el gasto, como lo da «registros». donde: el mes desde el que se edita, { etiqueta, fecha (la del cargo ese mes), linea (la de «mes»),
 * gastado (en un presupuesto) }; en «Registros», el mes de hoy y libre: true (se puede elegir la fecha de un precio nuevo). Sin
 * etiqueta: un gasto puntual, o una regla que este mes no se cobra. pagado: la casilla, si la lleva.
 *
 * Si cambia el importe, se elige a qué meses afecta (guardar_registro): solo ese (una excepción), desde ese (un cambio de precio) o todos
 * (una corrección). Cada cuántos meses se cobra (fase 37) vale siempre desde un día, el del próximo cobro, y con él todo lo demás. Las veces no tienen «desde». Y lo que ese mes tenía distinto se quita con las dos últimas: si no, lo taparía.
 */
function editorRegistro(r, hoja, donde = {}, pagado = null) {
  const esRec = hoja === 'Recurrentes';
  const conVeces = esRec && r.veces != null;
  const esPresupuesto = r.tipo === 'presupuesto';
  const mes = donde.etiqueta ? partirEtiqueta(donde.etiqueta)[0].split(' ')[0].toLowerCase() : '';
  const exc = excepcionDe(r, donde);
  const habituales = r.veces || 1;
  const hay = {   // lo que hay ahora en ese mes
    nombre: r.concepto, categoria: r.categoria, fecha: r.fecha,
    importe: exc && exc.importe != null && !exc.importes ? exc.importe : r.importe,
    importes: (exc && exc.importes) || null,
    veces: exc && exc.veces != null ? exc.veces : habituales,
    cada: cadaDe(r)
  };
  const b = { ...hay, ambito: mes ? 'solo' : 'desde', desde: donde.fecha || registros.hoy };   // lo que se está escribiendo

  const conRitmo = esRec && !esPresupuesto && r.frecuencia !== 'semanal';
  const cambiaRitmo = () => b.cada !== hay.cada;
  const cuantas = () => (conVeces ? (b.cada === 12 && cambiaRitmo() ? 1 : b.veces) : r.frecuencia === 'semanal' && donde.linea ? donde.linea.veces : 1);
  const cambiaCuanto = () => String(b.importes) !== String(hay.importes) || (!b.importes && b.importe !== hay.importe) || b.veces !== hay.veces;
  const cambiaTexto = () => b.nombre !== hay.nombre || b.categoria !== hay.categoria || b.fecha !== hay.fecha;
  const texto = (importe, veces, importes) => (veces === 0 ? 'no se cobra' : importes ? importes.map(eurosCortos).join(' + ')
    : (veces > 1 ? veces + ' × ' : '') + (importe == null ? '…' : eurosCortos(importe)));

  // Otro ritmo es otra regla desde ese día: parte de lo habitual, no de lo que este mes tenga distinto. Si se vuelve al de antes, también se deshace eso.
  function elegirRitmo(cada) {
    const era = cambiaRitmo();
    b.cada = cada;
    if (era === cambiaRitmo()) return;
    const [de, a] = era ? [{ importe: r.importe, veces: habituales }, hay] : [hay, { importe: r.importe, veces: habituales }];
    if (b.importe === de.importe || b.importes) b.importe = a.importe;
    if (b.veces === de.veces || b.veces === 0) b.veces = a.veces;
    b.importes = era ? a.importes : null;
  }

  const ambitos = () => {
    const l = mes ? [['solo', 'Solo ' + mes]] : [];
    if (b.importes || b.veces === 0) return l;   // solo tienen sentido en un mes
    if (b.veces === habituales) l.push(['desde', donde.libre || !mes ? 'Desde una fecha' : 'Desde ' + mes]);
    l.push(['siempre', esRec && r.frecuencia === 'mensual' ? 'Todos los meses' : 'Todos los cargos']);
    return l;
  };

  const editor = crear('div', 'editor ficha');
  const zonaCifra = crear('div', 'ficha-cuanto');
  const zonaAmbito = crear('div', 'ficha-ambito');
  const zonaFilas = crear('div');
  const nota = crear('p', 'ficha-nota');
  const ponerIcono = cabeceraFicha({ nombre: r.concepto, aspecto: aspectoDeposito(r.categoria), alCambiar: (n) => { b.nombre = n; refrescar(); } });

  function textoBajo() {
    if (b.veces === 0) return 'En ' + mes + ' no se cobra';
    if (b.importes) return 'en total, ' + b.importes.length + (conVeces ? ' veces' : ' semanas');
    if (b.importe == null) return 'Escribe un importe';
    if (donde.gastado != null) {
      const queda = Math.round((b.importe - donde.gastado) * 100) / 100;
      return queda >= 0 ? 'Gastado ' + euros(donde.gastado) + ' · quedarían ' + euros(queda) : 'Ya has gastado ' + euros(donde.gastado) + ': te pasas ' + euros(-queda);
    }
    if (cuantas() > 1) return cuantas() + (conVeces ? ' veces = ' : ' semanas = ') + euros(sumaDe([b.importe * cuantas()])) + ' al mes';
    const antes = cambiaRitmo() ? r.importe : hay.importe;
    return b.importe !== antes ? 'Antes ' + euros(antes) : '';
  }
  const bajo = crear('p', 'bajo-cifra');

  // Lo que se cobra: la cifra, o una por vez si cada una es distinta.
  function pintarCuanto() {
    const partes = [];
    if (b.importes) {
      const total = crear('strong', 'cifra-total');
      const sumar = () => { total.textContent = b.importes.every((n) => n) ? eurosCortos(sumaDe(b.importes)) : '…'; };
      sumar();
      partes.push(total, bajo, listaFilas(b.importes.map((n, i) => {
        const fila = filaDato((i + 1) + '.ª ' + (conVeces ? 'vez' : 'semana'), campoImporte({ id: 'ficha-vez-' + (i + 1), valor: n, paso: 1,
          que: 'La ' + (i + 1) + '.ª vez', clase: 'paso', alCambiar: (x) => { b.importes[i] = x; sumar(); refrescar(); } }));
        if (donde.linea && donde.linea.vez === i + 1) fila.classList.add('elegida');   // se tocó esa línea
        return fila;
      })));
    } else if (b.veces > 0) {
      partes.push(campoImporte({ id: 'ficha-importe', valor: b.importe == null ? r.importe : b.importe, paso: esPresupuesto ? 10 : 1, que: 'Importe', clase: 'cifra',
        alCambiar: (n) => { b.importe = n; refrescar(); } }), bajo);
    } else partes.push(crear('strong', 'cifra-total', '—'), bajo);
    if (mes && !cambiaRitmo() && cuantas() > 1) partes.splice(b.importes ? 2 : partes.length, 0, botonesOpcion([[false, 'Todas iguales'], [true, 'Cada una distinta']], !!b.importes, (distintas) => {
      b.importes = distintas ? hay.importes && hay.importes.length === cuantas() ? hay.importes.slice() : Array(cuantas()).fill(b.importe || r.importe) : null;
      pintarCuanto();
      refrescar();
      if (distintas) ($('ficha-vez-' + ((donde.linea && donde.linea.vez) || 1))).focus();
    }, 'El importe de cada vez'));
    zonaCifra.replaceChildren(...partes);
  }

  // Se crea una vez: si se repintara al elegir, el desplegable perdería el foco.
  function crearFilaRitmo() {
    const opciones = [...new Set([1, 2, 3, 4, 6, 12, hay.cada])].sort((x, y) => x - y);
    const ritmo = selectorDe('ficha-cada', opciones.map((n) => [String(n), textoRitmo(n)]), String(b.cada));
    ritmo.addEventListener('change', () => {
      elegirRitmo(Number(ritmo.value));
      b.proximo = proximoCobro(r, b.cada, registros.hoy);
      pintarCuanto();
      pintarFilas();
      refrescar();
    });
    return filaDato('Se cobra', ritmo);
  }
  const fijas = [pagado, conRitmo && crearFilaRitmo()].filter((f) => f);
  const lista = listaFilas(fijas);
  zonaFilas.append(lista);

  function pintarFilas() {
    const filas = [];
    if (cambiaRitmo()) {
      const f = campoFecha('ficha-proximo', b.proximo, r.inicio <= registros.hoy ? r.inicio : registros.hoy, r.fin || sumarDias(registros.hoy, 730));
      f.addEventListener('change', () => { b.proximo = f.value || b.proximo; refrescar(); });
      filas.push(filaDato('Próximo cobro', f));
    }
    if (conVeces && !(cambiaRitmo() && b.cada === 12)) {
      const paso = crear('div', 'paso');
      const mover = (d) => () => {
        b.veces += d;
        if (b.importes) b.importes = b.veces > 1 ? Array.from({ length: b.veces }, (_, i) => b.importes[i] || r.importe) : null;
        pintarCuanto();
        pintarFilas();
        refrescar();
      };
      const cuenta = crear('strong', null, String(b.veces));
      cuenta.setAttribute('aria-live', 'polite');
      paso.append(botonRedondo('−', 'Una vez menos', mover(-1), b.veces <= (mes && !cambiaRitmo() ? 0 : 1)), cuenta, botonRedondo('+', 'Una vez más', mover(1), b.veces >= 10));
      filas.push(filaDato('Veces al mes', paso));
    }
    if (!esRec && r.fecha) {
      // El mismo rango que al crearlo; si cae en otro mes, el gasto pasa a ese mes (fase 22).
      const f = campoFecha('ficha-fecha', b.fecha, sumarDias(registros.hoy, -730), sumarDias(registros.hoy, 730));
      f.addEventListener('change', () => { b.fecha = f.value || hay.fecha; refrescar(); });
      filas.push(filaDato('Fecha', f));
    }
    const categoria = selectorDe('ficha-categoria', registros.categorias.map((c) => [c, c]), b.categoria);
    categoria.addEventListener('change', () => {
      b.categoria = categoria.value;
      ponerIcono(aspectoDeposito(b.categoria), b.categoria[0]);
      refrescar();
    });
    filas.push(filaDato('Categoría', categoria));
    [...lista.children].forEach((f) => { if (!fijas.includes(f)) f.remove(); });
    lista.append(...filas);
  }

  // A qué meses afecta: aparece al cambiar cuánto se cobra.
  function pintarAmbito() {
    if (cambiaRitmo()) {
      const frase = crear('p', 'ficha-frase');
      const suyo = r.dia || Number(r.inicio.slice(8));   // un «día 31» sigue siéndolo si empieza en febrero (como planRitmo_, Guardar.gs)
      const dia = cobroTras(b.proximo, suyo, 0) === b.proximo ? suyo : Number(b.proximo.slice(8));
      const dias = [0, 1, 2].map((k) => cobroTras(b.proximo, dia, k * b.cada)).filter((d) => !r.fin || d <= r.fin);
      frase.append('Se cobrará ', crear('b', null, texto(b.importe, cuantas())), ' el ' + dias.map(b.cada === 12 ? fecha : fechaCorta).join(', el ') + (dias.length > 2 ? '…' : '.') + ' Lo ya cobrado no cambia.');
      zonaAmbito.classList.remove('oculto');
      zonaAmbito.replaceChildren(frase);
      return;
    }
    const visible = esRec && cambiaCuanto();
    const opciones = ambitos();
    if (!opciones.some(([a]) => a === b.ambito)) b.ambito = opciones[0][0];
    const teniaFoco = zonaAmbito.contains(document.activeElement);
    const partes = [];
    if (visible) {
      const barras = r.frecuencia === 'mensual' && mes ? barrasDeMeses(r, donde, b, cambiaCuanto()) : null;
      if (barras) partes.push(barras);
      if (opciones.length > 1) partes.push(botonesOpcion(opciones, b.ambito, (a) => { b.ambito = a; refrescar(); }, 'A qué meses afecta'));
      if (b.ambito === 'desde' && (donde.libre || !mes)) {
        const f = campoFecha('ficha-desde', b.desde);
        f.addEventListener('change', () => { b.desde = f.value || b.desde; refrescar(); });
        partes.push(listaFilas([filaDato('Desde el', f)]));
      }
      const nuevo = crear('b', null, texto(b.importe, cuantas(), b.importes));
      const frase = crear('p', 'ficha-frase');
      if (b.ambito === 'solo') frase.append(mes[0].toUpperCase() + mes.slice(1) + ': ', nuevo, '. Los demás meses, ', crear('b', null, texto(r.importe, conVeces ? habituales : 1)), ', como siempre.');
      else if (b.ambito === 'desde') frase.append('Desde el ' + fechaCorta(b.desde) + ': ', nuevo, '. Lo anterior no cambia.');
      else frase.append('Estaba mal desde el principio: ', nuevo, ' también en los meses pasados.');
      partes.push(frase);
    }
    zonaAmbito.classList.toggle('oculto', !visible);
    zonaAmbito.replaceChildren(...partes);
    if (teniaFoco) { const e = zonaAmbito.querySelector('[aria-pressed="true"]'); if (e) e.focus(); }
  }

  const pie = pieFicha(() => {
    if (cambiaRitmo()) return 'Guardar desde el ' + fechaCorta(b.proximo);
    if (!cambiaCuanto() && !cambiaTexto()) return '';
    if (!esRec || !cambiaCuanto()) return 'Guardar';
    return b.ambito === 'solo' ? 'Guardar solo en ' + mes : b.ambito === 'siempre' ? 'Guardar en todos los meses'
      : 'Guardar desde ' + (donde.libre || !mes ? 'el ' + fechaCorta(b.desde) : mes);
  }, async () => {
    const x = await apiConLecturas('guardar_registro', parametros());
    if (x.aviso) x.desc += ' · ' + x.aviso;   // un arrastre que puede haber cambiado (fase 22)
    return x;
  });

  function parametros() {
    const p = { hoja, id: r.id };
    const cambios = {};
    if (!b.nombre) throw new Error('Escribe el nombre.');
    if (b.nombre !== hay.nombre) p.concepto = b.nombre;
    if (b.categoria !== hay.categoria) cambios.categoria = b.categoria;
    if (b.fecha !== hay.fecha) cambios.fecha = b.fecha;
    if (cambiaRitmo()) {
      if (!b.importe) throw new Error('Escribe un importe válido.');
      p.ritmo = { cada: b.cada, desde: b.proximo };
      if (b.importe !== r.importe) cambios.importe = b.importe;
      if (conVeces && b.cada !== 12 && b.veces !== habituales) p.veces = b.veces;
    } else if (cambiaCuanto()) {
      if (b.veces > 0 && (b.importes ? b.importes.some((n) => !n) : !b.importe)) throw new Error('Escribe un importe válido.');
      if (!esRec) cambios.importe = b.importe;
      else if (b.ambito === 'solo') {
        p.excepcion_mes = { etiqueta: donde.etiqueta, ...(conVeces && { veces: b.veces }), ...(b.veces > 0 && (b.importes ? { importes: b.importes } : { importe: b.importe })) };
      } else {
        if (b.importe !== r.importe) cambios.importe = b.importe;
        if (b.ambito === 'desde' && cambios.importe != null) Object.assign(cambios, { modo: 'cambioPrecio', desde: b.desde });
        if (b.ambito === 'siempre' && conVeces && b.veces !== habituales) p.veces = b.veces;
        if (exc && (b.ambito === 'siempre' || b.desde.slice(0, 7) <= mesDeFicha(donde.etiqueta))) p.excepcion_mes = { etiqueta: donde.etiqueta, habitual: true };
        if (cambios.importe == null && !p.veces && !p.excepcion_mes) throw new Error('Eso es lo habitual: no hay nada que cambiar.');
      }
    }
    if (Object.keys(cambios).length) p.cambios = cambios;
    return p;
  }

  function refrescar() {
    bajo.textContent = textoBajo();
    pintarAmbito();
    nota.textContent = !cambiaTexto() || !esRec ? (b.fecha !== hay.fecha ? 'Si cae en otro mes, el gasto pasa a ese mes.' : '')
      : cambiaRitmo() || (cambiaCuanto() && b.ambito !== 'siempre') ? 'El nombre y la categoría cambian en todos los meses.' : '';
    pie.actualizar();
  }

  const partes = [zonaCifra, zonaAmbito, zonaFilas, nota];
  if (exc) partes.unshift(avisoExcepcion('Cambio solo de ' + mes + '. Normalmente ' + texto(r.importe, conVeces ? habituales : 1),
    () => apiConLecturas('guardar_registro', { hoja, id: r.id, excepcion_mes: { etiqueta: donde.etiqueta, habitual: true } })));
  const eliminar = botonEliminar(async () => {
    const x = await apiConLecturas('eliminar', { hoja, id: r.id });
    if (x.aviso) x.desc += ' · ' + x.aviso;
    return x;
  });
  if (esRec) {
    const fin = campoFecha('ficha-baja', registros.hoy);
    const baja = crear('button', 'btn-borde', 'Dar de baja');
    baja.type = 'button';
    dosToques(baja, () => ejecutarEditor(baja, 'Dando de baja…', () => apiConLecturas('baja', { id: r.id, fecha_fin: fin.value })));
    const botones = crear('div', 'fila');
    botones.append(baja, eliminar);
    partes.push(masOpciones('Dar de baja o eliminar', listaFilas([filaDato('Último día', fin)]), botones));
  } else partes.push(masOpciones('Eliminar este gasto', eliminar));
  editor.append(...partes, pie);
  pintarCuanto();
  pintarFilas();
  refrescar();
  return editor;
}

// Lo que un recurrente tiene distinto en ese mes. Con un servidor anterior a la fase 33, que no lo manda en «registros», sale de la línea.
function excepcionDe(r, { etiqueta, linea }) {
  if (!etiqueta) return null;
  if (r.excepciones) return r.excepciones.find((e) => e.mes === etiqueta) || null;
  const e = linea && { mes: etiqueta, veces: linea.excepcion, importe: linea.importe_excepcion, importes: linea.importes_excepcion };
  return e && (e.veces != null || e.importe != null) ? e : null;
}

function avisoExcepcion(texto, quitar) {
  const caja = crear('div', 'ficha-excepcion');
  const b = crear('button', null, 'Quitar');
  b.type = 'button';
  b.setAttribute('aria-label', 'Volver a lo habitual');
  b.addEventListener('click', () => ejecutarEditor(b, 'Guardando…', async () => {
    const x = await quitar();
    if (x.aviso) x.desc += ' · ' + x.aviso;
    return x;
  }));
  caja.append(crear('span', null, texto), b);
  return caja;
}

// "Diciembre 2026 (…)" → "2026-12"
function mesDeFicha(etiqueta) {
  const m = mesNatural(etiqueta);   // calendario.js
  return m ? isoDia(m, 1).slice(0, 7) : '';
}

// Cada cuántos meses se cobra un recurrente que no es semanal; un anual, cada 12.
function cadaDe(r) {
  return Number(r.cada_meses) || (r.frecuencia === 'anual' ? 12 : 1);
}

function textoRitmo(cada) {
  return cada === 1 ? 'Cada mes' : cada === 12 ? 'Cada año' : 'Cada ' + cada + ' meses';
}

// El cobro de k meses después: el mismo día o, si ese mes es más corto, el último.
function cobroTras(iso, dia, k) {
  const m = Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7)) - 1 + k;
  const mes = { ano: Math.floor(m / 12), mes: m % 12 };
  return isoDia(mes, Math.min(dia, new Date(Date.UTC(mes.ano, mes.mes + 1, 0)).getUTCDate()));   // calendario.js
}

// El primer cobro con un ritmo nuevo: contado desde el último que hubo y, si esa fecha ya pasó, el mismo día del primer mes que quede por delante.
function proximoCobro(r, cada, hoy) {
  const dia = r.dia || Number(r.inicio.slice(8));
  if (r.inicio > hoy) return r.inicio;
  let ultimo = 0;
  for (let k = 0; cobroTras(r.inicio, dia, k) <= hoy; k += cadaDe(r)) ultimo = k;
  let k = ultimo + cada;
  while (cobroTras(r.inicio, dia, k) < hoy) k++;
  return cobroTras(r.inicio, dia, k);
}

// ¿Se cobra en ese mes (contado desde el año 0) un recurrente que no es semanal?
function tieneCargo(r, mes) {
  const cuenta = (iso) => Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7)) - 1;
  const cada = cadaDe(r);
  const desde = cuenta(r.inicio);
  return mes >= desde && (mes - desde) % cada === 0 && (!r.fin || mes <= cuenta(r.fin));
}

// Cinco cargos alrededor de ese mes, con lo que costaría cada uno: en color, los que cambian. Es una ayuda para elegir; quien calcula
// es la hoja.
function barrasDeMeses(r, donde, b, cambia) {
  const natural = mesNatural(donde.etiqueta);
  if (!natural) return null;
  const este = natural.ano * 12 + natural.mes;
  const meses = [este];
  for (let m = este - 1; m > este - 24 && meses.length < 3; m--) if (tieneCargo(r, m)) meses.unshift(m);
  for (let m = este + 1; m < este + 60 && meses.length < 5; m++) if (tieneCargo(r, m)) meses.push(m);
  const desde = b.ambito === 'desde' ? Number(b.desde.slice(0, 4)) * 12 + Number(b.desde.slice(5, 7)) - 1 : b.ambito === 'solo' ? este : 0;
  const nombre = (m) => NOMBRES_MES[m % 12] + ' ' + Math.floor(m / 12);
  const total = (importe, veces, importes) => (importes ? sumaDe(importes.map((n) => n || 0)) : sumaDe([(importe || 0) * veces]));
  const datos = meses.map((m) => {
    const e = (r.excepciones || []).find((x) => partirEtiqueta(x.mes)[0].toLowerCase() === nombre(m));
    const alcanza = cambia && (b.ambito === 'solo' ? m === este : m >= desde);
    const base = { importe: r.importe, veces: r.veces || 1 };
    if (alcanza && (m === este || !e)) return { m, cambia: true, total: total(b.importe, b.veces, b.importes) };
    return { m, cambia: false, total: e ? total(e.importe == null ? base.importe : e.importe, e.veces == null ? base.veces : e.veces, e.importes) : total(base.importe, base.veces) };
  });
  const mayor = Math.max(...datos.map((d) => d.total), 0.01);
  const caja = crear('div', 'barras-meses');
  datos.forEach((d) => {
    const c = crear('div', (d.cambia ? 'cambia' : '') + (d.m === este ? ' este' : ''));
    const barra = crear('i');
    barra.style.setProperty('--alto', Math.max(5, d.total / mayor * 74) + 'px');
    c.append(crear('b', null, d.total ? eurosCortos(d.total) : '—'), barra, crear('span', null, NOMBRES_MES[d.m % 12].slice(0, 3)));
    caja.append(c);
  });
  return caja;
}

/* ---------- Un ingreso o un movimiento de ahorro ---------- */

// Los dos son iguales salvo sus filas: nombre, importe y lo que traiga cada uno. filas: [{ titulo, control, clave }] (clave: el parámetro que
// cambia) o [{ titulo, control }] si solo se lee. guardar(cambios) recibe solo lo que cambia.
function editorSencillo({ nombre, aspecto, importe, filas, notas = [], guardar, eliminar }) {
  const b = { concepto: nombre, importe };
  const editor = crear('div', 'editor ficha');
  const cambios = () => {
    const c = {};
    if (b.concepto !== nombre) c.concepto = b.concepto;
    if (b.importe !== importe) c.importe = b.importe;
    filas.filter((f) => f.clave).forEach((f) => { if (f.control.value && f.control.value !== f.valor) c[f.clave] = f.control.value; });
    return c;
  };
  cabeceraFicha({ nombre, aspecto, alCambiar: (n) => { b.concepto = n; refrescar(); } });
  const bajo = crear('p', 'bajo-cifra');
  const pie = pieFicha(() => (Object.keys(cambios()).length ? 'Guardar' : ''), () => {
    if (!b.concepto) throw new Error('Escribe el nombre.');
    if (!b.importe) throw new Error('Escribe un importe válido.');
    return guardar(cambios());
  });
  const refrescar = () => {
    bajo.textContent = b.importe && b.importe !== importe ? 'Antes ' + euros(importe) : '';
    pie.actualizar();
  };
  filas.forEach((f) => f.control.addEventListener('change', refrescar));
  const cuanto = crear('div', 'ficha-cuanto');
  cuanto.append(campoImporte({ id: 'ficha-importe', valor: importe, paso: 10, que: 'Importe', clase: 'cifra', alCambiar: (n) => { b.importe = n; refrescar(); } }), bajo);
  editor.append(cuanto, listaFilas(filas.map((f) => filaDato(f.titulo, f.control))), ...notas.map((t) => crear('p', 'ficha-nota', t)),
    masOpciones('Eliminar', botonEliminar(eliminar)), pie);
  refrescar();
  return editor;
}

// De una nómina no se cambia el mes; de un arrastre, nada (se corrige con «Recalcular»). El tipo, nunca. (Fase 18.3)
function editorIngreso(i) {
  const eliminar = () => apiConLecturas('borrar_ingreso', { id: i.id });
  if (i.tipo === 'arrastre') {
    const editor = crear('div', 'editor');
    editor.append(crear('p', 'aviso', 'El arrastre no se edita: se corrige con «Recalcular» en «Inicio» (toca el Ingreso del mes).'), botonEliminar(eliminar));
    return editor;
  }
  const esNomina = i.tipo === 'nómina';
  return editorSencillo({
    nombre: i.concepto, importe: i.importe, aspecto: { icono: 'entra', tono: 1 },
    filas: [
      { titulo: 'Día en que entra', clave: 'fecha', valor: i.fecha, control: campoFecha('ficha-fecha', i.fecha) },
      esNomina ? { titulo: 'Mes', control: crear('span', null, partirEtiqueta(i.mes)[0]) }
        : { titulo: 'Mes al que va', clave: 'mes', valor: i.mes, control: selectorDe('ficha-mes', (registros.meses || []).map((m) => [m.etiqueta, partirEtiqueta(m.etiqueta)[0]]), i.mes) },
      { titulo: 'Tipo', control: crear('span', null, i.tipo) }
    ],
    notas: esNomina ? ['Cambiar la fecha mueve el inicio del mes: algún gasto puntual puede pasar de un mes a otro. Para cambiar de mes, bórrala y vuelve a apuntarla.'] : [],
    guardar: async (cambios) => {
      const x = await apiConLecturas('editar_ingreso', { id: i.id, ...cambios });
      if (x.aviso) x.desc += ' · ' + x.aviso;
      return x;
    },
    eliminar
  });
}

// Del saldo inicial, solo el nombre y el importe. En la cuenta conjunta cada uno apunta lo suyo: «quién» no se cambia (fase 21).
function editorAhorro(m) {
  const suyo = m.de ? { id: m.id, de: m.de } : { id: m.id };   // los IDs se repiten entre las dos hojas
  const conjunta = datosAhorro && datosAhorro.conjunta;
  const filas = [];
  const notas = [];
  if (m.tipo === 'inicial') filas.push({ titulo: 'Fecha', control: crear('span', null, fecha(m.fecha)) });
  else {
    filas.push({ titulo: 'Fecha', clave: 'fecha', valor: m.fecha, control: campoFecha('ficha-fecha', m.fecha, null, datosAhorro ? unAnoDespues(datosAhorro.hoy) : null) });
    if (!conjunta) filas.push({ titulo: 'Quién', clave: 'quien', valor: m.quien, control: selectorDe('ficha-quien', [['yo', 'Yo'], ['pareja', 'Pareja']], m.quien) });
    notas.push(conjunta ? 'Si cambias la fecha, cambia el mes al que resta.' : 'Si cambias la fecha o quién, cambia el mes al que resta: solo lo tuyo cuenta en tu mes.');
  }
  filas.push({ titulo: 'Tipo', control: crear('span', null, NOMBRES_AHORRO[m.tipo] || m.tipo) });
  return editorSencillo({
    nombre: m.concepto, importe: m.importe, aspecto: { icono: 'hucha', tono: 3 }, filas, notas,
    guardar: (cambios) => apiConLecturas('editar_ahorro', { ...suyo, ...cambios }),
    eliminar: () => apiConLecturas('borrar_ahorro', suyo)
  });
}

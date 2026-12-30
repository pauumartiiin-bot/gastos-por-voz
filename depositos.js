// Depósitos de «Inicio» (fases 29 y 30): el icono y el tono de cada uno, su orden y cómo se mueven. app.js los pinta con los datos.

/* ---------- Icono y tono ---------- */

// Cada icono es un solo trazo (de Lucide, licencia ISC). El tono, de 0 a 8, elige sus colores en styles.css (.tono-0 … .tono-8).
const ICONOS_DEPOSITO = {
  birrete: 'M21.42 10.92a1 1 0 0 0-.02-1.84L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.83l8.57 3.91a2 2 0 0 0 1.66 0zM22 10v6M6 12.5V16a6 3 0 0 0 12 0v-3.5',
  banco: 'M3 22h18M6 18v-7M10 18v-7M14 18v-7M18 18v-7M12 2l8 5H4z',
  cesta: 'm15 11-1 9M19 11l-4-7M2 11h20M3.5 11l1.6 7.4a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 2-1.6l1.7-7.4M4.5 15.5h15M5 11l4-7M9 11l1 9',
  entrada: 'M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2zM13 5v2M13 17v2M13 11v2',
  repetir: 'm17 2 4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3',
  coche: 'M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2M9 17h6M5 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0M15 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  corazon: 'M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7zM3.22 12H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27',
  tijeras: 'M3 6a3 3 0 1 0 6 0 3 3 0 1 0-6 0M8.12 8.12 12 12M20 4 8.12 15.88M3 18a3 3 0 1 0 6 0 3 3 0 1 0-6 0M14.8 14.8 20 20',
  casa: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM9 21v-7h6v7',
  regalo: 'M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8S11 3 8 3a2.5 2.5 0 0 0 0 5M12 8s1-5 4-5a2.5 2.5 0 0 1 0 5',
  formas: 'M8.3 10a.7.7 0 0 1-.626-1.08L11.4 3a.7.7 0 0 1 1.198-.043L16.3 8.9a.7.7 0 0 1-.572 1.1zM3 14h7v7H3zM14 17.5a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0',
  hucha: 'M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8 0 3 2 4.5V20h4v-2h3v2h4v-4c1-.5 1.7-1 2-2h2v-4h-2c0-1-.5-1.5-1-2zM2 9v1c0 1.1.9 2 2 2h1M16 11h.01',
  entra: 'M12 3v14M6 11l6 6 6-6M4 21h16'
};

// Por el nombre, sin tildes. Una categoría que no encaje lleva su inicial (icono null) y un tono fijo que sale de su nombre.
const CATALOGO_DEPOSITOS = [
  [/formacion|curso|estudi|libro|master/, 'birrete', 0], [/financ|prestamo|deuda|banco|tarjeta|seguro/, 'banco', 1],
  [/aliment|comida|super|compra/, 'cesta', 2], [/ocio|salida|restaurante|plan/, 'entrada', 3], [/suscrip|digital/, 'repetir', 4],
  [/transporte|coche|gasolina|viaje/, 'coche', 5], [/salud|farmacia|deporte|gimnasio/, 'corazon', 6], [/cuidado|belleza|ropa/, 'tijeras', 7],
  [/casa|hogar|piso|alquiler|vivienda/, 'casa', 5], [/regalo|pareja|familia/, 'regalo', 3], [/^otros$/, 'formas', 8]
];

function aspectoDeposito(nombre) {
  const n = nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const c = CATALOGO_DEPOSITOS.find(([patron]) => patron.test(n));
  return c ? { icono: c[1], tono: c[2] } : { icono: null, tono: [...n].reduce((s, x) => s + x.charCodeAt(0), 0) % 9 };
}

// El icono en su cuadro de color, o la inicial si la categoría no tiene icono.
function emblema({ icono, tono }, inicial, clase = '') {
  const e = crear('span', ('emblema tono-' + tono + ' ' + clase).trim());
  e.append(icono ? trazoSvg(ICONOS_DEPOSITO[icono], '0 0 24 24') : crear('b', null, inicial));
  return e;
}

function trazoSvg(d, viewBox, clase) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('aria-hidden', 'true');
  if (clase) svg.setAttribute('class', clase);
  if (viewBox === '0 0 400 400') svg.setAttribute('preserveAspectRatio', 'none');
  const trazo = document.createElementNS(ns, 'path');
  trazo.setAttribute('d', d);
  svg.append(trazo);
  return svg;
}

/* ---------- Orden ---------- */

const CLAVE_ORDEN = 'gastos_orden_depositos';   // en este móvil, el mismo para todos los meses
const ID_AHORRO = '@ahorro';

function ordenGuardado() {
  try {
    const l = JSON.parse(leer(CLAVE_ORDEN) || '[]');
    return Array.isArray(l) ? l.filter((x) => typeof x === 'string') : [];
  } catch (err) {
    return [];
  }
}

// Los depósitos de este mes en el orden guardado; los que no estaban (una categoría nueva), al final.
function ordenarDepositos(ids) {
  const orden = ordenGuardado();
  return orden.filter((id) => ids.includes(id)).concat(ids.filter((id) => !orden.includes(id)));
}

// Guarda el orden de lo que se ve sin perder el sitio de las categorías que este mes no salen.
function mezclarOrden(orden, ids) {
  const cola = ids.slice();
  return orden.concat(ids.filter((id) => !orden.includes(id))).map((id) => (ids.includes(id) ? cola.shift() : id));
}

// Cuáles ocupan la fila entera: los que son anchos de por sí y, para que no quede un hueco, el último de cada tramo impar de
// estrechos. Es la única regla de la rejilla. Mientras se mueven, cada uno mide lo suyo y el hueco se ve, como en el iPhone.
function anchosDepositos(items) {
  const r = items.map((x) => x.ancho);
  let tramo = 0;
  items.forEach((x, i) => {
    if (x.ancho) { tramo = 0; return; }
    tramo++;
    if (tramo % 2 && (i === items.length - 1 || items[i + 1].ancho)) r[i] = true;
  });
  return r;
}

/* ---------- Moverlos ---------- */

/*
 * Como los widgets del iPhone: al mantener pulsado, todos tiemblan y el que se coge sale hacia el dedo.
 *
 * Para que vaya fluido en el móvil, cada cosa la mueve quien mejor lo hace:
 *  - El temblor y el «salir hacia el dedo» son CSS sobre .deposito-cuerpo: los anima la gráfica, aunque el código esté ocupado.
 *  - El que se lleva está fijo en la pantalla (position: fixed) y pegado al dedo: si la página se desliza, a él no le afecta.
 *  - Los que se apartan van con un muelle hacia su sitio (tira más cuanto más lejos, y frena): cambiar de rumbo a medias no se nota
 *    porque conserva la velocidad. Solo se calculan y se escriben los que se están moviendo.
 *  - Nadie cambia de tamaño durante el arrastre: obligaría a recolocar los textos en cada fotograma.
 *
 * Hay dos grupos (fase 30): los fijos, en rejilla, y la fila que se desliza. Cada depósito se mueve dentro del suyo, porque el grupo
 * lo decide si tiene presupuesto. Al mover, la fila se despliega de tres en tres: así se ven todos y no hay que deslizar a ciegas.
 */
const MUELLE = 300;             // dureza y freno: rápido y con un rebote apenas visible
const FRENO = 27;
const HUECO_DEPOSITOS = 12;     // el mismo «gap» que la rejilla
const MS_PULSAR = 430;          // para empezar; una vez en marcha, se cogen al tocarlos
const MS_DUDA = 80;             // el sitio nuevo tiene que mantenerse este rato: cruzar la pantalla no alborota a todos
const BORDE_PX = 96;            // cerca del borde de la pantalla, la página acompaña: despacio, y más rápido cuanto más cerca
const DESLIZAR_MAX = 560;       // px por segundo
const COLUMNAS_FILA = 3;        // la fila, desplegada
const MARGEN_FILA = 16;         // la fila llega a los bordes de la pantalla; sus depósitos empiezan aquí
const HUECO_FILA = 10;
const menosMovimiento = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

// grupos: [{ caja, fila (true si es la que se desliza), fichas, ancho, alto }]
const mudanza = { activa: false, saliendo: 0, grupos: [], mano: null, bucle: 0, ultimo: 0, sinToque: false, alTerminar: null };

function fichasMudanza() {
  return mudanza.grupos.flatMap((g) => g.fichas);
}

function depositosMoviendose() {
  return mudanza.activa;
}

// Dónde va cada uno de un grupo si están en ese orden. definitivo: como quedan al terminar.
function planoDepositos(g, lista, definitivo) {
  if (g.fila) return definitivo ? planoFila(g, lista) : planoDesplegado(g, lista);
  return planoRejilla(g, lista, definitivo ? anchosDepositos(lista) : lista.map((f) => f.ancho));
}

// La rejilla, en números. enteros: quién ocupa la fila entera.
function planoRejilla(g, lista, enteros) {
  const ancho = g.ancho;
  const medio = (ancho - HUECO_DEPOSITOS) / 2;
  const r = [];
  let y = 0;
  for (let i = 0; i < lista.length;) {
    const h = lista[i].h;
    if (enteros[i]) {
      r.push({ x: 0, y, w: ancho });
      y += h + HUECO_DEPOSITOS;
      i += 1;
    } else {
      const pareja = i + 1 < lista.length && !enteros[i + 1];
      r.push({ x: 0, y, w: medio });
      if (pareja) r.push({ x: medio + HUECO_DEPOSITOS, y, w: medio });
      y += (pareja ? Math.max(h, lista[i + 1].h) : h) + HUECO_DEPOSITOS;
      i += pareja ? 2 : 1;
    }
  }
  r.alto = Math.max(0, y - HUECO_DEPOSITOS);
  return r;
}

function planoFila(g, lista) {
  const r = lista.map((f, i) => ({ x: MARGEN_FILA + i * (f.w + HUECO_FILA), y: g.arriba, w: f.w }));
  r.alto = g.altoFila;
  return r;
}

// De tres en tres y un poco más pequeños (g.escala, que aplica el CSS desde el centro).
function planoDesplegado(g, lista) {
  const paso = (g.ancho - 2 * MARGEN_FILA + HUECO_FILA) / COLUMNAS_FILA;
  const alto = lista.length ? lista[0].h * g.escala + HUECO_FILA : 0;
  const r = lista.map((f, i) => ({ x: MARGEN_FILA + (i % COLUMNAS_FILA) * paso + (paso - HUECO_FILA - f.w) / 2,
    y: Math.floor(i / COLUMNAS_FILA) * alto - f.h * (1 - g.escala) / 2, w: f.w }));
  r.alto = Math.ceil(lista.length / COLUMNAS_FILA) * alto;
  return r;
}

function darSitios(definitivo = false) {
  mudanza.grupos.forEach((g) => {
    const plano = planoDepositos(g, g.fichas, definitivo);
    // La página nunca se acorta mientras se mueven: si estás abajo del todo, daría un salto.
    g.alto = Math.max(g.alto, plano.alto);
    g.caja.style.height = g.alto + 'px';
    g.fichas.forEach((f, i) => { f.sitio = plano[i]; f.quieto = false; });
  });
  moverBucle();
}

function moverBucle() {
  if (mudanza.bucle) return;
  mudanza.ultimo = 0;
  mudanza.bucle = requestAnimationFrame(cuadroMudanza);
}

function guardarMudanza() {
  escribir(CLAVE_ORDEN, JSON.stringify(mezclarOrden(ordenGuardado(), fichasMudanza().map((f) => f.id))));
}

// Los depósitos dejan la rejilla y pasan a colocarse con su posición exacta, sin que se note el cambio. No se crea ni se quita
// ningún nodo: puede haber un dedo encima de uno.
function empezarMudanza() {
  const m = mudanza;
  if (m.activa || !m.grupos.some((g) => g.caja.querySelector('.deposito'))) return;
  m.grupos.forEach((g) => {
    const deslizado = g.caja.scrollLeft;   // la fila deja de deslizarse: cada uno sale de donde se ve
    g.ancho = g.caja.clientWidth;
    g.alto = g.altoFila = g.caja.offsetHeight;
    g.fichas = [...g.caja.querySelectorAll('.deposito')].map((el) => ({ el, id: el.dataset.deposito, ancho: el.dataset.ancho === 'si',
      x: el.offsetLeft - deslizado, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight, vx: 0, vy: 0, vw: 0 }));
    if (g.fila && g.fichas.length) {
      const [f] = g.fichas;
      g.arriba = f.y;
      g.escala = Math.min(1, ((g.ancho - 2 * MARGEN_FILA + HUECO_FILA) / COLUMNAS_FILA - HUECO_FILA) / f.w);
      g.caja.style.setProperty('--escala', g.escala.toFixed(3));
    }
  });
  fichasMudanza().forEach((f, i) => {
    f.el.style.height = f.h + 'px';
    f.el.style.setProperty('--fase', (-0.07 * (i % 5)).toFixed(2) + 's');   // que no tiemblen a la vez
    colocarFicha(f);
  });
  m.activa = true;
  m.saliendo = 0;
  m.grupos.forEach((g) => g.caja.classList.add('moviendo'));
  document.body.classList.add('moviendo-depositos');
  darSitios();
}

function colocarFicha(f) {
  if (f.puesto !== f.w) {
    f.puesto = f.w;
    f.el.style.width = f.w + 'px';
  }
  f.el.style.transform = 'translate3d(' + f.x.toFixed(2) + 'px,' + f.y.toFixed(2) + 'px,0)';
}

// Se para el temblor, cada uno recupera su ancho en la rejilla y, cuando han llegado, vuelve la página normal.
function terminarMudanza() {
  const m = mudanza;
  if (!m.activa || m.saliendo) return;
  dejarDeposito();
  m.saliendo = performance.now();
  m.grupos.forEach((g) => g.caja.classList.add('parando'));
  document.body.classList.remove('moviendo-depositos');
  darSitios(true);
}

// Sin esperar a nadie: al cambiar de pestaña o de mes.
function cortarMudanza(repintar = false) {
  const m = mudanza;
  if (!m.activa) return;
  dejarDeposito();
  cancelAnimationFrame(m.bucle);
  m.bucle = 0;
  m.activa = false;
  m.saliendo = 0;
  document.body.classList.remove('moviendo-depositos');
  m.grupos.forEach((g) => {
    g.caja.classList.remove('moviendo', 'parando');
    g.caja.style.height = '';
    g.fichas.forEach(({ el }) => {
      el.style.width = el.style.height = el.style.transform = '';
      el.classList.remove('encima');
    });
    g.fichas = [];
    g.caja.scrollLeft = 0;
  });
  if (repintar) m.alTerminar();
}

function cogerDeposito(el, e) {
  const m = mudanza;
  empezarMudanza();
  const g = m.grupos.find((x) => x.fichas.some((f) => f.el === el));
  if (!g) return;
  const f = g.fichas.find((x) => x.el === el);
  const c = g.caja.getBoundingClientRect();
  fichasMudanza().forEach((x) => x.el.classList.toggle('encima', x === f));
  m.mano = { f, g, id: e.pointerId, x: e.clientX, y: e.clientY, inicioY: e.clientY, dx: e.clientX - c.left - f.x, dy: e.clientY - c.top - f.y,
    arriba: false, abajo: false, prisa: 0, resto: 0, opcion: -1, desde: 0, cx: null, cy: null };
  el.classList.add('cogido');
  document.documentElement.classList.add('con-deposito');   // la página no se desliza sola con el dedo
  pegarAlDedo();
  moverBucle();
}

// Fijo en la pantalla, exactamente bajo el dedo.
function pegarAlDedo() {
  const { f, x, y, dx, dy } = mudanza.mano;
  f.el.style.transform = 'translate3d(' + (x - dx).toFixed(1) + 'px,' + (y - dy).toFixed(1) + 'px,0)';
}

function dejarDeposito() {
  const m = mudanza;
  if (!m.mano) return;
  const { f, g, x, y, dx, dy } = m.mano;
  // De la pantalla a la página, en el mismo punto; desde ahí, el muelle lo lleva a su sitio.
  const c = g.caja.getBoundingClientRect();
  f.x = x - dx - c.left;
  f.y = y - dy - c.top;
  f.vx = f.vy = 0;
  f.quieto = false;
  f.el.classList.remove('cogido');
  colocarFicha(f);
  document.documentElement.classList.remove('con-deposito');
  m.mano = null;
  guardarMudanza();
  m.sinToque = true;   // el toque que acaba de soltarlo no abre nada ni termina la mudanza
  setTimeout(() => { m.sinToque = false; }, 80);
  moverBucle();
}

// Prueba el que se lleva en cada sitio posible de su grupo y se queda con el más cercano. El actual tiene 12 px de ventaja: sin vaivenes.
function buscarSitio(ahora, c) {
  const m = mudanza;
  const { f, g } = m.mano;
  const cx = m.mano.x - m.mano.dx - c.left + f.w / 2;
  const cy = m.mano.y - m.mano.dy - c.top + f.h / 2;
  const parado = m.mano.cx != null && Math.hypot(cx - m.mano.cx, cy - m.mano.cy) < 2;
  if (parado && m.mano.opcion < 0) return;   // el dedo no se ha movido: nada que decidir
  if (!parado) {
    m.mano.cx = cx;
    m.mano.cy = cy;
    const i = g.fichas.indexOf(f);
    const resto = g.fichas.filter((x) => x !== f);
    const lejos = (k) => {
      const p = planoDepositos(g, [...resto.slice(0, k), f, ...resto.slice(k)], false)[k];
      return Math.hypot(p.x + p.w / 2 - cx, p.y + f.h / 2 - cy);
    };
    let mejor = i;
    let distancia = lejos(i) - 12;
    for (let k = 0; k <= resto.length; k++) {
      const d = k === i ? Infinity : lejos(k);
      if (d < distancia) { distancia = d; mejor = k; }
    }
    if (mejor === i) { m.mano.opcion = -1; return; }
    if (mejor !== m.mano.opcion) { m.mano.opcion = mejor; m.mano.desde = ahora; return; }
  }
  if (ahora - m.mano.desde < MS_DUDA) return;
  const resto = g.fichas.filter((x) => x !== f);
  g.fichas = [...resto.slice(0, m.mano.opcion), f, ...resto.slice(m.mano.opcion)];
  m.mano.opcion = -1;
  darSitios();
}

// Con el dedo cerca del borde, la página se desliza: arranca poco a poco y se para igual. Si se cogió ya cerca del borde, no hasta
// que el dedo vaya hacia él: coger un depósito no puede mover la página.
function acompanar(dt) {
  const { mano } = mudanza;
  const altura = window.innerHeight;
  const arriba = Math.max(0, BORDE_PX - mano.y) / BORDE_PX;
  const abajo = Math.max(0, mano.y - (altura - BORDE_PX - 40)) / BORDE_PX;   // la barra de «Listo» queda en medio
  if (!arriba || mano.y < mano.inicioY - 24) mano.arriba = true;
  if (!abajo || mano.y > mano.inicioY + 24) mano.abajo = true;
  const parte = arriba && mano.arriba ? -Math.min(1, arriba) : abajo && mano.abajo ? Math.min(1, abajo) : 0;
  const meta = Math.sign(parte) * parte * parte * DESLIZAR_MAX;
  mano.prisa += (meta - mano.prisa) * Math.min(1, dt * 6);
  if (Math.abs(mano.prisa) < 4) { mano.prisa = 0; mano.resto = 0; return; }
  // Píxeles enteros: el iPhone redondea los decimales, y se vería a saltitos.
  mano.resto += mano.prisa * dt;
  const px = Math.trunc(mano.resto);
  if (!px) return;
  mano.resto -= px;
  window.scrollBy(0, px);
}

// Un paso del muelle: la velocidad cambia con lo que falta por llegar y se frena; la posición, con la velocidad.
function avanzar(o, valor, velocidad, meta, dureza, freno, dt) {
  o[velocidad] += ((meta - o[valor]) * dureza - o[velocidad] * freno) * dt;
  o[valor] += o[velocidad] * dt;
}

// Un fotograma. El bucle solo vive mientras algo se mueve: con todos quietos, el temblor sigue por su cuenta (CSS).
function cuadroMudanza(ahora) {
  const m = mudanza;
  const dt = m.ultimo ? Math.min(0.034, Math.max(0.001, (ahora - m.ultimo) / 1000)) : 1 / 60;
  m.ultimo = ahora;
  m.bucle = 0;

  if (m.mano) {
    pegarAlDedo();
    acompanar(dt);
    buscarSitio(ahora, m.mano.g.caja.getBoundingClientRect());
  }

  const pasos = Math.ceil(dt / 0.008);
  const h = dt / pasos;
  const dureza = menosMovimiento.matches ? 700 : MUELLE;
  const freno = menosMovimiento.matches ? 53 : FRENO;
  let moviendose = false;
  fichasMudanza().forEach((f) => {
    if (f.quieto || (m.mano && m.mano.f === f)) return;
    const { x, y, w } = f.sitio;
    for (let i = 0; i < pasos; i++) {
      avanzar(f, 'x', 'vx', x, dureza, freno, h);
      avanzar(f, 'y', 'vy', y, dureza, freno, h);
      if (f.w !== w) avanzar(f, 'w', 'vw', w, dureza, 2 * Math.sqrt(dureza), h);
    }
    if (Math.abs(f.x - x) + Math.abs(f.y - y) + Math.abs(f.w - w) < 0.5 && Math.abs(f.vx) + Math.abs(f.vy) < 8) {
      Object.assign(f, { x, y, w, vx: 0, vy: 0, vw: 0, quieto: true });
      f.el.classList.remove('encima');
    } else {
      moviendose = true;
    }
    colocarFicha(f);
  });

  if (m.saliendo && (!moviendose || ahora - m.saliendo > 900)) return cortarMudanza(true);
  if ((moviendose || m.mano || m.saliendo) && !m.bucle) m.bucle = requestAnimationFrame(cuadroMudanza);
}

/**
 * Escucha los depósitos (una vez, al abrir la app). zona: lo que contiene los dos grupos; grupos: [{ caja, fila }]; alTerminar: ya en
 * su sitio.
 */
function prepararMudanza(zona, grupos, alTerminar) {
  const m = mudanza;
  m.grupos = grupos.map((g) => ({ ...g, fichas: [] }));
  m.alTerminar = alTerminar;

  zona.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.deposito');
    if (m.mano || m.saliendo || !el || !e.isPrimary || e.button) return;
    if (m.activa) return cogerDeposito(el, e);   // ya en marcha: se coge al tocarlo
    let ultimo = e;
    const aviso = setTimeout(() => {
      el.classList.add('pulsado');
      zona.classList.add('preparada');   // cada uno pasa a su propia capa antes de moverse, y no al empezar
    }, 130);
    const espera = setTimeout(() => {
      soltar();
      cogerDeposito(el, ultimo);
    }, MS_PULSAR);
    const seguir = (x) => {
      ultimo = x;
      if (Math.hypot(x.clientX - e.clientX, x.clientY - e.clientY) > 9) soltar();
    };
    const soltar = () => {
      clearTimeout(aviso);
      clearTimeout(espera);
      el.classList.remove('pulsado');
      zona.classList.remove('preparada');
      window.removeEventListener('pointermove', seguir);
      window.removeEventListener('pointerup', soltar);
      window.removeEventListener('pointercancel', soltar);
    };
    window.addEventListener('pointermove', seguir);
    window.addEventListener('pointerup', soltar);
    window.addEventListener('pointercancel', soltar);
  });
  // Con uno en la mano, el dedo lo mueve a él y no a la página.
  zona.addEventListener('touchmove', (e) => { if (m.mano && e.cancelable) e.preventDefault(); }, { passive: false });
  zona.addEventListener('contextmenu', (e) => e.preventDefault());
  zona.addEventListener('click', (e) => {
    if (!m.sinToque && !m.activa) return;
    e.stopPropagation();
    e.preventDefault();
  }, true);
  // Con teclado: las flechas mueven el depósito que tiene el foco.
  zona.addEventListener('keydown', (e) => {
    const paso = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];
    const g = m.grupos.find((x) => x.fichas.some((f) => f.el.contains(e.target)));
    if (!m.activa || !paso || !g) return;
    const i = g.fichas.findIndex((f) => f.el.contains(e.target));
    if (!g.fichas[i + paso]) return;
    e.preventDefault();
    [g.fichas[i], g.fichas[i + paso]] = [g.fichas[i + paso], g.fichas[i]];
    darSitios();
    guardarMudanza();
    $('mover-aviso').textContent = g.fichas[i + paso].el.dataset.nombre + ': posición ' + (i + paso + 1) + ' de ' + g.fichas.length;
  });

  window.addEventListener('pointermove', (e) => {
    if (!m.mano || e.pointerId !== m.mano.id) return;
    m.mano.x = e.clientX;
    m.mano.y = e.clientY;
  });
  ['pointerup', 'pointercancel'].forEach((t) => window.addEventListener(t, (e) => {
    if (m.mano && e.pointerId === m.mano.id) dejarDeposito();
  }));
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') terminarMudanza(); });
  // Tocar fuera también termina, como en el iPhone.
  document.querySelector('.app').addEventListener('click', (e) => {
    if (m.activa && !m.sinToque && !e.target.closest('.deposito, #mover-depositos')) terminarMudanza();
  });
}

// Vuelve al orden de siempre (porDefecto), sin salir.
function restablecerOrden(porDefecto) {
  mudanza.grupos.forEach((g) => g.fichas.sort((a, b) => porDefecto.indexOf(a.id) - porDefecto.indexOf(b.id)));
  darSitios();
  escribir(CLAVE_ORDEN, null);
}

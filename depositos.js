// Depósitos de «Mes» (fase 29): el icono y el tono de cada uno, su orden y cómo se mueven. app.js los pinta con los datos.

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
  hucha: 'M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8 0 3 2 4.5V20h4v-2h3v2h4v-4c1-.5 1.7-1 2-2h2v-4h-2c0-1-.5-1.5-1-2zM2 9v1c0 1.1.9 2 2 2h1M16 11h.01'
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
// estrechos. Es la única regla de la rejilla: la usan el pintado y el arrastre.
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
 * Como los widgets del iPhone: al mantener pulsado, todos tiemblan y el que se coge sale hacia el dedo. No hay animaciones
 * sueltas: mientras dura, un solo bucle calcula en cada fotograma dónde está cada depósito con un muelle hacia su sitio (tira más
 * cuanto más lejos está, y frena). Así un cambio de rumbo a medias no se nota: conserva la velocidad que llevaba.
 */
const MUELLE = 300;            // dureza y freno: rápido y con un rebote apenas visible
const FRENO = 27;
const ESCALA_COGIDO = 1.06;
const HUECO_DEPOSITOS = 12;    // el mismo «gap» que la rejilla
const MS_PULSAR = 430;         // para empezar; ya moviéndolos basta MS_PULSAR_DENTRO, y un gesto rápido sigue deslizando la página
const MS_PULSAR_DENTRO = 110;
const MS_DUDA = 70;            // el sitio nuevo tiene que mantenerse este rato: cruzar la pantalla no alborota a todos
const menosMovimiento = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

const mudanza = { activa: false, saliendo: 0, fichas: [], mano: null, bucle: 0, ultimo: 0, temblor: 0, sinToque: false, caja: null, alEmpezar: null, alTerminar: null };

function depositosMoviendose() {
  return mudanza.activa;
}

// Dónde va cada uno si están en ese orden: la rejilla, en números.
function planoDepositos(lista) {
  const ancho = mudanza.caja.clientWidth;
  const medio = (ancho - HUECO_DEPOSITOS) / 2;
  const enteros = anchosDepositos(lista);
  const r = [];
  let y = 0;
  for (let i = 0; i < lista.length;) {
    if (enteros[i]) {
      r.push({ x: 0, y, w: ancho, h: lista[i].h });
      y += lista[i].h + HUECO_DEPOSITOS;
      i += 1;
    } else {
      const h = Math.max(lista[i].h, lista[i + 1].h);
      r.push({ x: 0, y, w: medio, h }, { x: medio + HUECO_DEPOSITOS, y, w: medio, h });
      y += h + HUECO_DEPOSITOS;
      i += 2;
    }
  }
  r.alto = Math.max(0, y - HUECO_DEPOSITOS);
  return r;
}

function darSitios() {
  const plano = planoDepositos(mudanza.fichas);
  mudanza.caja.style.height = plano.alto + 'px';
  mudanza.fichas.forEach((f, i) => { f.sitio = plano[i]; });
}

function guardarMudanza() {
  escribir(CLAVE_ORDEN, JSON.stringify(mezclarOrden(ordenGuardado(), mudanza.fichas.map((f) => f.id))));
}

// Los depósitos dejan la rejilla y pasan a colocarse con su posición exacta, sin que se note el cambio. No se crea ni se quita
// ningún nodo: puede haber un dedo encima de uno.
function empezarMudanza() {
  const m = mudanza;
  if (m.activa || !m.caja.querySelector('.deposito')) return;
  m.alEmpezar();
  m.fichas = [...m.caja.querySelectorAll('.deposito')].map((el, i) => {
    el.classList.remove('pulsado');
    return { el, id: el.dataset.deposito, ancho: el.dataset.ancho === 'si', fase: i * 2.4,
      x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight, vx: 0, vy: 0, vw: 0, s: 1, vs: 0, a: 0, va: 0 };
  });
  m.fichas.forEach((f) => {
    f.el.style.width = f.w + 'px';
    f.el.style.height = f.h + 'px';
    f.el.style.transform = 'translate3d(' + f.x + 'px,' + f.y + 'px,0)';
  });
  m.activa = true;
  m.saliendo = 0;
  m.caja.classList.add('moviendo');
  document.body.classList.add('moviendo-depositos');
  darSitios();
  m.ultimo = performance.now();
  m.bucle = requestAnimationFrame(cuadroMudanza);
}

// Se para el temblor y, cuando todos han llegado, vuelve la rejilla.
function terminarMudanza() {
  const m = mudanza;
  if (!m.activa || m.saliendo) return;
  dejarDeposito();
  m.saliendo = performance.now();
  document.body.classList.remove('moviendo-depositos');
}

// Sin esperar a nadie: al cambiar de pestaña o de mes.
function cortarMudanza(repintar = false) {
  const m = mudanza;
  if (!m.activa) return;
  dejarDeposito();
  cancelAnimationFrame(m.bucle);
  m.activa = false;
  m.saliendo = 0;
  m.temblor = 0;
  m.caja.classList.remove('moviendo');
  m.caja.style.height = '';
  document.body.classList.remove('moviendo-depositos');
  m.fichas.forEach(({ el }) => { el.style.width = el.style.height = el.style.transform = el.style.zIndex = ''; });
  m.fichas = [];
  if (repintar) m.alTerminar();
}

function cogerDeposito(el, e) {
  const m = mudanza;
  empezarMudanza();
  const f = m.fichas.find((x) => x.el === el);
  if (!f) return;
  const c = m.caja.getBoundingClientRect();
  m.mano = { f, id: e.pointerId, x: e.clientX, y: e.clientY, dx: e.clientX - c.left - f.x, dy: e.clientY - c.top - f.y, opcion: -1, desde: 0 };
  m.fichas.forEach((x) => { x.el.style.zIndex = x === f ? 2 : 1; });
  el.classList.add('cogido');
}

function dejarDeposito() {
  const m = mudanza;
  if (!m.mano) return;
  m.mano.f.el.classList.remove('cogido');
  m.mano = null;
  guardarMudanza();
  m.sinToque = true;   // el toque que acaba de soltarlo no abre nada ni termina la mudanza
  setTimeout(() => { m.sinToque = false; }, 80);
}

// Prueba el que se lleva en cada sitio posible y se queda con el más cercano. El actual tiene 10 px de ventaja: sin vaivenes.
function buscarSitio(ahora) {
  const m = mudanza;
  const { f } = m.mano;
  const i = m.fichas.indexOf(f);
  const resto = m.fichas.filter((x) => x !== f);
  const cx = f.x + f.w / 2;
  const cy = f.y + f.h / 2;
  const con = (k) => [...resto.slice(0, k), f, ...resto.slice(k)];
  const lejos = (k) => {
    const p = planoDepositos(con(k))[k];
    return Math.hypot(p.x + p.w / 2 - cx, p.y + p.h / 2 - cy);
  };
  let mejor = i;
  let distancia = lejos(i) - 10;
  for (let k = 0; k <= resto.length; k++) {
    const d = k === i ? Infinity : lejos(k);
    if (d < distancia) { distancia = d; mejor = k; }
  }
  if (mejor === i) { m.mano.opcion = -1; return; }
  if (mejor !== m.mano.opcion) { m.mano.opcion = mejor; m.mano.desde = ahora; return; }
  if (ahora - m.mano.desde < MS_DUDA) return;
  m.fichas = con(mejor);
  m.mano.opcion = -1;
  darSitios();
}

// Un paso del muelle: la velocidad cambia con lo que falta por llegar y se frena; la posición, con la velocidad.
function avanzar(o, valor, velocidad, meta, dureza, freno, dt) {
  o[velocidad] += ((meta - o[valor]) * dureza - o[velocidad] * freno) * dt;
  o[valor] += o[velocidad] * dt;
}

function cuadroMudanza(ahora) {
  const m = mudanza;
  const dt = Math.min(0.034, Math.max(0.001, (ahora - m.ultimo) / 1000));
  const calma = menosMovimiento.matches;
  const c = m.caja.getBoundingClientRect();
  m.ultimo = ahora;
  m.temblor += ((m.saliendo || calma ? 0 : 1) - m.temblor) * Math.min(1, dt * 9);

  if (m.mano) {
    const { f } = m.mano;
    const arriba = 110 - m.mano.y;
    const abajo = m.mano.y - (window.innerHeight - 130);
    const empuje = arriba > 0 ? -arriba : Math.max(0, abajo);
    if (empuje) window.scrollBy(0, Math.max(-900, Math.min(900, empuje * 11)) * dt);   // cerca del borde, la página acompaña
    const pegado = Math.min(1, dt * 34);   // casi pegado al dedo: solo le quita el temblor
    const antes = { x: f.x, y: f.y };
    f.x += (m.mano.x - c.left - m.mano.dx - f.x) * pegado;
    f.y += (m.mano.y - c.top - m.mano.dy - f.y) * pegado;
    f.vx += ((f.x - antes.x) / dt - f.vx) * 0.35;   // al soltarlo, sigue con la velocidad que llevaba
    f.vy += ((f.y - antes.y) / dt - f.vy) * 0.35;
    buscarSitio(ahora);
  }

  const pasos = Math.ceil(dt / 0.008);
  const h = dt / pasos;
  const dureza = calma ? 700 : MUELLE;
  const freno = calma ? 53 : FRENO;
  let quietos = true;
  m.fichas.forEach((f) => {
    const cogido = !!m.mano && m.mano.f === f;
    const escala = cogido ? ESCALA_COGIDO : 1;
    const giro = cogido && !calma ? Math.max(-6, Math.min(6, f.vx * 0.0032)) : 0;
    for (let i = 0; i < pasos; i++) {
      if (!cogido) {
        avanzar(f, 'x', 'vx', f.sitio.x, dureza, freno, h);
        avanzar(f, 'y', 'vy', f.sitio.y, dureza, freno, h);
        avanzar(f, 'w', 'vw', f.sitio.w, dureza, 2 * Math.sqrt(dureza), h);
      }
      avanzar(f, 's', 'vs', escala, 380, calma ? 39 : 24, h);
      avanzar(f, 'a', 'va', giro, 170, 17, h);
    }
    const falta = Math.hypot(f.x - f.sitio.x, f.y - f.sitio.y);
    if (!cogido && (falta > 0.4 || Math.abs(f.w - f.sitio.w) > 0.4 || Math.abs(f.s - 1) > 0.002)) quietos = false;

    // Los grandes tiemblan menos: con el mismo giro, sus bordes se moverían más.
    const giroTemblor = cogido ? 0 : Math.sin(ahora * 0.023 + f.fase) * (0.35 + 0.75 * Math.min(1, 172 / f.w)) * m.temblor;
    const saltoTemblor = cogido ? 0 : Math.cos(ahora * 0.019 + f.fase * 1.7) * 0.5 * m.temblor;
    const w = Math.round(f.w * 10) / 10;
    if (w !== f.puesto) {
      f.puesto = w;
      f.el.style.width = w + 'px';
    }
    f.el.style.transform = 'translate3d(' + f.x.toFixed(2) + 'px,' + (f.y + saltoTemblor).toFixed(2) + 'px,0) rotate(' +
      (f.a + giroTemblor).toFixed(3) + 'deg) scale(' + f.s.toFixed(4) + ')';
  });

  if (m.saliendo && ((quietos && m.temblor < 0.03) || ahora - m.saliendo > 900)) return cortarMudanza(true);
  m.bucle = requestAnimationFrame(cuadroMudanza);
}

/** Escucha la caja de los depósitos (una vez, al abrir la app). alEmpezar: antes de medirlos; alTerminar: ya en la rejilla. */
function prepararMudanza(caja, alEmpezar, alTerminar) {
  const m = mudanza;
  m.caja = caja;
  m.alEmpezar = alEmpezar;
  m.alTerminar = alTerminar;

  caja.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.deposito');
    if (m.mano || m.saliendo || !el || !e.isPrimary || e.button || e.target.closest('.deposito-dentro')) return;
    let ultimo = e;
    const aviso = m.activa ? 0 : setTimeout(() => el.classList.add('pulsado'), 130);
    const espera = setTimeout(() => {
      soltar();
      cogerDeposito(el, ultimo);
    }, m.activa ? MS_PULSAR_DENTRO : MS_PULSAR);
    const seguir = (x) => {
      ultimo = x;
      const libre = m.activa && x.pointerType === 'mouse';   // con ratón, la rueda ya desliza la página
      if (!libre && Math.hypot(x.clientX - e.clientX, x.clientY - e.clientY) > 9) soltar();
    };
    const soltar = () => {
      clearTimeout(aviso);
      clearTimeout(espera);
      el.classList.remove('pulsado');
      window.removeEventListener('pointermove', seguir);
      window.removeEventListener('pointerup', soltar);
      window.removeEventListener('pointercancel', soltar);
    };
    window.addEventListener('pointermove', seguir);
    window.addEventListener('pointerup', soltar);
    window.addEventListener('pointercancel', soltar);
  });
  // Con uno en la mano, el dedo lo mueve a él y no a la página.
  caja.addEventListener('touchmove', (e) => { if (m.mano && e.cancelable) e.preventDefault(); }, { passive: false });
  caja.addEventListener('contextmenu', (e) => e.preventDefault());
  caja.addEventListener('click', (e) => {
    if (!m.sinToque && !m.activa) return;
    e.stopPropagation();
    e.preventDefault();
  }, true);
  // Con teclado: las flechas mueven el depósito que tiene el foco.
  caja.addEventListener('keydown', (e) => {
    const paso = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];
    const i = m.fichas.findIndex((f) => f.el.contains(e.target));
    if (!m.activa || !paso || !m.fichas[i + paso] || i < 0) return;
    e.preventDefault();
    [m.fichas[i], m.fichas[i + paso]] = [m.fichas[i + paso], m.fichas[i]];
    darSitios();
    guardarMudanza();
    $('mover-aviso').textContent = m.fichas[i + paso].el.dataset.nombre + ': posición ' + (i + paso + 1) + ' de ' + m.fichas.length;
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
  mudanza.fichas.sort((a, b) => porDefecto.indexOf(a.id) - porDefecto.indexOf(b.id));
  darSitios();
  escribir(CLAVE_ORDEN, null);
}

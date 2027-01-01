# Gastos por voz — contexto para Claude Code

> **Este repositorio es público.** Los nombres, comercios e importes de los ejemplos están cambiados u omitidos: los de verdad solo
> están en la hoja. No escribir aquí datos reales de nadie (importes, sueldo, compras, nombres); en las pruebas, «cuadra» basta.

## Qué es
App personal para registrar gastos dictando una frase en el iPhone ("Spotify 10,99 mensual ocio").
La v1 ya funciona: un backend en Google Apps Script interpreta la frase con Claude Haiku, la valida con
código y la guarda en Google Sheets. Este repo es la **v2**: frontend propio (HTML/CSS/JS en GitHub Pages,
instalable en la pantalla de inicio de iOS) y dictado propio con Whisper vía Groq.

Es también una pieza de portfolio: el código debe ser limpio, legible y explicable.

## Arquitectura
```
iPhone (esta app, GitHub Pages, instalada en pantalla de inicio)
  graba audio (MediaRecorder) ──POST text/plain──► Apps Script (doPost) = solo API
                                                     ├─► Groq Whisper: audio → texto
                                                     ├─► Claude Haiku: texto → JSON   (ya existe, no tocar)
                                                     └─► Validación → Google Sheets   (ya existe, no tocar)
```

## Reglas que no se negocian
- **Ningún secreto en el repo.** El repo es público. El token de la API lo introduce el usuario la primera
  vez y se guarda solo en el dispositivo (localStorage). Las claves (Groq, Anthropic) viven en las
  Propiedades del script de Apps Script, y también la clave y el nombre del banco (fase 27). La URL del endpoint no es secreta y puede ir en `config.js`.
- **Sin frameworks ni build.** HTML, CSS y JavaScript sin dependencias, para que se sirva tal cual en GitHub Pages.
- **Sin página web en Apps Script (fase 26).** `doGet` está retirado (`doGetAntigua_`, privada) y no se vuelve a abrir: servir una página
  con `HtmlService` permite llamar desde el navegador, sin token, a toda función que no termine en `_`. Solo entra `doPost`.
- **No romper la v1.** En Apps Script, los archivos existentes (`Codigo.gs`, `Registros.gs`,
  `Prompt.gs`, `Validacion.gs`, `Index.html`, `Pruebas.gs`) no se modifican en esta fase. Lo nuevo va en
  archivos nuevos. **Única excepción (fase 20, confirmada por Pau):** 4 líneas de `Código.gs` para que la v1 trabaje
  con la hoja de cada persona (`libro_`, `apuntarDeshacer_` y dos en `deshacer`; detalle en «Fase 20»). Nada más.
- **Toda migración, en todas las hojas** (desde la fase 20). Una fase que cambie la hoja escribe su `aplicarFaseN()`
  como siempre (con `libro_()`) y añade `function aplicarFaseNEnTodas() { enTodasLasHojas_(aplicarFaseN); }`
  (`Usuarios.gs`): la ejecuta en la hoja de Pau, en la plantilla y en la de cada persona. Se ejecuta primero
  `aplicarFaseN()` en la de Pau y, si va bien, la de «EnTodas» (que repite la de Pau sin cambiar nada).
- **No añadir funciones no pedidas.** Si algo parece útil, se propone, no se implementa.
- **Política de contenido (CSP)** en `index.html`: nada de `<script>` incrustado ni `style="…"` en la página. Si se añade un servicio
  externo, va a la lista.
- Peticiones al backend: `fetch` POST con `Content-Type: text/plain` (evita el preflight de CORS) y
  `redirect: 'follow'` (Apps Script responde con una redirección).
- Interfaz en español. Comentarios del código en español, breves.

## Contrato de la API (fases 6.1–28)
Petición: un único `doPost` (en `backend/Api.gs`) que enruta por `accion`. Cuerpo JSON enviado como texto plano:
```json
{ "t": "<token>", "accion": "dictar", ...parámetros }
```
| `accion` | Parámetros | Llama a (v1, sin modificar) | Devuelve (además de `ok: true`) |
|---|---|---|---|
| `dictar` | `audio`, `mime`, `modelo?`, `vocabulario?`, `corrige?: {frase, anterior}` | `transcribir_` + `interpretar` | la propuesta de `interpretar` (`bloqueado`, `destino`, `datos`, `errores`, `avisos`, `preguntas`, `supuestos`, `interpretacion`, `frase`) + `texto`, `modelo`, `vocabulario`, `ms_vocabulario`, `ms_groq`, `prob_sin_voz`, `ms_interpretar`, `ms_servidor` |
| `interpretar` | `frase`, `correccion?: {anterior, texto}` | `interpretar` | la propuesta (con `ms`) |
| `guardar` | `interpretacion`, `frase` | `guardar` | `hoja`, `id`, `datos` |
| `deshacer` | — | `deshacer` (vía `deshacerTodo_`, fase 28: también la marca de Pagos de un cargo del banco) | `desc` |
| `transcribir` | `audio`, `mime`, `modelo?`, `vocabulario?` | `transcribir_` | `texto`, `modelo`, `vocabulario`, `ms_vocabulario`, `ms_groq`, `prob_sin_voz` |
| `registros` | — | `listarRegistros` + `conVeces_` (fase 17) | `recurrentes` (con `veces`: número en los mensuales que no son presupuesto, si no `null`; `dia`, y desde la fase 33 `excepciones`: `[{ mes, veces, importe, importes }]`), `movimientos` (todos, fase 34), `categorias`, `hoy` |
| `editar` | `hoja`, `id`, `cambios` | `editarRegistro` | `desc` |
| `baja` | `id`, `fecha_fin` | `darDeBaja` | `desc` |
| `eliminar` | `hoja`, `id` | `eliminarRegistro` (vía `eliminarConAviso_`, fase 22) | `desc`, `aviso` (arrastre que puede haber cambiado, o `null`) |
| `mes` | `etiqueta?` (sin ella, el mes por defecto) | `mes_` (nuevo, `backend/Mes.gs`) con `libro_` y `conBloqueo_` | `etiqueta`, `mes_inicio`, `por_defecto`, `meses`, `cabecera` (con `desglose`, fase 14, y `ahorro_mes`, fase 16), `categorias` (fase 23: las reglas mensuales que no son presupuesto traen `veces_normales` y `excepcion`, y una con 0 veces ese mes sale con `sin_cargo: true` e importe 0; fase 24: también `importe_normal` e `importe_excepcion`, y el importe de cada vez sale de Cálculo!S; fase 33: esos dos, en toda regla, e `importes_excepcion`, el de cada vez si son distintos), `cuadra`, `ingresos`, `ms` (detalle en «Fase 7», «Fase 12», «Fase 14» y «Fase 23») |
| `categoria` | `nombre`, `descripcion` | `crearCategoria_` (nuevo, `backend/Categorias.gs`) con `libro_`, `conBloqueo_`, `normalizar` y `apuntarDeshacer_` | `nombre`, `desc`, `huecos_libres` (detalle en «Fase 7b») |
| `renombrar` | `hoja` (`Recurrentes` \| `Movimientos`), `id`, `concepto` | `renombrar_` (nuevo, `backend/Renombrar.gs`) con `libro_`, `conBloqueo_`, `buscarFilaPorId_`, `COL`/`COLM` y `apuntarDeshacer_` | `id`, `concepto`, `desc` (detalle en «Fase 8») |
| `pagar` | `etiqueta`, `id` (regla R…, «R011#2» para una vez de una regla de varias — fase 17 —, o gasto puntual M…), `pagado` (`true` \| `false`) | `pagar_` (nuevo, `backend/Pagos.gs`) con `libro_`, `conBloqueo_`, `buscarFilaPorId_`, `COL` y `COLM` | `etiqueta`, `id`, `pagado`, `pagado_el` (detalle en «Fase 8» y «Fase 11») |
| `ingresos` | — | `ingresos_` (nuevo, `backend/Ingresos.gs`) con `libro_` y `normalizar` | `hoy`, `meses` (`etiqueta`, `inicio`, `previsto`, `previsto_comisiones`, `nomina`, `periodo_inicio`, `periodo_fin`), `ingresos` (todos, fase 34) (detalle en «Fase 9», «Fase 13» y «Fase 14») |
| `ingreso` | `tipo` (no `arrastre`), `importe`, `fecha`, `mes`, `concepto?` | `apuntarIngreso_` (nuevo) con `conBloqueo_`, `siguienteId_`, `escribirFila_`, `fechaSerial_`, `ahoraSerial_` y `apuntarDeshacer_` | `id`, `desc`, `ingreso`, `arrastre` (`{ id, importe, desde, concepto }` o `null`), `motivo_arrastre` (fase 15) |
| `borrar_ingreso` | `id` | `borrarIngreso_` (nuevo) con `conBloqueo_`, `buscarFilaPorId_`, `aJSON_` y `apuntarDeshacer_` | `id`, `desc`, `arrastre_borrado` (fase 15) |
| `previsto` | `etiqueta`, `tipo` (`nómina` \| `comisiones`), `importe` (≥ 0; 0 lo quita), `siguientes?` (solo nómina: también los meses de después) | `previsto_` (nuevo, `backend/Previstos.gs`) con `libro_`, `conBloqueo_` y `mes_` | `etiqueta`, `tipo`, `anterior`, `importe`, `meses_cambiados`, `mes` (el mes ya recalculado; detalle en «Fase 14») |
| `ahorros` | — | `ahorros_` (nuevo, `backend/Ahorros.gs`) con `libro_` | `hoy`, `total`, `inicial`, `yo`, `pareja` (lo ya ocurrido), `programado`, `con_programado` (fase 19), `objetivo` (`nombre`, `importe`, `fecha`, `progreso` en %, `falta`, `al_mes`, `progreso_con_programado`) o `null`, `hay_inicial`, `movimientos` (todos los programados y los últimos 20 hechos; cada uno con `programado`) (detalle en «Fase 16» y «Fase 19»). Con cuenta conjunta (fase 21): los de la cuenta, `yo`/`pareja` = lo de cada persona, cada movimiento con `de`, `de_visible`, `tuyo` y `quien_visible`, y `conjunta` (`nombre`, `tu`, `otro`, `otro_visible`, `titular`, `titular_visible`, `corte`) |
| `ahorro` | `tipo` (`inicial` \| `aportación` \| `retirada`), `quien` (`yo` \| `pareja`; no en `inicial`; con cuenta conjunta, opcional = `yo`), `importe`, `fecha` (hasta un año desde hoy; el inicial, no futuro), `concepto?` | `apuntarAhorro_` (nuevo) con `conBloqueo_`, `siguienteId_`, `escribirFila_`, `fechaSerial_`, `ahoraSerial_` y `apuntarDeshacer_` | `id`, `desc`, `movimiento`, `mes` (el mes que cambia, o `null`), `ahorros` |
| `borrar_ahorro` | `id`, `de?` (fase 21: de quién es; solo lo propio) | `borrarAhorro_` (nuevo) con `conBloqueo_`, `buscarFilaPorId_`, `aJSON_` y `apuntarDeshacer_` | `id`, `desc`, `mes`, `ahorros` |
| `objetivo` | `nombre`, `importe`, `fecha?` | `objetivo_` (nuevo) con `conBloqueo_` y `fechaSerial_` | `anterior` (o `null`), `objetivo`, `ahorros` |
| `veces` | `id`, `veces` (entero 1–10), `conservar_deshacer?` (sin su propio Deshacer: lo usa «+ Nuevo gasto») | `veces_` (nuevo, `backend/Veces.gs`) con `libro_`, `conBloqueo_`, `buscarFilaPorId_`, `COL` y `apuntarDeshacer_` | `id`, `veces`, `anterior`, `desc` (detalle en «Fase 17») |
| `arrastre` | `etiqueta` (el mes que recibe el arrastre) | `arrastre_` (nuevo, `backend/Ingresos.gs`) con `libro_`, `conBloqueo_`, `enMes_`, `siguienteId_`, `escribirFila_` y `mes_` | `etiqueta`, `id` (o `null` si da 0), `desde`, `concepto`, `anterior`, `importe`, `mes` (detalle en «Fase 15») |
| `guardar_registro` | `hoja` (`Recurrentes` \| `Movimientos`), `id`, `concepto?`, `cambios?: { importe?, categoria?, modo?, desde?, fecha? }` (los de `editar`; `fecha`, fase 22, solo en Movimientos), `veces?` (solo mensuales que no son presupuesto), `excepcion_mes?: { etiqueta, veces?, importe? \| importes? }` o `{ etiqueta, habitual: true }` (fases 23, 24 y 33: solo ese mes; veces 0–10, solo en mensuales que no son presupuesto; importe > 0, en cualquier regla, `null` = el habitual; `importes`, uno por vez, si son distintos; con un cambio de precio solo cabe `habitual`; `veces_mes`, el nombre de la fase 23, se acepta igual). `ritmo?: { cada, desde }` (fase 37: cada cuántos meses, 1–24, 12 = cada año; solo mensuales y anuales que no son presupuesto; desde el día del próximo cobro: cierra la regla y abre otra, con el importe y las veces que lleguen). Fase 24: un cambio de precio con `desde` ≤ el inicio de la regla se guarda como corrección | `guardarRegistro_` (nuevo, `backend/Guardar.gs`): `editarRegistro` (v1), `cambiarFecha_`, `renombrar_`, `veces_` y `aplicarExcepcionMes_` (`backend/Excepciones.gs`), con un solo `apuntarDeshacer_` al final | `id`, `id_nuevo` (la regla nueva tras un cambio de precio o de ritmo, o `null`), `desc`, `mes_anterior` y `mes_nuevo` (por periodo; `null` en Recurrentes), `aviso` (detalle en «Fase 18», «Fase 22», «Fase 23» y «Fase 24») |
| `editar_ingreso` | `id`, `concepto?`, `importe?`, `fecha?`, `mes?` (no en nómina; el tipo y los arrastres no se editan) | `editarIngreso_` (nuevo, `backend/Ingresos.gs`) con `conBloqueo_`, `buscarFilaPorId_`, `fechaSerial_`, `aJSON_` y `apuntarDeshacer_` | `id`, `desc`, `aviso` (arrastre que puede haber cambiado, o `null`) |
| `editar_ahorro` | `id`, `de?` (fase 21), `concepto?`, `importe?`, `fecha?`, `quien?` (en el saldo inicial, solo concepto e importe; el tipo no se edita) | `editarAhorro_` (nuevo, `backend/Ahorros.gs`) con `conBloqueo_`, `buscarFilaPorId_`, `fechaSerial_`, `aJSON_` y `apuntarDeshacer_` | `id`, `desc`, `meses` (los que cambian), `ahorros` |
| `banco` | — | `bandeja_` (nuevo, `backend/Bandeja.gs`, fase 28) con `libro_` | `conectado` (`false` y nada más si esta persona no tiene banco), `hasta`, `ultima`, `error`, `categorias`, `hoy`, `pendientes` (`id`, `fecha`, `texto`, `importe`, `concepto`, `categoria`, `por_ia`, `propuesta`: `{ que: fijo \| apuntado \| ignorar, clave, enlace, concepto, importe }` o `null`), `resueltos` (los 10 últimos que resolvió la app; `con`) |
| `banco_cargos` | `id` | `cargosParaBanco_` | `cargos` (`clave`, `concepto`, `mes`, `importe`, `pagado`, `ajusta`): los de su mes sin movimiento |
| `banco_resolver` | `id`, `que`: `gasto` (`concepto`, `categoria`) \| `fijo` (`clave`) \| `apuntado` (`enlace?`) \| `ignorar` \| `reabrir` (solo lo que resolvió la app) | `resolverBanco_`: `guardar` (v1), `pagar_`, `guardarRegistro_`, con un solo Deshacer | `desc`, `aviso` |

- `con` (fase 35), en cualquier acción: `[{ accion, ...parámetros }]`, hasta 3 lecturas (`mes`, `ahorros`, `registros`, `ingresos`, `banco`) que se hacen después de ella. Llegan
  en `con`, en el mismo orden y cada una con su `ok`. Si la acción falla, no se lee nada.
- En `dictar` con `corrige`, lo dictado es el cambio pedido y `frase` es la frase original (así lo espera `interpretar`).
- `ms_interpretar` incluye leer el contexto de la hoja + Haiku + validación.
- Fase 13: en `mes`, los `movimientos` son los del **periodo** del mes (Resumen E2:E3, de Meses E:F), no los del mes
  natural; las reglas siguen por mes natural (B2:B3). `pagar` acepta un puntual si su fecha está en el periodo.
- `ms_servidor` (fase B.1): de la entrada a la salida de `doPost`. Lo lleva toda respuesta de `dictar`, también el
  `rechazado` por silencio; el resto de acciones no.
- `vocabulario` (por defecto `false`; solo se usa si llega `true`): se envía a Whisper como `prompt` un texto con conceptos y categorías de la hoja
  (`backend/Vocabulario.gs`, caché de 1 h, máx. 600 caracteres ≈ 224 tokens). Prioridad: reglas activas →
  últimos 50 movimientos → categorías. Si falla la lectura, se transcribe sin vocabulario (`vocabulario: false`).
  El prompt de Whisper no es de instrucciones: es texto de contexto cuya ortografía y formato imita.
- Silencio: se pide `verbose_json` y se descartan los segmentos con `no_speech_prob` > 0,3; un texto sin letras
  cuenta como vacío. Si queda vacío, `dictar` responde `rechazado` ("No se ha entendido nada en el audio.") con
  `prob_sin_voz`. `prob_sin_voz` = máxima `no_speech_prob` de los segmentos, o `null` si Groq no la da
  (se mantiene: el umbral quedó en el límite en la 6.4 y conviene seguir midiendo).

Errores: `{ "ok": false, "error": "...", "mensaje"?: "..." }`
- `token`, `entrada` (JSON roto, acción desconocida, audio/mime/modelo no válidos), `groq`.
- `rechazado`: regla de negocio de la v1 (lanza `Error` con un mensaje pensado para el usuario) → se devuelve `mensaje`.
- `llm`: falló la llamada a Anthropic (el mensaje de la v1 lleva texto de la API) → sin mensaje.
- `interno`: cualquier otra excepción → sin mensaje.

Reglas:
- El servidor comprueba el token **antes** de hacer nada más. **El token decide la persona y su hoja** (fase 20,
  `identificar_` en `Usuarios.gs`): el de siempre (`TOKEN`, comprobado con `tokenValido_` de la v1) es el de Pau y abre
  `CONFIG.ID_HOJA`; los demás están en la propiedad `USUARIOS`. Un token que no está en ninguno → `token`. Mismas acciones
  y mismas respuestas para todos; cada uno, con su hoja y su Deshacer.
- Solo puede haber un `doPost` y un `respuesta_` en todo el proyecto de Apps Script (espacio global compartido).
- `modelo` solo admite `whisper-large-v3` (por defecto) o `whisper-large-v3-turbo` (lista blanca en el servidor).
- Rechazar audio vacío o de más de ~3 MB en base64.
- Groq: `https://api.groq.com/openai/v1/audio/transcriptions`, multipart (`UrlFetchApp` lo monta solo si el
  payload es un objeto con un Blob), `language: 'es'`, cabecera
  `Authorization: Bearer <GROQ_API_KEY>`, `muteHttpExceptions: true`, `response_format: 'verbose_json'`. El nombre del archivo debe llevar
  extensión acorde al mime (`audio.mp4`, `audio.webm`).
- Los errores nunca devuelven claves, trazas ni el cuerpo de la respuesta de Groq o Anthropic.
- El cliente pinta todo lo que viene del modelo con `textContent`, nunca con `innerHTML`.

## Estructura del repo
```
index.html              página: token, inicio, mes (calendario), ahorro, registros y ajustes; y dos paneles: añadir (dictar → vista previa → guardar / corregir, y nuevo gasto, ingreso o categoría) y el de los gastos y su editor
styles.css              estilos; colores como variables CSS para tema claro y oscuro
tema.js                 elige el tema antes de pintar (aparte por la CSP)
datos.js                peticiones, adelantos y copia en el móvil de lo último que se vio (fase 35); va en la cabecera, antes que nada
depositos.js            depósitos de «Inicio» (fases 29 y 30): icono y tono, orden (`gastos_orden_depositos`) y movimiento, en dos grupos; se carga antes que app.js
calendario.js           «Mes» (fase 30): el calendario; usa la caché y las líneas de app.js
editor.js               la ficha de editar (fase 33): un gasto, un recurrente, un ingreso o un ahorro; la abre `abrirEditor` (app.js)
registros.js            «Registros» (fase 34): tres cajones y el buscador
app.js                  lógica del cliente (tema, vistas, detección de silencio, llamadas a la API)
config.js               URL del endpoint de Apps Script (no secreta)
manifest.webmanifest    para instalarla como app (display: standalone)
icons/                  icono-claro.svg e icono-oscuro.svg (fuentes) y los PNG generados a partir de ellos (180 de los dos; 192 y 512, del claro, para el manifiesto)
backend/Api.gs          doPost (enrutador) y clasificación de errores; se copia a mano a Apps Script
backend/Transcribir.gs  transcribir_() con Groq; se copia a mano a Apps Script
backend/Vocabulario.gs  vocabulario de la hoja para Whisper (con caché); se copia a mano a Apps Script
backend/Evaluacion.gs   evaluación 6.4 con audios de Drive (se ejecuta desde el editor); se copia a mano
backend/Mes.gs          acción mes (fase 7): lee el mes de la hoja y restaura Resumen!B1; se copia a mano
backend/Categorias.gs   acción categoria (fase 7b): crea una categoría antes de «Otros»; se copia a mano
backend/Renombrar.gs    acción renombrar (fase 8.1): cambia el concepto de un gasto; se copia a mano
backend/Pagos.gs        acción pagar (fases 8.2 y 11.1): marca cargos fijos y gastos puntuales en la pestaña Pagos; se copia a mano
backend/Ingresos.gs     acciones ingresos, ingreso y borrar_ingreso (fase 9.1), arrastre (fase 15) y editar_ingreso (fase 18); se copia a mano
backend/Latencia.gs     medirLatencia() (fase B.1): cronometra libro_, leerContexto_ e interpretar; se copia a mano
backend/Migraciones.gs  cambios en la hoja de cada fase (aplicarFase13 a aplicarFase17, aplicarFase19, aplicarFase23, aplicarFase24, aplicarFase28 y aplicarFase33), se ejecutan una vez desde el editor; se copia a mano
backend/Veces.gs        acción veces y veces en registros (fase 17): recurrentes de varias veces al mes; se copia a mano
backend/Ahorros.gs      acciones ahorros, ahorro, borrar_ahorro y objetivo (fase 16), editar_ahorro (fase 18) y lo programado (fase 19); se copia a mano
backend/Guardar.gs      acción guardar_registro (fase 18.2): un solo «Guardar cambios» con Deshacer compuesto, y la fecha de un puntual y eliminar con aviso (fase 22); se copia a mano
backend/Previstos.gs    acción previsto (fase 14): comisiones previstas de un mes (Meses D); se copia a mano
backend/Usuarios.gs     fase 20: la persona de cada petición, plantilla, altas y bajas, migraciones en todas las hojas; se copia a mano
backend/Conjunta.gs     fase 21: ahorro conjunto entre dos personas (la cuenta, sus reglas, altas y bajas); se copia a mano
backend/Excepciones.gs  fases 23, 24 y 33: las veces y el importe (o el de cada vez) de un recurrente solo en un mes (pestaña Excepciones, Pagos, cambio de precio, huérfanas); se copia a mano
backend/Banco.gs        fase 27: conexión con el banco (solo lectura) y emparejado con la hoja; se copia a mano
backend/Bandeja.gs      fase 28: «Por revisar», los gastos que llegan del banco (pestaña Banco, dos lecturas al día); se copia a mano
banco.html, banco.js    fase 27: a donde vuelve el banco tras dar permiso; solo enseña el código para copiarlo
404.html, 404.css      página de error, con las direcciones desde la raíz
docs/                   capturas del README y compartir.jpg, la imagen del enlace (con datos inventados), e HISTORIAL.md (fases, decisiones y pruebas)
CLAUDE.md               este archivo
README.md               README de portfolio (fase 6.5)
SEGURIDAD.md            lista de comprobación de seguridad y resultado del último repaso
```

## Diseño (fase 6.3)
- **Inicio y Mes (fase 30).** «Inicio» (`vista-inicio`, lo que hasta la 29 era «Mes»: sus ids siguen siendo `mes-…`) dice cómo voy; «Mes»
  (`vista-calendario`), qué pasó y cuándo. Dictar y añadir, en el panel `#anadir` del botón central. Tras cualquier cambio, `refrescarTodo()`.
- **Depósitos en «Inicio» (fase 29).** Cada categoría y el ahorro son depósitos; el nivel del agua es un dato: con presupuesto, lo que queda (fase 39: se vacía, `vaciarAgua`);
  sin él, lo ya pagado; en el ahorro, el progreso. `anchosDepositos` es la
  única regla de la rejilla. Con presupuesto (y el ahorro), fijos; el resto, en la fila que se desliza. Mientras se mueven, no se
  repintan (`repintarMesPendiente`). El arrastre: el temblor es CSS, el que se lleva va en `position: fixed` y los mensajes de carga no
  ocupan sitio (moverían la página). Las listas de gastos van en el panel `#panel`
  (`abrirListaPanel`).
- **Todo editor, en el panel (fase 31):** se abre con `abrirEditor` y sus botones llaman al servidor con `ejecutarEditor` (avisa dentro,
  cierra, Deshacer y recarga). No se abre nada dentro de una lista. Con un panel abierto, la página de detrás no se mueve
  (`sujetarFondo`) y, con el teclado de iOS, el panel cabe encima de él (`ajustarAlTeclado`) y lo desliza el código, no el navegador. Detrás del teclado y de su
  burbuja, que son transparentes, va siempre el color de fondo.
- **La ficha (fase 33, `editor.js`):** la cifra, grande; una línea por dato; dar de baja y eliminar, recogidos; y lo demás aparece cuando hace
  falta (a qué meses afecta, al cambiar el importe). El botón dice qué va a guardar. «Solo este mes», por defecto.
- **Registros (fase 34):** cajones que se rellenan al abrirse y un buscador sobre todo lo apuntado. Los ajustes, en su panel (`#ajustes`).
- **Que no se espere (fase 35).** Al abrir se ve la copia de la última vez (`gastos_copia`, borrada al cambiar el token y descartada si cambia la versión) y se actualiza por
  detrás. Guardar cierra el panel ya; si falla, el editor vuelve con lo escrito. Una acción que cambia datos se llama con `apiConLecturas`, y después `refrescarTodo()`.
  La pantalla de carga (`#carga`) está en el HTML desde el primer instante y la quita `quitarCarga`.
- **Diseño «Calma» (fase 36).** El fondo es liso y el color está en los datos: nada de manchas ni degradados detrás. El agua vive en su tarjeta (`.con-marea`, solo en «Inicio» y
  «Ahorro») y es un dato (`nivelar()` en `app.js`): restante / ingreso (en negativo, sin agua), o el progreso del objetivo (sin objetivo, un nivel fijo). Lo que se pulsa tiene
  relieve y lo que flota sobre algo es de cristal (fase 25).
- Solo se desenfoca (`backdrop-filter`) lo que pasa por encima de algo: hacerlo en todas las tarjetas frena el móvil y no se nota.
- Al cambiar un color, comprobar el contraste (4,5 o más) sobre el agua, sobre el panel y sobre las tarjetas, en claro y en oscuro.
- Paleta «Dúo» (fase 36): lavanda para todo; el rosa, solo para el ahorro, lo que falta por pagar y los avisos. Claro: fondo `#F8F7FC`, principal `#5F48A6`, acento `#A34269`,
  agua `#E9E6FD` → `#A99CEB`. Oscuro, «Medianoche»: fondo `#0F0922`, principal `#B3A5F6`, acento `#F5A1BD`, agua `#241749` → `#5A3FA6`. En oscuro los tonos no se mezclan con el
  fondo (se vuelven grises): cada uno tiene el suyo.
  Todos los colores viven como variables en `styles.css` (`:root` y `:root[data-tema="oscuro"]`); no se
  escriben colores sueltos en el HTML ni en el JS.
- Tema: por defecto el del sistema; el botón luna/sol lo fija y se guarda en `localStorage` (`gastos_tema`).
- Estilo: botón de grabar con relieve en un aro de cristal, importe y barras con degradado principal → acento. Tipografía Manrope (Google Fonts) con la del sistema como respaldo.
- Icono (fase 40): una cartera transparente con agua dentro, en claro y en oscuro. iOS exige PNG cuadrado sin esquinas (aplica su propia máscara) y lo copia al añadir la app a la pantalla de inicio: `aplicarTema`
  deja puesto el del tema que se ve en ese momento. Después ya no cambia solo.
- Silencio: solo lo filtra el servidor (`no_speech_prob`). El medidor de volumen del cliente (Web Audio, `UMBRAL_VOZ`)
  se quitó en la 7b.4 porque en iOS degradaba la grabación; las barras de nivel solo ondean mientras graba (CSS).
- Modo pruebas (interruptor en Ajustes, `gastos_pruebas`): muestra modelo, vocabulario,
  tiempos y prob. sin voz. Fuera de él el cliente no envía `modelo` ni `vocabulario` (valores del servidor).
  Se mantiene tras la 6.4 para seguir midiendo en uso real.
- Deshacer: una sola notificación flotante sobre la barra, común a todas las vistas (el servidor solo
  deshace la última acción). Se oculta a los 8 s (`MS_NOTIFICACION`) o al deslizarla hacia abajo (fase 18.1).

## Estado actual
Versión 2.33 (fase 40, icono nuevo), hecha. La fase 28 («Por revisar») ya funciona con el banco real: un pago con tarjeta sale en la lectura de esa misma tarde.
En pruebas, la fase 38 (solo servidor): el mismo pago ya no entra dos veces cuando el banco le cambia el texto.
Las decisiones y las pruebas de cada fase están en `docs/HISTORIAL.md`: cuando aquí pone «Fase N», es allí. Antes de cambiar
una función, lee su fase. Lo nuevo se apunta en ese archivo; aquí, solo la versión y lo pendiente.

## Forma de trabajar
- Antes de escribir código, presentar un plan breve y esperar confirmación.
- Commits pequeños con mensajes en español que digan qué y por qué.
- Cada cambio en `app.js`, `datos.js`, `registros.js`, `editor.js`, `calendario.js`, `depositos.js`, `config.js`, `tema.js` o `styles.css` sube su `?v=` en `index.html` (evita la caché de iOS). Todos con el
  mismo número: es la versión que la app enseña en Ajustes y la que compara para actualizarse sola (`buscarVersion`, fase 32).
- Al terminar una tarea, explicar qué se ha hecho y cómo probarlo.
- Si el cambio toca la interfaz (GitHub Pages sirve `main`), abrir y fusionar el PR **antes** de pasar las pruebas
  del iPhone, y decirlo al principio del mensaje: «Ya está en `main`, puedes probar en el iPhone».
- Ejecuta una vez las pruebas de lo que hayas cambiado y la batería completa una vez al final.

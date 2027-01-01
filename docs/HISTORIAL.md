# Historial de «Gastos por voz»

> Movido desde `CLAUDE.md`, sin resumir. Fases, decisiones y pruebas.
> Este repositorio es público: aquí tampoco se escriben datos reales de nadie (importes, sueldo, compras, nombres).

## Estado actual
**Fase 40 — Icono nuevo: una cartera con agua (v2.33) — hecha.** `?v=` 7.38.0. Solo la app. Elegido con maquetas a tamaño real: cuatro iconos con el euro, cuatro logos, cinco en estilos distintos y seis carteras → «Llena», la
cartera transparente en la que se ve cuánta agua queda.
- **Claro u oscuro:** Pau pidió que el icono siga al tema de la app. No he encontrado ninguna forma documentada de que iOS lo cambie en una app web (la especificación del manifiesto tiene `color_scheme_dark`; en WebKit consta como petición abierta,
  y solo para colores). iOS copia el icono al añadir la app a la pantalla de inicio, así que `aplicarTema` deja puesto el del tema de ese momento. Confirmado por Pau en el iPhone: propone el claro o el oscuro según el tema.
- **La pantalla de carga** sí cambia siempre: es CSS.
- Para ver el icono nuevo hay que quitar la app de la pantalla de inicio y volver a añadirla (pide el token y pierde el orden de los depósitos).

**Fase 39 — Los presupuestos se vacían (v2.32) — hecha.** `?v=` 7.37.0. Solo la app. Pedida por Pau, con maqueta.
- **Antes**, en grande lo gastado y el agua subía. **Ahora**, en grande lo que queda («62,50 € quedan»), debajo «Gastado 137,50 € de 200,00 €», y el agua empieza arriba y baja. Dice lo mismo que el «Restante» de la cabecera.
- **Si te pasas:** sin agua, la cifra en negativo y en rojo, y un borde rosa. Antes el depósito se llenaba entero.
- **Los demás, igual:** sin presupuesto no hay un «lo que queda» útil (con todo pagado, casi todos enseñarían 0,00 €), y en el ahorro la meta es llenar. Se probó en la maqueta y Pau eligió dejarlos.
- `vaciarAgua`: el agua sale de donde está en pantalla, también si se repinta a medio camino (al abrir se pinta la copia y después lo nuevo). La primera vez sale llena y espera a que se vaya la pantalla de carga. La mueve el CSS; con
  «Reducir movimiento», no se anima.
Probado en local: la parte nueva de las pruebas (al abrir, a medias, a cero, pasado y sin gastar) y la batería completa. Confirmado por Pau en el iPhone, con los dos arreglos de abajo.
- **Arreglo 7.37.1 (visto por Pau en el iPhone):** al mover, los depósitos saltaban arriba, encima de la cabecera. Venía de la fase 36: al quitar el fondo antiguo se fue también el `position: relative` de `#zona-depositos`, desde
  donde se contaba su sitio. Ahora cada caja es su propia referencia (`.depositos`). Las pruebas de mover solo miraban el orden final; la nueva mide que, al empezar, ninguno se mueva de donde estaba.
- **7.37.2, solo en vertical (pedido por Pau):** iOS no deja bloquear el giro de una app web (ignora `orientation` del manifiesto y no tiene `screen.orientation.lock`). En un móvil en horizontal, `.girar` tapa la app con «Gira el móvil»;
  lo decide el CSS. Debajo sigue todo igual: el panel abierto, lo escrito y el punto de la página. Se descartó girar la app entera con CSS: los paneles y el arrastre van por coordenadas de la pantalla y se romperían.

**Fase 38 — El mismo pago del banco, una sola vez (solo servidor) — en pruebas.** La app no cambia. Primeros tres días de la fase 28 con el banco real:
- **Lo que fue bien:** los pagos con tarjeta salen en la lectura de esa misma tarde; los 5 cargos fijos que la app resolvió sola eran correctos, y las categorías que propuso Haiku para los comercios nuevos se aceptaron.
- **El fallo:** 8 pagos entraron dos veces. El banco los da primero con un texto largo («PAGO CON TARJETA EN SUPERMERCADOS // PAGO CON TARJETA // COMERCIO CIUDAD») y, uno o dos días después, ya asentados, solo con el
  nombre del comercio. La clave para no repetir incluía el texto. Además, el texto se cortaba a 80 caracteres antes de llegar al comercio, y ese era el nombre que se guardaba.
- **Ahora** se cuentan los del mismo día e importe, sin mirar el texto (`apuntarMovimientosBanco_`): solo entra la diferencia, y el texto ayuda a elegir cuál falta. Si una lectura trae el mismo pago con sus dos textos, queda el corto
  (`sinRepetirBanco_`). De dos pagos iguales a medio asentar, el segundo puede tardar un día más en salir: mejor tarde que doble.
- `comercioBanco_` saca el comercio del texto largo, también de las filas ya guardadas. Un detalle sin letras (un número de contrato) no se guarda ni se envía a Haiku.
- `arreglarBandeja()`, una sola vez: pone nombre a los gastos guardados con el texto largo y avisa de los posibles dobles. No borra nada.
- **Límite conocido:** si el banco cambiara también el día al asentar un pago, entraría otra vez. En los 8 casos vistos, el día no cambió.
- **Por qué no lo vieron las pruebas:** el banco simulado daba siempre el mismo texto. Ahora `probarBandeja()` y `probarEmparejado()` incluyen el cambio.
Probado en local, también sobre una copia de la hoja: releer los tres días no añade nada.

**Fase 37 — Cambiar cada cuánto se cobra un gasto fijo (v2.31) — hecha.** `?v=` 7.36.0. Pedida por Pau: un gasto cada 2 meses que pasa a ser mensual. El ritmo solo se elegía al crear el gasto. En Apps Script cambia
`Guardar.gs`; ni la hoja ni la v1 se tocan.
- **Ficha:** la línea «Se cobra» (cada mes, 2, 3, 4 o 6 meses, y cada año) en los mensuales y anuales que no son presupuesto. Al cambiarla sale «Próximo cobro», con una fecha propuesta: el último cobro más el ritmo
  nuevo o, si ya pasó, el mismo día del primer mes por delante (`proximoCobro`). Una frase dice los tres cobros siguientes.
- **Por qué no se cambia la celda `Cada_n_meses`:** la hoja cuenta los cobros desde el inicio de la regla, así que un mensual aparecería también en los meses pasados y movería sus totales. `cambiarRitmo_` cierra la regla el día
  de su último cobro y abre otra, como un cambio de precio de la v1 (que solo sabe cambiar el importe). El fin es el último cobro, y no la víspera del nuevo, para que la regla cerrada no siga saliendo en «Fijos».
- Si la regla aún no ha cobrado nada antes de esa fecha, se corrige en su sitio (`enSitio`). El importe y las veces que lleguen con el ritmo son solo de la regla nueva; el nombre y la categoría, de las dos.
- Las excepciones de los meses posteriores al último cobro pasan a la regla nueva. Un solo Deshacer lo devuelve todo.
- **Límite conocido, como en el cambio de precio:** si un cobro futuro ya estaba marcado como pagado, en la regla nueva sale por pagar.
Probado en local: `probarRitmo()` (nueva), las demás pruebas del editor y la batería de la interfaz. Confirmado por Pau: C1–C3 en Apps Script y C4–C8 en el iPhone.

**Fase 36 — «Calma»: fondo liso y paleta «Dúo» (v2.30) — hecha.** `?v=` 7.35.0. Solo aspecto. Pedida por Pau: acotar los tonos manteniendo la esencia. Se decidió en cinco pasos, siempre sobre
la app completa con datos inventados: cuatro paletas (Dúo, Lavanda, Ciruela y Bruma) → Dúo; tres fondos (Calma, Orilla y Marea) y tres diseños más (Gota, Inmersión y Trazo) → Calma; y tres noches
(Medianoche, Carbón y Penumbra) → Medianoche.
- **El problema, medido:** en claro casi todo era violeta y rosa, pero en oscuro convivían seis familias de color (azul marino, violeta, malva, rosa, vino…) y la cabecera se volvía granate. Y el fondo hacía tres
  cosas a la vez: manchas difuminadas, una cabecera de otro color y el corte entre las dos.
- **Calma:** fuera las manchas y la cabecera a sangre. El agua queda en una tarjeta. `vistaConAgua`, `.con-agua` y `.manchas` desaparecen; la barra de estado va siempre del color del fondo.
- **Dúo:** el rosa significa siempre lo mismo (ahorro, por pagar, avisos). Los depósitos usan tres lavandas, no rosas.
- **Medianoche:** los tonos oscuros salían de mezclar el claro con la tarjeta, y se volvían grises o marrones. Ahora cada uno está elegido para ese fondo.
- Los colores salen de una regla (un tono principal, uno de apoyo y su fuerza, en OKLCH), y un programa comprobó el contraste de los pares de texto y fondo: mínimo 6,0 en claro y 5,0 en oscuro.
- «Actualizando…» sale de la tarjeta del agua, que lo recortaba, y se queda en la línea del título. El icono de la app no cambia.
Probado en local: la batería completa, en claro y en oscuro, y el mes en negativo. Confirmado por Pau en el iPhone.

**Fase 35 — Abrir y guardar sin esperar (v2.29) — hecha.** Confirmada por Pau en el iPhone: va bien; solo la primera vez tarda un poco, así que el *service worker* queda sin hacer. `?v=` 7.34.0. Pedida por Pau: que cargue todo lo rápido que se pueda, y una pantalla de carga en vez de Inicio sin datos. Elegidas cuatro
mejoras de una lista medida; quedan fuera, por ahora, el *service worker* (se verá después), calcular el mes en la app (habría dos sitios calculando) y cambiar de servidor. Sin migración.
- **La copia** (`datos.js`): lo último que se vio se guarda en el móvil y se enseña al abrir, con «Actualizando…», mientras llega lo de ahora. Se borra al quitar o cambiar el token (y la página se recarga, para
  que no quede nada de otra persona en memoria) y no se usa si es de otra versión. El «hoy» guardado se cambia por el del día.
- **Adelantarse:** las peticiones de Inicio salen desde la cabecera de la página, sin esperar al resto. Con Inicio al día se precargan Registros y, tras 4 s sin tocar nada, los dos meses del calendario: van
  aparte porque escriben en la hoja (Resumen!B1) y harían esperar a quien guarde.
- **Un viaje en vez de dos:** cualquier acción admite `con`, las lecturas que la pantalla iba a pedir después (`atender_`, Api.gs). Con el servidor anterior no hace nada y todo sigue como antes.
- **Guardar por detrás:** el panel se cierra al momento, la notificación dice «Guardando…» y, al acabar, cambian las cifras. Si falla, el editor vuelve con lo escrito y el motivo (si se abrió otra cosa, al
  cerrarla). Lo que se puede comprobar sin servidor se dice antes de cerrar. También al guardar lo dictado.
- **Pantalla de carga:** en el HTML, con el agua subiendo; mínimo 0,6 s para que no parpadee y, pase lo que pase, se va a los 20 s.
Medido en local con red móvil y CPU imitadas, y un servidor que tarda lo que se midió en su día (no es un iPhone): volver a abrir con datos, 2,6 → 0,6 s; la primera vez, 4,5 → 3,5 s; Registros, 1,8 → 0,2 s;
cerrar el panel al guardar, 2,2 → 0,1 s; cifras nuevas tras guardar, 4,7 → 3,8 s.

**Fase 34 — Registros: cajones y buscador (v2.28) — hecha.** Confirmada por Pau en el iPhone. Sale con la 35. Pedida por Pau: más recogido y que se encuentre cualquier cosa. Elegida entre dos maquetas («Buscador» y «Cajones») → Cajones, que
también tiene buscador. Sin migración.
- **Tres cajones** (`registros.js`): Fijos por categoría, Gastos e Ingresos por mes. Se rellenan al abrirse. Lo que «sale al mes» en los fijos es una media para hacerse una idea (un anual, su doceava parte).
- **El buscador** mira nombre, categoría, tipo, mes, año, día (19/12) e importe; con varias palabras, tienen que estar todas. Enseña hasta 100.
- **Todo lo apuntado:** `registros` daba los 20 últimos gastos (v1) e `ingresos`, los 20 últimos ingresos; ahora los dos dan todos. La v1 no se toca: `conVeces_` añade la lista entera.
- Los ajustes pasan a un panel, detrás del botón de arriba.

**Fase 33 — La ficha de editar y «solo este mes» en todo (v2.27) — hecha.** Confirmada por Pau en la hoja, en Apps Script y en el iPhone. `?v=` 7.32.0. Pedida por Pau: una pantalla de edición más sencilla y visual sin perder funciones, y poder
cambiar cualquier importe solo ese mes, también en las barras. Elegida entre dos maquetas («Ficha» y «Depósito») → la Ficha, con las barras de meses de la otra. Después pidió que un cargo de
varias veces al mes pudiera tener un importe distinto cada vez. **Cambia la hoja** (`aplicarFase33()` y `aplicarFase33EnTodas()`), Apps Script y la app.
- **La hoja:** Cálculo!S (el importe de una vez ese mes) deja de mirar el tipo y la frecuencia: vale para presupuestos, semanales y anuales. Excepciones!G «Importes» («13 + 12») guarda el de cada
  vez, e Importe lleva la **media**: por las veces da la suma exacta, así que P = S × O y todo lo que cuelga de ella no se toca. Si alguien cambia Importe a mano y ya no es la media, manda Importe.
- **Con importes distintos se guardan también las veces**, aunque sean las habituales: si mañana cambian, ese mes sigue como fue. Solo valen para un mes; si siempre fueran distintos, son dos reglas.
- **«Desde <mes>» y «Todos los meses» quitan lo que ese mes tenía distinto** (`excepcion_mes: { habitual: true }` junto al cambio de precio): si no, taparía el precio nuevo. Un solo Deshacer.
- **«Solo este mes», por defecto** (antes, «desde este mes»): si te equivocas, afecta a un mes. Las veces siguen sin «desde»: ese mes o todos.
- **En Registros** ese mes es el de hoy, y «Desde» conserva la fecha libre. `registros` manda ahora las excepciones de cada regla, para pintar los meses sin pedirlos.
- **La ficha** (`editor.js`): los editores de gastos, ingresos y ahorro comparten piezas. Sale de `app.js`, que baja unas 330 líneas.
- **Fallo evitado:** en un semanal, cambiar el importe de un mes habría borrado las marcas de pagado de las semanas siguientes (se ajustaban a «1 vez»). Ahora solo se ajustan si cambian las veces.
Probado en local con la v1 real: `aplicarFase33()` con «,» y «;», dos veces, con los mismos totales; `probarExcepciones()` 19/19 y todo ✅ (13 + 12; tres con céntimos; presupuesto; semanal; «desde» con
excepción); `probarVeces()`, `probarPagos()`, `probarMes()`, `probarGuardarRegistro()`, `probarArrastre()`, `probarBandeja()` y `probarEmparejado()` en verde. La app nueva con el servidor anterior no se
rompe: lo que aún no admite, lo dice.

**Fase 32 — La app se actualiza sola (v2.26) — hecha.** Confirmada por Pau en el iPhone; el paso automático de una versión a otra se verá con el próximo cambio. `?v=` 7.31.0. GitHub Pages deja usar la página guardada hasta 10 minutos, así que tras cada cambio no se
sabía qué versión se estaba probando. Aprobada por Pau. Solo cambia la app.
- **`buscarVersion`**, al abrir y al volver de segundo plano: pide `index.html` a la red, mira su `?v=` y, si no es el que está en marcha, recarga. Ese `?v=` es el único número de versión.
- **No interrumpe:** con un panel o un formulario abiertos, escribiendo o moviendo depósitos, lo deja para la próxima vez. **Ni entra en bucle:** una recarga por versión
  (`sessionStorage`). Sin conexión, sigue con la que hay.
- La versión se ve en Registros → Ajustes. La política de contenido permite ahora conectar también con la propia web (`connect-src 'self'`).
- Probado con una web local con la misma caché: en Chromium, con la vieja guardada, pasa sola a la nueva. En WebKit, detecta la nueva y recarga, pero no se pudo reproducir la caché.

**Ajuste de la fase 31: fondo opaco detrás del teclado (v2.25.3) — hecho.** Confirmado por Pau en el iPhone. `?v=` 7.30.3. Pedido por Pau: el teclado de iOS y su burbuja (↑ ↓ ✓) son
transparentes y dejaban ver la página entre el panel y las teclas. Un primer «se sigue viendo»
llegó a los 4 minutos de publicarlo, seguramente con la versión guardada; en WebKit, el arreglo sale bien. Solo CSS: el panel lleva un borde de abajo del color de fondo, tan alto como la pantalla, que sigue por detrás
del teclado; y al escribir en la página, sin panel (el token y los formularios de Ahorro), `body::after` hace lo mismo. Solo mientras hay teclado (`con-teclado`).

**Arreglo de la fase 31: el fondo se movía con el teclado abierto (v2.25.2) — hecho.** Confirmado por Pau en el iPhone. `?v=` 7.30.2. Visto por Pau al editar un ahorro: con el teclado
fuera, al deslizar dentro del panel se deslizaba la página de detrás.
- **Por qué:** iOS pone el teclado encima de la página sin encogerla, así que el panel quedaba medio tapado, y deja arrastrarlo todo para llegar a lo de abajo; ahí no vale
  `overflow: hidden`.
- **`ajustarAlTeclado`** (con `visualViewport`) coloca el panel entre el borde de arriba y el teclado: sin eso, al bloquear el fondo no se podría llegar a «Guardar».
- **Primer intento (7.30.1), no bastó en el iPhone:** cortar solo los gestos que el panel no podía usar. En la prueba el fondo no se movía, pero al navegador le seguían llegando
  27 de 87 movimientos del dedo, y en iOS cualquiera de ellos puede mover la página.
- **Segundo (7.30.2):** con el teclado abierto no le llega ninguno (0 de 89): **`sujetarFondo`** los corta todos y desliza el panel, con inercia. Sin teclado, el deslizamiento
  sigue siendo el del navegador.
Lección: la prueba medía el resultado en Chromium, que no tiene ese comportamiento. Ahora mide la causa (cuántos gestos se le dejan al navegador), que vale igual en los dos.

**Fase 31 — Un solo panel para editar (v2.25) — hecha.** Confirmada por Pau en el iPhone. `?v=` 7.30.0. Lo que quedaba del plan de la 30: en Registros, Ahorro y «Por revisar» el editor se
abría dentro de la lista y empujaba lo demás. Ahora sube en el mismo panel que en Inicio y Mes. Solo cambia la app; los campos y las reglas de cada editor son los mismos.
- **Un solo camino:** `abrirEditor` (título, subtítulo, editor y a dónde vuelve) y `ejecutarEditor` (avisa dentro del panel, llama al servidor, cierra, Deshacer y recarga).
  Sustituyen a los tres que había (`destinoRegistros`, `destinoMes` y `accionAhorro`) y a las variables que recordaban qué tarjeta estaba abierta.
- **Lo escrito no se pierde:** si falla, el error sale dentro y el panel sigue abierto; y si llegan datos nuevos, se repinta la lista de debajo, no el editor.
- En «Por revisar», aceptar la propuesta sigue siendo un toque en la lista; el panel es para «Cambiar» o «Elegir qué es».
- De paso: «Eliminar» salía aplastado (24 px) al editar un ingreso o un movimiento de ahorro; ahora mide 46.
Probado en local con el servidor simulado y la v1 real, en claro y en oscuro. Queda del plan la curva de gasto.

**Fase 30 — Inicio y calendario (v2.24) — hecha.** Confirmada por Pau en el iPhone, también el micrófono dentro del panel (y con él, la política de contenido de la fase 26). `?v=` 7.29.0. Elegida por Pau entre maquetas (29 dic 2026): tres parejas de portada y calendario → el
Inicio de «Cuadrícula» con el Mes de «Marea»; y dos formas de colocar los depósitos → «Frascos». Solo cambia la app: ni la hoja, ni Apps Script, ni la API.
- **Inicio** es la portada, y lo que hasta ahora era «Mes» (con sus flechas de mes). El ahorro y las categorías con presupuesto, fijos; el resto, frascos en una fila que
  se desliza. Al tocar uno sube el panel con sus gastos; de un gasto se vuelve a la lista con la flecha.
- **Mover, en dos grupos** (decisión de Pau): cada depósito se mueve dentro del suyo, porque el grupo lo decide si tiene presupuesto. La fila se despliega de tres en tres.
- **Mes** es un calendario del 1 al 31 (`calendario.js`). El mes de presupuesto va de nómina a nómina, así que se piden dos (`mes` del que se ve y del siguiente) y se junta lo que
  cae dentro, sin repetir. Una línea marca el día de la nómina (de `ingresos`). Sus sumas no siempre coinciden con las de Inicio. Los cargos fijos salen en el día de su
  regla; los semanales, aparte, porque no tienen día.
- **El botón central** abre el panel de dictar y añadir (decisión de Pau); desaparece la pestaña «Crear». Cerrar el panel mientras graba lo cancela sin enviar nada; cerrarlo
  mientras interpreta no pierde la propuesta. Dictar cuesta un toque más que antes.
- **«Por revisar»** sale en Inicio solo si hay algo pendiente o un aviso; al día, espera en Registros (por si hay que corregir uno que se resolvió solo).
- Si la app llevaba más de 5 minutos en segundo plano, al volver se piden los datos: la portada no puede enseñar cifras viejas.
Probado en local con el servidor simulado y la v1 real, en claro, oscuro y a 320 px: 50 comprobaciones, entre ellas que los gastos de diciembre del calendario suman lo mismo que la
hoja.

**Arreglo de la fase 29: arrastre y carga (v2.23.1, 29 dic 2026) — hecho.** Confirmado por Pau en el iPhone. `?v=` 7.28.0. Visto por Pau en el iPhone: el arrastre iba a tirones,
la pantalla subía o bajaba sola y «Mes» salía roto al cargar. Causas, medidas en local contra la versión anterior:
- **La página se deslizaba sola** al coger un depósito de la parte baja, sin mover el dedo (472 px en 1,4 s). Ahora solo si el dedo va hacia el borde, arrancando
  poco a poco, y en píxeles enteros (iOS redondea los decimales).
- **«Actualizando…» ocupaba una línea** en la cabecera: al salir y quitarse movía toda la página 38 px, también a mitad de un arrastre. Ahora va en la línea del
  título, sin ocupar sitio, en las tres pestañas.
- **El depósito iba por detrás del dedo** (hasta 86 px): dependía de la posición de la página. Ahora está fijo en la pantalla (0,1 px).
- **Demasiado trabajo por fotograma:** el temblor lo escribía el código para todos. Ahora es CSS (`.deposito-cuerpo`), solo se calculan los que se mueven y nadie
  cambia de ancho hasta «Listo» (el hueco se ve, como en el iPhone). La mitad de tiempo de código y de estilos en el mismo arrastre.
- **El gesto nativo de deslizar competía con el arrastre.** Moviendo depósitos, tocar uno lo coge al momento; la página se desliza por los márgenes o llevando uno al borde.
- **Primera carga:** siluetas en Mes, Ahorro y Mis registros (`sin-datos`, `.hueco`) en lugar de guiones y cajas vacías; el botón «Mover depósitos» no sale hasta que hay.
Las pruebas de la maqueta no lo vieron porque comprobaban el resultado (orden, sin huecos) y no el recorrido: ahora se mide cada fotograma.

**Fase 29 — Depósitos en «Mes» y paleta «Lavanda clara» (v2.23) — hecha.** Confirmada por Pau en el iPhone, con el arreglo de arriba. `?v=` 7.27.0. Elegido por Pau y su pareja entre maquetas (29 dic 2026):
cuatro diseños → «Depósitos»; tres paletas → «Lavanda clara»; dos movimientos → «Como el iPhone». Solo cambia la app: ni la hoja, ni Apps Script, ni la API.
- **Depósitos.** Agua = gastado / total de la categoría si tiene presupuesto (desbordado si te pasas); si no, pagado / total. La cifra es lo
  gastado, no lo previsto: la suma de la lista no tiene por qué dar el «Previsto». Con presupuesto, y el del ahorro, ocupan la fila entera; un estrecho sin
  pareja se ensancha, así que nunca quedan huecos.
- **El ahorro, siempre.** Usa la acción `ahorros` (la cuenta conjunta, si la hay) en una petición aparte, y si falla el mes no se entera. Su panel permite
  aportar hoy (acción `ahorro`).
- **Moverlos** (`depositos.js`): mantener pulsado 430 ms, o el botón «Mover depósitos». Un solo bucle con muelles; durante la mudanza están en posición
  absoluta y no se crea ni se quita ningún nodo (hay un dedo encima de uno). Un gesto rápido sigue deslizando la página. También con las flechas del teclado.
- **El orden**, en `localStorage` (`gastos_orden_depositos`), uno por móvil y el mismo para todos los meses. Una categoría que un mes no sale conserva su sitio.
- **Editar:** tocar un gasto abre el panel con el editor de siempre (fases 18 a 24). Se quitan los lápices. La casilla queda solo en lo pendiente; lo pagado se
  desmarca en el panel, al momento.
- **Claro:** la cabecera deja de ser casi negra (chocaba con el fondo) y los pasteles se mezclan con blanco, no con gris. El oscuro no cambia.
Probado en local con el servidor simulado y la v1 real, en claro, oscuro y a 320 px: editar, Deshacer, pagos (también con fallo del servidor), presupuesto,
ahorro con y sin objetivo, excepciones, arrastres al azar, teclado, cambio de mes y de pestaña a medias, y la fase 28.

**Fase 28 — «Por revisar»: los gastos del banco entran solos (v2.22) — en pruebas.** Decisiones (confirmadas por Pau):
- **Ningún gasto nuevo se guarda sin que una persona lo diga.** Solo se resuelve solo lo ya conocido: un cargo fijo se marca como pagado y un
  gasto apuntado a mano se enlaza. Se enseñan los 10 últimos, con «No es este» por si la app se equivoca (y ya no lo vuelve a resolver sola).
- **Desde el día en que se activa** (`BANCO_DESDE`), sin importar lo anterior: cambiaría meses cerrados y sus arrastres.
- **Solo gastos** y **solo confirmados** por el banco: uno pendiente puede cambiar de fecha o de importe.
- **Pestaña «Banco»** (`aplicarFase28()`), sin fórmulas y sin sumar en ningún total: `ID · Fecha · Texto · Importe · Estado · Enlace · Registrado ·
  Propuesta · Por`. Fecha, importe y fecha con hora van en las columnas 2, 4 y 7 porque el Deshacer de la v1 formatea así.
- **Que ninguno entre dos veces.** La referencia del banco no es fiable, así que se cuentan los iguales (día, importe y texto) en el banco y en la
  hoja y solo entra la diferencia: dos cafés idénticos son dos filas, y releerlos no añade ninguna. Cada lectura repasa 10 días hacia atrás
  desde la última que fue bien. Por eso no se borran filas de «Banco» a mano: volverían a entrar.
- **La propuesta**, por este orden: la hoja, lo que se hizo antes con ese comercio (sin los números de tienda) y, solo la primera vez, Haiku. No
  hay una tabla de memoria aparte: sale de los propios gastos, así que corregir una categoría en «Mes» corrige la propuesta siguiente.
- **Haiku recibe solo nombres de comercio y las categorías**: ni importes, ni fechas, ni la cuenta. Los Bizum y las transferencias no se envían,
  porque llevan nombres de personas. Una consulta por lectura para todos, dentro del tope diario.
- **Recibo de importe variable** («operaciones financiadas»): se elige el cargo fijo una vez, y después se propone por el texto; el importe real se
  guarda solo en ese mes (excepción de la fase 24). Un cargo semanal o de varias veces al mes se marca como pagado sin cambiar su importe.
- **Un solo Deshacer**, también para la marca de Pagos (`pago` en `ULTIMO`, `deshacerTodo_`): la v1 no sabe deshacer Pagos.
- **Solo Pau** por ahora: con la hoja de otra persona, la acción `banco` responde `conectado: false` y la tarjeta no aparece.
- Dos lecturas al día (8 y 20 h) con activadores. Si una falla, la app lo dice; también avisa 14 días antes de que caduque el permiso.

Funciones del editor: `aplicarFase28()`, `aplicarFase28EnTodas()`, `probarBandeja()`, `activarBanco()`, `pausarBanco()` y `tareaBanco()` (leer ahora). Propiedades que
escribe el código: `BANCO_DESDE` y `BANCO_ULTIMA`. Al añadir los activadores, Google pide un permiso nuevo: se acepta en el editor **antes** de publicar la versión.
Probado en local, con la v1 real, un banco y un Haiku simulados y movimientos inventados: `probarBandeja()` todo ✅; releer, límite del banco, Haiku caído,
categoría inventada, texto con forma de fórmula, otra persona y sin token; y la app en un iPhone simulado, en claro y oscuro. **Falta el banco de verdad.**
Arreglo (29 dic 2026): al activarlo pasada la medianoche, el banco respondía «date_from can not be in the future» (HTTP 422), porque cuenta los días en
UTC. `leerMovimientosBanco_` nunca pide una fecha posterior al día de hoy en UTC; lo que llegue de antes de `BANCO_DESDE` se descarta igual que siempre.
Queda para la 28.3, si pasa a menudo: unir un pago con varios gastos, o varios pagos con un cargo.

**Fase 27 — Prueba de conexión con el banco — hecha.** Objetivo: que los pagos con tarjeta entren solos y a mano queden solo los de
efectivo. Antes de construirlo, se mide con datos reales, **sin guardar nada**: si conecta, cuánto tarda en salir un pago y cuántos movimientos
reconoce la hoja sola. No cambian la hoja, la app ni `doPost`: todo se ejecuta desde el editor (no hace falta publicar una versión nueva).
Decisiones (confirmadas por Pau, con las recomendaciones):
- **Enable Banking**, gratis para cuentas propias en modo restringido. GoCardless Bank Account Data no admite altas nuevas. Descartada la
  automatización «Transacción» de Atajos: solo ve los pagos con el móvil en tienda, no la tarjeta física, lo online, los recibos ni los Bizum.
- **Solo lectura, y solo la cuenta de Pau** por ahora. La clave del banco se escribe en su web; aquí llega un permiso que caduca (180 días como
  mucho) y que `quitarBanco()` retira.
- **La vuelta del banco es `banco.html`** (GitHub Pages), porque `doGet` está retirado (fase 26). Enseña «estado.código» para copiarlo en
  `BANCO_CODIGO`; no lo envía ni lo guarda, y lo quita de la dirección. `terminarConexionBanco()` comprueba que el estado es el de la última
  `conectarBanco()` y que no ha pasado una hora. Sin la clave privada, el código no sirve.
- **Emparejar sin IA** (`emparejarBanco_`, sin red): cargo fijo = importe exacto, 5 días de margen y una sola regla posible (una de varias
  veces admite tantos movimientos como veces); ya apuntado = importe exacto y 3 días; lo ambiguo, a dudas. Los cargos salen de `mes_`, así que
  traen las veces y los importes de cada mes (fases 23 y 24). Se enseñan también los «casi» (hasta 10 días) para ajustar el margen con datos.
- **Unas 4 consultas automáticas al día** por banco: el informe dice cuántas gasta y `probarEmparejado()` no gasta ninguna.
- El informe lista comercios e importes en el registro de Apps Script, que solo ve Pau; la última línea es la que se puede compartir.

**Resultado con el banco real (28 dic 2026):** conecta y lee. De 130 gastos de 60 días reconoció 99 (el 76 %), sin dudas y sin que Pau viera ningún emparejado
incorrecto. Los cargos fijos sin movimiento eran cargos aún sin cobrar: la fecha de la regla es orientativa. De los nuevos, los de la tarjeta son de dos
clases: una parte se repite cada mes con otro importe y la otra es puntual. Falta medir cuántas horas tarda en salir una compra.

Funciones: `probarEmparejado()`, `conectarBanco()`, `terminarConexionBanco()`, `probarBanco()` y `quitarBanco()`. Propiedades: `BANCO_NOMBRE`,
`BANCO_APP_ID`, `BANCO_CLAVE`, `BANCO_CODIGO`; las escribe el código: `BANCO_ESTADO` y `BANCO_SESION`.
Probado en local: `probarEmparejado()` todo ✅ (13 casos de emparejado, código de vuelta, clave y movimiento); con una API simulada que comprueba la
firma de cada petición, conectar, código ajeno, dos páginas de movimientos, límite del banco, banco caído, clave mala y quitar, con la hoja y el
Deshacer idénticos después; y `banco.html` en claro y oscuro con su CSP, sin peticiones a otros sitios.

**Arreglo de Ahorros (27 dic 2026) — hecho.** Publicado por Pau el mismo día. Desde la fase 22 había dos `mesDeFecha_` distintas, en `Ahorros.gs` y en
`Guardar.gs`. Apps Script comparte los nombres entre archivos y la última pisa a la otra: apuntar, editar o borrar un movimiento propio daba error
**después de guardarlo** (si se repetía, quedaba duplicado), y programar uno a futuro no se guardaba. La de `Ahorros.gs` pasa a llamarse
`mesDeFechaAhorro_`; `Guardar.gs` no cambia. Probado en local con el código de Apps Script y datos inventados: 7 de 9 casos fallaban antes y
ninguno después, en los dos órdenes de carga; no queda ningún otro nombre repetido en el proyecto. Sin cambios en la hoja ni en la web.
Para probarlo en Apps Script: `probarAhorros()`, `probarEditarAhorro()` y `probarProgramados()`.

**Fase 26 — Seguridad (v2.21) — hecha.** Página publicada el 25 dic 2026. Repaso de las dos apps con una lista de 14 pruebas (25 dic 2026):
- **`doGet` retirado** en `Código.gs` (publicado el 25 dic 2026; ver «Reglas»).
- **Tope diario de IA:** 150 usos por persona y día (`contarUsoIA_`, `Api.gs`) para `dictar`, `transcribir` e `interpretar`. Se cuenta
  antes de llamar a Groq o a Anthropic, con cerrojo, en la propiedad `USOS_IA:<nombre>`. Las evaluaciones del editor no cuentan.
- **CSP** en `index.html`: solo código propio, los tipos de Google Fonts y el servidor de Apps Script. Por eso no puede haber `<script>` ni
  `style="…"` dentro de la página: el tema va en `tema.js` y los bloques en columna, en `styles.css`. Si se añade un servicio, va a la lista.
- `?v=` 7.25.0. Probado en local con un Google simulado (12 casos del tope) y la CSP real: cuatro pantallas, guardar y deshacer sin
  bloqueos; código incrustado y envío a otro sitio, bloqueados; el servidor real responde. Falta el micrófono en el iPhone.

**Fase 25 — Diseño «agua y cristal» (v2.20) — hecha.** Publicada el 23 dic 2026. Elegido por Pau entre prototipos el 23 dic 2026, para todas las
personas. `?v=` 7.24.0. Solo cambian `index.html`, `styles.css` y `app.js`: ni la hoja, ni Apps Script, ni las llamadas a la API. Probado en local
con un servidor simulado y datos inventados, en claro, oscuro y a 320 px: dictado simulado, guardar, deshacer, editor de «Mes», previstos, mes en
negativo, importes largos, ahorro sin objetivo y cuenta conjunta. Para volver atrás: `git revert` de ese commit.

**Fase 6.0 — hecha.** El micrófono funciona en la app instalada (iOS pide permiso solo la primera vez),
Groq tarda ~0,5 s y el viaje completo ~3 s (el sobrecoste es Apps Script, no el modelo).
`whisper-large-v3` acertó más que turbo con la misma latencia → modelo por defecto.

**Fase 6.1 — hecha.** `doPost` como enrutador sobre las funciones de la v1; acción `dictar`
(audio → texto → interpretación en una sola petición). Probado: guardar, deshacer, preguntas, corrección por voz,
silencio y la v1 intacta. Latencia real 5,7–7,6 s: `ms_interpretar` 2,6–3,9 s (más que los ~1,6 s de
`evaluarCerebro`; hipótesis: leer la hoja), Groq ~0,5 s, resto ~2,5 s. Haiku entiende transcripciones
imperfectas ("Son 13'99" → 13,99 €). Fuera de alcance: "Guardar directo" y el fallo del cambio de precio.

**Fase 6.2 — hecha.** Resultados (1 intento por celda, orientativos):
leer la hoja cuesta ~720 ms (47 ms con caché) → también está dentro de `ms_interpretar`, que lee la hoja en
cada dictado. El vocabulario ayudó a turbo (3/3) pero empeoró a large-v3 (1/3: se come palabras que están
en el vocabulario, p. ej. "Claude"); large-v3 sin vocabulario 3/3 → **por defecto, sin vocabulario**.
Whisper alucina ante el silencio ("Gracias por ver el video") con y sin vocabulario → filtro por
`no_speech_prob` + texto sin letras. Medido: voz real 0,01–0,06, silencios alucinados 0,38–0,55 → umbral
0,3 (el 0,6 habitual no los paraba; ruido sí filtrado); revalidado: silencios 0,67–0,77 descartados.
Pendiente para la 6.4: vocabulario solo con nombres propios y revisar el umbral con más datos.

**Fase 6.3a — hecha.** Diseño final, temas, icono, pantalla del token, detección de silencio en el cliente y
modo pruebas. Volumen máx. medido en el iPhone: silencio 0,007–0,008, voz baja 0,086, voz normal 0,222 →
`UMBRAL_VOZ` 0,02 se mantiene (separación ×10, más limpia que `no_speech_prob`).

**Fase 6.3b — "Mis registros" — hecha.** Lista de recurrentes y últimos 20 gastos (`registros`); al tocar
uno se despliega su editor: importe y categoría (`editar`, en recurrentes "Corrección" o "Cambio de precio
desde"), "Dar de baja" con fecha (`baja`) y "Eliminar" (`eliminar`). Baja y eliminar piden un segundo toque;
cada acción muestra Deshacer y recarga la lista. Sin cambios en Apps Script.

**Fase 6.4 — evaluación con audios reales — hecha.** 30 audios grabados una vez (Notas de voz → carpeta
de Drive, propiedad `CARPETA_EVALUACION`) y pasados por 6 configuraciones: 2 modelos × vocabulario
(ninguno, completo de la hoja, solo nombres propios). `evaluarAudios()` (`backend/Evaluacion.gs`) sigue el
camino de un dictado con el contexto controlado de `evaluarCerebro` y no guarda gastos; escribe en las
pestañas "Evaluación" y "Evaluación resumen" y se puede relanzar si se agota el tiempo (sigue donde lo dejó).
Grupos: A fáciles, B números hablados, C marcas, D fechas y frecuencias, E ambiguas (deben preguntar),
F silencio/ruido (deben rechazarse), G condiciones reales.
Resultados (1 pasada por configuración; aciertos · marca bien escrita · alucinaciones en F):

| Configuración | Aciertos | Marca | Alucinaciones |
|---|---|---|---|
| large-v3 · ninguno | 25/30 | 19/25 | 0/2 |
| large-v3 · completo | 16/30 | 17/25 | 2/2 |
| large-v3 · propios | 21/30 | 18/25 | 1/2 |
| turbo · ninguno | 24/30 | 22/25 | 2/2 |
| turbo · completo | 24/30 | 22/25 | 2/2 |
| turbo · propios | 25/30 | 24/25 | 2/2 |

- **Decisión: large-v3 sin vocabulario, umbral 0,3 (sin cambios de código).** Empata arriba, es la única
  en la que el filtro de silencio funciona y no tiene errores silenciosos.
- Modo de fallo, no solo acierto: los 5 ❌ de large-v3 sin vocabulario son 2 preguntas razonables (09, 17),
  2 marcas mal escritas visibles en la vista previa ("Vindet", "Globo") y 1 voz real rechazada (15).
  **0 errores silenciosos** (dato erróneo guardado sin pregunta). Los únicos aparecen con vocabulario en
  large-v3 (se come el "ayer" en 03, 09, 14).
- large-v3 borra justo las palabras del vocabulario ("Spotify 10,99" → "10,99 € al mes"; también Mercadona,
  Wallapop, Gasolina, Barbero, cargo bimestral): confirma la 6.2. El vocabulario queda en el código, apagado.
- Turbo da `no_speech_prob` 0,0 siempre, incluso al alucinar ("Gracias por ver el video"; con vocabulario
  de nombres propios escribe "Gastos", la primera palabra del prompt) → ningún umbral lo filtra. Descartado
  pese a escribir mejor las marcas (24/25).
- Umbral en el límite (large-v3 sin vocabulario): silencio 0,99, ruido 0,34, voz real 0,00–0,24 salvo una
  a 0,39 (rechazada). Se deja en 0,3: repetir una frase es mejor que un gasto inventado.
- El "ruido" del audio 27 tenía voces de fondo: turbo las transcribió ("…de Barajas a Lucero"). Whisper no
  sabe quién habla; la última red es Haiku (sin importe, bloquea).
- Fallos comunes a todas las configuraciones (no son de Whisper): "diecinueve noventa y nueve" → 1999
  (Haiku pregunta; decir "con" lo evita, el caso 10 sale siempre), Glovo → "Globo" incluso con vocabulario,
  y Decathlon/Vinted → Haiku pregunta la categoría (legítimo; se arreglaría con datos en Categorías).
- `ms_interpretar` sin leer la hoja ~1,8 s frente a 2,6–3,9 s en la app → leer la hoja cuesta ~1 s.
  `ms_groq` ~400 ms en todas: la latencia no distingue modelos.

**Fase 6.5 — README de portfolio — hecha.** Problema, cómo funciona (diagrama Mermaid), evaluación
con modo de fallo, decisiones, latencia, seguridad, limitaciones, "Qué he aprendido" y puesta en
marcha. El código de la v1 no está publicado: se explica en una línea. **Con esto, la v2 queda cerrada.**

**Fase 7 — hecha.** Pestaña «Mes» (v2.1); detalle en la sección «Fase 7».
- **7.1 — hecha.** `probarMes()` en Apps Script: noviembre `cuadra` ✅, coincide con el
  Resumen; mes por defecto octubre (mes en curso); etiqueta inventada → `entrada`; B1 restaurado; 893 ms.
  Las reglas semanales salen con `fecha_cargo: null` (la hoja no les calcula fecha): revisar la clave
  `id` + `fecha_cargo` en la fase 8.
- **7.2 — hecha.** Pestaña en la barra (Dictar · Mes · Mis registros). Las reglas de tipo «presupuesto» se
  pintan como barra, no como línea. Respuestas desordenadas: solo vale la última petición (`peticionMes`).
  Sin caché. En modo pruebas, al pie: `ms` y `cuadra`.
  7.2b (tras probarla en el iPhone): las flechas ya no se bloquean al cargar (con tres toques rápidos solo
  avanzaba uno); el título cambia en cada toque y la petición sale 300 ms después del último (`MS_ESPERA_MES`):
  una sola petición para el mes final. Comportamiento de app: sin zoom por doble toque ni pellizco
  (`touch-action: pan-x pan-y` y viewport `maximum-scale=1`), campos a 16 px (iOS amplía al escribir con menos),
  sin rebote (`overscroll-behavior: none`) ni selección o menú al mantener pulsado un botón.
  Probado en el iPhone: todo OK. Cambiar de mes: 2.516 ms en el servidor y ~3 s en total (con B1 ya en ese
  mes, 893 ms → escribir B1, recalcular y restaurar cuesta ~1,6 s). Caché de los meses ya vistos: fase 8.4.
- **7.3 — hecha.** `probarMes()` evalúa noviembre, enero y febrero (`MES_CASOS_`): `cuadra`, total esperado
  y reglas que deben estar o no (por ID). Si un mes tiene movimientos, un total distinto es ⚠️, no ❌.
  Resultado en Apps Script: **3/3 ✅** (con las reglas exactas de cada mes), etiqueta
  inventada ✅, B1 restaurado tras cuatro cambios ✅. Tiempos: noviembre 1.041 ms (B1 ya estaba en él),
  enero 1.528 ms, febrero 2.102 ms. README: sección «Pestaña "Mes"» y captura `docs/mes-claro.png`
  (datos inventados).

**Fase 7b — Crear categorías (v2.2) — hecha.** Detalle en la sección «Fase 7b».
- **7b.1 — hecha.** `backend/Categorias.gs` + línea en `Api.gs` + `probarCategorias()`. En Apps Script: 9 de 12
  huecos, validaciones 12/12, «Prueba 7b» creada antes de «Otros» y visible en el Resumen, duplicado rechazado,
  limpieza ✅ y `ULTIMO` intacto. Nueva versión del despliegue publicada.
- **7b.2 — hecha.** Barra: Crear · Mes · Mis registros (la vista sigue siendo `vista-dictar`). Debajo de la vista
  previa, `<details>` «+ Nueva categoría» con nombre (máx. 30), descripción (máx. 150) y «Crear categoría». El
  móvil solo avisa de nombre vacío o descripción corta; el resto lo decide el servidor y su mensaje sale dentro de
  la tarjeta sin borrar lo escrito. Al crear: notificación con Deshacer y «quedan N huecos»; la tarjeta se vacía y se
  pliega. Sin chips de categorías existentes (decidido).
  Probado en el iPhone (K1–K7 OK): «Nora» creada antes de «Otros», visible en el Resumen y con 2 huecos libres;
  sin zoom al escribir. **K7: «luz 30 euros al mes», dicho sin categoría, Haiku lo propuso en «Nora»** solo por
  la descripción → la descripción de la categoría funciona como instrucción para el modelo.
- **7b.3 — sustituida por la 7b.4: micrófono que solo funcionaba una vez.** En el iPhone, tras el primer dictado todos decían
  «No te he oído» hasta cerrar la app. Volumen máx. medido en el fallo: 0,009 (≈ ruido de fondo, no 0) → el medidor
  recibía señal pero no la voz. Arreglo: un `AudioContext` nuevo en cada grabación (creado en el toque y cerrado al
  terminar) en vez de reutilizar uno. Red de seguridad: si el medidor retiene la grabación, «Enviar igualmente» la
  manda y decide el filtro del servidor; además sirve de diagnóstico (si el servidor transcribe tu voz, fallaba
  solo el medidor; si no, el micrófono entero).
  Resultado en el iPhone: falló igual (solo funcionó 1 de 3), con volúmenes de 0,020 / 0,020 / 0,028 incluso hablando
  (la voz normal medía 0,222 en la 6.3a) → con Web Audio abierto, iOS baja el nivel de entrada del micrófono.
- **7b.4 — hecha: sin medidor en el cliente.** Se quita todo Web Audio (`AudioContext`, analizador, `UMBRAL_VOZ`,
  «Enviar igualmente» y «Volumen máx.»): la grabación queda solo con `getUserMedia` + `MediaRecorder`, como en la
  6.0, y todo dictado va al servidor, cuyo filtro `no_speech_prob` decide (6.4: silencio 0,99, 0 alucinaciones con
  large-v3). Las barras ondean con CSS mientras graba. Precio: un toque sin hablar tarda ~3 s en responder «No se ha
  entendido nada». Si aun así falla, el problema es del micrófono o la grabación, no del medidor. `?v=` 7.3.2.
  Probado en el iPhone (7.3.2): 4 de 4 dictados seguidos sin cerrar la app; un toque sin hablar → «No se ha
  entendido nada en el audio» con prob. sin voz 0,89. Culpable confirmado: Web Audio abierto durante la grabación.

**Fase 8 — Renombrar gastos y marcar pagos (v2.3) — hecha.** Detalle en la sección «Fase 8».
- **8.1 — hecha.** Renombrar gastos: `backend/Renombrar.gs` + línea en `Api.gs` + campo «Nombre» en Mis registros.
  `probarRenombrar()` en Apps Script: validaciones 9/9, renombrado real de R001 y limpieza ✅, `ULTIMO` intacto.
  En el iPhone (R5–R8 OK): renombrar, Deshacer, y el nombre nuevo de un recurrente sale en «Mes» y en el Resumen.
- **8.2 — hecha.** Marcar pagos (backend): `backend/Pagos.gs`, `Mes.gs` devuelve `pagado`/`pagado_el` y `pendiente`,
  línea en `Api.gs` y `probarPagos()`. En Apps Script: validaciones 4/4, marcar dos veces → 1 fila, el pendiente baja
  justo el importe y vuelve al desmarcar; limpieza ✅. El pendiente de noviembre salió más bajo de lo previsto: el R004
  ya no está en Recurrentes tras la migración de la 7b → los totales de `MES_CASOS_` (7.3) suponían el R004.
  `MES_CASOS_` actualizado: `probarMes()` dio en los tres meses justo el importe del R004 de menos, con `cuadra` ✅ y las reglas
  exactas de cada mes.
- **8.3 — hecha.** Interfaz de pagos: casilla en cada cargo fijo, cabecera con «Pendiente de pagar» y memoria del mes.
  `?v=` 7.5.0. Probado en el iPhone (Q1–Q11 OK): marcar tocando el texto, fila en «Pagos» y borrada al desmarcar,
  tres toques rápidos → 1 fila, cada mes con sus pagos, memoria del mes y vuelta al mes por defecto al reabrir.
  Sin conexión, la casilla vuelve atrás con el aviso «… Load failed» (texto en inglés de Safari).
  Fallos de red: se deja el «Load failed» de Safari (decidido: se entiende).
- **8.4 — hecha.** Caché de meses ya vistos (*stale-while-revalidate*), solo en `app.js`. `?v=` 7.6.0.
  Probado en el iPhone (C1–C11 OK): mes nuevo ~3 s; ya visto, al instante con «Actualizando…» y luego «del servidor»;
  toques rápidos; marcar con una actualización en camino no se pisa; un gasto dictado aparece solo a los ~3 s; caché
  vacía al reabrir; sin conexión, se queda lo guardado con «No se ha podido actualizar». README: fila en Decisiones.

**Fase 9 — Ingresos desde la app (v2.4) — hecha.** Detalle en la sección «Fase 9».
- **9.1 — hecha.** Backend: `backend/Ingresos.gs` + tres líneas en `Api.gs` + `probarIngresos()`. En Apps Script:
  validaciones 14/14; nómina de prueba en el último mes (I001), «Mes» la cuenta como cobrada, sale en la lista, otra
  nómina rechazada, borrar y Deshacer de la v1 con la fecha intacta (2026-10-25); limpieza ✅.
- **9.2 — hecha.** Interfaz: tarjeta «+ Nuevo ingreso» en «Crear» y sección «Ingresos» en «Mis registros». `?v=` 7.7.0.
  Probado en el iPhone (N1–N11 OK, tras publicar la Nueva versión: sin ella, `ingresos` respondía `entrada` →
  «Petición no válida» y el desplegable vacío). Mes propuesto por el día 20, nómina apuntada → «cobrado» en «Mes» y el
  mes por defecto pasa a noviembre, nómina repetida rechazada, comisiones suman al ingreso, borrar y Deshacer con la
  fecha intacta. En la N3 el importe de la nómina se quedó al pasar a «Comisiones» (`importeAuto` ya era `false`); el resto
  (concepto y aviso) bien. Pau decide dejarlo así. README: sección «Ingresos: un formulario, no un LLM» y dos filas
  en Decisiones.

**Fase 10 — Gasto con formulario (v2.5) — hecha.** Detalle en la sección «Fase 10». Solo interfaz: sin cambios en
Apps Script. `?v=` 7.8.0. Probado en el iPhone (G1–G12 OK): orden de las tarjetas, «Regalo Nora» en «Otros» (no en
«Nora») en Movimientos, Deshacer, campos de recurrente según la frecuencia, mensual cada 3 con fin en Recurrentes
(«Mensual · cada 3 meses» en Mis registros) y solo en su mes en «Mes», fecha de 2030 rechazada dentro de la tarjeta.
README: sección «Gasto con formulario: otro proponente, el mismo validador» y fila en Decisiones.

**Fase 11 — Gastos puntuales pagados o pendientes (v2.6) — hecha.** Detalle en la sección «Fase 11».
- **11.1 — hecha.** Backend: `Pagos.gs` (estado normal por tipo, columna Estado) y `Mes.gs` (`pagado` en los
  movimientos y el pendiente los incluye). `probarPagos()` en Apps Script: todo ✅ (cargo fijo, puntual de prueba que
  nace pagado, desmarcar sube el pendiente justo su importe, otro mes rechazado, limpieza). Nueva versión publicada.
- **11.2 — hecha (U8/U9 resueltas en la 11.3).** Interfaz: casillas en los puntuales de «Mes» y «Ya está pagado» en «+ Nuevo gasto».
  `?v=` 7.9.0. En el iPhone U1–U7, U10 y U11 OK. **U8/U9 ❌:** tras borrar un gasto pendiente de prueba (M002, octubre),
  su fila siguió en Pagos y el siguiente gasto de octubre, que la v1 volvió a numerar M002, salió pendiente. El parche
  del cliente (quitar la marca antes del Deshacer) estaba en el sitio equivocado: solo cubría un camino.
- **11.3 — hecha.** Limpieza de filas huérfanas en el servidor tras `eliminar` y `deshacer`; `limpiarPagos()` en el
  editor; fuera el parche del cliente. `?v=` 7.9.1. `probarPagos()` en Apps Script: todo ✅ y borró la huérfana real
  (M002, octubre). En el iPhone L2–L7 OK: Deshacer y eliminar en «Mis registros» ya no dejan filas, y el gasto
  siguiente con el mismo ID no hereda nada. README: «Marcar pagos» con los puntuales y las huérfanas, y dos filas en
  Decisiones.

**C — Zona horaria de la hoja — hecha.** Visto en la 11.3: la hoja estaba en «Hora del Pacífico» (8 h por detrás
de Madrid; la v1 usa `CONFIG.ZONA` para «Registrado»), así que «hoy» y el mes por defecto (`getSpreadsheetTimeZone` en
`Mes.gs` e `Ingresos.gs`) se habrían atrasado un día entre las 00:00 y las 08:00. Sin código: Pau la cambió a Madrid
(Archivo → Configuración). Z1–Z6 OK salvo Z3 (`probarMes` 1/3), que no era de la zona: las fechas se guardan sin hora y
no se movieron. Eran datos reales nuevos (R014, R016, R017 y M001).
Arreglo de raíz en `probarMes`: el total pasa a ser una referencia (⚠️ si no coincide, nunca ❌); fallar solo es
no cuadrar o que falte o sobre una regla. Referencias actualizadas. En Apps Script (Z3a–Z3f OK): 3/3 ✅, noviembre con ⚠️ (por M001), enero y febrero sin aviso, y «Mes» en la app
con el mismo total. Cosmético: las marcas
`Marcado_el` anteriores al cambio (p. ej. M001, 11:48) quedan con 8 h de menos.

**Fase 12 — Ingresos en la cabecera de «Mes» (v2.7) — hecha.** Detalle en la sección «Fase 12». `?v=` 7.10.0.
En Apps Script (Nueva versión publicada): `probarIngresos()` 14/14 y todo ✅, incluida «Nómina 1234.56 + Comisiones 250 =
1484.56 · cobrado 1484.56», y limpieza ✅; `probarMes()` 3/3 ✅. En el iPhone E5–E10 OK: mes sin ingresos sin bloque,
nómina (100 €) y comisiones (50 €) de prueba en diciembre → 2 líneas y «cobrado 150 €», al instante desde la caché,
bien en oscuro, y al borrarlas en «Mis registros» el bloque desaparece. README: viñeta en «Ingresos».

**Fase B — Latencia del dictado — cerrada (B.1 hecha; B.2: no optimizar).** Detalle en la sección «Fase B». `dictar` devuelve
`ms_servidor` (Api.gs); el modo pruebas enseña «Audio enviado» (KB del base64), «Servidor» y «Red y arranque»
(total − `ms_servidor`). `medirLatencia()` (`backend/Latencia.gs`). `?v=` 7.11.0. Resultados (25 oct, noche):
- `medirLatencia()`: `libro_()` 1.ª 213 ms (luego 1–2); `leerContexto_()` 1.ª 200 ms (luego 96–130);
  `interpretar()` [2815, 1359, 2831, 1350, 6568] ms → Haiku muy variable (1,3–6,5 s). Abrir y leer en frío ≈ 413 ms.
- 10 dictados reales (2 tandas de 5; 1 y 6 en frío). Medianas: **total 4.627 ms** (4.131–5.672) · red y arranque
  1.980 (1.693–2.189) · interpretar 2.128 (1.578–3.039) · Groq 365 (328–670) · servidor 2.759 · resto de doPost 225
  (servidor − Groq − interpretar) · audio 103–151 KB.
- Lectura: la mediana se reparte en ~2,0 s de red y arranque (43 %), ~2,1 s de interpretar (46 %: ~0,4 s de leer la
  hoja + ~1,7 s de Haiku), ~0,4 s de Groq y ~0,2 s del resto. **Leer la hoja cuesta ~0,4 s, no ~1 s** (la cifra de la
  6.2/6.4 era una estimación indirecta). **Frío ≈ caliente** (2.189 y 2.034 ms frente a ~1.950): calentar no ayuda.
  Red y arranque no depende del tamaño del audio (103–151 KB → mismo tiempo): es el coste fijo de Apps Script.
  La latencia ya es menor que en la 6.1 (5,7–7,6 s).
- B.2 decidida: cerrar sin optimizar (sección «Fase B»).

**Fase 13 — Los gastos puntuales van al mes de la nómina (v2.8) — hecha.** Detalle en la sección «Fase 13».
`?v=` 7.12.0. Hoja cambiada con `aplicarFase13()` (30 oct, a la cuarta: ver «Fase 13»). En Apps Script (Nueva versión
publicada): `probarPeriodos()` 27/27 y los dos gastos de prueba en su mes con `cuadra` ✅, `probarMes()` 3/3 ✅ y
`probarPagos()` todo ✅. En el iPhone P1–P6 OK: «Comida» (M006) con fecha 26/10 sale en noviembre y no en octubre, un
gasto de hoy (30/10) en noviembre, uno del 20/10 en octubre, un puntual pendiente nuevo en noviembre, Resumen y «Mes»
con el mismo total y `cuadra` ✅, y las marcas reales (M002–M004 pendientes) intactas. README: párrafo en «Pestaña Mes»
y dos filas en Decisiones.

**Fase 14 — Comisiones previstas y reparto del ingreso por tipo (v2.9) — hecha.** Detalle en la sección «Fase 14».
`?v=` 7.14.0. Probado en local: `aplicarFase14()` con las fórmulas reales (comas y «;»; segunda vez sin cambios; si el
reparto no da números, lo deshace todo y la hoja queda igual) y la interfaz en el iPhone 13 simulado (claro y oscuro).
`aplicarFase14()` en la hoja real (31 oct): **a la primera**, todo ✅ (Meses D, reparto H1:K4, cabecera por tipo, Guía);
noviembre: nómina cobrada + comisiones cobradas = ingreso (cobrado), B7 = 0. En el iPhone
Q1–Q8 OK (Q3: el campo solo abre teclado numérico, así que no se pueden escribir letras).
**14.2 (nómina prevista desde la app):** en Apps Script (Nueva versión publicada) `probarPrevistos()` 8/8 y todo ✅
(comisiones 250 → 0 con la celda vacía, nómina del penúltimo mes «y siguientes» → 2 meses, solo del último sin tocar el
anterior, limpieza), `probarIngresos()` todo ✅ con (a) previsto, (b) parcial, (c) cobrado y (d) extra, y `probarMes()`
3/3 ✅. En el iPhone H5–H10 OK: un «Cambiar previsto» a la vez, nómina de diciembre sin la casilla (enero no cambia)
y con ella (cambian enero y febrero), comisiones sin casilla, y «+ Nuevo ingreso» propone las comisiones previstas
(la Q7 no lo hacía porque la Q6 las dejó a 0). Limpieza: nómina como estaba desde diciembre y comisiones a 0. README:
viñetas en «Ingresos» y fila en Decisiones.

**Fase 15 — Arrastre del restante al mes siguiente (v2.10) — hecha.** Detalle en la sección «Fase 15». `?v=` 7.15.0.
Probado en local: `aplicarFase15()` con «,» y «;» (segunda vez sin cambios; si algo no da número, lo deshace todo; se para
si D7:E7 está ocupada o falta la fase 14) y, con un simulador que calcula periodo, reparto y restante real,
`probarArrastre()`, `probarIngresos()` y `probarPrevistos()` en verde, y el caso real (nómina de diciembre el 27/11 →
el arrastre es el ingreso menos los gastos del periodo, al céntimo; el gasto del 28/11 ya es de diciembre).
En la hoja real (31 oct): `aplicarFase15()` **a la primera**, todo ✅ (fila 5 del reparto, cabecera, D7:E7, Tipo, Importe,
Guía; noviembre con el ingreso cobrado y B7 = 0). Nueva versión publicada. En Apps Script J4–J8 OK:
`probarArrastre()` todo ✅ ((a)–(f) y limpieza), `probarIngresos()` 14/14, `probarMes()` 3/3, `probarPagos()` y
`probarPrevistos()` ✅; el desplegable de Tipo tiene «arrastre» y un −5 a mano en una nómina se rechaza. En el iPhone
A1–A8 OK (febrero y marzo de 2027): nómina de febrero sin arrastre («enero no tiene nómina apuntada»), nómina de marzo
con «+X € del restante de febrero» y Deshacer que quita las dos filas, línea «Arrastre» con «Recalcular», un cargo de
25 € en febrero → Recalcular baja justo 25, borrar la nómina de marzo se lleva su arrastre, y bien en oscuro.
**Primer uso real:** al apuntar la nómina de noviembre (finales de noviembre) sale el arrastre de noviembre a diciembre.

**Fase 16 — Ahorro: cuenta conjunta, saldo inicial y objetivo (v2.11) — hecha.** Detalle en la sección «Fase 16».
`?v=` 7.16.0. Probado en local: `aplicarFase16()` con «,» y «;» (segunda vez sin cambios; si los totales o E8 no dan número,
deshace el Resumen y borra las pestañas creadas; se para si D8:E8 está ocupada o falta la fase 15) y, con el simulador de la
15 ampliado (Ahorros, Objetivos y E8 calculados), `probarAhorros()` todo ✅ con la hoja vacía y con un saldo inicial y un
objetivo reales, `probarArrastre()`, `probarIngresos()` y `probarPrevistos()` en verde, y el caso real: aportación de
200 € el 15/11 → noviembre baja 200 y el arrastre a diciembre no la incluye.
En la hoja real (31 oct): `aplicarFase16()` **a la primera** (Ahorros, Objetivos, D8:E8, B6 y E7, Guía; ahorro 0).
Nueva versión publicada. En Apps Script K4–K7 OK: `probarAhorros()` 13/13 y todo ✅ con limpieza, `probarMes()` 3/3 (ya
con el invariante del restante), `probarIngresos()`, `probarArrastre()`, `probarPagos()` y `probarPrevistos()` ✅, y la hoja
con sus cabeceras, desplegables y D8 = 0. En el iPhone S1–S9 OK: saldo inicial real sin tocar «Mes», aportación mía de
10 € → «cuenta en Noviembre 2026» y «Apartado a ahorro −10,00 €» con el restante 10 € menos, la de la pareja sin tocar el
mes, retirada de 5 € → −5,00 € y el restante sube 5, objetivo con fecha (barra, «faltan» y cuota al mes), cambiarlo con el
antes y el después, eliminar y Deshacer, y bien en oscuro. Pau dejó su saldo inicial y su objetivo reales.

**Fase 17 — Recurrentes de varias veces al mes, con una casilla por vez (v2.12) — hecha.** Detalle en la sección
«Fase 17». `?v=` 7.17.0. Probado en local: `aplicarFase17()` con las 40 fórmulas reales de Cálculo!O (export del 31 oct),
con «,» y «;» (40/40 cambiadas, el resto de cada fórmula igual, segunda vez sin cambios, deshace si O no da número, se
para si R1 está ocupada) y, con el simulador ampliado (Recurrentes, Cálculo con veces y semanas, Pagos y el cambio de
precio de la v1), `probarVeces()` y las pruebas de las fases anteriores en verde.
En la hoja real (31 oct): `aplicarFase17()` **a la primera** (N, R, O en 40 filas, Guía; total y suma de P iguales que
antes, B7 = 0). Nueva versión publicada. En Apps Script W4–W6 OK: `probarVeces()` 9/9 y todo ✅ (2 veces → O = 2 y P = 20,
dos líneas de 10 € con `cuadra` ✅; marcar cada vez baja el pendiente 10 €; bajar a 1 borra la
«#2» y la línea única hereda la «#1»; Deshacer; semanal con 5 casillas; marca antigua sin «#» separada; cambio de precio
con las veces copiadas; limpieza). La 1.ª ejecución falló en el último paso por la prueba, no por el código: la regla
mensual de prueba acababa ese mes y la v1 no deja un cambio de precio sin cargos después («No hay más cargos…»); el
simulador no imitaba esa comprobación. Arreglado (regla sin fin) y la limpieza ya había dejado la hoja como estaba.
`probarMes()`, `probarPagos()`, `probarArrastre()`, `probarAhorros()` y `probarIngresos()` ✅. En el iPhone V1–V7 OK: Barbero
a 2 veces (notificación, chip «Mensual · 2 veces», dos casillas en «Mes»), marcar la 1.ª baja una vez, «+ Nuevo gasto»
mensual de 3 veces con tres líneas y Deshacer que borra la regla, semanal con una casilla por semana, Deshacer de las
veces, «Mes» y el Resumen con el mismo total y `cuadra` ✅, y bien en oscuro.

**Fase 18 — Notificación deslizable y editar todo con un solo botón (v2.13) — hecha.** Detalle en la sección
«Fase 18». `?v=` 7.18.0. Probado en local: con el simulador (mocks de la v1, incluido su `deshacer`),
`probarGuardarRegistro()`, `probarEditarIngreso()` y `probarEditarAhorro()` todo ✅ con la hoja vacía y con datos, y un
fallo inyectado en `veces_` tras escribir importe y nombre lo deshace todo. Interfaz en el iPhone 13 simulado (claro y
oscuro): deslizar 80 px quita la notificación, 20 px la devuelve y se va sola a su tiempo, deslizar empezando en
«Deshacer» no deshace y tocarlo sí; editor de gastos con un solo «Guardar cambios» que envía solo lo que cambia; nómina
con mes y tipo fijos; arrastre sin campos; ahorro de «Tú» a «Pareja».
En Apps Script (1 nov; Nueva versión publicada) G1–G6 OK: `probarGuardarRegistro()` 5/5 y todo ✅ (cambio de precio con
nombre y 2 veces → regla nueva con 11 € y 2 veces), `probarEditarIngreso()` y `probarEditarAhorro()` todo ✅ con limpieza (el
saldo inicial real, como estaba), y `probarRenombrar()`, `probarVeces()`, `probarMes()`, `probarArrastre()`,
`probarIngresos()` y `probarAhorros()` en verde. En el iPhone N1–N10 OK: deslizar quita la notificación, a medias vuelve,
desde «Deshacer» no deshace; un solo «Guardar cambios» con nombre + importe y nombre + veces (Barbero) deshechos de una vez;
comisiones con Deshacer; nómina con mes y tipo fijos y arrastre sin campos; ahorro de «Tú» a «Pareja» cambia «Mes» y vuelve
con Deshacer; saldo inicial solo con concepto e importe; bien en oscuro.

**Fase 19 — Ahorro programado hasta un año vista, sin inflar el total (v2.14) — hecha.** Detalle en la sección
«Fase 19». `?v=` 7.19.0. Probado en local: `aplicarFase19()` con «,» y «;» (I1:I4 con `"<="&TODAY()`, H11:I13, Guía; total
+ programado = todas las filas; segunda vez sin cambios; se para si H11:I13 está ocupada o I1:I4 no son
las de la 16; deshace si algo no da número; avisa si Meses no llega a un año vista) y, con el simulador ampliado (fórmulas
de Objetivos evaluadas y 15 meses), `probarProgramados()`, `probarAhorros()` y `probarEditarAhorro()` todo ✅ con la hoja
vacía, con datos y objetivo, y con Meses de solo 6 meses (rechazo por mes), y `probarArrastre()`, `probarIngresos()`,
`probarPagos()`, `probarPrevistos()`, `probarVeces()`, `probarGuardarRegistro()` y `probarEditarIngreso()` en verde
(`probarMes()`: `cuadra` ✅; las reglas reales no están en el simulador). Interfaz en el iPhone 13 simulado (claro y oscuro):
línea «Programado», tramo en la barra, chip «programado», `max` en las fechas, explicación de la fecha futura y el rechazo
del servidor dentro de la tarjeta.
En la hoja real (2 nov): `aplicarFase19()` **a la primera** (I1:I4, H11:I13, Guía; Meses llega a noviembre de 2027) y la
segunda vez sin cambios. Nueva versión publicada. En Apps Script X5–X7 OK: `probarProgramados()` todo ✅ con limpieza,
`probarAhorros()` 13/13, `probarEditarAhorro()`, `probarMes()`, `probarArrastre()` y `probarIngresos()` ✅. En el iPhone Y1–Y6
OK: aportación mía de 50 € el 01/11/2027 con el chip «programado» arriba de la lista, el total igual y «Programado +50,00 €»;
«Apartado a ahorro −50,00 €» en noviembre de 2027; una fecha a más de un año, rechazada con el mensaje nuevo; tramo claro en
la barra del objetivo y «Con lo programado: X %»; eliminar y Deshacer; bien en oscuro.

**Fase 20 — La app para dos personas: un servidor y una hoja para cada una (v2.15) — hecha.** Detalle en la sección
«Fase 20». Sin cambios en la app del móvil (sin `?v=` nuevo). Probado en local con el simulador ampliado (varias hojas
con su ID, `copy`, la papelera y la v1 con sus 4 líneas cambiadas): `crearPlantilla()` con datos en todas las pestañas
(la plantilla, sin datos, con B7 = 0, las 9 categorías genéricas, «Nora» quitada y B1 en el mes actual; la hoja de Pau,
intacta); `probarUsuarios()` todo ✅ (también con un Deshacer de Pau pendiente, que sigue igual); alta y baja con
propiedades, `listarUsuarios()` sin tokens, una hoja con otra estructura rechazada con las diferencias, `enTodasLasHojas_`
(sigue tras un fallo y deja la persona como estaba), la caché del vocabulario por hoja, y `registros` y `ahorro` por
`doPost` con cada token en su hoja. `probarAhorros()`, `probarEditarAhorro()`, `probarProgramados()`,
`probarGuardarRegistro()`, `probarIngresos()`, `probarArrastre()`, `probarEditarIngreso()`, `probarPagos()`,
`probarPrevistos()`, `probarVeces()` y `probarRenombrar()` en verde (`probarMes()`: `cuadra` ✅; las reglas reales no están
en el simulador).
En Apps Script (8 nov; Nueva versión publicada) Z1–Z6 OK: `Usuarios.gs`, los 5 archivos nuestros y las 4 líneas de
`Código.gs`; `crearPlantilla()` limpia (B7 = 0, «Nora» quitada, la hoja de Pau intacta); `probarUsuarios()` todo ✅ (7/7 altas
rechazadas; «Mes» de la hoja de prueba vacío de verdad, ingreso 0 y total 0, y el de Pau igual antes y después;
gasto suyo y los dos Deshacer; token desconocido y quitado; limpieza y papelera, con Drive autorizado); `probarMes()`,
`probarIngresos()`, `probarAhorros()`, `probarPagos()`, `probarVeces()` y `probarGuardarRegistro()` en verde. Instalación
para su pareja Z7–Z9 OK (la 1.ª alta falló porque `ALTA_USUARIO` llevaba el enlace entero en vez del ID: «Illegal
spreadsheet id»; con el ID, bien). En los móviles U1–U5 OK: el iPhone de Pau, igual sin volver a meter el token; el suyo,
con su token, «Mes» vacío y su nómina prevista; un gasto dictado por ella solo en su hoja y su «Mes»; cada Deshacer solo
toca lo suyo; tras `bajaUsuario()`, su app vuelve a pedir el token.
**Propuesta sin implementar:** que `crearUsuario` acepte también el enlace entero de la hoja (saca el ID con una
expresión regular) y que el error distinga «eso no es un ID ni un enlace de hoja» de «no tengo permiso para editarla».

**Fase 21 — Ahorro conjunto entre dos personas (v2.16) — hecha.** Detalle en la sección «Fase 21». `?v=` 7.20.0. Sin
cambios en la hoja (sin migración). Probado en local con el simulador de la fase 20 (más `Conjunta.gs`):
`probarAhorroConjunto()` todo ✅ a la primera (crear la cuenta se para con un «pareja» programado y con un movimiento de B
anterior al corte; aportaciones de B 100 y A 200 → total 1.350 para los dos y cada mes resta solo lo suyo; desglose A «tú
200 · B 150» y B «tú 150 · A 200»; las 4 reglas; retirada de B de 300 con 100 en su hoja → vale por la cuenta, de 1.400 →
rechazada, Deshacer de B solo lo suyo; A no borra ni edita el S001 de B aunque su «Saldo inicial» también es S001; objetivo
de 5.000 puesto por B, guardado en la hoja de A, 27 % para los dos; quitar la cuenta → B ve solo lo suyo; limpieza). Las 13
pruebas de siempre en verde sin cuenta y **con la cuenta «pau+nora» creada** (las de una sola hoja corren «sin cuenta»).
Interfaz en el iPhone 13 simulado como Nora, como Pau y sin cuenta (claro y oscuro): desglose con el nombre, chips de
quién, sin «Yo/Pareja», «+ Saldo inicial» solo para el titular, lo ajeno de solo lectura y `de` al borrar.
En Apps Script (8 nov; Nueva versión publicada) AC1–AC7 OK: `Conjunta.gs` y los cambios de `Ahorros.gs` y `Usuarios.gs`;
`probarAhorroConjunto()` todo ✅ con limpieza; `probarAhorros()`, `probarEditarAhorro()`, `probarProgramados()` y
`probarUsuarios()` en verde; `altaCuentaConjunta()` con `pau|nora` → cuenta «pau+nora» (titular Pau) y `listarCuentas()` sin
tokens; `probarAhorros()` sigue en verde ya con la cuenta (corre «sin cuenta»). En los móviles AM1–AM8 OK: desglose «Inicial ·
Tú · Nora» en el de Pau y «Inicial · Tú · Pau» en el de Nora, mismo total y objetivo, sin «Yo/Pareja» ni (en el de Nora)
«+ Saldo inicial»; la aportación de cada uno sube el total de los dos y solo resta de su «Mes»; lo de la otra persona, de solo
lectura; el objetivo cambiado por Nora se ve igual en el de Pau; cada Deshacer solo quita lo suyo; bien en oscuro.

**Fase 22 — Editar cualquier gasto desde «Mes», también la fecha de un puntual (v2.17) — hecha.** Detalle en la sección
«Fase 22». `?v=` 7.21.0. Sin cambios en la hoja ni en la v1. Probado en local con un simulador nuevo que carga el código real
de la v1 (bajado del proyecto de Apps Script en Drive: `Código.gs`, `Validacion.gs`, `Registros.gs`) y nuestros `.gs`:
`probarGuardarRegistro()` todo ✅ (validaciones 11/11, con las cinco de la fecha y la de fuera de Meses; solo la fecha y
Deshacer; a otro mes con la marca «pendiente», que sale pendiente en el mes nuevo y ya no en el de antes; fecha + nombre +
importe con un solo Deshacer; eliminar con aviso y Deshacer; limpieza) y, con un arrastre en diciembre, el aviso al mover y
al borrar un gasto de noviembre; `probarPagos()` en verde. Interfaz en el iPhone 13 simulado (claro y oscuro), 18/18: lápiz
de 44 × 44 que no marca la casilla y la línea que sí; editor del puntual con Fecha; una actualización del mes no borra lo
escrito; guardar envía solo lo que cambia, la notificación dice «movido a» y el aviso, y el mes se pide otra vez; la «2.ª
vez» abre la regla y el cambio de precio propone el día 1 del mes visto; la barra abre el presupuesto; un editor a la vez;
cambiar de mes lo cierra; Fecha también en «Mis registros».
En Apps Script (12 nov; Nueva versión publicada) D1–D4 OK: `probarGuardarRegistro()` con las validaciones de la fecha y todas
las líneas ✅ (solo la fecha, a otro mes «pendiente», fecha + nombre + importe, eliminar con aviso) y limpieza ✅;
`probarMes()`, `probarPagos()` y `probarArrastre()` en verde. En los móviles E1–E8 OK: el importe de un puntual antiguo desde su
lápiz cambia el total; su fecha a otro mes lo mueve con «movido a …»; el lápiz no marca la casilla y la línea sí; la «2.ª vez»
del Barbero abre la regla con «Desde» el día 1 del mes visto; el lápiz de la barra de Ocio cambia el presupuesto; el aviso de
«Recalcular» en un mes con arrastre; Deshacer; bien en oscuro y en el móvil de Nora.
**Propuesta sin implementar:** el aviso de arrastre también al «Dar de baja» con una fecha pasada (hoy no lo da).

**Fase 23 — Cambiar las veces de un recurrente solo en un mes (v2.18) — hecha.** Detalle en la sección «Fase 23».
`?v=` 7.22.0. Hoja cambiada con `aplicarFase23()` (y `aplicarFase23EnTodas()`). Probado en local con el simulador de la 22
ampliado (Cálculo calculado como la hoja para el mes de `Resumen!B1`, con R, O y P, y las fórmulas de R guardadas):
`aplicarFase23()` con «,» y «;» (pestaña, 40 filas de R, Guía; total y suma de P iguales, B7 = 0; la segunda vez sin cambios;
se para sin tocar nada si una fila de R no tiene la fórmula de la 17); `probarExcepciones()` todo ✅ a la primera (validaciones
9/9; 1 vez → una línea de 10 € y el mes siguiente con 2 y 20 €, `cuadra` ✅; Deshacer; 0 veces → «este mes no»; 3 veces y
marcar la 3.ª; la limpieza respeta la «#3» y bajar a 1 borra las marcas; de 1 a 2 con la única pagada → «#1» pagada; volver a lo
habitual y Deshacer; cambio de precio con la excepción del mes siguiente en la regla nueva y Deshacer; huérfanas; limpieza);
`probarVeces()`, `probarPagos()` y `probarGuardarRegistro()` en verde con y sin la fase 23 (`probarMes()`: `cuadra` ✅; las
reglas reales no están en el simulador). Interfaz en el iPhone 13 simulado (claro y oscuro), 13/13 y la de la fase 22 18/18.
En Apps Script (22 nov; Nueva versión publicada) D1–D7 OK: `aplicarFase23()` a la primera (pestaña, R, Guía; total y suma de
P iguales, B7 = 0) y la segunda vez sin cambios; `aplicarFase23EnTodas()` en la hoja de Pau, la plantilla y la de Nora;
`probarExcepciones()` 9/9 y todo ✅ con limpieza; `probarVeces()`, `probarMes()`, `probarPagos()` y `probarGuardarRegistro()` en
verde. En los móviles X1–X7 OK: Barbero a 1 vez en noviembre con la nota «1 vez este mes · normalmente 2» y diciembre con 2;
volver a lo habitual; el parking de Nora a 1 en un mes; 0 veces → «este mes no» sin casilla y el total baja; Deshacer; bien en
oscuro.

**Fase 24 — El importe de un recurrente solo en un mes, y el cambio de precio desde el día del cargo (v2.19) — hecha.**
Detalle en la sección «Fase 24». `?v=` 7.23.0. Hoja cambiada con `aplicarFase24()` (y `aplicarFase24EnTodas()`). Probado en local
con un simulador nuevo (el de las fases 22 y 23 se perdió con el contenedor) que carga el código real de la v1 (del proyecto en
Drive) y una copia de la hoja real (export del 21 dic), y calcula Meses E:F, Cálculo (con las variantes de R, S y P según la
fórmula guardada) y el Resumen como la hoja: `aplicarFase24()` con «,» y «;» (40 filas de S, P y R; Excepciones F; Guía; total y
suma de P iguales, B7 = 0; la segunda vez sin cambios; se para sin tocar nada si una fila de R no tiene la fórmula de la 23; S se
copia al ampliar Cálculo); `probarExcepciones()` todo ✅ (validaciones 16/16; importe 25 → P = 25 ese mes y 10 el siguiente,
`cuadra` ✅; 2 veces a 15 → 30; quitar solo el importe; una fila solo de importe no es «0 veces»; Deshacer; volver a lo habitual;
«Desde» el inicio de la regla → corrección con un Deshacer; cambio de precio desde el cargo del mes siguiente → ese cargo con el
precio nuevo, el mes anterior igual y la excepción, con su importe, en la regla nueva; huérfanas; limpieza); `probarVeces()`,
`probarPagos()`, `probarGuardarRegistro()`, `probarArrastre()` y `probarMes()` en verde con y sin la fase 24. Interfaz en el
iPhone 13 simulado (claro y oscuro), 12/12, con la API respondida por el `doPost` real del simulador.
`probarMes()`: las reglas de enero y febrero, por la R028 (compra a plazos desde diciembre; la R009 acabó el 25/11).
En Apps Script (22 dic; Nueva versión publicada) D1–D7 OK: `aplicarFase24()` a la primera (Excepciones F, S/P/R en 40 filas, Guía;
total y suma de P iguales, B7 = 0) y la segunda vez sin cambios; `aplicarFase24EnTodas()` en la hoja de Pau, la plantilla y la de
Nora; `probarExcepciones()` 16/16 y todo ✅ con limpieza; `probarVeces()`, `probarMes()`, `probarPagos()` y
`probarGuardarRegistro()` en verde. En los móviles I1–I7 OK: la Tarjeta con otro importe solo en enero con la nota y febrero igual;
volver a lo habitual; el Barbero con 1 vez y otro importe, una sola nota «1 × X € este mes · normalmente 2 × 12 €»; «Desde <mes>
en adelante» en una regla que cobra el 1, con el precio nuevo ese mes y el anterior igual; Deshacer; bien en oscuro y en el móvil
de Nora.

## Fase 24 — El importe de un recurrente solo en un mes, y el cambio de precio desde el día del cargo (v2.19)
Caso de uso: una «Tarjeta» son 40 € al mes (las cuotas de una compra antigua), pero en enero se cobran además 25 € de compras
hechas con ella: ese mes son 65 € (importes de ejemplo). Y para cambiar el precio de una regla que nació de otro cambio de precio desde su primer
cargo había que poner el día siguiente. Decisiones (confirmadas por Pau, con las recomendaciones):
- **A. El importe de un mes, en la misma excepción** (Excepciones!F «Importe»; vacía = el habitual). Una fila cambia las veces,
  el importe o las dos cosas; **Veces vacía = las habituales** (no «0 veces»: Cálculo!R y el código lo distinguen). El importe es
  el de cada vez (2 veces a 15 € → 30 €). Mismas reglas que la 23: mensuales que no son presupuesto, mes con cargo. Importe > 0
  y ≤ 10.000 (el límite de la v1). Poner lo habitual quita esa parte; sin ninguna, se borra la fila. Con 0 veces, el importe no
  cuenta.
- **La hoja calcula:** Cálculo!S «Importe_mes» = el importe de la excepción del mes de `Resumen!B1` (solo con F no vacía) o, si no
  hay, F; **P = S × O** (antes F × O); R cuenta solo las filas con Veces. La v1 copia S al ampliar Cálculo.
- **`excepcion_mes`** en `guardar_registro` (`veces_mes`, de la 23, se sigue aceptando: la app vieja puede seguir en la caché de
  iOS). Una parte que no viene se queda como está; `importe: null` es el habitual. La app manda siempre las dos.
- **Pagos:** el importe no cambia el número de marcas. **Cambio de precio:** las excepciones de los meses desde el primer cargo de la
  regla nueva pasan a ella con su importe (`moverExcepcionesTrasCambioDePrecio_`, sin cambios). **Arrastre:** el aviso de siempre.
- **B. El cambio de precio desde el día del cargo, sin tocar la v1.** La v1 ya aplicaba el precio nuevo desde el mismo día del cargo
  (cierra la regla la víspera de «Desde» y la nueva empieza en el primer cargo ≥ «Desde»). Solo rechazaba un «Desde» ≤ el inicio de
  la regla («usa Corrección»), que pasa con las que nacen de otro cambio de precio (la R027 empezaba el 01/01/2027 y hubo que poner
  el 2). Ese caso es una corrección (todos sus cargos son desde esa fecha): `planGuardado_` lo convierte (`plan.desdeInicio`) y la
  notificación dice «en todos sus cargos (empieza el …)». Lo cobrado antes no cambia (esa regla no tiene cargos anteriores) y el
  Deshacer es el de la corrección. La app ya no usa `editar` (desde la 18.2 todo va por `guardar_registro`), así que no se toca.
- **C. El editor de una regla abierto desde «Mes» habla en meses:** «Solo <mes>» (veces e importe de ese mes) y, en «Todos los
  meses», «Desde <mes> en adelante» (por defecto; cambio de precio con «Desde» = la fecha del cargo de la regla en el mes visto, o el
  día 1 en las semanales; sin casilla de fecha) o «Estaba mal desde el principio» (la corrección). El nombre y la categoría cambian
  en todos los meses (v1). Los presupuestos (la barra) no tienen «Solo …». «Mis registros» no cambia (sin mes; fecha libre).
- **La nota** en la línea: «65 € este mes · normalmente 40 €» y, con las dos cosas, «1 × 15 € este mes · normalmente 2 × 12 €»
  (sin «,00» en los importes redondos, para no alargar la línea).
- Multiusuario: `aplicarFase24EnTodas()`; la estructura que se compara (`Usuarios.gs`) ya incluye la fila 1 de Excepciones y de
  Cálculo.
- **Propuesta sin implementar:** la cadena real de la tarjeta (R018 → R027 → R029) quedaría más clara como una sola regla de
  siempre el mismo importe con una excepción en enero; se puede rehacer a mano si Pau quiere.

Hoja (`aplicarFase24()`, Migraciones.gs; mismas garantías que las anteriores): Excepciones F1 «Importe» (formato de euros y
validación > 0); Cálculo S1 «Importe_mes» y S2:S, P2:P = `$S2*$O2` y R2:R con `Excepciones!$E:$E,"<>"` en el `COUNTIFS`. Comprueba
antes (R con la fórmula de la 23 y P con `$F*$O` en todas las filas, o ya las nuevas; S1 y F1 vacías o las de la 24; S sin datos
ajenos) y después (R y S con números; si no hay importes en Excepciones, la suma de P y B5 iguales que antes; B7 = 0); si algo
falla, restaura P, R y S y quita S1, F1 y su validación. Guía: 2 filas.

Pruebas: `probarExcepciones()` ampliada (necesita la fase 24: si falta la columna, lo dice y para). En el iPhone: I1–I7 (la tarjeta con
otro importe solo en enero con la nota; febrero con el de siempre; volver a lo habitual; el Barbero con 1 vez y otro importe, una nota con las
dos cosas; «Desde <mes> en adelante» en una regla que cobra el 1: ese mes ya con el precio nuevo; Deshacer; oscuro).

## Fase 23 — Cambiar las veces de un recurrente solo en un mes (v2.18)
Caso de uso: el barbero es un mensual de 2 veces, pero un mes puede ser una; el parking son bonos, casi siempre
2 al mes y algunos meses 1. Antes había que bajar a 1 vez y acordarse de volver a subir. Decisiones (confirmadas por Pau, con
las recomendaciones; el texto del botón, «Volver a lo habitual», lo eligió Pau):
- **Una excepción por mes y regla en la pestaña «Excepciones»** (`ID (X001) · Creado · Mes · Regla · Veces`; sin fórmulas). El
  ID va en la A porque el Deshacer de la v1 busca las filas por ella; al recuperar una fila («fila») formatea las columnas 2,
  4 y 7 como Movimientos, así que ahí van Creado (fecha), Regla (texto) y nada.
- **La hoja calcula:** Cálculo!R = la excepción del mes de `Resumen!B1` para ese ID (`COUNTIFS`/`SUMIFS` sobre Excepciones) o,
  si no hay, la fórmula de la fase 17. O, P, el Resumen, `cuadra` y «Mes» salen solos.
- **Solo mensuales que no son presupuesto**, de 0 a 10 veces (0 = ese mes no se cobra; más de lo habitual también vale) y **solo
  en un mes en que la regla tiene cargo** (el servidor mira Cálculo!N de ese mes con `enMes_`, ~1,5 s al guardar). **Poner las
  veces habituales es volver a lo habitual:** se borra la fila. Con un cambio de precio en la misma petición → `rechazado`.
- **0 veces:** la regla sigue saliendo en «Mes» como «este mes no» (sin casilla ni importe, `sin_cargo`), para poder volver a lo
  habitual desde ese mes.
- **Pagos:** al bajar, se borran las marcas que sobran ese mes (todas con 0); de 1 a más, una marca «R011» pasa a «R011#1» (si
  no, como marca antigua de la fase 17, daría por pagadas todas). `estadoNormal_` y `limpiarPagosHuerfanos_` usan las veces del
  mes (`maxVecesEnMes_`), no las de la regla. Las marcas borradas no vuelven con el Deshacer (como en la 17).
- **Cambio de precio:** las excepciones de los meses desde el primer cargo de la regla nueva pasan a ella
  (`moverExcepcionesTrasCambioDePrecio_`, con su paso en el Deshacer compuesto; también tras `editar` en `Api.gs`).
- **IDs reutilizados:** tras `eliminar` y `deshacer`, `limpiarExcepcionesTrasBorrar_` borra las excepciones de reglas que ya no
  existen (como las marcas de Pagos, 11.3). Eliminar una regla y deshacerlo la devuelve sin excepciones (aceptado).
- **Arrastre:** el aviso de «Recalcular» si el mes tiene uno detrás (fase 22).
- **Interfaz:** en el editor de una regla mensual abierto desde «Mes», arriba, «Solo <mes>» con «Veces este mes» (0–10),
  «Guardar este mes» y, si ya tiene excepción, «Volver a lo habitual»; debajo, «Todos los meses» (el editor de siempre). En la
  línea, «1 vez este mes · normalmente 2» o «este mes no · normalmente 2». «Mis registros» no lo tiene (no tiene mes).
- Multiusuario: `aplicarFase23EnTodas()`; «Excepciones» entra en las pestañas que vacía la plantilla y en la estructura que se
  compara (`Usuarios.gs`).

Pruebas: `probarExcepciones()` (regla de prueba de 2 veces a 10 € desde el penúltimo mes; los casos de la línea de estado;
limpieza en `finally`). En el iPhone: X1–X7 (Barbero a 1 en noviembre con la nota; diciembre sigue en 2; volver a lo habitual;
el parking de Nora a 1; 0 veces; Deshacer; oscuro).

## Fase 22 — Editar cualquier gasto desde «Mes», también la fecha de un puntual (v2.17)
«Mis registros» enseña los últimos 20 puntuales (`listarRegistros` de la v1): los antiguos o programados a meses vista no se
podían corregir, y la fecha de un gasto no se podía cambiar en ningún sitio. «Mes» ya es un índice de todos los gastos.
Decisiones (confirmadas por Pau, con las recomendaciones):
- **Un lápiz en cada línea de «Mes»** que despliega debajo el mismo `editorRegistro` de «Mis registros»: el puntual (nombre,
  importe, categoría, **fecha** y Eliminar) y la regla (también desde cada «1.ª vez / 2.ª vez» y desde la barra de un
  presupuesto). Un cambio de precio propone «Desde» = el día 1 del mes visto. La regla sale de `registros.recurrentes` (solo
  las activas: una que ya terminó lo dice en una línea), que se piden al tocar el primer lápiz (no al abrir «Mes»).
- **El lápiz va fuera del `<label>`** de la casilla (`conLapiz`, `.linea-editable`): tocarlo no marca nada. 44 × 44 px con
  márgenes negativos, para no alargar las líneas.
- **Un editor a la vez** (`editorMes`). Mientras está abierto, `pintarMes` actualiza las cifras pero no las tarjetas
  (`repintarMesPendiente`), como «Cambiar previsto» en la 14; cambiar de mes o de pestaña, o Deshacer, lo cierra. Al guardar o
  eliminar: se cierra, se vacía la caché de la 8.4 y la lista de «Mis registros» (`registros = null`) y se pide el mes.
- **`editorRegistro` y `ejecutarRegistro` con un destino** (`destinoRegistros` o `destinoMes()`): dónde salen los mensajes
  (en «Mes», dentro del editor, sin borrar lo escrito) y qué se hace al terminar. El campo Fecha sale también en «Mis
  registros». `pedirRegistros()` separado de `cargarRegistros()`.
- **La fecha de un puntual** (`cambios.fecha` en `guardar_registro`): el mismo rango que al crear (`fechaValida` y `LIMITES`
  de la v1: ±730 días desde hoy en `CONFIG.ZONA`), y en un mes que esté en Meses (si no, no saldría en ningún «Mes»). La de un
  recurrente → `rechazado` (es un cambio de precio o una baja). La escribe `cambiarFecha_` dentro de `conBloqueo_`, con su paso
  `celda` en el Deshacer compuesto. `mes_anterior`/`mes_nuevo` por el periodo de la fase 13 (`mesDeFecha_`); la notificación
  dice «movido a Diciembre 2026». La marca de Pagos le sigue sola: los puntuales van por ID (fase 13).
- **Aviso de arrastre** (`avisoArrastreDe_` con `avisoArrastre_` de la 18.3) al guardar si cambia el importe, las veces o la
  fecha (un puntual: su mes y el nuevo; una regla: desde que empieza, o desde el cambio de precio, hasta hoy) y al eliminar:
  `eliminar` pasa por `eliminarConAviso_`, que lee la fila antes de llamar a `eliminarRegistro` (v1, sin tocar).
- «Mis registros» sigue con los últimos 20. Multiusuario: cada uno en su hoja, sin migración.

Pruebas: `probarGuardarRegistro()` ampliada (línea de estado). En el iPhone: E1–E8 (importe de un puntual antiguo; fecha a
otro mes; el lápiz no marca y la línea sí; «2.ª vez» del Barbero y cambio de precio desde el día 1; barra de Ocio; aviso de
Recalcular en un mes cerrado; Deshacer; oscuro y el móvil de Nora).

## Fase 21 — Ahorro conjunto entre dos personas (v2.16)
Pau y Nora tienen una cuenta de ahorro conjunta. Hasta ahora Pau la llevaba en su hoja (lo suyo «yo», lo de Nora «pareja»).
Con la fase 20 Nora tiene su app: cada uno apunta lo suyo desde su móvil, lo suyo resta de su mes, los dos ven el mismo
total, objetivo y lista, y solo se comparte el ahorro. Decisiones (confirmadas por Pau, con las recomendaciones):
- **Opción B: cada uno apunta en su propia pestaña «Ahorros» y el servidor junta las dos.** Descartada A (una hoja
  compartida con `IMPORTRANGE`): además de lenta y frágil, cada movimiento se escribiría en una tercera hoja y el Deshacer
  de la v1 (que actúa sobre `libro_()`, la hoja de quien pide, sin decir en qué hoja) no podría quitarlo. Con B, cada uno
  escribe en su hoja y el Deshacer no cambia. Sin cambios en la hoja: E8, B6 y E7 siguen igual («lo mío» = `Quién = yo`).
- **La hoja calcula, el servidor suma:** el total, el inicial, lo de cada uno, lo programado y con lo programado son la
  suma de Objetivos I1:I4, I11 e I12 de cada hoja. El progreso, lo que falta y la cuota del objetivo (I8:I10 e I13)
  dependen del total, así que con cuenta se calculan en el código (`objetivoConjunto_`) con las mismas fórmulas: es la única
  lógica duplicada (README, Decisiones).
- **Configuración:** propiedad `CUENTAS` = `{ "pau+nora": { miembros, titular, corte } }`; `altaCuentaConjunta()` lee
  `ALTA_CUENTA` = `titular|otra persona[|yyyy-MM-dd]` (sin fecha, el corte es hoy) y `bajaCuentaConjunta()` `BAJA_CUENTA`;
  `listarCuentas()`. Una cuenta es de dos personas; cada persona, en una sola. `quitarUsuario` quita también su cuenta.
- **El titular guarda el saldo inicial y el objetivo** (en su hoja). **El saldo inicial solo lo toca el titular** (su
  Deshacer va con su hoja); **el objetivo, los dos** (no tiene Deshacer: la notificación dice el antes y el después).
- **IDs con dueño:** los IDs se repiten entre hojas (S001 en las dos). Cada movimiento lleva `de`; `editar_ahorro` y
  `borrar_ahorro` rechazan lo que no es de la persona de la petición (`deOtraPersona_`). La app manda `de` y enseña lo
  ajeno de solo lectura.
- **Fecha de corte, para no contar nada dos veces** (`reglasCuenta_`): lo que el titular apuntó como «pareja» antes del
  corte es el historial de la otra persona y cuenta en el total (y en su columna del desglose); desde el corte no hay
  «pareja» nuevo en la hoja del titular; la otra persona no apunta nada anterior al corte. `crearCuentaConjunta` no crea
  la cuenta si el titular tiene «pareja» desde el corte (también programado, fase 19) o si la otra persona tiene
  movimientos anteriores al corte o un saldo inicial: los lista para que se decida.
- **Saldo nunca en negativo, con las dos hojas** (`movimientosParaSaldo_`: los de la otra con su nombre delante del ID),
  dentro de `conBloqueo_` (un bloqueo para todos desde la fase 20).
- **Privacidad:** de la hoja de la otra persona solo se leen Ahorros y los totales de Objetivos (I1:I13). Lo garantiza el
  código, no los permisos de Google (desde la fase 20 el servidor es editor de las dos hojas).
- **Pruebas de una sola hoja:** `probarAhorros()`, `probarEditarAhorro()` y `probarProgramados()` corren dentro de
  `sinCuenta_` (como si no hubiera cuenta), para seguir probando la lógica de las fases 16–19 aunque exista la real.

Código: `backend/Conjunta.gs` (nuevo): `cuentaDe_`, `ahorrosDe_`, `leerAhorrosConjunto_`, `objetivoConjunto_`,
`reglasCuenta_`, `deOtraPersona_`, `movimientosParaSaldo_`, `libroDe_`, `crearCuentaConjunta`, `quitarCuentaConjunta`,
`listarCuentas`, `altaCuentaConjunta`, `bajaCuentaConjunta`, `sinCuenta_` y `probarAhorroConjunto()`. `Ahorros.gs`: las cinco
acciones pasan por la cuenta si la hay (sin ella, igual que antes). `Usuarios.gs`: `personaActual_` y `quitarUsuario` con la
cuenta. App: desglose «Inicial · Tú · Nora» (o «Pau» en el móvil de Nora), chip de quién en cada movimiento, sin «Yo/Pareja»,
«+ Saldo inicial» solo para el titular, `editorAjeno` y clave de la tarjeta abierta con su dueño.

Pruebas: `probarAhorroConjunto()` (necesita la plantilla): dos hojas de prueba y dos usuarios («prueba21a» titular y
«prueba21b»), todo por `doPost` con sus tokens; los casos de la línea de estado. Limpieza en `finally`: `CUENTAS`, `USUARIOS`,
los Deshacer y las dos hojas a la papelera; la hoja de Pau, igual.

## Fase 20 — La app para dos personas: un servidor y una hoja para cada una (v2.15)
La pareja de Pau usa la app en su móvil, con su hoja, su presupuesto y su token. Todo lo de Pau, separado. El ahorro
conjunto será otra fase (`USUARIOS` guarda un objeto por persona: hay sitio para lo que haga falta). Decisiones
(confirmadas por Pau, con las recomendaciones):
- **Un servidor, una hoja por persona (B2).** Este Apps Script atiende a todos; el token decide la hoja. Descartado: una
  copia del proyecto por persona (cada fase, dos veces). Su hoja vive en su Drive y la comparte con Pau como editora
  (el servidor corre como Pau). Las claves de IA son las de Pau. La app del móvil no cambia: misma URL, su token.
- **Los tokens:** el de siempre (`TOKEN`) es el de Pau («pau», `CONFIG.ID_HOJA`): su móvil no cambia. Los demás, en la
  propiedad `USUARIOS` = `{ "<nombre>": { "token", "hoja" } }`. `identificar_` compara sin atajos (como la v1).
- **`tokenValido_` no se toca.** Si aceptara otros tokens, abrirían también la app web antigua (`doGet` + `Index.html`),
  que no fija la hoja y vería la de Pau. En su lugar, `doPost` identifica a la persona y pasa a las funciones de la v1 el
  `TOKEN` del servidor (`tokenInterno_`; nunca sale de Apps Script): su `exigirToken_` queda como segundo cierre.
- **La persona de cada petición:** `doPost` llama a `fijarPersona_` (rellena `HOJA_PETICION_` y `USUARIO_PETICION_`,
  globales de `Usuarios.gs`) antes de enrutar (`atender_`) y la deja como estaba en un `finally`. En la app web cada
  petición es una ejecución nueva, pero no se da por supuesto: en el editor una prueba llama a `doPost` varias veces en
  la misma ejecución, y así tampoco se mezclan (lo comprueba `probarUsuarios`: Pau → ella → Pau).
- **Cambios en la v1 (las únicas 4 líneas, todas en `Código.gs`):**
  - `libro_`: `return SpreadsheetApp.getActive() || SpreadsheetApp.openById(CONFIG.ID_HOJA);` →
    `return HOJA_PETICION_ ? SpreadsheetApp.openById(HOJA_PETICION_) : (SpreadsheetApp.getActive() || SpreadsheetApp.openById(CONFIG.ID_HOJA));`
    (todo, de la v1 y nuestro, abre la hoja por `libro_()`: con esta línea cada persona trabaja en la suya).
  - `deshacer`: `props.getProperty('ULTIMO')` → `props.getProperty(claveUltimo_())` y
    `props.deleteProperty('ULTIMO')` → `props.deleteProperty(claveUltimo_())`.
  - `apuntarDeshacer_`: `.setProperty('ULTIMO', …)` → `.setProperty(claveUltimo_(), …)`.
  Sin tocar en esa fase: `tokenValido_`, `exigirToken_`, `generarToken`, `mostrarToken`, `doGet` y `leerAjustes` (app web antigua,
  solo de Pau; `doGet` se retiró en la fase 26). **Orden:** primero `Usuarios.gs`, después estas líneas (si no, `libro_` no encuentra `HOJA_PETICION_`).
- **Por persona:** el Deshacer (`claveUltimo_`: `ULTIMO` para Pau, `ULTIMO:<nombre>` para los demás; lo usan la v1,
  `Guardar.gs` y nada más en marcha; las `probar…()` siguen con `ULTIMO` porque trabajan con la hoja de Pau) y la caché del
  vocabulario de Whisper (`claveVocabulario_`: la de siempre + `:<ID de la hoja>`). Del servidor, sin cambios:
  `ANTHROPIC_API_KEY`, `GROQ_API_KEY`, `CARPETA_EVALUACION`, `TOKEN`, `GUARDAR_DIRECTO`. El bloqueo (`conBloqueo_`,
  `LockService` del script) es uno para todos: solo ordena las peticiones (dos a la vez: una espera ~3 s).
- **La plantilla (`crearPlantilla()`):** `Spreadsheet.copy()` de la hoja de Pau («Control de gastos — plantilla»).
  Antes de vaciar nada comprueba que el ID de la copia no es el de ninguna hoja con datos. Vacía con `clearContent` (sin
  borrar filas: Cálculo apunta a Recurrentes por fila) Recurrentes, Movimientos, Ingresos, Ahorros, Pagos, Evaluación y
  Evaluación resumen, los objetivos (Objetivos A:E; H:I, intactas) y los previstos de Meses (C y D). Deja las 9
  categorías genéricas (Formación, Financiación, Alimentación, Ocio, Suscripciones, Transporte, Salud, Cuidado personal y
  Otros; las demás, fuera) y B1 en el mes actual. Comprueba: ningún dato, B7 = 0, las 9 categorías y la misma estructura
  que la original. Guarda su ID en la propiedad `PLANTILLA` y registra el enlace, las pestañas y las descripciones de
  las categorías (Haiku las lee: Pau revisa que no sean demasiado suyas).
- **Estructura de referencia = la hoja de Pau** (`diferenciasDeEstructura_`): la fila 1 de Recurrentes, Movimientos,
  Ingresos, Ahorros, Objetivos, Meses, Cálculo y Categorías, y Resumen D2:D8 y Objetivos H1:H13, solo donde la de Pau tiene
  texto. Sin lista que mantener: una fase que añada columnas queda cubierta sola (si añade etiquetas fuera de esas
  zonas, se amplía `USU_CELDAS_`).
- **Altas y bajas (el editor no pasa argumentos a las funciones):** `altaUsuario()` lee la propiedad `ALTA_USUARIO` =
  `nombre|ID de su hoja`, llama a `crearUsuario` (nombre de 2–20 minúsculas, único y distinto de «pau»; ni la hoja de
  Pau, ni la plantilla, ni una ya usada; el servidor tiene que poder abrirla **y escribir** en ella, y con la estructura
  de la de Pau), enseña el token una sola vez y borra la propiedad. `bajaUsuario()` lee `BAJA_USUARIO`: el token deja de
  valer al momento y se borra su `ULTIMO:<nombre>`; su hoja no se toca. `listarUsuarios()`: nombres y hojas, nunca
  tokens. `generarToken()` y `mostrarToken()` (v1) siguen siendo solo para el de Pau.
- **Interfaz:** sin cambios. Con un token que ya no vale, la app ya borraba el token y volvía a pedirlo.

Pruebas: `probarUsuarios()` (necesita la plantilla): copia la plantilla en una hoja de prueba y da de alta a «prueba20»;
7 altas rechazadas (nombre vacío, «pau», repetido, la hoja de Pau, la plantilla, una hoja ya usada, un ID que no existe);
`mes` con su token → su mes vacío, y con el de Pau antes y después → igual; `guardar` un gasto suyo (como el formulario)
→ en su hoja, con `ULTIMO:prueba20`, y la hoja de Pau (filas de cada pestaña, B1 y B5) y su `ULTIMO`, igual; `deshacer`
con el token de Pau (su `ULTIMO` se vacía antes y se devuelve después: no deshace nada suyo de verdad) → «No hay nada que
deshacer» y el gasto sigue; `deshacer` con el suyo → se va; un token desconocido y, tras `quitarUsuario`, el suyo →
`token`. Limpieza en `finally`: `USUARIOS`, los Deshacer y la hoja de prueba a la papelera (`DriveApp`: la primera vez,
Google pide autorizar el acceso a Drive; si no se puede, lo dice y hay que borrarla a mano).

## Fase 19 — Ahorro programado hasta un año vista, sin inflar el total (v2.14)
Programar aportaciones (y retiradas) hasta un año desde hoy. El problema que destapa: Objetivos I1:I4 sumaban todas las
filas de Ahorros sin mirar la fecha, así que una aportación para dentro de 11 meses contaría ya como ahorrada. Decisiones
(confirmadas por Pau, con las recomendaciones):
- **Límite:** fecha ≤ el mismo día del año siguiente (el 29/02, el 28) al apuntar y al editar (`AHO_ANOS_FUTURO_`,
  `unAnoDespues_`; mensaje «La fecha no puede ser de dentro de más de un año.»). Los ingresos siguen con 60 días.
- **Total = lo ya ocurrido** (fecha ≤ `TODAY()` de la hoja, zona de Madrid): total, desglose, progreso, falta y cuota.
  Al llegar su día, un movimiento pasa solo de programado a ahorrado, sin código.
- **Lo programado, aparte:** «Programado» (todo lo de fecha > hoy, con signo) y «Con lo programado» (total + programado), y
  el progreso del objetivo con lo programado.
- **El mes:** lo mío programado ya resta del restante del mes de su fecha (E8 filtra por E2:E3; sin nómina, el periodo es
  el mes natural). **Lo mío programado en un mes que no está en Meses → `rechazado`** («Ese mes aún no está en la pestaña
  Meses…»), porque no restaría de ningún mes (`fueraDeMeses_`; solo fecha > hoy y `quien = yo`).
- **El saldo no puede quedar en negativo en ninguna fecha** (mejor que «el total con lo programado», que dejaría retirar
  hoy 300 € con 100 € en la cuenta y 500 € programados para junio). `saldoMinimo_` recorre los movimientos por fecha (los de
  un mismo día juntos); `saldoNegativo_` rechaza al retirar, borrar o editar (importe y fecha) si el mínimo queda < 0 y
  empeora (un descuadre previo hecho a mano no bloquea lo demás). Mensaje: «… el saldo quedaría en −50,00 € el 02/11/2026».
  Ya no se compara con Objetivos!I1 (`totalAhorrado_` queda para las pruebas).
- **El saldo inicial nunca es futuro** (es lo que ya hay; con el filtro desaparecería del total).
- **Lista:** primero todos los programados (del más cercano al más lejano) y después los últimos 20 hechos; cada
  movimiento trae `programado`. Se editan y eliminan igual.

Hoja (`aplicarFase19()`, Migraciones.gs; mismas garantías que las anteriores): Objetivos I1:I4 = las de la fase 16 con
`Ahorros!$B:$B, "<="&TODAY()` en cada `SUMIFS` (compara las fórmulas sin espacios y con «;» → «,»; si no son las de la 16 ni
las nuevas, se para); H11 «Programado» = inicial + aportaciones − retiradas con `">"&TODAY()`, H12 «Con lo programado» =
`I1+I11`, H13 «Progreso con lo programado» = `IF(I6>0, MAX(0, I12)/I6, "")` (se para si H11:I13 no está vacía). Comprueba
después: números, I1 = suma de las filas con fecha ≤ hoy e I1 + I11 = I12 = suma de todas las filas; si no, restaura I1:I4 y
vacía H11:I13. Guía: descripciones de Objetivos H1:I10 y Ahorros Importe, y filas nuevas Ahorros Fecha y Objetivos
H11:I13. Al final dice hasta qué mes llega Meses (⚠️ si no llega a un año vista).

Código:
- `Ahorros.gs`: `OBJ_TOTALES_` = I1:I13; `leerAhorros_` con `programado`, `con_programado`, `progreso_con_programado` y el
  orden nuevo; `validarAhorro_` con el año; `saldoMinimo_`, `saldoNegativo_`, `unAnoDespues_`, `fueraDeMeses_` y, para las
  pruebas, `margenDesde_` (lo máximo que se puede retirar en una fecha) y `probarProgramados()`.
- App: bajo el total, «Programado +X € · Con lo programado Y €» (solo si hay algo programado); en el objetivo, un tramo más
  claro en la barra (`tramo-programado`) y «Con lo programado: X %»; chip «programado» (borde discontinuo); `max` = hoy + 1
  año en «+ Movimiento» y en el editor (iOS no siempre lo respeta: manda el servidor); la explicación del formulario dice
  qué pasa con una fecha futura.

Pruebas: `probarProgramados()` (diferencias; vale con datos reales): fecha a un año aceptada y un día más rechazada, al
apuntar y al editar; saldo inicial con fecha de mañana rechazado; aportación mía de 100 a 200 días → total igual,
programado +100 y el «Ahorro del mes» de ese mes +100 (o rechazada si ese mes no está en Meses); la lista empieza por los
programados en orden; retirada programada de más que lo que habría → rechazada; retirada de hoy que solo cabe contando lo
programado → rechazada; retirada a 250 días de todo lo que habrá entonces y borrar o atrasar la aportación de la que
depende → rechazado; aportación de hoy cuenta en el total y no en lo programado, su fecha a 90 días la pasa a programada y
Deshacer la devuelve; progreso con lo programado ≥ progreso. Limpieza en `finally`. `probarAhorros()`: el caso de la fecha
pasa a «más de un año»; «retirar casi todo» usa `margenDesde_`.

## Fase 18 — Notificación deslizable y editar todo con un solo botón (v2.13)
Tres arreglos de uso diario. Decisiones (confirmadas por Pau, con las recomendaciones):
- **18.1 Notificación deslizable.** Se quita arrastrándola hacia abajo (Pointer Events, `touch-action: none`): sale si
  baja más de 40 px o con un gesto rápido (> 0,5 px/ms); si no, vuelve y sigue su temporizador con lo que le quedaba
  (mín. 1,5 s). Mientras se arrastra, el temporizador se pausa. Un gesto que empieza en «Deshacer» no lo pulsa (a partir
  de 10 px cuenta como arrastre). Con `prefers-reduced-motion`, sin animación.
- **18.2 Un solo «Guardar cambios»** en el editor de un gasto (nombre, importe, categoría y, en los mensuales, veces). Sustituye a
  «Cambiar nombre» (8.1) y «Cambiar» (veces, 17): la razón de tenerlos separados era que el Deshacer solo revertía la
  última operación; ahora `guardar_registro` deja **un Deshacer compuesto**. Cómo (`backend/Guardar.gs`, sin tocar la v1):
  valida todo antes de escribir (nombre con `validarConcepto_`, importe con el límite de la v1, categoría con
  `buscarCategoria`, veces 1–10); ejecuta primero `editarRegistro` (v1, la única que aún puede rechazar algo, como las
  fechas de un cambio de precio), luego `renombrar_` y `veces_`; tras cada una lee los pasos que dejó en `ULTIMO` y al
  final escribe un único `ULTIMO` con todos, en orden inverso. Si algo falla a mitad, apunta lo hecho y llama al
  `deshacer` de la v1 → `rechazado` «No se ha guardado nada: …». Sin cambios → `rechazado` «No hay cambios que guardar».
  Con cambio de precio y nombre nuevo se renombran **las dos reglas** (la vieja y la nueva, que encuentra
  `reglaNuevaTrasCambio_` por su nota) y las veces van a la nueva (`copiarVecesTrasCambioDePrecio_`). Caché de «Mes»: se
  vacía entera.
- **18.3 Editar ingresos y movimientos de ahorro** en «Mis registros» y «Ahorro», con los campos que no rompen nada:
  - Ingresos (`editar_ingreso`): concepto, importe, fecha y mes. **El tipo no se cambia** (borrar y volver a apuntar).
    **El mes de una nómina tampoco**: cierra el mes anterior y crea su arrastre (fase 15). **Un arrastre no se edita**:
    se corrige con «Recalcular». Mismas validaciones que al apuntar (`validarIngreso_`). Si el cambio toca un mes cuyo
    siguiente tiene arrastre, la respuesta trae `aviso` («El arrastre de X puede haber cambiado: usa «Recalcular»…»): no
    se recalcula solo (es una foto, fase 15).
  - Ahorros (`editar_ahorro`): concepto, importe, fecha y quién. El tipo no se cambia; en el saldo inicial, solo
    concepto e importe. El total con el cambio no puede quedar en negativo. Devuelve los `meses` cuyo ahorro cambia y
    los totales.
  - Deshacer: un `apuntarDeshacer_` con un paso `celda` por campo cambiado (la fecha como `{serie}` con `aJSON_`).
  - Caché de «Mes»: se vacía entera (decidido: más simple que calcular qué meses toca).
- App: `campoFijo` enseña lo que no se cambia y por qué; una nota bajo la fecha de una nómina avisa de que mueve el
  inicio del mes (fase 13) y otra bajo «Quién» de que solo lo tuyo cuenta en tu mes.

Pruebas: `probarGuardarRegistro()` (regla «Prueba 18» de 10 € sin fin y gasto «Prueba 18 gasto» de 5 €): 5 validaciones;
solo el nombre y Deshacer; nombre + importe + categoría y Deshacer; nombre + veces y Deshacer; cambio de precio con nombre
y 2 veces → la regla nueva con el nombre, 11 € y 2 veces, y el Deshacer la quita. `probarEditarIngreso()`: concepto +
importe y Deshacer; importe 0, sin cambios; nómina (mes y tipo rechazados, la fecha mueve `periodo_inicio`); arrastre
rechazado; aviso al mover un extra. `probarEditarAhorro()`: de yo a pareja (el ahorro del mes baja y el total no) y
Deshacer; tipo, sin cambios y total negativo rechazados; saldo inicial (fecha rechazada, importe sin tocar el mes).
Limpieza en `finally` en las tres.

## Fase 17 — Recurrentes de varias veces al mes, con una casilla por vez (v2.12)
Caso real: el barbero, dos veces al mes. Antes solo cabía un mensual con el total (una casilla) o un mensual más un puntual
(un apaño que descuadra). Decisiones (confirmadas por Pau, con las recomendaciones):
- **«Veces al mes» solo en los mensuales que no son presupuesto** (1–10; vacío = 1). El importe es el de cada vez (12 € y 2
  veces → 24 €/mes, como los semanales). Sin días concretos: las veces se numeran («1.ª vez», «2.ª vez») y la fecha es la del
  cargo del mes.
- **Una casilla por vez**, en los mensuales de varias veces y en los semanales (una por semana; antes, una sola casilla).
  Cada línea lleva el importe de una vez y el pendiente cuenta las que faltan.
- **Clave de Pagos:** «R011#2» solo cuando la regla tiene más de una vez en ese mes; las de una sola vez siguen siendo «R011»
  (nada que migrar). Una línea única también vale con «R011#1» (la marca que queda al bajar de varias veces a una). Una
  fila antigua «R011» sin número en una regla de varias veces = todo pagado; al tocar una de sus líneas, `pagar` la separa en
  una fila por vez (`separarMarcaAntigua_`, que lee las veces de ese mes en Cálculo con `enMes_`: solo en ese caso). La
  limpieza borra las marcas de reglas que no existen y las de número mayor que el máximo (mensual: sus veces; semanal: 5;
  anual o presupuesto: 1).
- **Nada de fórmulas en Recurrentes:** «Veces_mes» es un valor en N (la v1 escribe 13 columnas, A–M, y deja N vacía = 1).
- **Lo que la v1 no conoce:** el cambio de precio (`cambioDePrecio_`) copia 13 columnas → `doPost`, tras un `editar` con
  `modo: 'cambioPrecio'` en Recurrentes, copia las veces a la regla nueva (`copiarVecesTrasCambioDePrecio_`, la encuentra por la
  nota «Cambio de precio: sustituye a R011 …»). Eliminar y Deshacer devuelve la regla con 1 vez (aceptado y documentado). Por
  voz no cambia nada (el JSON de Haiku es de la v1): un dictado crea el recurrente con 1 vez (limitación en el README).
- **`registros`:** `Api.gs` pasa la respuesta de `listarRegistros` (v1, 13 columnas) por `conVeces_`, que añade `veces`. Sin
  acción nueva.
- **Poner las mismas veces que ya tiene → `rechazado`** («Ya se cobra 2 veces al mes»), para no gastar el Deshacer.
- **«+ Nuevo gasto» con varias veces:** tras `guardar`, `veces` con `conservar_deshacer: true` (sin su propio Deshacer), para
  que el Deshacer de la notificación siga siendo el del gasto (borra la regla, veces incluidas). Si falla, el gasto queda
  guardado y el aviso dice que se cambie en «Mis registros».

Hoja (`aplicarFase17()`, Migraciones.gs; mismas garantías que las anteriores): Recurrentes!N1 `Veces_mes` con validación
`AND(INT(N2)=N2, N2>=1, N2<=10)` (vacío vale); Cálculo!R «Veces» = `IF(OR($A2="", $E2<>"mensual", $D2="presupuesto"), 1,
IF(INDEX(Recurrentes!$N:$N, ROW())="", 1, INDEX(Recurrentes!$N:$N, ROW())))` (anuales, semanales y presupuestos, siempre 1);
en Cálculo!O, solo el trozo `IF($N2<>"", 1, 0)` pasa a `IF($N2<>"", $R2, 0)` (expresión regular que tolera «,», «;» y
espacios; el resto de la fórmula, tal cual). La v1 amplía Cálculo copiando la última fila hasta `getLastColumn()`, así que
copia también R. Comprueba antes (N1 y R1 vacías, el patrón en todas las filas con fórmula de O) y después (R y O con
números; la suma de Cálculo!P, B5 iguales que antes y B7 = 0, porque nadie tiene aún más de 1 vez); si algo falla, restaura
O, vacía R y quita N1 y su validación. Guía: 2 filas.

Código:
- `backend/Veces.gs`: `veces_`, `conVeces_`, `copiarVecesTrasCambioDePrecio_`, `partirId_`, `vecesDe_`, `maxVecesRegla_` y
  `probarVeces()`. `Api.gs`: la acción, `registros` con `conVeces_` y la copia tras el cambio de precio.
- `Mes.gs`: `lineasRegla_` convierte cada fila de Cálculo en sus líneas (`id` «R011#n», `base`, `vez`, `veces`, `frecuencia`,
  importe de una vez = Cálculo F); la suma de las líneas es `Importe_en_mes`, así que `cuadra` no cambia.
- `Pagos.gs`: `estadoNormal_` valida el número de vez; `pagar_` separa una marca antigua y busca la línea única también como
  «#1» (`filasPago_` con `alias`); `limpiarPagosHuerfanos_` con el máximo de cada regla.
- App: en «Mes», «Barbero · 1 nov · 1.ª vez · 12 €» y «Pádel · 1.ª semana · 7 €» (`textoVez`), cada una con su casilla; en
  «Mis registros», campo «Veces al mes» con «Cambiar» (notificación con Deshacer; la caché de meses se vacía) en los
  mensuales que no son presupuesto, y chip «Mensual · 2 veces»; en «+ Nuevo gasto», «Veces al mes» con Mensual.

Pruebas: `probarVeces()` (reglas de prueba en el último mes: mensual de 10 €, semanal de 7 € y anual de 5 €): validaciones
(0, 11, texto, 2,5, semanal, anual, ID inexistente, las mismas veces y un presupuesto real); 2 veces → Cálculo O = 2 y P = 20 y
«Mes» con «#1» y «#2» de 10 €; marcar las dos → el pendiente baja 10 y 10; bajar a 1 → la marca «#2» se borra y la línea única
hereda la «#1»; Deshacer → vuelve a 2; semanal → una línea por semana; una marca antigua sin «#» → todas pagadas, y desmarcar
la 2.ª la separa; cambio de precio (v1) → la regla nueva sigue con 2 veces. Limpieza en `finally` (Recurrentes, Cálculo,
Pagos y `ULTIMO`).

## Fase 16 — Ahorro: cuenta conjunta, saldo inicial y objetivo (v2.11)
Saber siempre cuánto hay ahorrado de verdad y cuánto falta para un objetivo. La cuenta es conjunta con la pareja.
Decisiones (confirmadas por Pau, con las recomendaciones):
- **Pestañas propias, no una categoría de gastos:** «Ahorros» (`ID (S001) · Fecha · Tipo · Quién · Concepto · Importe ·
  Notas · Registrado`; Tipo ∈ inicial | aportación | retirada; Quién ∈ yo | pareja, vacío en «inicial»; importe siempre
  positivo) y «Objetivos» (`Nombre · Importe · Fecha_objetivo · Activo · Creado` en A:E). No ocupa huecos del Resumen.
- **Regla del mes:** solo cuenta lo mío (`Quién = yo`) que no sea «inicial», por su fecha y el periodo de la fase 13: la
  aportación resta del mes y la retirada suma. Lo de la pareja y el inicial solo cuentan en el total.
- **Un solo saldo inicial** (para corregirlo, se borra y se vuelve a apuntar). **El total nunca queda en negativo:** ni al
  retirar ni al borrar un movimiento que sumaba (`rechazado`, «Borra antes alguna retirada»).
- **Objetivo:** uno activo. Cambiarlo añade una fila y el anterior queda con Activo = «No» (historial; el modelo ya admite
  varios). Sin Deshacer: la notificación dice el antes y el después. Nombre 1–40, importe > 0 y ≤ 1.000.000, fecha opcional
  y no pasada. El progreso no se corta en 100 %; lo que falta nunca baja de 0; la cuota al mes = lo que falta / meses desde
  el actual hasta el de la fecha (mín. 1; con la fecha pasada, sin cuota).
- **Concepto por defecto:** «Aportación noviembre», «Retirada noviembre» (el mes de la fecha) o «Saldo inicial», con
  « (pareja)» si es suyo.
- **Nada de fórmulas en «Ahorros»** (la v1 escribe tras `getLastRow()`): los totales van en Objetivos H1:I10. Como ocupan
  las filas 1–10, un objetivo nuevo se escribe en la primera celda vacía de la columna A (`filasObjetivos_`).

Hoja (`aplicarFase16()`, Migraciones.gs; mismas garantías que la 14 y la 15): crea «Ahorros» (cabecera, formatos de B, F y H
en toda la columna, validaciones de Tipo, Quién e Importe > 0; sin fórmulas) y «Objetivos» (validaciones de Importe > 0 y
Activo Sí/No; H1:I10: total = inicial + aportaciones − retiradas, inicial, mío neto, pareja neto, nombre, importe y fecha
del activo con `INDEX`/`MATCH("Sí", D:D, 0)`, progreso = `MAX(0, I1)/I6`, falta = `MAX(0, I6-I1)` y al mes =
`I9/MAX(1, meses hasta la fecha)` con `TODAY()`). Resumen D8:E8 «Ahorro del mes» = `SUMIFS` de aportaciones mías −
retiradas mías con fecha entre E2 y E3; **B6 = `B4-B5-E8`** y **E7 = `E5-B130-D130-E8`** (lo apartado no se arrastra). Nada
más lee B6 (comprobado en todas las pestañas): solo `Mes.gs` como `restante`. Guía: 8 filas. Comprueba antes (pestañas
nuevas o con su cabecera, D8:E8 vacías, B6 y E7 las de la fase 15) y después (totales con número; B6 = B4 − B5 − E8 y E7 =
E5 − B130 − D130 − E8); si algo falla, restaura B6/E7, vacía D8:E8 y borra las pestañas que haya creado.

Código:
- `backend/Ahorros.gs`: `ahorros_`, `apuntarAhorro_` (la retirada se compara con Objetivos!I1 tras `flush`, la fuente de
  verdad; la respuesta trae el `mes` afectado, por periodo, y los totales recalculados), `borrarAhorro_` (Deshacer con un
  paso `fila`), `objetivo_` y `probarAhorros()`. `Api.gs`: cuatro líneas.
- `Mes.gs`: lee E8 → `cabecera.ahorro_mes`. `probarMes()`: invariante nuevo `restante = ingreso − total_previsto − ahorro_mes`.
- App: pestaña «Ahorro» (Crear · Mes · Ahorro · Mis registros; icono de hucha): total grande y desglose Inicial · Tú ·
  Pareja; tarjeta del objetivo (barra, «50 % · faltan 1.000 €», «250 €/mes hasta el 31/12/2027»; sin objetivo, «Ponte
  un objetivo») con su formulario en la propia tarjeta; «+ Movimiento» (Aportación/Retirada, Yo/Pareja y una línea que dice
  qué le pasa a tu mes); «+ Saldo inicial» solo mientras no haya uno; lista con Eliminar (dos toques + Deshacer;
  `tarjetaLista` acepta su propia función de repintado). En «Mes», «Apartado a ahorro −200 €» (o «Sacado del ahorro +30 €»)
  entre las cifras y el Restante. Tras apuntar o borrar, el mes afectado sale de la caché de la 8.4.

Pruebas: `probarAhorros()` (mes de hoy; diferencias, así que vale con datos reales): validaciones 13/13; saldo inicial de
500 (si no hay uno real) sin tocar el mes y un segundo rechazado; aportación mía de 100 → ahorro del mes +100 y restante −100;
de la pareja 50 → total +50 y el mes igual; retirada mía de 30 → restante +30; retirar más que el total → rechazado; objetivo
de 1.000 con fecha a 90 días (progreso, falta y cuota) y cambiarlo por otro de 2.000 (antes y después, un solo activo);
Deshacer la retirada; borrar la aportación y Deshacer; retirar casi todo y borrar la aportación → rechazado. Limpieza en
`finally` (Ahorros, Objetivos y `ULTIMO`).

## Fase 15 — Arrastre del restante al mes siguiente (v2.10)
Si me queda dinero de un mes, sigo teniéndolo: al cerrar el mes (al apuntar la nómina del siguiente), lo que quedó se suma
solo al mes nuevo; si me pasé, se resta. **No es una fórmula**: la hoja calcula un solo mes a la vez (`Resumen!B1`) y no
puede encadenar el restante de octubre dentro de noviembre. Se guarda como un dato (una fila en Ingresos) en el momento
de cerrar el mes: una foto, que se recalcula con un botón. Decisiones (confirmadas por Pau, con las recomendaciones):
- **Cuándo:** al apuntar con éxito una nómina en el mes N+1 (acción `ingreso`), se calcula el arrastre del mes N. Primero
  se escribe la nómina: el periodo de N (fase 13) acaba la víspera de esa nómina.
- **Qué:** el «Restante real» de N = lo cobrado (todas sus filas de Ingresos, también su propio arrastre) − cargos fijos
  (B130) − gastos puntuales del periodo (D130). Los presupuestos no reservan nada. Puede ser negativo.
- **Solo lo cobrado de verdad:** sin nómina en N, no hay arrastre (octubre de 2026: Pau apunta lo que le quedaba como
  «extra»). `Recalcular` sin fila la crea solo si N y N+1 tienen nómina (N+1 cierra N).
- **Dónde:** fila de Ingresos con tipo «arrastre»: `Mes` = N+1, `Fecha` = la de la nómina, concepto «Restante de
  noviembre» (el mes natural de N), importe con signo. 0,00 → no se apunta (y `Recalcular` que da 0 borra la fila). Solo
  la crea el servidor: `ingreso` con tipo «arrastre» → `entrada` (`ING_TIPOS_` no lo incluye). Una por mes: si ya
  existe al apuntar la nómina (solo tras tocar la hoja a mano), no se toca y el motivo dice «usa Recalcular».
- **Deshacer:** el de la nómina quita también su arrastre (un `apuntarDeshacer_` con dos pasos `borrar`; el `deshacer` de
  la v1 recorre todos los pasos). Borrar una nómina en «Mis registros» borra también el arrastre de su mes (N vuelve a
  estar abierto) y su Deshacer recupera las dos filas (dos pasos `fila`). Borrar el arrastre solo se puede, como
  cualquier ingreso.
- **Recalcular** (acción `arrastre { etiqueta }`): sustituye el importe; sin Deshacer (como `pagar`), la notificación dice
  el antes y el después y la respuesta trae el mes recalculado. Es una foto también hacia delante: recalcular noviembre no
  cambia un arrastre de diciembre que ya exista.
- **Reparto (fase 14):** fila 5 «Arrastre» (solo cobrado). Cuenta en el ingreso y en el cobrado, no en el origen.
- **Coste:** apuntar una nómina tarda ~1,5 s más (otro mes en B1 y recalcular).
- **Propuesta sin implementar:** enseñar el «Restante real» en la cabecera de «Mes».
- Desde la fase 16, el «Restante real» también resta el ahorro del mes (E8): lo apartado no se arrastra.

Hoja (`aplicarFase15()`, Migraciones.gs; mismas garantías que la 14): Resumen H5:K5 «Arrastre» con I5 = 0, J5 = `SUMIFS`
de Ingresos con tipo «arrastre» y **K5 = `J5`** (con `IF(J>0, J, I)` un arrastre negativo contaría 0); B4 = `SUM(K2:K5)`,
E4 = `SUM(I2:I5)`, E5 = `SUM(J2:J5)`; E6 cambia `E5=0` por `SUM(J2:J4)=0` (el arrastre no cambia el origen); D7:E7
«Restante real» = `E5-B130-D130`. Ingresos: el Tipo admite «arrastre» (se copia la regla y se añade) y el Importe pasa de
«mayor que 0» a la fórmula `OR(F2>0, E2="arrastre")` (sigue protegiendo lo escrito a mano). Guía: filas «Tipo
«arrastre»» y «E7 Restante real», y las descripciones de Tipo, Importe y Reparto (H1:K5). Comprueba antes (H5:K5 y D7:E7
vacías, cabecera de la fase 14, lista de tipos en E2) y después (K2:K5 y E7 con número, B4 = suma de K, E7 = E5 − B130 −
D130, E6 válido); si algo falla, deshace el Resumen antes de tocar Ingresos y la Guía.

Código:
- `Mes.gs`: el patrón A+ sale a `enMes_(libro, etiqueta, leer)` (B1, `flush`, leer, restaurar en `finally`; sin bloqueo
  propio para poder usarlo dentro del de `apuntarIngreso_`). `MES_REPARTO_` = `H2:K5` y `desglose` trae `arrastre`.
- `Ingresos.gs`: `apuntarArrastre_`, `calcularArrastre_` (motivos: sin mes anterior, N sin nómina, N sin cerrar, falta
  la migración), `filaArrastre_`, `arrastre_` y `probarArrastre()`. `probarIngresos()` quita el arrastre si llegara a
  crearse (sus cuentas son fijas).
- App: notificación «✓ «Nómina noviembre» apuntado en … · +50,00 € del restante de noviembre» (o «· sin arrastre:
  motivo»); en el reparto, línea «Arrastre · Restante de noviembre · +50,00 €» (acento si es negativo) con «Recalcular»
  (cuenta como un cambio del mes en `pagosMes`, como un previsto; el rechazo sale en la línea); en «Mis registros», el
  chip de tipo ya dice «arrastre».

Pruebas: `probarArrastre()` en los dos últimos meses (sin ingresos; si no, no prueba): (a) nómina en N, gasto de 40 € en
N y nómina en N+1 → arrastre = cobrado − fijos − puntuales = E7, y «Mes» de N+1 lo enseña en el reparto; (e) otro gasto
de 10 € y Recalcular dos veces → baja 10, una fila; (b) gasto de 5.000 → negativo; (d) `apuntarIngreso_` y Deshacer →
sin las dos filas; borrar la nómina → también su arrastre, y Deshacer las recupera; (c) N sin nómina → Recalcular
rechazado y una nómina nueva en N+1 sin arrastre; (f) tipo «arrastre» en `ingreso` → `entrada`. Las nóminas de (a)/(b)/(e)
se escriben con el día 1 de su mes (`apuntarIngreso_` no acepta fechas a más de 60 días) para que el periodo de N sea el
mes natural. Limpieza en `finally`.

## Fase 14 — Comisiones previstas y reparto del ingreso por tipo (v2.9)
Hasta ahora había un solo previsto por mes (Meses C, la nómina) y `B4 = IF(E5>0, E5, E4)`: en cuanto se cobraba algo, todo
lo previsto desaparecía (con la nómina cobrada y las comisiones aún no, se perdían las comisiones previstas; y apuntar solo
las comisiones dejaba fuera la nómina prevista, el aviso de la fase 9). Decisiones (confirmadas por Pau):
- **Regla por tipo:** nómina cuenta = cobrada si hay, si no prevista; comisiones igual; extras = solo cobrados. **Origen:**
  «previsto» (nada cobrado), «cobrado» (todo lo previsto ya cobrado) o «parcial».
- **Comisiones previstas en Meses D** (vacía = 0), **puestas desde la app** con la acción `previsto`, sin Deshacer de la v1
  (como `pagar`): para corregir se vuelve a cambiar; la notificación dice el antes y el después. La nómina prevista sigue en
  Meses C, a mano. La app no calcula: el reparto es de la hoja.
- **Hoja (`aplicarFase14()`, Migraciones.gs):** Meses D1 `Comisiones_previstas`; Resumen H1:K4 `Ingreso · Previsto ·
  Cobrado · Cuenta` con filas Nómina (I = Meses C), Comisiones (I = `N(Meses D)`) y Extras (I = 0); J = `SUMIFS` de Ingresos
  por `Mes = B1` y tipo; K = `IF(J>0, J, I)`. B4 = `SUM(K2:K4)`, E4 = `SUM(I2:I4)`, E5 = `SUM(J2:J4)`, E6 =
  `IF(E5=0, "previsto", IF(AND(OR(I2=0, J2>0), OR(I3=0, J3>0)), "cobrado", "parcial"))`. Guía: 2 filas y la descripción de B4.
  Comprueba antes (Meses D vacía, H1:K4 vacía, las 4 fórmulas de la cabecera son las de antes) y después (números en
  I2:K4, B4 = suma de K, E6 válido); si algo falla, restaura las 4 fórmulas y deja la hoja como estaba. Separador
  deducido de la hoja (`separadorDeHoja_`), por lo aprendido en la 13.
- **Acción `previsto`** (`backend/Previstos.gs`, archivo nuevo): `{ etiqueta, tipo: "comisiones", importe }`. Mes que no
  está o tipo distinto (la lista `PREV_COLUMNAS_` queda lista para «nómina») → `entrada`. Importe ≥ 0 y ≤ 100.000, número o
  texto numérico («250,5»), si no → `rechazado`. 0 vacía la celda. **Devuelve también el mes ya recalculado** (`mes_` fuera
  del bloqueo): un viaje en vez de dos (~2 s menos, lo medido en la fase B).
- `Mes.gs`: `leerMesEnHoja_` lee Resumen H2:K4 y la cabecera trae `desglose: [{ tipo, previsto, cobrado, cuenta }]` (nómina,
  comisiones, extra). `comprobarCasoMes_`: suma de `cuenta` = `ingreso` (además de suma de `ingresos` = `cobrado`).
- `Ingresos.gs`: `meses` trae `previsto_comisiones`. En «+ Nuevo ingreso», con Comisiones el importe propone las comisiones
  previstas del mes (como la nómina). **Fuera el aviso «comisiones en un mes sin nómina»**: con la regla por tipo ya no pasa
  nada; queda el de nómina repetida.
- **Interfaz:** la cifra de Ingreso es un botón (▾) que abre el «Reparto del ingreso» (cerrado por defecto; sustituye a la
  lista de la fase 12): una línea por tipo («Nómina · prevista 1.000 € · cobrada 1.000 € ✓»; Comisiones siempre; Extras
  solo si hay cobrados) y debajo las líneas de cada ingreso. En Comisiones, «Cambiar previsto» abre un campo (16 px,
  teclado decimal) con Guardar y Cancelar; el rechazo sale junto al campo sin borrar lo escrito. Mientras se escribe no se
  repinta el reparto (una actualización de la caché borraría el campo). Guardar cuenta como un cambio del mes en
  `pagosMes` (como marcar un pago, 8.4): una respuesta de «mes» pedida antes se descarta y no pisa el previsto nuevo.
- **14.2 — Nómina prevista desde la app** (pedido por Pau antes de cerrar la fase; decisiones con las recomendaciones):
  `PREV_COLUMNAS_` admite `nómina` (Meses C) y la línea de la Nómina también lleva «Cambiar previsto». Solo en la nómina,
  casilla **«También los meses siguientes»** (desmarcada; una subida de sueldo dura): `siguientes: true` escribe desde ese
  mes hasta la última fila de Meses y devuelve `meses_cambiados`; en comisiones → `entrada`, y un valor no booleano →
  `entrada` (como `pagado` en `pagar`). 0 vacía la celda, como en las comisiones. Un formulario a la vez (los otros
  «Cambiar previsto» se desactivan). Notificación «Nómina prevista de diciembre: 1.000 € → 1.050 € (y los N meses
  siguientes)»; los meses siguientes se borran de la caché de la 8.4 para que traigan el previsto nuevo.
- Pruebas: `probarPrevistos()` (validaciones 8/8, poner 250 de comisiones y leerlo en el reparto, poner 0 y celda vacía,
  nómina en el penúltimo mes «y los siguientes» → cambian los dos últimos, nómina solo del último sin tocar el
  anterior; las celdas quedan como estaban) y `probarIngresos()` con los casos (a)–(d) con 300 € de comisiones previstas en el último mes (nada cobrado →
  previsto; solo nómina → parcial; las dos → cobrado; extra de 50 → se suma). Meses D queda como estaba.

## Fase 13 — Los gastos puntuales van al mes de la nómina (v2.8)
Fallo visto en uso real (26 oct): con la nómina de octubre apuntada («Mes» ya abría en noviembre), un gasto del 26/10
caía en octubre. Había dos ideas de «mes»: el mes por defecto va por la nómina (`mesPorDefecto_`) y los gastos
puntuales iban por el mes natural (Resumen, `construirMes_`, `estadoNormal_` y «+ Nuevo gasto»).
Decisiones (confirmadas por Pau):
- **Periodo de un mes** = del día en que se cobra su nómina a la víspera de la nómina siguiente; sin nómina, el mes
  natural. **Nunca empieza después del día 1** (si la nómina llega el 2, los cargos del 1 no caen en el mes anterior).
- **Solo los gastos puntuales.** Los recurrentes siguen por mes natural: `Cálculo!N` usa `YEAR/MONTH(B2)` y
  `DAY(B3)`, así que B2 y B3 no se tocan.
- **Una sola fuente de verdad:** Meses E `Inicio_periodo` y F `Fin_periodo` (D queda libre para la fase 14):
  E2 `=IF(COUNTIFS(Ingresos!$C:$C; B2; Ingresos!$E:$E; "nómina")>0; MIN(A2; MINIFS(Ingresos!$B:$B; Ingresos!$C:$C; B2;
  Ingresos!$E:$E; "nómina")); A2)` (la primera versión, con `LET(c; …)`, daba `#ERROR!`: Sheets no acepta «c» como
  nombre en LET porque se confunde con una columna) y
  F2 `=IF(A3=""; EOMONTH(A2; 0); E3-1)`. Resumen: D2/E2 «Periodo desde» y D3/E3 «Periodo hasta» con `INDEX`/`MATCH`
  sobre Meses E y F; las 37 + 37 apariciones del filtro de Movimientos (B7, la D de los 12 bloques «cat» y las 12
  filas de detalle, dos veces cada una) pasan de `$B$2`/`$B$3` a `$E$2`/`$E$3`.
- **Nada de fórmulas en Movimientos:** `escribirFila_` y `siguienteId_` (v1) usan `getLastRow()`.
- **Las marcas de Pagos de un puntual van con su ID:** `filasPago_` y `pagosDelMes_` buscan los «M…» solo por ID
  (`esPuntual_`); al marcar uno cuya fila tiene otra etiqueta, la fila pasa al mes actual. Los «R…» siguen con
  mes + ID.
- Código: `mesesDeLaHoja_` y `ingresos_` devuelven `periodo_inicio`/`periodo_fin`; `leerMesEnHoja_` lee Resumen E2:E3
  y `construirMes_` filtra los movimientos con ellos; `estadoNormal_` recibe el mes y comprueba el periodo; en la app,
  el gasto pendiente de «+ Nuevo gasto» busca el mes cuyo periodo contiene la fecha.
- `probarPeriodos()` (Mes.gs, editor): en todos los meses, E ≤ A, E ≤ F (periodo no vacío ni al revés) y
  E = F del anterior + 1; en el último mes con nómina, un gasto de prueba el primer día del periodo cae en ese mes
  y otro de la víspera en el anterior, con `cuadra` ✅ en los dos. Limpieza en `finally`.
- **Cambios de la hoja por código:** `aplicarFase13()` (`backend/Migraciones.gs`, una vez desde el editor) hace todo lo
  anterior en vez de Pau a mano. Antes de escribir comprueba que Meses E1:F1 y Resumen D2:E3 están vacías y que el
  filtro aparece 37 + 37 veces; si no, no toca nada. Si ya estaba aplicada, no repite nada. Reescribe solo las 25
  celdas con el filtro (`getFormulas`/`setFormula`; las fórmulas nuevas, en inglés y con comas). Probada contra las fórmulas
  reales de la hoja (export del 26 oct): 29 celdas del Resumen cambiadas, 0 filtros con B2/B3, segunda vez sin cambios.
  1.ª ejecución real (30 oct): «No encuentro el filtro» → el export a Excel normaliza las fórmulas (comas, sin espacios),
  pero Apps Script puede leerlas con espacios o punto y coma. Ahora el filtro se busca con una expresión regular que
  tolera ambas cosas y solo cambia `$B$2`/`$B$3` dentro de él (el resto de la fórmula, tal cual); si no lo encuentra,
  el registro enseña una fórmula de la columna D. Además, si las fórmulas de Meses no dan fecha, se quitan y se para.
  2.ª ejecución (30 oct): filtro encontrado, pero Meses E2 daba `#ERROR!` por el `LET(c, …)` → la función lo quitó sola
  y no siguió. E2 pasa a `IF(COUNTIFS(…)>0, MIN(A2, MINIFS(…)), A2)`. 3.ª ejecución: `#ERROR!` igual → la causa era el
  separador: la hoja está en configuración regional de España («;», la coma es el decimal) y en ella `setFormula` no
  acepta comas (la suposición «setFormula siempre en inglés con comas» era falsa aquí). Ahora el separador se deduce de
  las propias fórmulas del Resumen y las fórmulas nuevas se escriben con él. **4.ª ejecución (30 oct): aplicada** — Meses
  E:F en las filas 2–28 (separador «;»), D2:E3, filtro 37 + 37 en 25 celdas, Guía, B7 = 0; octubre 01/10→25/10,
  noviembre 26/10→30/11, diciembre 01/12→31/12.
- Datos reales: M001–M003, M005 y M006 están con fecha 1/11 (puestos así a mano). La P1 del iPhone se adapta: cambiar
  la fecha de M006 a 26/10 y comprobar que sigue en noviembre.

## Fase 12 — Ingresos del mes en la cabecera de «Mes» (v2.7)
Antes, pendiente A. Objetivo: ver de un vistazo qué forma el «cobrado» (p. ej. «Nómina octubre · 28 oct · 1.000 €» y
«Comisiones octubre · 28 oct · 100 €»). Decisiones (confirmadas por Pau): **siempre visibles** (1–3 líneas, solo en
meses con ingresos) y **sin enlace** a «Mis registros» (se borran desde allí).
- **Backend** (`Mes.gs`, sin cambios en la v1): `mes_` añade `ingresos: [{ id, fecha, concepto, tipo, importe }]`, los
  de Ingresos con `Mes` = etiqueta, por fecha (`ingresosDelMes_` con `leerIngresos_` de `Ingresos.gs`). Como los
  pagos, se lee fuera del patrón de B1.
- **Pruebas:** el invariante «suma de `ingresos` = `cobrado`» está en `comprobarCasoMes_` (❌ si falla), pero con
  Ingresos vacío solo comprueba 0 = 0. La prueba con datos está en `probarIngresos()`: tras la nómina de prueba apunta
  unas comisiones (250 €) y exige que «Mes» devuelva las dos y que sumen el cobrado (1.484,56); la limpieza borra ambas.
- **Interfaz:** `#mes-ingresos` dentro de `#mes-cifras`, entre las tres cifras y el Restante: «Ingresos cobrados» y
  una línea por ingreso con `lineaMes` (concepto, o el tipo si está vacío · fecha corta · importe). Oculta si no hay.
  Llega con la respuesta de `mes`, así que la caché de la 8.4 la cubre. Sin `ingresos` (backend sin publicar) no se
  pinta nada. `?v=` 7.10.0.

## Fase 11 — Gastos puntuales pagados o pendientes (v2.6)
Motivo: Pau apuntó un gasto puntual que pagará cuando cobre; con la 8.2 los puntuales contaban siempre como pagados.
Decisiones (confirmadas por Pau):
- **Opción A: un gasto puntual nace pagado** (la mayoría se paga al momento); se puede desmarcar. Descartadas: según la
  fecha (futura → pendiente; falla si se apunta hoy y se paga al cobrar) y pendiente por defecto (habría que marcar
  cada café).
- **Pestaña Pagos = lo que se aparta de lo normal**, con una columna nueva: `Mes · ID · Marcado_el · Estado`. Cargo fijo
  (R…): normal pendiente, la fila dice «pagado». Gasto puntual (M…): normal pagado, la fila dice «pendiente». Volver a
  lo normal borra la fila. Las filas de la 8.2 (sin Estado) valen como «pagado»; al escribir, `hojaPagos_` pone la
  cabecera nueva (C «Marcado_el», D «Estado») si falta.
- `pagar`: el ID se busca en Recurrentes (presupuesto → `rechazado`) y luego en Movimientos; un puntual tiene que ser
  del mes pedido (el mismo mes natural que lee «Mes»), si no → `rechazado` «Ese gasto no es de este mes». `pagado_el`
  solo cuando queda pagado por una fila.
- `mes`: cada movimiento trae `pagado`; `pendiente` = cargos fijos sin pagar + puntuales pendientes.
- `probarPagos()` añade un puntual de prueba (M…, 12,34 € el día 15 del mes, en «Otros»): nace pagado, desmarcar dos
  veces → 1 fila «pendiente» y el pendiente sube justo 12,34, marcar dos veces → sin filas, otro mes → rechazado.
  Limpieza: borra el movimiento y sus filas.
- **Interfaz (11.2):** casilla también en los puntuales de «Mes» (`lineaPagable` para fijos y puntuales: mismo marcado
  optimista, misma caché), atenuados si están pagados: lo no atenuado es lo que queda por pagar. En «+ Nuevo gasto»,
  con Puntual, casilla «Ya está pagado» marcada por defecto; si se desmarca, tras `guardar` se llama a `pagar` con
  `pagado: false` en el mes de la fecha (los meses, de `ingresos`, que se pide junto a `registros` al abrir; un mes que
  no está en la hoja → aviso sin enviar). Si `pagar` falla, el gasto queda guardado y el aviso dice que se desmarque
  en «Mes». Los dictados no cambian (guardado de la v1): se desmarcan en «Mes».
- **Filas huérfanas (11.3).** La v1 numera desde el ID más alto: si se borra un gasto con marca en Pagos (fijo pagado o
  puntual pendiente), el siguiente gasto recibe el mismo ID y heredaría la marca. `limpiarPagosHuerfanos_` (Pagos.gs)
  borra las filas cuyo ID no está en Recurrentes ni en Movimientos; `doPost` la llama tras `eliminar` y `deshacer` con
  éxito (`limpiarPagosTrasBorrar_`, dentro de `conBloqueo_`; si falla, solo `console.error`: la acción ya está hecha).
  `limpiarPagos()` la ejecuta desde el editor (para borrados hechos a mano en la hoja). Precio aceptado: eliminar un
  gasto marcado y deshacerlo lo devuelve a su estado normal (hay que volver a marcarlo). `probarPagos()` empieza
  creando dos filas huérfanas (R999999, M999999) y comprueba que la limpieza las borra y deja las demás.

## Fase 10 — Gasto con formulario (v2.5)
Apuntar un gasto escribiéndolo, sin dictar. Decisiones (confirmadas por Pau):
- **Opción A: el formulario monta el mismo JSON que devuelve Haiku** (`CAMPOS` de la v1: `concepto`, `importe`,
  `categoria`, `frecuencia`, `cada_meses`, `tipo`, `fecha_referencia`, `dia_de_cobro`, `fecha_fin`, `reemplaza_id`,
  `supuestos`, `preguntas`) y lo envía a la acción **`guardar` de la v1**: `validarInterpretacion`, el ID, la pestaña
  (Movimientos o Recurrentes) y el Deshacer son los de siempre. Cero backend. Descartadas: una acción nueva (duplicaría la
  validación) y pasar el texto por Haiku (más lento y puede reinterpretar lo que ya está estructurado).
- **Frase:** `(formulario) categoría <elegida>`. La v1 (`categoriaDicha_`) da prioridad a una categoría nombrada en la
  frase si hay exactamente una: con el concepto en la frase, «Regalo Nora» en «Otros» acabaría en «Nora». La nota de la
  fila queda `Dictado: "(formulario) categoría Otros"` («Dictado:» lo escribe la v1).
- **Tarjeta «+ Nuevo gasto»** la primera en «Crear» (Nuevo gasto · Nuevo ingreso · Nueva categoría). Campos: concepto
  (≤ 60), importe, categoría (desplegable con las de la hoja, pedidas a `registros` al abrir; empieza en «Elige una
  categoría»), frecuencia (Puntual por defecto · Mensual · Anual · Semanal), fecha («Día del gasto» o «Primer cargo»;
  hoy), «Cada cuántos meses» solo en Mensual (1, 2, 3, 4, 6) y «Último cargo» opcional en recurrentes.
- **Fuera:** tipo «presupuesto» (siempre «fijo»), cambio de precio (está en «Mis registros») y día de cobro distinto
  al de la fecha (la v1 usa el de la fecha).
- Probado en el navegador contra el `validarInterpretacion` real de la v1 (recuperado de esta sesión): puntual,
  mensual cada 3 con fin, semanal y anual se aceptan; fecha a más de 730 días → «No se puede guardar: Fecha fuera de
  rango…» dentro de la tarjeta.

## Fase B — Latencia del dictado (cerrada sin optimizar)
**Decisión (Pau, tras la B.1): opción 1, cerrar la B sin tocar código.** Ninguna opción barata llegaba al ~1 s del
criterio de éxito (caché del contexto ~0,3 s tocando la v1; calentar ~0,1 s) y lo que de verdad bajaría la latencia
(sacar la API de Apps Script a otro servidor, hasta ~1,5 s) no compensa en una app personal. `ms_servidor`, los datos del
modo pruebas y `medirLatencia()` se quedan para seguir midiendo. README: sección «Latencia» con la tabla de tramos y
fila en Decisiones. Plan original y lo que se esperaba antes de medir:

Lo medido antes de la B.1 (estimaciones): Groq ~0,4 s; `ms_interpretar` 2,6–3,9 s, del que ~1 s es leer la hoja (`leerContexto_` de la v1: abre el
libro y lee Categorías y Recurrentes en **cada** dictado; en la 6.2, 720 ms frente a 47 ms con caché); y ~2,5 s de
Apps Script (subida, arranque y redirección) que hoy no sabemos repartir.
- **B.1 Medir antes de tocar nada** (sin cambios en la v1; confirmado por Pau, con el tamaño del audio):
  - `dictar` devuelve también `ms_servidor` (de la entrada a la salida de `doPost`); en modo pruebas, el móvil enseña
    `red y arranque = total − ms_servidor` y «Audio enviado» en KB (si la red pesa y el audio es pequeño, es el
    arranque, no la subida).
  - `medirLatencia()` en el editor: 5 vueltas de `libro_()`, `leerContexto_()` e `interpretar` con una frase fija
    (sin guardar). Da la 1.ª y la mediana: la 1.ª es la realista (cada dictado es una ejecución nueva), las demás van
    en caliente. Haiku + validación ≈ mediana de `interpretar` − mediana de `leerContexto_`.
  - 10 dictados reales en el iPhone con el modo pruebas → tabla de tramos.
- **B.2 Decidir con los datos.** Opciones previstas, de más a menos impacto esperado:
  1. **Caché del contexto** (CacheService, 10 min). Requiere **permiso de Pau para un cambio mínimo en la v1**
     (`leerContexto_` lee y guarda en la caché; 3–4 líneas). La caché se borra en `doPost` (Api.gs, nuestro) tras
     cualquier acción que escribe (`guardar`, `editar`, `baja`, `eliminar`, `deshacer`, `categoria`, `renombrar`); un
     cambio hecho a mano en la hoja tarda como mucho 10 min en verse. Sin tocar la v1 no se puede: `interpretar` llama
     a `leerContexto_` por su nombre y declarar otra función igual en un archivo nuevo es frágil (gana la última que
     carga).
  2. **Calentar Apps Script:** al tocar el micrófono, el móvil lanza una petición barata (`ping`) mientras grabas,
     para que el arranque no caiga en el dictado. Solo vale si B.1 demuestra que el arranque pesa.
  3. Descartado de entrada: separar transcribir e interpretar (dos viajes a Apps Script cuestan más de lo que ahorran)
     y cambiar de modelo (Groq y Haiku no son el cuello de botella).
- **Éxito:** bajar al menos ~1 s de la mediana sin errores nuevos (la evaluación de la 6.4 no cambia: el modelo y el
  prompt son los mismos).

## Fase 9 — Ingresos desde la app (v2.4)

### Objetivo y decisiones (confirmadas por Pau)
Apuntar nómina, comisiones y extras desde el móvil. Al apuntar, «Mes» pasa de «previsto» a «cobrado» y, con la
nómina del mes siguiente, cambia el mes por defecto.
- **Sin cambiar la hoja.** El Resumen usa lo cobrado en cuanto un mes tiene algún ingreso (`B4 = IF(E5>0, E5, E4)`):
  apuntar solo las comisiones dejaría fuera el previsto. No pasa porque las comisiones llegan **a la vez** que la
  nómina (dos transferencias el mismo día). Si se apuntan comisiones o extras en un mes sin nómina, la app avisa.
- **Formulario, no voz:** el prompt de Haiku es de la v1 y son 3–4 datos al mes con una regla clara.
- **Tarjeta plegada «+ Nuevo ingreso» en «Crear»** (debajo de «+ Nueva categoría»): tipo (nómina por defecto),
  importe (en nómina, el previsto del mes propuesto), fecha (hoy), mes propuesto con la regla de la Guía (**si
  entra a partir del día 20, va al mes siguiente**; se puede cambiar) y concepto opcional («Nómina octubre»: tipo +
  mes de la fecha). Sin Notas.
- **Nómina repetida en el mismo mes → `rechazado`** (una paga extra va como «extra»).
- **Sección «Ingresos» en «Mis registros»** (últimos 20) con Eliminar (dos toques + Deshacer). Sin editar: para
  corregir, borrar y volver a apuntar.
- Propuesta sin implementar: listar en la cabecera de «Mes» los ingresos que forman el «cobrado».

### 9.1 Backend (`backend/Ingresos.gs`)
- `ingresos` (solo lectura, no toca B1): `hoy`, `meses` con `previsto` (Meses!C) y `nomina` (si ya tiene una), e
  `ingresos` (últimos 20 por fecha, `{ id, fecha, mes, concepto, tipo, importe }`).
- `ingreso`: tipo fuera de la lista o mes que no está en Meses → `entrada`. Validaciones (`rechazado` con mensaje, no
  escriben): importe > 0 y ≤ 100.000 (se redondea a 2 decimales), fecha válida y como mucho 60 días en el futuro,
  concepto ≤ 60 sin `= + - @` al principio, nómina no repetida. ID con `siguienteId_(hoja, 'I')`; fecha como número de
  serie (`fechaSerial_`) y Registrado con `ahoraSerial_` (v1). Deshacer: `{ op: 'borrar', hoja: 'Ingresos', id }`.
- `borrar_ingreso`: Deshacer con `{ op: 'fila', hoja: 'Ingresos', valores }` (valores con `aJSON_`). El paso «fila»
  de la v1 aplica los formatos de Movimientos (columnas 2, 4 y 7): en Ingresos no estropea nada (4 y 7 son texto) y la
  columna de importe ya tiene su formato en la hoja. La fila recuperada vuelve al final.
- `probarIngresos()` (editor): validaciones puras + `entrada`; una nómina real en el último mes de Meses (fila,
  «Mes» la cuenta como cobrada, sale en la lista, no deja apuntar otra), borrarla y el Deshacer de verdad
  (`deshacer` de la v1 con el TOKEN de las propiedades). Limpieza en `finally` (Ingresos y `ULTIMO` como estaban).

### 9.2 Interfaz
- **«+ Nuevo ingreso»** (`<details>` en «Crear», debajo de «+ Nueva categoría»): al abrirse pide `ingresos` (siempre
  fresco). Tipo con tres botones (radio invisible encima del texto), importe, «Día en que entra» (hoy) y «Mes al que
  va» (`proponerMes`: día ≥ 20 → mes siguiente; si eliges el mes a mano, no se vuelve a proponer hasta cambiar la
  fecha). En nómina, el importe es el previsto del mes mientras no lo escribas (`importeAuto`). El concepto vacío
  enseña de ejemplo el que pondrá el servidor. Avisos: comisiones o extra en un mes sin nómina, y nómina en un mes
  que ya la tiene. Al apuntar: notificación con Deshacer y la tarjeta se vacía y se pliega; si el servidor rechaza, su
  mensaje sale dentro sin borrar lo escrito.
- **«Mis registros»**: sección «Ingresos» (últimos 20; `registros` e `ingresos` se piden a la vez). Chips: fecha,
  tipo y mes. Al desplegar: «Eliminar» (dos toques + Deshacer). Las tres listas comparten `tarjetaLista`.

## Fase 8 — Renombrar gastos y marcar pagos (v2.3)

### 8.1 Renombrar gastos
La v1 (`editarRegistro`) solo edita importe y categoría: para cambiar el nombre había que borrar y volver a crear.
- **Backend** (`backend/Renombrar.gs`, acción `renombrar`): `{ hoja, id, concepto }` para Recurrentes y Movimientos,
  dentro de `conBloqueo_`. Hoja distinta → `entrada`. Validaciones (devuelven `rechazado` con `mensaje`, no
  escriben): concepto de 1–60 caracteres (el límite de la v1), que no empiece por `= + - @`, distinto del actual
  (cambiar solo mayúsculas vale) y que el ID exista. Deshacer: `apuntarDeshacer_` con `{ op: 'celda', … valor:
  anterior }`, que el `deshacer` de la v1 ya sabe aplicar. Borra la caché del vocabulario. En Recurrentes, el nombre
  nuevo sale en todos los meses (Cálculo y el Resumen lo leen de la regla).
- `probarRenombrar()` (editor): validaciones sin escribir, hoja inventada, ID inexistente, y un renombrado real de la
  primera regla con limpieza en `finally` (concepto y `ULTIMO` como estaban).
- **Interfaz** (Mis registros): campo «Nombre» arriba del editor con su propio botón «Cambiar nombre» (opción A:
  cada cambio tiene su Deshacer; con un único «Guardar cambios», Deshacer solo revertiría la última de dos
  operaciones). Notificación «"Nora" → "Piso Nora"» con Deshacer y la lista se recarga. `?v=` 7.4.0.

### 8.2 Marcar pagos (backend) y 8.3 (interfaz)
Decisiones (todas confirmadas por Pau):
- Solo se marcan los **cargos fijos** del mes (reglas que no son de tipo «presupuesto»). Los gastos puntuales ya
  están pagados al apuntarlos y los presupuestos no son un cargo.
- **Pestaña nueva «Pagos»** (`Mes · ID · Pagado_el`), que crea la app la primera vez: una fila = una regla pagada en
  un mes; desmarcar borra la fila. No cambia ninguna fórmula: es informativo.
- **Clave = mes + ID** (no `fecha_cargo`): resuelve las semanales (sin fecha). Una semanal (× 4) es una sola casilla.
- **No usa `ULTIMO`**: desmarcar es volver a tocar la casilla; así no se pisa el Deshacer de la última acción real.
- Se puede marcar en **cualquier mes** (también futuros, para pagos adelantados).

Backend (8.2):
- Acción `pagar` (`backend/Pagos.gs`): `{ etiqueta, id, pagado }`. Mes que no está en Meses o `pagado` no booleano →
  `entrada`. Regla inexistente o de tipo presupuesto → `rechazado` con `mensaje`. Idempotente: marcar dos veces no
  duplica la fila y desmarcar algo sin marcar no falla. Responde `{ etiqueta, id, pagado, pagado_el }`
  (`pagado_el` = "yyyy-MM-ddTHH:mm" con la zona de la hoja).
- `mes_` (Mes.gs) añade a cada regla `pagado` y `pagado_el`, y a la cabecera `pendiente` = suma de los cargos
  fijos del mes sin marcar. Lee Pagos fuera del patrón de B1 (no depende del mes del Resumen).
- `probarPagos()` (editor): validaciones (mes inventado, `pagado` no booleano, regla inexistente, presupuesto) y,
  en noviembre, marcar dos veces (1 fila), comprobar que el pendiente baja justo el importe, desmarcar dos veces y
  volver al pendiente inicial. Limpieza en `finally`; si la pestaña Pagos la creó la prueba, la borra.

Interfaz (8.3): casilla en cada cargo fijo de «Mes»; toda la línea es un `<label>`, así que se marca tocando cualquier
parte. Marcado optimista: la línea se atenúa y el pendiente cambia al instante; si el servidor falla, vuelve atrás y
avisa con una notificación de error (sin Deshacer: desmarcar es volver a tocar). Mientras su petición está en vuelo la
casilla se desactiva (dos toques rápidos podrían llegar desordenados) y, mientras se carga otro mes, no se puede tocar
ninguna. Cabecera: Ingreso · Previsto · Pendiente de pagar y el Restante grande debajo. **Memoria del mes** mientras la
app está abierta: al volver a la pestaña se recarga el mes que mirabas (`mesDestino`); al abrir la app, el mes por
defecto. `?v=` 7.5.0.

### 8.4 Caché de meses ya vistos
Opción B (confirmada por Pau): **mostrar y actualizar**. Descartadas: A, caché pura (habría que invalidarla en cada
guardar, editar o deshacer, y es fácil olvidar un caso), y C, adelantar el mes anterior y el siguiente (cada petición
bloquea la hoja al escribir B1; las adelantadas retrasarían la que quieres ver).
- `cacheMes` (Map etiqueta → respuesta de `mes`) **solo en memoria**: se borra al cerrar la app (no se abre viendo datos
  de hace días).
- Mes ya visto (al volver a la pestaña, con las flechas o con «Hoy»): se pinta al instante con «Actualizando…» y se pide
  igualmente al servidor; al llegar, se guarda y se repinta. Mes no visto: como antes (atenuado y «Cargando…»). Si la
  actualización falla, se queda lo de la caché con «No se ha podido actualizar: …».
- Flechas: el debounce de 300 ms se mantiene; `irAMes` invalida la respuesta en camino (`peticionMes++`), que se guarda
  en la caché pero no se pinta.
- Pagos: la casilla cambia los datos de la caché (son los mismos objetos) y la pantalla se repinta desde ellos
  (`pintarCasilla` busca la línea por `data-id`; `g.guardando` la mantiene bloqueada aunque el mes se repinte).
  `pagosMes` (etiqueta → `{ cambios, enVuelo }`): si se marcó una casilla de ese mes después de pedirlo, o hay una en
  vuelo, la respuesta se descarta y manda la caché.
- Modo pruebas: el pie dice «desde caché» o «del servidor».

## Fase 7b — Crear categorías (v2.2)

### Objetivo
Crear desde la app una categoría (nombre + descripción) sin tocar la hoja. Caso de uso: «Nora» (hoy un gasto
en Otros) pasa a ser una categoría con sus gastos recurrentes dentro. La migración la hace Pau a mano:
crear «Nora», dictar sus gastos y dar de baja el R004 en «Mis registros».

### Decisiones
- La pestaña «Dictar» pasa a llamarse **«Crear»**: el micrófono sigue arriba y debajo va una tarjeta plegada
  «+ Nueva categoría». La fase 8 sigue siendo «marcar pagos».
- La categoría nueva va **justo antes de «Otros»** (el cajón de sastre se queda al final del Resumen y de «Mes»).
- **Descripción obligatoria** (10–150 caracteres): Haiku la lee para clasificar los dictados.

### Backend (`backend/Categorias.gs`, acción `categoria`)
- Petición: `{ "t", "accion": "categoria", "nombre", "descripcion" }`. Dentro de `conBloqueo_`.
- Validaciones (si falla, `{ ok: false, error: "rechazado", mensaje }`, devuelto y no lanzado; no escribe nada):
  nombre de 1–30 caracteres con alguna letra; que no empiece por `= + - @` (fórmula); sin `|` (separador de
  `Cálculo!Q`); que no exista ya (sin distinguir mayúsculas ni tildes, con `normalizar` de la v1); descripción de
  10–150 caracteres; y que quede hueco en el Resumen.
- **Límite del Resumen:** se cuentan los bloques «cat» de `Resumen!G10:G129` (hoy 12; usa las constantes de
  `Mes.gs`). Si se amplía el Resumen, la app lo detecta sola. Cada bloque muestra 9 reglas de detalle.
- Escritura: `insertRowBefore` en la fila de «Otros» (o al final si no existe). Las fórmulas del Resumen usan
  `INDEX('Categorías'!A:A, n)` y las validaciones `Categorías!A2:A100`, así que una fila insertada no las rompe.
- Deshacer: `apuntarDeshacer_('Categoría «X» eliminada', [{ op: 'borrar', hoja: 'Categorías', id: X }])`; el
  `deshacer` de la v1 ya borra la fila cuya columna A coincide. Se borra la caché del vocabulario de Whisper.
- Respuesta: `{ nombre, desc, huecos_libres }`.
- `probarCategorias()` (editor): las validaciones sin escribir y una creación real de «Prueba 7b» (posición antes
  de «Otros», aparece en el Resumen, no se puede duplicar) con limpieza en un `finally` que deja Categorías y
  `ULTIMO` como estaban.

### Subfases
- **7b.1 Backend:** `Categorias.gs` + línea en `Api.gs` + `probarCategorias()`. Después: copiar a Apps Script y
  **Nueva versión sobre el mismo despliegue**.
- **7b.2 Interfaz:** pestaña «Crear» con la tarjeta plegada; al crear, notificación con Deshacer. `?v=` 7.3.x.

## Fase 7 — Pestaña «Mes» (v2.1)

### Objetivo
Una pestaña nueva, «Mes», entre «Dictar» y «Mis registros», que enseña el mes elegido:
cabecera (ingreso, previsto, restante), gastos agrupados por categoría y, en las categorías con
presupuesto (Ocio, Comida), una barra con lo gastado y lo que queda. Es de **solo lectura**.

### Alcance
**Entra:** pestaña «Mes»; mes por defecto según la nómina apuntada; flechas ‹ › y botón «Hoy»;
acción `mes` en la API; evaluación con 3 meses.
**No entra:** marcar pagos como hechos (fase 8, semana 4; la estructura se deja preparada, pero sin casilla);
añadir ingresos desde la app (se hace en la pestaña Ingresos de la hoja); editar desde la tabla (se hace
en «Mis registros»); un botón «Añadir a este mes» (no hace falta: un gasto dictado con fecha, por ejemplo
«250 euros tratamiento, 25 de enero de 2028», ya se guarda en Movimientos con esa fecha y sale en ese mes;
el validador acepta hasta 730 días en el futuro); cambios en el prompt o en archivos de la v1.

### Datos de partida (hoja, v2.1)
- `Meses`: `Mes_inicio` (A), `Etiqueta` (B), `Ingreso_previsto` (C). Etiqueta = "Noviembre 2026 (nómina de octubre)".
- `Ingresos`: `ID, Fecha, Mes, Concepto, Tipo, Importe, Notas, Registrado`. `Mes` es una etiqueta de `Meses`;
  `Tipo` ∈ nómina | comisiones | extra.
- `Resumen`: B1 = etiqueta del mes elegido (desplegable); B2/B3 inicio y fin; B4 ingreso del mes; B5 total previsto;
  B6 restante; E4 previsto; E5 cobrado; E6 "previsto" | "cobrado". Tabla por categoría en filas 10–129:
  A nombre, B fijos, C presupuesto, D gastos puntuales, E total previsto, F presupuesto disponible,
  G = "cat" (fila de categoría) | "det" (detalle). Fila 130 = totales.
- `Cálculo` (fila 2 en adelante): A ID, B Concepto, C Categoría, D Tipo, N Fecha_cargo, O Veces_en_mes,
  P Importe_en_mes. Se calcula para el mes de `Resumen!B1`.
- `Movimientos`: A ID, B Fecha, C Concepto, D Importe, E Categoría.
- Total de una categoría = Fijos + MAX(Presupuesto, Puntuales). Disponible = MAX(0, Presupuesto − Puntuales).

### Arquitectura: A+ («leer y restaurar»)
Las fórmulas de la hoja son la única fuente de verdad: la app no recalcula nada.
`mes_` (archivo nuevo `backend/Mes.gs`), dentro de `conBloqueo_` (v1, `Registros.gs`):
1. Guarda el valor actual de `Resumen!B1`.
2. Escribe la etiqueta pedida en B1 y llama a `SpreadsheetApp.flush()`.
3. Lee: Resumen B2:B6 y E4:E6, las filas "cat" de A10:G129, las filas de `Cálculo` con ID y `Veces_en_mes` > 0,
   y los `Movimientos` con fecha entre B2 y B3.
4. En un `finally`: vuelve a poner el B1 original y llama a `flush()`. Aunque algo falle, B1 queda como estaba.

Acoplamiento a tener en cuenta: `Mes.gs` depende de las posiciones de esas celdas. Si se cambia el Resumen, hay que revisar `Mes.gs`.

### Mes por defecto (se calcula en el servidor)
- `actual` = etiqueta de `Meses` cuyo `Mes_inicio` es el día 1 del mes de hoy (zona horaria de la hoja).
- `siguiente` = la etiqueta de la fila siguiente.
- Si en `Ingresos` hay alguna fila con `Mes` = `siguiente` y `Tipo` = "nómina" → por defecto `siguiente`; si no, `actual`.
  Motivo: cobro la última semana del mes y sigo gastando el mes en curso hasta entonces. El cambio lo provoca
  un dato real (haber apuntado la nómina), no una fecha fija. Las comisiones y los extras no lo cambian.

### Contrato de la acción `mes`
Petición: `{ "t": token, "accion": "mes", "etiqueta"?: "Noviembre 2026 (nómina de octubre)" }`.
Sin `etiqueta` → mes por defecto. Etiqueta que no está en `Meses` → error `entrada`.

Respuesta (además de `ok: true`):
```json
{
  "etiqueta": "Noviembre 2026 (nómina de octubre)",
  "mes_inicio": "2026-11-01",
  "por_defecto": "Octubre 2026 (nómina de septiembre)",
  "meses": ["Octubre 2026 (nómina de septiembre)", "Noviembre 2026 (nómina de octubre)", "…"],
  "cabecera": { "ingreso": 1000, "previsto_ingreso": 1000, "cobrado": 0, "origen": "previsto",
                "total_previsto": 800, "restante": 200 },
  "categorias": [
    { "nombre": "Financiación", "fijos": 120, "presupuesto": 0, "puntuales": 0, "total": 120, "disponible": 0,
      "reglas": [ { "id": "R009", "concepto": "Compra a plazos", "tipo": "fijo", "importe": 40,
                    "fecha_cargo": "2026-11-01", "veces": 1 } ],
      "movimientos": [] }
  ],
  "cuadra": true,
  "ms": 1400
}
```
- `categorias`: en el orden del Resumen; solo las que tienen `total` > 0 o algún movimiento.
- `reglas[].importe` = `Importe_en_mes` (ya multiplicado por `veces`, por ejemplo semanal × 4).
- `movimientos`: `{ id, fecha, concepto, importe }` del mes, por fecha.
- Fechas siempre como texto "yyyy-MM-dd" con la zona horaria de la hoja (lección de la v1: un objeto `Date` mueve el día).
- `cuadra` = suma de `categorias[].total` igual a `total_previsto` (redondeado a 2 decimales). Es el control de la evaluación.
- Errores: los de siempre (`token`, `entrada`, `interno`). Nunca devuelve trazas.
- En `Api.gs`, una línea: `mes: (p) => mes_(p)`. El token ya lo comprueba `doPost`.
- `id` + `fecha_cargo` identifican una línea del mes: será la clave para marcar «pagado» en la fase 8.

### Interfaz (pestaña «Mes»)
- Barra inferior: Dictar · **Mes** · Mis registros (icono de calendario, mismo estilo SVG).
- Cabecera (tarjeta): ‹ etiqueta › y botón «Hoy» (solo visible si no estás en `por_defecto`). Tres cifras:
  Ingreso (con la etiqueta «previsto» o «cobrado»), Previsto y **Restante** (grande; con el color de acento si es negativo).
- Una tarjeta por categoría: nombre y total. Dentro:
  - reglas: concepto · fecha corta («1 nov») · importe; si `veces` > 1, «× 4»;
  - si `presupuesto` > 0: barra gastado / presupuesto con «30 de 100 € · quedan 70 €»; si se pasa,
    «te has pasado 12 €» con el color de acento;
  - movimientos del mes debajo (concepto · fecha · importe).
- Cada línea de regla lleva `data-id` y `data-fecha` (preparado para la fase 8, sin casilla todavía).
- Mes vacío: «Este mes no tiene gastos previstos.» Estado de carga mientras llega la respuesta.
- Al abrir la pestaña: petición sin `etiqueta` (mes por defecto). Flechas: etiqueta anterior o siguiente de `meses`
  (desactivadas en los extremos).
- Paleta y variables de `styles.css` (sin colores sueltos), claro y oscuro, textos con `textContent`.
- Sube `?v=` a 7.x en `index.html` en cada cambio de `app.js`, `config.js` o `styles.css`.

### Subfases
- **7.1 Backend:** `backend/Mes.gs` + línea en `Api.gs` + `probarMes()` (desde el editor, sin la app).
  Después: copiar a Apps Script y **Nueva versión sobre el mismo despliegue** (la URL no cambia).
- **7.2 Interfaz:** pestaña «Mes» en `index.html`, `app.js` y `styles.css`.
- **7.3 Evaluación:** `probarMes()` recorre 3 meses elegidos a propósito y registra `cuadra`, el total y las reglas.
  Los totales no se publican (son gastos reales); lo que se evalúa es que cuadre y qué reglas entran:

| Mes | Por qué este mes |
|---|---|
| Noviembre 2026 | Todo activo, incluida la última cuota de un pago a plazos |
| Enero 2027 | Termina otra cuota; sin el cargo trimestral |
| Febrero 2027 | Vuelve el cargo trimestral; sin las cuotas terminadas |

  Además: tras la prueba, `Resumen!B1` sigue en el mes que había (comprueba la restauración). En el iPhone,
  noviembre muestra lo mismo que el Resumen.


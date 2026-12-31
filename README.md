# Gastos por voz

Registra un gasto diciendo *«Spotify 10,99 al mes, ocio»*. Whisper lo transcribe, Claude Haiku lo interpreta
y el código lo valida antes de guardarlo en Google Sheets. Nada se guarda sin que lo confirmes.

<p align="center">
  <img src="docs/dictar-claro.png" alt="Vista previa de un gasto dictado, en tema claro" width="250">
  &nbsp;
  <img src="docs/inicio-claro.png" alt="Inicio: restante, ingreso, previsto y por pagar sobre el agua, y debajo el ahorro y cada categoría como depósitos de agua" width="250">
  &nbsp;
  <img src="docs/calendario-claro.png" alt="Mes: un calendario en el que cada día se llena según lo gastado, en lila, y lo que falta por pagar, en rosa" width="250">
  &nbsp;
  <img src="docs/registros-oscuro.png" alt="Registros en tres cajones, fijos, gastos e ingresos, con un buscador, en tema oscuro" width="250">
</p>

**Evaluación con 30 audios reales: 25/30 aciertos y 0 errores silenciosos** (ningún dato erróneo guardado sin
que el sistema pregunte). [Ver la evaluación](#evaluación).

*Capturas con datos inventados.*

---

## El problema

Apuntar gastos a mano tiene tanta fricción que acabo dejando de hacerlo. La **v1** de este proyecto ya
convertía una frase escrita en un registro de Google Sheets: un backend en Google Apps Script la interpretaba
con Claude Haiku y la validaba con código. La **v2** (este repositorio) añade:

- **Dictado por voz** con Whisper (vía Groq), pensado para usarlo en diez segundos desde el iPhone.
- **App propia instalable** (HTML, CSS y JavaScript sin frameworks, servida en GitHub Pages).
- **Registros** (v2.28): todo lo apuntado en tres cajones, con un buscador por nombre, categoría, mes o importe. Se edita, se da de baja
  y se elimina, siempre con *Deshacer*.
- **Sin esperas** (v2.29): al abrir se ve al momento lo de la última vez y se actualiza por detrás. [Cómo funciona](#latencia-no-esperar-en-vez-de-correr).
- **Inicio y Mes** (v2.24): la portada dice cómo voy (lo que queda y cada categoría) y el calendario, qué pasó y cuándo.
  [Cómo funciona](#inicio-y-calendario-una-pregunta-por-pantalla).
- **El mes en cifras** (v2.1): el mes elegido con ingreso, previsto y restante, los gastos por categoría y una barra en
  las categorías con presupuesto. [Cómo funciona](#pestaña-mes-la-hoja-como-única-fuente-de-verdad).
- **Categorías propias** (v2.2): crear una categoría con nombre y descripción desde el móvil; la descripción
  le dice a Haiku qué gastos entran. [Cómo funciona](#categorías-la-descripción-también-es-un-prompt).
- **Renombrar y marcar pagos** (v2.3 y v2.6): cambiar el nombre de un gasto y marcar cada gasto del mes como
  pagado o pendiente, con el pendiente de pagar en la cabecera. [Cómo funciona](#marcar-pagos-interfaz-optimista).
- **Ingresos** (v2.4): apuntar la nómina, las comisiones y los extras desde el móvil, con el mes propuesto
  por una regla. [Cómo funciona](#ingresos-un-formulario-no-un-llm).
- **Gasto con formulario** (v2.5): apuntar un gasto escribiéndolo, sin dictar, con la misma validación que un
  dictado. [Cómo funciona](#gasto-con-formulario-otro-proponente-el-mismo-validador).
- **Una evaluación reproducible** para elegir modelo y configuración con datos.

> El código de la v1 (interpretación, validación y escritura en la hoja) no está publicado: vive en el
> proyecto de Apps Script, y la v2 lo usa sin modificarlo.

## Cómo funciona

```mermaid
flowchart LR
  A[🎙️ iPhone<br>graba el audio] --> B[POST a<br>Apps Script]
  B --> C[Groq Whisper<br>audio → texto]
  C -->|¿hay voz?<br>no_speech_prob| D[Claude Haiku<br>texto → JSON]
  D --> E[Validación<br>con código]
  E --> F[Vista previa<br>en el iPhone]
  F -->|Guardar| G[(Google Sheets)]
  F -->|Corregir por voz| C
  G -->|Deshacer| F
```

Todo el sistema se apoya en un principio: **el LLM propone, el código decide y la persona confirma.**

- **Haiku propone.** Devuelve un JSON con un esquema fijo: concepto, importe, categoría, frecuencia, fechas,
  y también *preguntas* cuando algo es ambiguo ("¿Son 19,99 € o 1.999 €?").
- **El código decide.** Comprueba importes, fechas, categorías existentes y duplicados. Si algo no cuadra,
  bloquea el guardado.
- **La persona confirma.** Nada se escribe hasta pulsar *Guardar*, y la última acción siempre se puede deshacer.

Una sola petición (`dictar`) hace audio → texto → interpretación, para pagar una vez el viaje a Apps Script.

## Evaluación

### Método
- **30 audios** grabados una sola vez con Notas de voz y pasados por **6 configuraciones**: 2 modelos de
  Whisper (`large-v3` y `large-v3-turbo`) × 3 vocabularios (ninguno, el completo de la hoja, solo nombres propios).
- **7 grupos de casos:** fáciles, números hablados, marcas, fechas y frecuencias, frases ambiguas (deben
  preguntar), silencio y ruido (deben rechazarse) y condiciones reales (ruido de fondo, voz baja, calle).
- **Mismo camino que un dictado real** (Whisper → Haiku → validación), con un contexto controlado para que el
  resultado no dependa de lo que haya en la hoja ese día. Código: [`backend/Evaluacion.gs`](backend/Evaluacion.gs).

### Resultados

| Configuración | Aciertos | Marca bien escrita | Alucinaciones ante el silencio |
|---|---|---|---|
| **large-v3 · sin vocabulario** ✅ | **25/30** | 19/25 | **0/2** |
| large-v3 · vocabulario completo | 16/30 | 17/25 | 2/2 |
| large-v3 · nombres propios | 21/30 | 18/25 | 1/2 |
| turbo · sin vocabulario | 24/30 | 22/25 | 2/2 |
| turbo · vocabulario completo | 24/30 | 22/25 | 2/2 |
| turbo · nombres propios | 25/30 | 24/25 | 2/2 |

### Lo que importa: cómo falla
Dos configuraciones con 25/30 no son equivalentes si una falla preguntando y la otra inventando. Por eso
cada fallo se clasificó según su efecto:

| Tipo de fallo | Qué ve el usuario | Casos en la configuración elegida |
|---|---|---|
| Pregunta razonable | «¿Qué compraste en Decathlon?» | 2 |
| Marca mal escrita | «Globo» en lugar de «Glovo», visible en la vista previa | 2 |
| Voz real rechazada | «No se ha entendido nada», hay que repetir | 1 |
| **Error silencioso** | Un dato erróneo guardado sin aviso | **0** |

### Hallazgos
1. **large-v3 borra las palabras que recibe como vocabulario.** El vocabulario (el `prompt` de Whisper) es
   texto de contexto, no instrucciones. Con él, «Spotify 10,99 al mes» se transcribió como «10,99 € al mes», y
   lo mismo pasó con Mercadona, Wallapop o Gasolina. También se comía el «ayer», el único origen de errores
   silenciosos de toda la evaluación.
2. **turbo alucina sin dejar rastro.** Ante el silencio escribe «Gracias por ver el video» con una
   probabilidad de «no hay voz» de 0,0, así que ningún umbral puede filtrarlo. Con el vocabulario de nombres
   propios llegó a escribir «Gastos», la primera palabra del prompt. Escribe mejor las marcas (24/25), pero
   su red de seguridad no funciona.
3. **El umbral de silencio está en el límite.** Con large-v3, el silencio da 0,99, el ruido de fondo 0,34 y
   la voz real 0,00–0,24, salvo un caso a 0,39. El umbral se deja en 0,3: repetir una frase es mejor que
   guardar un gasto inventado.
4. **Algunos fallos no dependen de Whisper.** «Diecinueve noventa y nueve» se transcribe «1999» con
   cualquier configuración. Haiku pregunta en lugar de guardar 1.999 €, y decir «diecinueve **con** noventa
   y nueve» lo evita. «Glovo» sale «Globo» incluso con la marca en el vocabulario.

**Decisión:** `whisper-large-v3` sin vocabulario y umbral 0,3.

**Limitaciones:** una pasada por configuración, una sola voz y 30 casos. Las diferencias de 1 o 2 aciertos
son ruido; las conclusiones se apoyan en patrones que se repiten en varios grupos.

## Pestaña «Mes»: la hoja como única fuente de verdad

La hoja de cálculo ya sabe calcular un mes: qué cargos caen en él (mensuales, cada tres meses, cuotas que
terminan), cuánto queda de cada presupuesto y cuál es el restante. Reescribir esa lógica en JavaScript
crearía **dos fuentes de verdad** que tarde o temprano dirían cosas distintas. Por eso la app no calcula
nada: le pide a la hoja el mes y lee lo que sus fórmulas ya han calculado.

**Patrón «leer y restaurar»** ([`backend/Mes.gs`](backend/Mes.gs)). El Resumen calcula un solo mes, el que
está en la celda `B1`, así que la acción `mes`, con un bloqueo para que no haya dos a la vez:
1. Guarda el valor de `B1` y escribe el mes pedido.
2. Fuerza el recálculo y lee la cabecera, la tabla por categoría, los cargos del mes y los gastos puntuales.
3. En un `finally`, vuelve a dejar `B1` como estaba. Aunque algo falle, la hoja no se queda en otro mes.

**Cómo sé que lee bien.** Cada respuesta lleva un control, `cuadra`: la suma de las categorías tiene que dar
el total previsto. Además, una evaluación con tres meses elegidos a propósito comprueba el total y qué
cargos entran y cuáles no (los importes no se publican: son gastos reales):

| Mes | Por qué este mes | Resultado |
|---|---|---|
| Noviembre 2026 | Todo activo, incluida la última cuota de un pago a plazos | ✅ |
| Enero 2027 | Termina otra cuota; sin el cargo trimestral | ✅ |
| Febrero 2027 | Vuelve el cargo trimestral; sin las cuotas terminadas | ✅ |

`B1` queda restaurado tras cuatro cambios de mes seguidos. Más tarde, al pasar un cargo a su propia
categoría, los tres totales bajaron exactamente ese importe y `cuadra` siguió en ✅: cambiaron los datos de
referencia de la prueba, no el cálculo.

**El coste.** Si `B1` ya está en ese mes, la respuesta tarda ~0,9 s en el servidor. Cambiar de mes obliga a
escribir, recalcular y restaurar: ~1,5–2,5 s en el servidor y ~3 s en el móvil. Es un precio aceptable
para una consulta de solo lectura a cambio de no duplicar la lógica. El otro precio es el **acoplamiento**:
`Mes.gs` depende de la posición de las celdas del Resumen.

**En la interfaz.** Las flechas ‹ › responden a cada toque: el título cambia al instante y la petición sale
300 ms después del último toque (*debounce*), así que tres toques rápidos son una sola petición. Si llegaran
respuestas desordenadas, solo cuenta la última. La app tampoco hace gestos de web: ni zoom por doble toque
o pellizco, ni rebote.

**Meses ya vistos, al instante.** Mientras la app está abierta, cada mes que llega se guarda en memoria. Al
volver a él se pinta enseguida, con «Actualizando…», y se pide igualmente al servidor: si algo ha cambiado (un
gasto dictado, por ejemplo), aparece a los pocos segundos. Así la caché nunca se queda vieja más de una petición
y no hay que acordarse de borrarla en cada acción. El caso delicado era una carrera: si marcas un pago mientras
la actualización viene de camino, esa respuesta es una foto anterior a tu marca y la desharía. Un contador de
cambios por mes la detecta y, en ese caso, manda lo guardado.

**Un mes empieza cuando llega su nómina.** Al principio, un gasto del 26 de octubre caía en octubre, aunque la
nómina de octubre (la que paga noviembre) ya hubiera entrado y «Inicio» ya mostrara noviembre. Ahora cada mes tiene un
periodo, calculado en la propia hoja: va del día en que se cobra su nómina (nunca después del día 1) a la víspera
de la siguiente. Sin nómina apuntada, es el mes natural. Los gastos puntuales van por ese periodo y los
recurrentes siguen por mes natural, porque casi todos se cobran el día 1. Un gasto puntual puede cambiar de mes al
apuntar la nómina, así que su marca de «pendiente» va con el gasto y no con el mes.

**Depósitos que se colocan como widgets.** Cada categoría es un depósito: con presupuesto, el agua es lo que queda:
empieza lleno y se vacía al gastar. Sin él, lo ya pagado. El del ahorro está siempre, con el objetivo marcado. El ahorro y las categorías con presupuesto van fijos; el resto, en
una fila que se desliza. Al tocar uno sube un panel con sus gastos por días; al mantenerlo
pulsado, todos tiemblan y se arrastra adonde quieras ([`depositos.js`](depositos.js)). El temblor lo anima la gráfica; el que
llevas va fijo bajo el dedo; y los que se apartan van con un muelle hacia su sitio, así que cambiar de rumbo a medias no se nota. Para saber dónde va a caer, prueba el depósito en cada sitio posible y elige el más cercano. El orden se guarda en el móvil.

**Cada gasto se corrige desde su mes.** Al tocarlo sube un panel con
el mismo editor de «Mis registros». Así se llega a cualquier gasto, también a los antiguos o los programados que ya no
salen en «Mis registros». Ahí se puede cambiar además la fecha de un gasto puntual, con el mismo rango que al crearlo; si
cae en otro mes, el gasto pasa a ese mes y su marca de «pendiente» lo sigue.

**Un mes distinto, sin tocar los demás.** Desde ese mismo editor, un recurrente mensual puede tener otras veces solo ese mes
(el barbero, una vez en noviembre aunque lo habitual son dos; 0 = ese mes no se cobra). Se guarda como una excepción en su
propia pestaña y la fórmula de la hoja la usa para ese mes; las marcas de pagado que sobran ese mes se borran. También el
importe de cada vez (una tarjeta, 65 € en enero porque ese mes se cobran unas compras aparte; los demás meses, 40 €):
la misma fila puede cambiar las veces, el importe o las dos cosas. Para cambiarlo de ahí en adelante, el editor habla en
meses («Desde enero en adelante» o «Estaba mal desde el principio») y el cambio de precio vale desde el cargo de ese mes.

## Categorías: la descripción también es un prompt

Desde el botón central se puede añadir una categoría con **nombre y descripción**
([`backend/Categorias.gs`](backend/Categorias.gs)). La descripción es obligatoria (10–150 caracteres) porque
no es decorativa: Haiku lee la pestaña de categorías para clasificar cada dictado.

La prueba que lo confirmó: creé la categoría «Nora» con la descripción de sus gastos y dicté *«luz 30 euros
al mes»* **sin decir la categoría**. Haiku la propuso en «Nora» solo por la descripción. Un dato de la hoja,
escrito por la persona, acaba funcionando como instrucción para el modelo, sin tocar el prompt.

- **El código decide qué se puede crear:** nombre con alguna letra, sin duplicados (sin distinguir
  mayúsculas ni tildes), que no empiece por `=` (se tomaría como fórmula) y que quepa en el Resumen. El
  límite no está escrito en el código: la app cuenta los bloques de categoría del Resumen, así que si se
  amplía la hoja lo detecta sola.
- **La categoría nueva va antes de «Otros»**, para que el cajón de sastre siga al final.
- **Se puede deshacer**, como cualquier otra acción.

## Marcar pagos: interfaz optimista

Lo que falta por pagar lleva una casilla y la cabecera enseña cuánto queda **por pagar**
([`backend/Pagos.gs`](backend/Pagos.gs)). Los presupuestos no se marcan (no son un cargo). Lo pagado ya no lleva casilla: así se ve
de un vistazo lo que queda, y se desmarca desde su editor.

- **Cada tipo nace en su estado normal.** Un cargo fijo nace pendiente y se marca al pagarlo; un gasto puntual
  nace pagado (casi todos se pagan al momento) y se desmarca si se pagará más adelante. Al apuntarlo con el
  formulario, la casilla «Ya está pagado» permite crearlo directamente como pendiente.
- **Una pestaña aparte, «Pagos»** (mes · ID · fecha · estado), que la app crea la primera vez y que guarda
  **solo lo que se aparta de lo normal**: un fijo pagado o un puntual pendiente. Así no hay una fila por cada
  café y los datos antiguos siguieron valiendo sin migrarlos. No toca ninguna fórmula: es informativo.
- **La clave es mes + ID**, no la fecha del cargo: los cargos semanales no tienen una fecha única en el mes.
- **Una casilla por vez.** Un recurrente puede cobrarse varias veces al mes (el barbero, dos veces: el importe es el
  de cada vez) y un semanal se cobra cada semana: en «Inicio» sale una línea por vez, cada una con su casilla. Su clave
  es «R011#2» solo cuando hay más de una vez; las de una sola siguen siendo «R011», así que no hubo que migrar
  ninguna marca, y una marca antigua sin número en una regla de varias veces vale como «todo pagado».
- **Interfaz optimista.** Apps Script tarda unos 3 s; esperar su respuesta para rellenar una casilla se
  notaría. La casilla y el pendiente cambian al instante y, si el servidor falla (por ejemplo, sin
  conexión), vuelven atrás con un aviso. Funciona porque la acción casi nunca falla y es idempotente:
  marcar dos veces deja una sola fila.
- **Una petición por casilla.** Mientras se guarda, la casilla no responde: con dos toques rápidos, el
  «desmarcar» podría llegar al servidor antes que el «marcar».
- **Sin Deshacer.** Desmarcar es volver a tocar, y así marcar un pago no pisa el Deshacer de la última acción real.
- **Sin marcas huérfanas.** La hoja numera los gastos desde el ID más alto: si se borra el M031, el siguiente vuelve
  a ser M031. En las pruebas, un gasto nuevo heredó así el «pendiente» de uno borrado. El primer arreglo, en el
  móvil, solo cubría el Deshacer; el definitivo está en el servidor: tras eliminar o deshacer, se borran de Pagos
  las filas de gastos que ya no existen, vengan del camino que vengan.

En «Mis registros», además, se puede **cambiar el nombre** de un gasto
([`backend/Renombrar.gs`](backend/Renombrar.gs)). En un cargo recurrente, el nombre nuevo sale en todos los meses.

## Editar: un botón, un Deshacer

Al principio cada cambio de un gasto tenía su botón («Cambiar nombre», «Cambiar» las veces y «Guardar cambios» para
importe y categoría), porque el servidor guarda una sola acción para deshacer: con un botón para todo, Deshacer solo
habría revertido la última de varias escrituras. Era incómodo, así que ahora hay **un solo «Guardar cambios»** y un
**Deshacer compuesto** ([`backend/Guardar.gs`](backend/Guardar.gs)):

- Primero **se valida todo** sin escribir nada. Después se ejecutan las acciones que ya existían (la edición de la v1,
  renombrar y las veces) y, tras cada una, se recoge lo que apuntó para deshacerse. Al final se guarda **una sola
  acción para deshacer con todos los pasos**, en orden inverso. El `deshacer` de la v1 no cambia: ya sabía recorrer
  varios pasos.
- **Si algo falla a mitad**, se deshace lo que ya se había escrito y la respuesta dice «No se ha guardado nada»: o se
  guarda todo o nada (lo que en bases de datos se llama una *transacción*, aquí hecha a mano).
- **Ingresos y ahorros también se editan**, pero solo en los campos que no rompen nada. El tipo no se cambia. El mes de
  una nómina tampoco, porque cierra el mes anterior y crea su arrastre. Un arrastre se corrige con «Recalcular», no a
  mano. La app enseña esos campos como texto fijo, con el porqué. Si el cambio toca un mes del que ya salió un
  arrastre, avisa de que conviene recalcularlo, pero no lo recalcula solo: es una foto.
- La notificación de Deshacer se quita **deslizándola hacia abajo**; un gesto que empieza sobre «Deshacer» no lo pulsa.

## Ingresos: un formulario, no un LLM

Los gastos se dictan porque son frases libres y variadas. Los ingresos no: son tres o cuatro al mes, siempre
con la misma forma (nómina, comisiones o extra, importe y fecha). Para eso un **formulario** es más rápido y no
se equivoca, así que aquí no hay modelo ([`backend/Ingresos.gs`](backend/Ingresos.gs)).

- **El mes lo propone una regla y lo decides tú.** La nómina de finales de octubre paga noviembre: si el
  dinero entra a partir del día 20, la app propone el mes siguiente. Se puede cambiar.
- **Menos toques:** en una nómina, el importe es el ingreso previsto de ese mes; el concepto, si se deja vacío,
  se escribe solo («Nómina octubre»).
- **Validar en dos capas.** El móvil avisa antes de enviar (una nómina repetida) y el servidor decide: una
  segunda nómina en el mismo mes se rechaza aunque alguien se salte la interfaz.
- **Efecto en «Inicio»:** al apuntar la nómina, el mes pasa de «previsto» a «cobrado» y, si es la del mes
  siguiente, ese pasa a ser el mes por defecto. Lo provoca un dato real, no una fecha fija.
- **Cada tipo de ingreso, por separado.** Al principio había un solo previsto (la nómina) y, en cuanto entraba algo, todo
  lo previsto desaparecía: con la nómina cobrada y las comisiones aún no, el mes perdía las comisiones. Ahora la hoja
  reparte el ingreso por tipo y, de cada uno, cuenta lo cobrado si lo hay y si no lo previsto. La nómina y las comisiones
  previstas se ponen desde «Inicio», al tocar el ingreso, viendo el mes al que van; el restante se actualiza con la misma
  respuesta. La nómina se puede cambiar también en los meses siguientes, porque una subida de sueldo dura.
- **Lo que sobra pasa al mes siguiente («arrastre»).** Al apuntar la nómina que cierra un mes, el servidor lee lo que
  me quedó de verdad en él (lo cobrado menos los cargos fijos y los gastos puntuales; los presupuestos no reservan
  nada) y lo apunta como un ingreso más del mes nuevo, en positivo o en negativo si me pasé. La hoja no puede hacerlo
  con una fórmula: calcula un solo mes a la vez, el que tiene elegido, y no puede encadenar el restante de octubre
  dentro de noviembre. Así que se guarda como un dato, una foto del momento de cerrar el mes; si después cambia un
  gasto de ese mes, «Recalcular» la vuelve a sacar. Deshacer la nómina, o borrarla, quita también su arrastre.
- **De dónde sale el «cobrado».** Al tocar el ingreso de «Inicio» se abre su reparto: una línea por tipo (previsto,
  cobrado y lo que cuenta) y debajo los ingresos del mes (concepto · fecha · importe). Una prueba exige que sumen justo lo que la hoja cuenta como cobrado, y la ejecuto con
  ingresos de prueba que crea y borra ella misma: con la pestaña vacía, la comprobación solo diría 0 = 0.

## Ahorro: una cuenta conjunta, un libro de movimientos

La pestaña «Ahorro» dice cuánto hay ahorrado de verdad y cuánto falta para un objetivo. La cuenta es conjunta con mi
pareja, y eso decide el modelo:

- **Lo que aparto yo sale de mi mes:** baja el restante de ese mes (por su fecha y el periodo de la nómina) y no se
  arrastra al siguiente. Lo que retiro vuelve a mi mes. Lo que pone mi pareja solo suma al total.
- **Un libro, no un saldo.** Cada movimiento es una fila (aportación, retirada o el saldo inicial, que se apunta una vez
  y no afecta a ningún mes) y los totales se derivan de ellas. Nunca se guarda «el saldo»: se calcula.
- **Aportaciones programadas, sin inflar el total.** Se puede apuntar un movimiento hasta un año vista, pero el total, el
  desglose y el progreso del objetivo solo cuentan lo que ya ha pasado; lo programado sale aparte («Programado» y «Con lo
  programado»). Al llegar su día, la fórmula (`TODAY()`) lo pasa sola a ahorrado. Si es mío, ya resta del mes de su fecha.
- **El saldo no puede quedar en negativo en ninguna fecha.** No basta con mirar el total de hoy, ni el total con lo
  programado: con 100 € hoy y 500 € programados para junio, retirar 300 € hoy cuadraría al final, pero hasta junio la
  cuenta estaría en −200 €. El servidor recorre los movimientos por fecha y comprueba el saldo día a día al retirar,
  borrar o editar.
- **Objetivo con el modelo preparado para varios:** nombre, importe y fecha opcional, con su progreso y cuánto ahorrar
  al mes hasta la fecha. Cambiarlo no borra el anterior: queda inactivo.
- **Ahorro conjunto entre dos personas de la app.** Cada uno apunta lo suyo en su propia hoja y lo suyo resta de su
  mes; el servidor junta las dos para lo que es de la cuenta: el mismo total, el mismo objetivo y la misma lista para
  los dos, con quién apuntó cada movimiento. Nadie toca lo del otro, y el saldo nunca queda en negativo sumando las dos
  hojas. Una fecha de corte evita contar dos veces lo que antes apuntaba yo como «pareja».
- Como en el resto de la app, **la hoja calcula y la app enseña**: los totales, el progreso y el «ahorro del mes» son
  fórmulas. En «Inicio» aparece la línea «Apartado a ahorro» entre las cifras y el restante.

## Inicio y calendario: una pregunta por pantalla

«Inicio» contesta **cómo voy**: lo que queda, el ahorro y cada categoría. «Mes» contesta **qué pasó y cuándo**: un calendario en el
que cada día es un pequeño depósito, lila lo gastado y rosa lo que falta por pagar ([`calendario.js`](calendario.js)). Dictar está a
mano en las dos, en el botón central.

El calendario **no necesitó nada nuevo en el servidor**. Mi mes de presupuesto va de nómina a nómina y el calendario, del 1 al 31: un
gasto del 29 de diciembre cuenta para enero. Así que pide dos meses, el que se ve y el siguiente, y reparte por días lo que cae dentro.
Una línea marca el día en que empieza el otro mes. Los cargos fijos salen en el día de su regla, que puede no ser el del cobro real.

## Latencia: no esperar en vez de correr

Apps Script tarda uno o dos segundos en contestar, haga lo que haga. En vez de cambiar de servidor, la app deja de esperarlo:

- **Abre con la copia de la última vez**, guardada en el móvil, y la actualiza por detrás ([`datos.js`](datos.js)).
- **Se adelanta:** pide los datos antes de cargar el resto de la app, y los de las otras pestañas mientras miras la primera.
- **Guarda por detrás:** el panel se cierra al momento. Si algo falla, vuelve con lo que habías escrito.
- **Un viaje en vez de dos:** la respuesta de guardar trae también el mes ya recalculado por la hoja.

| Con red móvil imitada | Antes | Ahora |
|---|---|---|
| Volver a abrir, con datos | 2,6 s | 0,6 s |
| Abrir por primera vez | 4,5 s | 3,5 s |
| Entrar en Registros | 1,8 s | 0,2 s |
| Cerrar el panel al guardar | 2,2 s | 0,1 s |

Las cifras las sigue calculando solo la hoja: la copia es lo último que ella dijo, nunca un cálculo de la app.

## Los gastos del banco: «Por revisar»

El objetivo desde el principio era no tener que apuntar los pagos con tarjeta. El servidor lee el banco dos veces al día (*open banking*,
solo lectura) y reparte el trabajo según lo seguro que está:

1. **Lo exacto lo hace el código, solo.** Si un movimiento coincide al céntimo con un cargo fijo, lo marca como pagado; si ya estaba
   apuntado a mano, lo enlaza.
2. **Lo conocido lo propone la memoria:** la categoría que elegí la última vez para ese comercio.
3. **Lo nuevo lo propone Haiku**, que solo ve el nombre del comercio, y la app lo marca como «IA».
4. **Lo decide una persona:** ningún gasto nuevo se guarda sin un toque, y todo se puede deshacer.

Antes de construirlo medí el emparejado con mis movimientos reales, sin guardar nada: reconocía el 76 % y no vi ninguno mal. Con dinero
importa más no equivocarse que encontrarlo todo: lo que falta se revisa, y lo mal emparejado no se ve.

## Gasto con formulario: otro proponente, el mismo validador

A veces no se puede hablar. En el panel de dictar hay también un formulario para apuntar un gasto (concepto, importe,
categoría, frecuencia y fechas) y **no tiene backend propio**: monta el mismo JSON que devuelve Haiku al dictar
y lo envía a la misma acción de guardado. La validación, el ID, la pestaña de destino y el *Deshacer* son los de
siempre.

Funciona porque el diseño separa **quién propone** de **quién decide**: al validador le da igual que la propuesta
venga del modelo o de una persona. Añadir otra forma de crear gastos no ha costado ni una línea en el servidor.

Un detalle que salió al revisar la validación: si la frase nombra exactamente una categoría, manda esa (para que
el modelo no «corrija» lo que dijiste). Si el formulario enviara el concepto como frase, «Regalo Nora» en «Otros»
acabaría en «Nora»; por eso la frase solo nombra la categoría elegida.

## Decisiones técnicas

| Decisión | Alternativa descartada | Por qué |
|---|---|---|
| `whisper-large-v3` sin vocabulario | turbo, o usar vocabulario | La evaluación anterior |
| Filtro de silencio solo en el servidor (`no_speech_prob`) | Medir también el volumen en el móvil (Web Audio) | Lo tuve y lo quité: en el iPhone, tener Web Audio abierto mientras se graba bajaba el nivel del micrófono y bloqueaba dictados reales («No te he oído» tras el primero). El filtro del servidor ya frenaba el silencio (0,99) sin falsos bloqueos |
| Una sola petición `dictar` | Transcribir e interpretar por separado | Cada viaje a Apps Script cuesta ~2 s (medido) |
| `fetch` con `Content-Type: text/plain` y `redirect: 'follow'` | JSON normal | Evita el *preflight* de CORS, que Apps Script no admite, y sigue su redirección |
| Vista previa antes de guardar | Guardar directamente | El modelo puede equivocarse; la persona tiene la última palabra |
| Deshacer de un solo paso, en una notificación flotante | Historial completo | El servidor guarda solo la última acción: más simple y suficiente |
| HTML, CSS y JS sin dependencias | Un framework | Se sirve tal cual en GitHub Pages, sin compilar, y cada línea se puede explicar |
| «Inicio» lee lo que calculan las fórmulas de la hoja | Recalcular el mes en JavaScript | Una sola fuente de verdad; cuesta ~1,6 s por cambio de mes |
| Flechas con *debounce* y título que cambia al instante | Bloquear las flechas mientras carga | Con el bloqueo, tres toques rápidos solo avanzaban un mes (lo detecté probando en el iPhone) |
| Descripción obligatoria al crear una categoría | Solo el nombre | Haiku la usa para clasificar los dictados |
| Pagos en una pestaña propia, con clave mes + ID | Una columna en los cargos, o la fecha como clave | No toca las fórmulas y resuelve los cargos semanales, que no tienen fecha |
| La app se actualiza sola comparando su `?v=` con el de la web | Un *service worker* | Sin caché propia que mantener; a cambio, sin conexión no se abre |
| Si cada vez cuesta distinto, la hoja guarda la media y, aparte, el detalle | Cambiar la fórmula del total para sumar una lista | La media por las veces da la suma exacta: ninguna fórmula de después se entera |
| Al cambiar un importe, vale «solo este mes» salvo que elijas otra cosa | Desde ese mes en adelante, como al principio | Un error afecta a un mes y no a todos |
| Dos colores con significado: lavanda para todo y rosa solo para el ahorro y lo que falta por pagar | Un color por categoría | El color dice algo y no hay que aprenderse una leyenda |
| Los tonos del modo oscuro, elegidos aparte | Oscurecer los claros mezclándolos con el fondo | Mezclados perdían fuerza: el lavanda salía gris y el rosa, marrón |
| Todo se edita en el mismo panel, que sube desde abajo | Desplegar el editor dentro de cada lista, como al principio | La lista no se mueve mientras escribes, y hay un solo camino que probar en vez de tres |
| Dos pantallas: «Inicio» (cómo voy) y «Mes» (qué pasó y cuándo) | Una sola con todo, que es lo que tuve primero | Cada pantalla contesta una pregunta |
| El calendario va del 1 al 31 y marca el día en que empieza el mes de nómina | Un calendario de nómina a nómina | Un calendario que empieza el 26 no se reconoce. A cambio, sus sumas no siempre son las de «Inicio» |
| En un presupuesto, en grande lo que queda, y el agua baja al gastar | En grande lo gastado, y el agua sube (así fue hasta la fase 39) | Antes de comprar, la pregunta es cuánto queda; y así dice lo mismo que el «Restante» de arriba |
| Al mover depósitos, el temblor en CSS y los muelles en código solo para los que se apartan | Todo en código, que es lo que tuve primero | En el simulador iba a 60 fotogramas por segundo y en el iPhone, a tirones. Con el reparto, la mitad de trabajo por fotograma |
| El orden de los depósitos, en cada móvil y el mismo para todos los meses | Guardarlo en la hoja, o uno por mes | Cada persona ordena el suyo sin migrar la hoja; con uno por mes habría que recolocarlos cada vez |
| Casilla de pagado optimista, con vuelta atrás si falla | Esperar a la respuesta del servidor | Respuesta inmediata con un servidor de ~3 s |
| Pagos guarda solo las excepciones al estado normal (fijo pendiente, puntual pagado) | Una fila por gasto y mes | Casi vacía, sin migrar los datos de antes y sin marcar cada café |
| Limpiar las marcas de gastos borrados en el servidor | Parchearlo en el móvil | Un problema de integridad de datos se arregla donde viven los datos; el parche del móvil solo cubría un camino |
| Caché de meses que enseña lo guardado y a la vez lo actualiza (*stale-while-revalidate*), solo en memoria | Caché pura, o pedir también los meses de al lado por adelantado | La caché pura habría que borrarla en cada guardar, editar o deshacer, y un olvido enseñaría datos viejos; adelantar meses ocuparía la hoja (cada petición escribe `B1`) y retrasaría el mes que quieres ver |
| Un solo «Guardar cambios» con un Deshacer compuesto (todo o nada) | Un botón por campo, que es lo que tuve primero | Con un botón por campo, cada uno tenía su Deshacer, pero era incómodo. Juntar los pasos de deshacer de cada acción en uno solo da lo mejor de los dos sin tocar la v1; si algo falla a mitad, se deshace lo hecho |
| Ingresos con formulario y mes propuesto por la regla del día 20 | Dictarlos, o elegir siempre el mes a mano | Son pocos datos y siempre iguales; el prompt de Haiku es de la v1 y la regla acierta en el caso habitual |
| Editar ingresos y ahorros solo en los campos seguros (no el tipo, ni el mes de una nómina, ni un arrastre) | Editarlo todo, o seguir borrando y volviendo a apuntar | Esos campos arrastran consecuencias (el arrastre, el periodo del mes): cambiarlos es borrar y apuntar de nuevo, que ya las recalcula. El resto se corrige sin perder la fecha de registro |
| Dejar la latencia como está tras medirla tramo a tramo | Cachear el contexto de la hoja o calentar Apps Script | La caché ahorraba ~0,3 s tocando código de la v1 y calentar no cambiaba nada (frío ≈ caliente); el grueso (~2 s) es Apps Script |
| Cambiar la hoja con una función que se ejecuta una vez (una *migración*) | Copiar fórmulas a mano | Comprueba el estado antes de escribir y después, deshace si algo falla y se puede repetir sin riesgo. En la hoja real falló tres veces (texto distinto al del export, un nombre no válido en `LET` y el separador «;» de la configuración española) sin tocar nada |
| Previsto de comisiones puesto desde «Inicio», sin Deshacer, y la respuesta trae el mes recalculado | Ponerlo en la hoja a mano, o en el formulario de ingresos | Se pone viendo el mes y su restante; corregir es volver a cambiarlo (así no pisa el Deshacer de la última acción real). Devolver el mes en la misma respuesta ahorra un viaje de ~2 s a Apps Script |
| Los gastos puntuales van al mes de la nómina, con el periodo calculado en la pestaña Meses | Mes natural, o calcular el periodo en el código | El mes que se vive empieza con la nómina. Calculado en una sola columna, el Resumen, «Inicio», los pagos y la app usan el mismo periodo |
| El arrastre del restante se guarda como una fila de Ingresos al apuntar la nómina, con un botón «Recalcular» | Una fórmula que encadene los meses, o calcularlo en la app | La hoja calcula un solo mes a la vez (el de `B1`): no puede encadenarlos. Guardarlo es una foto (un dato derivado *materializado*): rápido de leer y con el precio de que puede quedarse viejo, por eso se puede recalcular. El cálculo sigue en la hoja; el servidor solo lo copia |
| El ahorro en pestañas propias («Ahorros» y «Objetivos») | Una categoría de gastos «Ahorro» | No se mezcla con los gastos, no ocupa uno de los 12 huecos del Resumen y una retirada no es un «gasto negativo» |
| Cuenta conjunta: solo lo mío cuenta en mi mes | Contar todo lo que entra en la cuenta | Lo que pone mi pareja no sale de mi dinero; si contara, el restante del mes mentiría |
| Ahorro conjunto: cada uno en su hoja y el servidor suma las dos | Una hoja compartida con `IMPORTRANGE` | Con una hoja compartida, cada movimiento se escribiría en una tercera hoja y el Deshacer (que actúa sobre la hoja de quien pide) no podría quitarlo. Sumando, cada hoja sigue calculando su parte y su mes; el precio es que el progreso del objetivo, que depende del total conjunto, se calcula en el código con las mismas fórmulas que la hoja |
| Un servidor y una hoja por persona: el token decide la hoja | Una copia del proyecto de Apps Script para cada persona | Cada fase se hace una vez y sirve para todos. Todo abre la hoja por una sola función (`libro_()`), así que repartir la app entre dos hojas fue una línea más un token por persona. Su hoja es suya y la comparte conmigo como editora, porque el servidor corre como yo |
| El total ahorrado solo cuenta lo que ya ha pasado (fecha ≤ hoy); lo programado, aparte | Contar todas las filas, como al principio | Con aportaciones a un año vista, el total y el progreso del objetivo dirían que tengo un dinero que aún no está en la cuenta. La pregunta de la pestaña es «¿cuánto tengo de verdad?» |
| Ni una fórmula en la pestaña «Ahorros»; los totales, en «Objetivos» | Totales al pie de la propia pestaña | La v1 escribe cada fila nueva tras la última ocupada: una fórmula debajo la desplazaría (la misma lección de la fase 13) |
| Varias veces al mes como un valor en la regla y la clave «R011#2» solo cuando hay más de una vez | Un día concreto por vez, o una fila de Pagos por vez siempre | Sin días, el modelo es un número; con la clave nueva solo donde hace falta, las marcas antiguas siguen valiendo sin migrarlas |
| Editar cualquier gasto desde su línea en «Inicio», con el mismo editor | Alargar «Mis registros» o ponerle un buscador | «Inicio» ya es un índice de todos los gastos, cada uno en su mes: cualquiera queda a dos toques, sin una pantalla nueva que mantener |
| Las veces de un mes como una excepción aparte (mes + regla), que la fórmula de la hoja aplica | Cambiar las veces de la regla y acordarse de devolverlas, o dar de baja y crear otra regla | La regla dice lo habitual y la excepción, lo que pasó ese mes: cada dato en un sitio y nada que acordarse de deshacer. El precio fue revisar todo lo que daba por hecho que las veces eran las mismas cada mes (Pagos, el cambio de precio, los IDs reutilizados) |
| Cambiar cada cuánto se cobra un gasto cierra la regla y abre otra desde el próximo cobro | Cambiar el número de meses en la regla | La hoja cuenta desde el inicio: aparecerían cobros en meses pasados que nunca existieron |
| El importe de un mes, en la misma excepción que las veces; el cambio de precio, desde el día del cargo | Editar el importe de la regla un mes y devolverlo después; o tocar la v1 para que acepte «Desde» en el primer cargo | Lo habitual sigue en la regla y lo excepcional en su mes. La v1 ya aplicaba el precio nuevo desde el mismo día del cargo: solo rechazaba un «Desde» en el inicio de la regla (las que nacen de otro cambio de precio), y ese caso es una corrección, así que la v2 la hace sin tocar la v1 |
| Los gastos del banco pasan por una bandeja; solo se resuelve solo lo que coincide exactamente | Guardarlo todo automáticamente, o que lo empareje el modelo | Un importe y una fecha se comparan con reglas, gratis y siempre igual; el modelo solo entra donde hay ambigüedad |
| Gasto con formulario que reutiliza el guardado de los dictados | Una acción nueva en el servidor, o pasar el texto por Haiku | Una sola validación para todo; sin LLM, lo escrito no se reinterpreta |

## Latencia

Un dictado tarda **4,6 s de mediana** (4,1–5,7 s), medido tramo a tramo en 10 dictados reales: el servidor
devuelve su propio tiempo (`ms_servidor`) y el móvil resta ese dato del total.

| Tramo | Mediana | Peso |
|---|---|---|
| Apps Script: subida, arranque y redirección | 1,98 s | 43 % |
| Claude Haiku + validación | ~1,7 s | 37 % |
| Leer la hoja (contexto para Haiku) | ~0,4 s | 9 % |
| Groq Whisper | 0,36 s | 8 % |
| Resto del servidor | 0,23 s | 5 % |

**Medir antes de optimizar me ahorró un cambio inútil.** Mi plan era cachear el contexto de la hoja, porque
calculaba que costaba ~1 s. Pero esa cifra salía de restar dos medidas tomadas en condiciones distintas. Medido
directamente, cuesta ~0,4 s, así que la caché ahorraría ~0,3 s a cambio de tocar código estable de la v1.
Calentar Apps Script antes de dictar tampoco serviría: en frío tarda casi lo mismo que en caliente. Y el tamaño
del audio no cambia el tiempo de red. Lo que queda es el coste fijo de Apps Script (~2 s) y la variabilidad de
Haiku (con la misma frase, entre 1,3 y 6,5 s). Bajarlo de verdad exigiría sacar la API de Apps Script a otro
servidor, y para una app personal no compensa: lo dejé así a propósito.

En la pestaña «Inicio», un mes nuevo tarda ~3 s (detalle en [su sección](#pestaña-mes-la-hoja-como-única-fuente-de-verdad)); volver a uno ya
visto es instantáneo gracias a la caché, que se actualiza por detrás.

## Seguridad

- **Ningún secreto en el repositorio.** Las claves de Groq y Anthropic viven en las propiedades del script.
  El token de acceso se introduce en el móvil la primera vez y se guarda solo en ese dispositivo.
- **El servidor comprueba el token antes de hacer nada.**
- **Un token por persona, y el token decide la hoja.** Con el suyo, nadie abre la hoja de otro. Quitarle el acceso a
  alguien es borrar su token del servidor: deja de valer al momento.
- **En el ahorro conjunto solo se comparte el ahorro.** De la hoja de la otra persona el servidor solo lee sus pestañas
  de ahorro, nunca sus gastos, ingresos ni su mes. Lo garantiza el código, no los permisos de Google: el servidor corre
  como yo y es editor de las dos hojas.
- **Validación en el servidor**: no se confía en lo que llega del navegador ni en lo que devuelve el modelo.
- **La salida del modelo se pinta con `textContent`**, nunca con `innerHTML`.
- **Política de contenido (CSP).** La página solo ejecuta su propio código y solo se conecta con el servidor de Apps Script y consigo misma: aunque
  se colara código extraño, no podría ejecutarse ni mandar el token a otro sitio.
- **Tope diario de uso de la IA por persona** (150). Si alguien consiguiera un token, el gasto tendría un límite.
- **El servidor es solo una API.** Apps Script deja llamar desde el navegador a las funciones públicas si el proyecto sirve una
  página web; por eso retiré la de la primera versión.
- **Los errores no exponen claves, trazas ni las respuestas de Groq o Anthropic.**

## Limitaciones y siguientes pasos

- **Marcas poco comunes** («Glovo» → «Globo»). Una opción es comparar el concepto con los que ya existen en la hoja.
- **Ajustar el umbral de silencio** con más datos. La app lo sigue midiendo en el modo pruebas.
- **La latencia (~4,6 s) es sobre todo Apps Script y Haiku.** La medí y decidí no optimizarla: lo barato
  ahorraba ~0,3 s y lo que de verdad la bajaría (otro servidor) no compensa en una app personal.
- **Ampliar la evaluación** con otra voz y varias pasadas por configuración.
- **La primera visita a cada mes tarda ~3 s.** Los ya vistos salen al instante, pero la caché se borra al cerrar la app.
- **El Resumen tiene sitio para 12 categorías.** La app respeta el límite y avisa, pero ampliarlo es trabajo en la hoja.
- **Los pagos son informativos.** Marcar un cargo no cambia el restante; solo el pendiente de pagar.
- **Las veces al mes no se dictan.** El JSON que devuelve Haiku es el de la v1 y no tiene ese campo: un dictado crea el
  recurrente con 1 vez y las veces se cambian en «Mis registros» (o se ponen al crearlo con el formulario). Eliminar
  un recurrente y deshacerlo también lo devuelve con 1 vez (el Deshacer de la v1 solo conoce sus 13 columnas).

## Qué he aprendido

- **Medir antes de decidir.** El vocabulario parecía una buena idea y en la práctica empeoraba el modelo
  por defecto; sin evaluación no lo habría sabido.
- **Evaluar cómo falla un sistema, no solo cuánto acierta.** Un error que pregunta y uno que inventa
  cuentan igual en un porcentaje, pero no para quien usa la app.
- **El prompt de Whisper no son instrucciones.** Es texto que el modelo imita, y puede colarse en la salida.
- **Un LLM es una pieza más.** La fiabilidad sale de rodearlo de código que valida y de una persona que confirma.
- **Saber dónde está el coste.** La latencia estaba en la infraestructura (Apps Script), no en los modelos.
- **Los datos también son instrucciones.** La descripción de una categoría cambió cómo clasifica Haiku sin
  tocar su prompt.
- **Probar en el dispositivo real y medir.** El fallo del micrófono solo existía en el iPhone; medir el
  volumen durante el fallo descartó mi primera hipótesis y señaló al culpable (Web Audio abierto mientras grababa).

*Este repositorio empieza en la versión 2.20. El historial anterior (octubre–diciembre de 2026, unos 200 commits) está en uno
privado, porque las pruebas usaban datos reales.*

## Estructura y puesta en marcha

```
index.html              página: token, crear (dictar, nuevo gasto, ingreso o categoría), mes, ahorro, mis registros y ajustes
styles.css              estilos; colores como variables para tema claro y oscuro
tema.js                 elige el tema claro u oscuro antes de pintar
calendario.js           «Mes»: el calendario
depositos.js            depósitos de «Inicio»: icono, orden y movimiento
app.js                  lógica del cliente: grabación, vistas, llamadas a la API
config.js               URL del endpoint de Apps Script (no es secreta)
manifest.webmanifest    para instalarla en la pantalla de inicio
icons/                  icono (SVG fuente y PNG generados)
backend/Api.gs          doPost: enrutador de la API sobre las funciones de la v1
backend/Transcribir.gs  audio → texto con Groq Whisper y filtro de silencio
backend/Vocabulario.gs  vocabulario para Whisper (apagado por defecto tras la evaluación)
backend/Evaluacion.gs   evaluación con audios de Google Drive (se ejecuta desde el editor)
backend/Mes.gs          acción mes: lee el mes de la hoja y restaura Resumen!B1; probarMes() lo evalúa
backend/Categorias.gs   acción categoria: crea una categoría antes de «Otros»
backend/Renombrar.gs    acción renombrar: cambia el nombre de un gasto
backend/Pagos.gs        acción pagar: marca o desmarca un cargo fijo en la pestaña Pagos
backend/Ingresos.gs     acciones de ingresos: apuntar, editar, borrar y el arrastre del restante
backend/Previstos.gs    acción previsto: nómina y comisiones previstas de un mes
backend/Ahorros.gs      acciones de ahorro: movimientos, saldo inicial y objetivo
backend/Veces.gs        acción veces: recurrentes que se cobran varias veces al mes
backend/Guardar.gs      acción guardar_registro: un solo «Guardar cambios» con Deshacer compuesto
backend/Migraciones.gs  cambios en la hoja de cada fase (se ejecutan una vez desde el editor)
backend/Latencia.gs     medirLatencia(): cronometra cada tramo del dictado
backend/Usuarios.gs     varias personas: el token decide la hoja; plantilla, altas, bajas y migraciones en todas
docs/                   capturas del README
```

1. **Apps Script** (sobre el proyecto de la v1): crea un archivo por cada `.gs` de `backend/` con su contenido,
   ejecuta una vez desde el editor las migraciones de `Migraciones.gs` (`aplicarFase13` a `aplicarFase19`) y añade en las propiedades del script `GROQ_API_KEY`, junto a las de la v1
   (`TOKEN`, `ANTHROPIC_API_KEY`). Crea una implementación nueva como aplicación web.
2. **Frontend:** pon la URL `/exec` de la implementación en `config.js` y publica el repositorio con GitHub Pages.
3. **iPhone:** abre la página en Safari → Compartir → *Añadir a la pantalla de inicio*, y pega el token la
   primera vez.
4. **Evaluación (opcional):** crea `Evaluacion.gs`, sube los audios `01`…`30` a una carpeta de Drive, guarda
   su ID en la propiedad `CARPETA_EVALUACION` y ejecuta `evaluarAudios()`.

### Instalar para otra persona

La app es la misma para todos: misma URL de GitHub Pages y mismo servidor de Apps Script. Cada persona tiene su hoja y
su token, y el token decide en qué hoja trabaja ([`backend/Usuarios.gs`](backend/Usuarios.gs)).

1. **Plantilla (tú):** en el editor de Apps Script, ejecuta `crearPlantilla()`. Hace una copia de tu hoja sin ningún
   dato tuyo y te da su enlace. Revisa las descripciones de las categorías que salen en el registro (Haiku las lee
   para clasificar) y comparte la plantilla con ella **solo con permiso de lectura**.
2. **Su hoja (ella):** abre la plantilla → Archivo → *Hacer una copia*, en su Drive, con el nombre «Control de gastos
   — <su nombre>». Después la comparte contigo **como editora**: el servidor corre como tú y tiene que escribir en ella.
3. **Alta (tú):** en Configuración del proyecto → Propiedades del script, añade `ALTA_USUARIO` = `<su nombre>|<ID de
   su hoja>` (el ID es lo que va entre `/d/` y `/edit` en su enlace) y ejecuta `altaUsuario()`. Comprueba que el
   servidor puede escribir en su hoja y que tiene la estructura de la tuya, y enseña su token **una sola vez**:
   guárdalo en tu llavero.
4. **El token, de forma segura:** por AirDrop o con una contraseña compartida del llavero de iCloud. Nunca por
   WhatsApp ni por un chat. Ella lo guarda en su llavero.
5. **Su iPhone (ella):** abre en Safari la misma URL de la app → Compartir → *Añadir a la pantalla de inicio*, y pega
   su token.
6. **Lo suyo (ella, en la app):** su nómina prevista («Inicio» → toca el Ingreso → «Cambiar previsto», con «También los
   meses siguientes»), sus categorías y sus gastos recurrentes.
7. **Prueba:** un gasto por voz → aparece en su hoja y no en la tuya.

Para quitarle el acceso, `BAJA_USUARIO` = `<su nombre>` y `bajaUsuario()`: su token deja de valer al momento y su
hoja no se toca. Desde esta fase, **toda migración se aplica en todas las hojas** (`enTodasLasHojas_`, en la tuya, en
la plantilla y en la de cada persona).

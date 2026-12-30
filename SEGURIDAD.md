# Repaso de seguridad

Se pasa en cada versión grande y siempre que cambie el servidor, los permisos o la clave de acceso. La pregunta de fondo: ¿qué
puede hacer alguien que solo tenga el enlace? Que todo salga bien no demuestra que la app sea segura: la lista no lo cubre todo.

Último repaso: 28 dic 2026.

| Prueba | Cómo se comprueba | Resultado |
|---|---|---|
| Entrar sin permiso | Petición sin token, con uno inventado y abrir la dirección del servidor en el navegador | Bien: responde `token` y la página antigua no existe (`doGet` retirado) |
| Ver datos de otra persona | Leer `identificar_` (`Usuarios.gs`): la hoja la decide el token, nunca un dato de la petición | Bien |
| Claves a la vista | Buscar claves en los archivos y en todo el historial de Git | Bien: ninguna |
| `.env` en Git | Buscarlo en el historial | Bien: la app no usa ninguno |
| Cantidades no válidas | Importes, fechas y veces se validan en el servidor | Bien en el código de este repositorio |
| Límite de uso | `contarUsoIA_` (`Api.gs`): 150 usos de IA por persona y día, contados con cerrojo | Bien |
| Adivinar el token | 40 caracteres hexadecimales al azar, comparados sin atajos | Bien. No hay bloqueo por intentos |
| Engañar a la IA | Lo que propone el modelo se valida y no se guarda sin confirmar | Bien |
| Código en un texto | Nada de `innerHTML`; la CSP bloquea lo incrustado | Bien |
| Fórmulas en la hoja | Un nombre no puede empezar por `=`, `+`, `-` ni `@` | Bien en el código de este repositorio |
| Conexión con el banco (fase 27) | Leer `Banco.gs`: solo pide movimientos; la clave está en las Propiedades y no sale en los errores; el código de vuelta va atado a un estado al azar | Bien: conectado con el banco real, solo lectura (28 dic 2026) |
| Movimientos del banco (fase 28) | Leer `Bandeja.gs` y `textoBanco_`: el texto se limpia antes de ir a una celda, a la IA solo le llegan comercios (nunca Bizum, transferencias, importes ni la cuenta) y nada nuevo se guarda sin confirmar | Bien en el código (28 dic 2026) |
| Datos guardados en el móvil (fase 35) | Leer `datos.js`: la copia de lo último que se vio está en el almacenamiento de la app, junto al token, que ya daba acceso a todo. Se borra al quitar o cambiar el token | Bien: quien pueda abrir la app en el móvil desbloqueado ve lo mismo que antes |
| Archivos subidos | Solo audio, con lista de formatos y tamaño máximo | Bien |

No aplican: precios, pagos, cupones, roles al registrarse y SQL.

## A mano, en Apps Script
- **Gestionar implementaciones:** solo una activa, la que usa la app.
- **Ejecuciones:** ninguna función que no reconozcas y que no sea `doPost`.

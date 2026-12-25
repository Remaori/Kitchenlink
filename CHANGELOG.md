# Cambios

Los cambios importantes de cada versión de KitchenLink. El formato sigue
[Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y las versiones siguen
[Versionado Semántico](https://semver.org/lang/es/).

## [Sin publicar]

### Agregado

- **Logo de KitchenLink:** un plato visto desde arriba con dos eslabones (la cocina conectada), en el morado de la
  aplicación. Está en el inicio de sesión, el menú lateral, la pestaña del navegador y la portada del documento de
  pruebas (`frontend/public/favicon.svg` y `logo.svg`).

### Cambiado

- **Reportes entre dos fechas** (revisión del 25 nov): en lugar de Hoy, Semana y Mes, el reporte se pide "Desde …
  Hasta …" (de 1 a 92 días) y la base lo consulta con `BETWEEN`: sirve para una semana, un fin de semana o una
  catorcena. Todo el reporte usa el periodo (indicadores, gráfica, productos, cancelaciones y rotación) y se compara
  contra el periodo anterior del mismo largo; un solo día se sigue comparando contra ayer. El CSV lleva el periodo.
- **La gráfica de ventas:** un día va por hora y varios días por día, con el nombre del día ("mié 16") para
  distinguir entre semana y fin de semana; el subtítulo da el total y el promedio diario, y una línea discreta marca
  ese promedio. Sin ventas dice "Sin ventas en este periodo", y al cambiar de fechas no parpadea.
- **Documento de pruebas:** portada de documento técnico, con los autores, y la hora real de la corrida.

### Corregido

- Las barras de la gráfica de ventas no nacían en el $0: una clase `.columna` de administración las levantaba.
- En Firefox, los botones de fecha (Reportes, Reservaciones, historial de Comandas e Historial de ventas) no abrían
  el calendario. Ahora lo abren con un clic en cualquier navegador.
- Después de 5 intentos fallidos, el aviso dice "pide al gerente que restablezca tu contraseña", pero restablecerla
  no quitaba el bloqueo: había que esperar los 15 minutos. Ahora, al restablecerla, la persona entra con la temporal.
- `npm run db:instalar` borraba todos los datos si la base ya estaba instalada, aunque no se pidiera `--recrear`. Ahora
  se detiene sin tocarlos y dice cómo respaldarla y recrearla.

### Seguridad

- **Dependencias con vulnerabilidades conocidas:** `npm audit` pasa de 10 a 0. La crítica era de Vite 8.3.2
  (CVE-2026-140097, ahora 8.4.6): con `npm run dev:red`, cualquier equipo de la misma red podía ejecutar código en la
  laptop. Otras permitían tirar la API (`body-parser`, `ws` y `engine.io`). Después de traer este cambio hay que
  correr `npm install`.
- **Cuentas de demostración:** la guía de instalación en el restaurante (sección 8) ahora empieza por instalar la base
  sin ellas, porque su contraseña es pública. Si la API arranca en producción y alguna la sigue usando, lo avisa en la
  terminal.
- **Nadie da lo que no tiene:** un rol con solo «Administrar usuarios» podía crear a un Gerente, o restablecerle la
  contraseña al que ya hay y entrar como él; uno con solo «Administrar roles y permisos» podía marcarse las 17
  casillas. Ahora solo se asignan roles, se marcan casillas y se administran cuentas con permisos que el propio rol
  tiene. Para el Gerente no cambia nada.
- **Firewall de Windows:** la regla de la guía abría todos los puertos de Nginx y de Node.js, también en redes
  públicas. Ahora abre solo los de la aplicación, en redes privadas y a equipos de la misma red. Quien ya la haya
  agregado tiene que borrarla (guía, 8.2).

## [1.0.0-beta.1] · 2026-11-25

Hito «Software en beta»: los 14 casos de uso del diseño están liberados.

### Agregado

- **Menú, categorías y productos:**
  - categorías con "Se prepara en" (cocina o barra) y su orden en el menú;
  - productos con precio exacto, que se quitan del menú y se regresan sin borrarse;
  - 86 con motivo: el producto sigue en el menú pero ya no se puede capturar;
  - la misma pantalla es el "Menú" del mesero (solo consulta) y "Productos 86" de cocina.
- **Crear mesa:** número ("7" es la Mesa 07), capacidad de 1 a 30 y zona; edición, baja y reactivación.
  La capacidad no baja de una reservación ya hecha.
- Los cambios del menú y de las mesas quedan en la bitácora.
- **Historial de 86** (revisión del 21 oct): el 86 tiene su propia tabla. Cada vez que un producto se agota
  queda el motivo, desde cuándo y quién lo marcó, y al quitarlo, cuándo y quién lo regresó. El gerente y
  cocina lo ven en la pestaña "Historial de 86".
- **Reservaciones:** agenda del día, nueva reservación con la mesa sugerida, confirmar, marcar llegada y
  cancelar. Si el cliente no llega dentro de la tolerancia pasa solo a "No se presentó" (se revisa cada
  minuto) y, si llega tarde, entra a la lista de espera.
- **Lista de espera:** grupos en orden de llegada con su tiempo de espera; asignar mesa respetando las
  reservaciones y el tamaño de la mesa.
- **Operaciones de mesas:** bloquear y desbloquear con motivo; en "Mis mesas" el mesero cambia su comanda de
  mesa o de personas.
- **Comandas:** abrir la comanda de una mesa (el mesero, o el gerente a nombre de alguien), capturar por tiempos
  y con nota, enviar a cocina y barra (cada envío nuevo es un pedido adicional), entregar lo que está listo y
  pedir la cuenta. Transferir la comanda y cancelar un producto o la comanda con motivo y autorización del
  gerente.
- **Panel de cocina y de barra:** tarjetas por envío en Por preparar, En preparación y Listo, con la nota de
  mesa, los minutos y un aviso cuando llega un envío nuevo. El mesero ve en Mis mesas lo que tiene listo por
  entregar.
- **Historial de comandas** (revisión del 11 nov): en Comandas, la pestaña "Historial del día" muestra las
  comandas de cualquier día, abiertas, cerradas y canceladas, con lo cobrado y a qué hora terminaron. Nada se
  borra: cada una conserva sus envíos, pagos, cancelaciones y movimientos. El mesero ve las suyas.
- **Monitoreo de mesas** (revisión del 11 nov): 04 · Mesas suma los contadores (Total, Libres, Ocupadas,
  Reservadas y Bloqueadas), los filtros, el estado de cada mesa en tiempo real y el detalle de cada tarjeta con
  las comandas de hoy en esa mesa.
- **Gestión de pagos y cobro** (revisión del 18 nov, pantalla 07):
  - abrir caja con el fondo inicial y el turno (un corte abierto por cajera);
  - las mesas que pidieron la cuenta, con su pre-ticket para imprimir o cancelar (la comanda vuelve a
    Abierta y el mesero puede agregar);
  - cobro en efectivo (con el cambio), tarjeta o transferencia (con su referencia). Varios pagos dividen la
    cuenta; al cubrir el total se genera el ticket y la mesa queda libre;
  - arqueo de caja sin cerrar el corte, y "Cuentas abiertas" para ver todas las mesas con comanda;
  - impresión en la impresora térmica de la red (ESC/POS) o, sin ella, desde el navegador en tamaño de ticket.
- **Historial de ventas** (revisión del 25 nov, pantalla 08):
  - las ventas del día por método (efectivo, tarjeta y transferencia) y lo cancelado;
  - los tickets del día con su vista previa, para reimprimir o exportar a CSV (se abre en Excel con acentos);
  - los cortes Z: fondo, lo cobrado por método, el efectivo esperado, el contado y la diferencia. "Generar corte
    Z" cierra el corte; con una cuenta cobrada a medias no se puede, y un corte cerrado ya no cambia;
  - los cortes por mesero: cuentas, comensales y lo cobrado de las mesas de cada uno.
- **Supervisión y reportes** (revisión del 25 nov, pantalla 10): ventas del día, comensales, ticket promedio,
  rotación de mesas y cancelaciones, contra ayer; ventas por hora o por día (semana y mes); los 5 productos más
  vendidos; el reporte de cancelaciones (quién pidió y quién autorizó) y el tiempo de rotación por mesa (Óptimo,
  Alto o Crítico). Todo se calcula de las comandas, los pagos y las cancelaciones, y se exporta a CSV.
- **Tiempo real** (Socket.IO): cuando cambia una comanda, una mesa, una reservación o el panel de cocina, las
  pantallas abiertas se actualizan al instante, sin recargar. El aviso solo dice qué cambió y cada pantalla
  vuelve a pedir sus datos con su sesión. Si se pierde la conexión, se refrescan solas cada 20 a 60 s.
- **Reloj de demostración** (`npm run demo`): la aplicación arranca a la hora de los datos de demostración
  (22 sep, 19:09), como las pantallas del diseño.
- Los nombres de clientes solo aceptan letras, el teléfono pide 10 dígitos y se guarda con un solo formato, y
  una fecha que no existe se rechaza.
- **Hora de la aplicación:** la da el servidor en cada respuesta, para que los minutos de espera y las
  tolerancias se vean igual en todas las tablets.
- **Pruebas automáticas:** pasan de 71 a 188, incluidas peticiones al mismo tiempo en el menú, las mesas, la
  recepción y las comandas, el reloj de demostración y el tiempo real con dispositivos conectados.
- **Pruebas de validación en pantalla** (`npm run e2e:validacion`): Microsoft Edge recorre solo 37 casos y
  guarda una captura de cada uno. Los resultados del menú, las mesas, la recepción y las operaciones de mesas,
  con sus capturas, están en `docs/PRUEBAS_DE_VALIDACION.md`.
- **Pruebas de caja negra por caso de uso** (`npm run e2e:caja-negra`): 136 casos para los 14 casos de uso,
  diseñados con clases de equivalencia, valores límite (incluido escribir de más en los formularios principales),
  escenarios, excepciones, transiciones de estado y permisos por rol. Se ejecutan solos en el navegador y arman
  `docs/PRUEBAS_CAJA_NEGRA.pdf`, con los datos que se ingresaron (los inválidos a propósito marcados), el
  resultado esperado y el obtenido, y una captura por caso. El documento crece con cada revisión
  (`npm run e2e:caja-negra:ui` las muestra en vivo, paso a paso).
- **Pruebas de seguridad** (revisión del 18 nov), en el mismo documento: 22 casos que intentan romper el
  sistema a propósito: inyección SQL, código escondido en los textos, sesiones falsas o cerradas, acciones sin
  permiso, la comanda de otro mesero, datos enormes y fuerza bruta. Casi todas mandan la petición directo a la
  API, como un atacante, y su evidencia es la petición y la respuesta.
- Diagrama entidad-relación actualizado (20 tablas y 35 relaciones).
- **Respaldo de la base** (`npm run db:respaldar`): copia completa con `pg_dump` en `backend/respaldos/` o en
  la carpeta que se indique (el disco externo). Cómo programarla cada noche y cómo restaurar:
  `docs/GUIA_ENTORNO.md`, sección 8.4.

### Cambiado

- **Registrar pago sin caja abierta** (revisión del 18 nov): el botón seguía gris sin explicar por qué. Ahora,
  junto a él, dice "Para registrar pagos, primero abre tu caja con «Abrir caja», arriba: cada quien cobra en
  su propia caja."
- **Límites de lo que se escribe** (revisión del 18 nov): los campos de texto, de dinero y de número
  dejan de aceptar más al llegar a su máximo (usuario 40, contraseña 72, montos 14, teléfonos 20, personas 3…). El inicio de sesión
  rechaza un usuario o una contraseña más largos sin buscarlo ni contarlo como intento fallido.
- **Reservaciones sin empalmes con la mesa ocupada** (revisión del 11 nov): una reservación ya no aparta una
  mesa con un grupo sentado antes de que termine su servicio (2 h desde que se sentó o se abrió la comanda).
  La base la rechaza ("La mesa 08 está ocupada y se libera hacia las 20:45: elige otra mesa u otra hora.") y
  en el formulario esa mesa sale deshabilitada con hasta qué hora está ocupada.
- **Número de mesa** (revisión del 21 oct): solo enteros del 1 al 999, sin letras ni signos; la base también
  lo exige. Desde la revisión del 11 nov el campo solo deja escribir dígitos: las letras, los signos y el punto
  ni siquiera entran.
- **En tablet:** la columna de acciones de las tablas queda siempre a la vista (con una sombra cuando la
  tabla se desliza), los permisos de un rol se acomodan en dos columnas y los botones del encabezado ya no se
  parten en dos renglones.
- **Al tocar:** los botones responden al presionarlos y, en pantallas táctiles, los enlaces se pueden tocar
  con más holgura sin verse distintos.
- **Transiciones cortas:** las ventanas y el aviso de "listo" entran y salen suave, sin mover la pantalla de
  golpe. Si el sistema pide reducir el movimiento, no se anima nada.
- Con el teclado, el foco se marca igual en todos los botones y enlaces.

### Corregido

- Un texto más largo que su columna, un número que no cabe o una petición de más de 100 KB respondían "Ocurrió
  un error en el servidor". Ahora explican qué pasó (400 o 413).
- Si otro mesero pedía la cuenta de una comanda ajena con productos sin enviar, se le decía eso antes de
  rechazarlo. Ahora la base revisa primero quién la pide.
- "No existe ese mesa": cada registro que no existe se nombra con su artículo ("No existe esa mesa.").
- Un precio escrito con coma decimal ("12,50") se guardaba como $1,250.00: ahora se rechaza y se pide como
  12.50. La coma solo separa miles ("1,250.50").
- Un campo de números enteros aceptaba "1e1" (como 10), "4.0" o "+4".
- **Peticiones al mismo tiempo en usuarios y roles:**
  - dos gerentes que se daban de baja entre sí a la vez podían dejar el sistema sin Gerente activo, o
    trabarse y mostrar un error del servidor;
  - un rol podía quedar dado de baja con un usuario recién asignado;
  - el mismo usuario o rol creado dos veces a la vez quedaba repetido o mostraba un aviso genérico;
  - si el gerente restablecía una contraseña justo cuando la persona entraba con la anterior o la
    cambiaba, el restablecimiento podía perderse.
- **Límite de intentos:** muchos intentos de inicio de sesión al mismo tiempo pasaban todos antes de que el
  límite los contara.
- Un bloqueo mutuo en la base ahora se explica ("Vuelve a intentarlo") en lugar de un error del servidor.
- Cuando la sesión vencía (a las 12 h), la pantalla seguía abierta y cada botón fallaba con "Inicia sesión
  para continuar.". Ahora regresa al inicio de sesión con ese aviso.
- El alta y la edición de usuarios aceptaban "123" como nombre y "+++++++" como teléfono. Ahora siguen las
  mismas reglas que recepción: solo letras, y 10 dígitos guardados como "55 1234 5678".
- Con `NODE_ENV=production`, la cookie de sesión solo viaja por HTTPS aunque falte `COOKIE_SECURE=true`.
- En Windows, detener `npm run dev` con Ctrl+C dejaba la API encendida y el puerto 3000 ocupado.

## [0.2.0] · 2026-10-14

### Agregado

- **Administración de usuarios:**
  - lista con búsqueda y filtros por rol y estado;
  - alta con contraseña temporal y edición;
  - restablecimiento de contraseña;
  - baja y reactivación, e historial de la cuenta.
- **Roles y permisos:** 17 permisos agrupados en 7 áreas. Los roles se crean, editan, dan de baja y
  reactivan. El rol Gerente es del sistema y está protegido.
- **Menú lateral por permisos:** cada persona ve los módulos según los permisos de su rol, y los cambios
  aplican desde su siguiente acción.
- **Protecciones del gerente:** nadie se da de baja a sí mismo, ni cambia su propio rol, ni restablece su
  propia contraseña, y el sistema nunca se queda sin un Gerente activo.
- **Validación de los casos de uso de seguridad:** 20 casos, con capturas de evidencia
  ([docs/PRUEBA_TEMPRANA_VALIDACION.md](docs/PRUEBA_TEMPRANA_VALIDACION.md)).
- **Integración continua:** en cada push y Pull Request corren las pruebas contra PostgreSQL 16 y se
  compila la aplicación.
- **Pruebas automáticas:** pasan de 30 a 63.
- **Documentación para el equipo:** arquitectura con diagramas, guía para contribuir y plantilla de Pull
  Request.

### Cambiado

- El inicio de sesión muestra la versión real del sistema.
- El README describe el software e incluye capturas.
- Se acepta PostgreSQL 16 o superior.
- Guía de entorno: Nginx en cualquier carpeta, certificado con varias IP y permisos del firewall por tipo
  de red.

### Corregido

- En Edge, el cambio de contraseña mostraba dos botones para ver la contraseña.
- "Crear usuario" se podía presionar antes de recibir la contraseña temporal.
- En el historial de una cuenta, el cambio de estado aparecía debajo de su causa.
- En las ventanas de confirmación, la tecla Tab podía sacar el foco hacia la página de atrás.

## 0.1.0 · 2026-10-05

### Agregado

- Estructura del repositorio y guía de entorno para Windows y Ubuntu.
- **Base de datos:**
  - esquema v3: 19 tablas, 22 vistas y 27 triggers;
  - rol de la aplicación con permisos mínimos;
  - datos de demostración y prueba de coherencia con 168 verificaciones.
- API en Express con conexión a PostgreSQL y verificación de conectividad (24 verificaciones).
- **Inicio de sesión:**
  - JWT en una cookie `HttpOnly` y contraseñas con bcrypt;
  - cambio de contraseña obligatorio;
  - límite de intentos fallidos.
- Pantallas de inicio de sesión y cambio de contraseña.
- Configuración de Nginx con HTTPS local.
- 30 pruebas automáticas.

[Sin publicar]: https://github.com/Remaori/Kitchenlink/compare/v1.0.0-beta.1...HEAD
[1.0.0-beta.1]: https://github.com/Remaori/Kitchenlink/releases/tag/v1.0.0-beta.1
[0.2.0]: https://github.com/Remaori/Kitchenlink/releases/tag/v0.2.0

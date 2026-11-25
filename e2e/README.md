# Pruebas de pantalla (de punta a punta)

`npm test` revisa la API y la base. Estas pruebas revisan lo que ve cada persona: un navegador real
(Microsoft Edge) usa la aplicación compilada como en el restaurante, con varios dispositivos a la vez.

```bash
npm run e2e                          # desde la raíz del repositorio (la primera vez instala Playwright)
npm run reporte --prefix e2e         # el reporte de la última corrida, con capturas si algo falló
```

## Qué revisan

| Archivo | Recorrido |
|---|---|
| `01-sesion.spec.js` | Entrar con usuario y contraseña; contraseña equivocada; un mesero sin «Usuarios y roles» ve «Sin acceso»; cerrar sesión; si la cookie venció, la siguiente acción regresa al inicio de sesión |
| `02-usuarios.spec.js` | El gerente da de alta a una mesera (02b); ella entra con su temporal, crea su contraseña (01b) y queda Activa |
| `03-servicio.spec.js` | Una mesa de principio a fin: el mesero abre la comanda y envía, a cocina le aparece la tarjeta sola, la prepara y la marca lista, el mesero entrega y pide la cuenta, a caja le aparece en "Por cobrar", cobra en efectivo y el corte Z cuadra |

En `03-servicio` nadie recarga la página y cada espera es de 5 s, menos que el respaldo de 20 a 30 s de las
pantallas: si la tarjeta o la cuenta aparece, fue por el aviso en tiempo real.

## Pruebas de validación (con la ventana visible)

```bash
npm run e2e:validacion                     # desde la raíz: Edge se abre y recorre los casos solo
E2E_LENTO=0 npm run e2e:validacion         # a velocidad normal (por omisión espera 450 ms entre acciones)
E2E_OCULTO=1 npm run e2e:validacion        # sin ventana
```

Recorren la aplicación como una persona: escriben, hacen clic y esperan el texto exacto que dice el diseño;
si no aparece en 5 s, el caso falla. Al terminar cada caso guardan su captura en `evidencias/` (`PV-01.jpg`…,
o `PV-xx-falla.jpg`) y lo obtenido en `evidencias/<archivo>.json`. Van en orden: cada archivo sigue la base que
dejó el anterior.

| Archivo | Casos | Revisión |
|---|---|---|
| `validacion/01-prueba-temprana.spec.js` | PV-01 a PV-20 · Iniciar sesión y Administrar roles. Es el script de la prueba del 8 oct ([docs/PRUEBA_TEMPRANA_VALIDACION.md](../docs/PRUEBA_TEMPRANA_VALIDACION.md)); PV-03, 05, 08, 09 y 10 no se ven en pantalla y los revisa `backend/test/autenticacion.test.js` | 14 oct |
| `validacion/02-menu-y-mesas.spec.js` | PV-21 a PV-32 · catálogo, producto con precio exacto, precio mal escrito, asignar y quitar 86 con su historial, el menú del mesero, crear mesa, número solo entero, "7" = Mesa 07, capacidad contra una reservación, baja y reactivación | 21 oct |
| `validacion/03-recepcion-y-operaciones.spec.js` | PV-33 a PV-42 · agenda, nueva reservación, datos que no son (nombre con números, teléfono sin dígitos, "1e1" personas), hora que ya pasó, lista de espera, bloquear y desbloquear una mesa, cambiar personas y cambiar mesa | 28 oct |

Usan la misma base, API y app compilada que las demás pruebas de pantalla (`validacion.config.js`). Ayudantes
compartidos (ventana, captura, entrar y salir): `validacion/comun.js`.

## Pruebas de caja negra por caso de uso (con su documento)

```bash
npm run e2e:caja-negra                                 # desde la raíz: corre los casos y arma docs/PRUEBAS_CAJA_NEGRA.pdf
E2E_OCULTO=1 E2E_LENTO=0 npm run e2e:caja-negra        # sin ventana y a velocidad normal (unos 3 min)
npm run e2e:caja-negra:ui                              # en vivo: la lista de casos, cada paso y la pantalla al momento
node caja-negra/documento.js                           # desde e2e/: volver a armar el PDF con la última corrida
```

Un archivo por caso de uso, de `caja-negra/01-iniciar-sesion.spec.js` a `caja-negra/14-supervision-y-reportes.spec.js`,
en el orden del cronograma, y al final `caja-negra/15-seguridad.spec.js` con las pruebas de seguridad. Cada caso
declara su técnica (clase válida o inválida, valor límite, escenario principal o alterno, excepción, transición de
estado o permisos por rol), los datos que se ingresan (los inválidos a propósito van marcados), los pasos y el
resultado esperado, y se ejecuta en la ventana como una persona. Al terminar, `caja-negra/documento.js` arma el PDF:
portada (en blanco), control de versiones, técnicas, entorno, resumen, y por caso de uso su tabla de clases de
equivalencia y una ficha por caso con su captura; luego las pruebas de seguridad y, al final, la matriz de cobertura.

- **Cómo funcionan, con el diagrama del flujo** (para explicarlo): [docs/PRUEBAS_CAJA_NEGRA.md](../docs/PRUEBAS_CAJA_NEGRA.md).
- **Escribir de más.** Un caso de valor límite teclea más caracteres de los permitidos (`escribirDeMas` en
  `caja-negra/comun.js`) y revisa que el campo se detenga en su máximo: inicio de sesión, roles, usuarios, productos,
  mesas, reservaciones, lista de espera y pagos.
- **Pruebas de seguridad ("con malicia").** Los tipos de ataque están en `ATAQUES` (`caja-negra/casos-de-uso.js`)
  y sus casos (CS-xx-yy) en `15-seguridad.spec.js`. Casi todos mandan la petición directo a la API, sin la
  pantalla (`clienteApi` y `pedir`), y `mostrarPeticiones` deja como captura la petición y la respuesta. Van al
  final para no cambiar los datos de los casos de uso; la fuerza bruta, al último (deja a `dbenitez` bloqueado
  15 minutos en esa API de pruebas).
- **Se actualiza con cada revisión.** Los casos de uso que todavía no se revisan salen como Pendientes, con sus
  casos ya diseñados.
- **Control de versiones.** Una corrida completa (no la del modo en vivo, que es solo para ver) reemplaza
  `docs/PRUEBAS_CAJA_NEGRA.pdf` y anota su revisión en `caja-negra/historial.json`. Una corrida de un solo archivo
  o con `--grep` deja el PDF en `evidencias-caja-negra/` y no toca el de `docs/`.
- **Evidencias de la corrida** (capturas, `resultados.jsonl`, el HTML del documento): `evidencias-caja-negra/`,
  que no se sube.
- **Portada.** La primera página sale en blanco, sin número, para personalizarla aparte.
- **Que la computadora no se suspenda** mientras corre: con la tapa cerrada, las pruebas se congelan y fallan.
- Los intentos fallidos de inicio de sesión de toda la corrida suman 15 (8 de los casos de uso, 2 de inyección SQL
  y 5 de fuerza bruta), por debajo de los 20 que bloquean al equipo.

## Cómo funcionan

- **Base aparte.** Cada corrida borra e instala `kitchenlink_e2e` con los datos de demostración
  (`preparar-base.mjs`). La base de desarrollo no se toca.
- **Puertos aparte.** La API de las pruebas escucha en `127.0.0.1:3100` y la app compilada en
  `localhost:4180`, así que se pueden correr con `npm run dev` encendido. Playwright las levanta y las apaga.
- **A la hora de las pantallas.** El reloj de la API queda detenido el 22 de septiembre a las 19:09, como
  `npm run demo`.
- **Navegador.** Usa el Edge de Windows, sin descargar nada. En otro equipo: `E2E_NAVEGADOR=chrome`, o
  `npx playwright install chromium` y `E2E_NAVEGADOR=chromium`.
- **En orden.** Un solo navegador a la vez (`workers: 1`): las pruebas comparten la base, como un turno.

Si una prueba falla, `resultados/` guarda la captura de la pantalla y un *trace* para ver paso a paso qué
pasó (`npx playwright show-trace <archivo>`).

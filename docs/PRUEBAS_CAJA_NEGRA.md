# Pruebas de caja negra · cómo funcionan

Cada caso de uso tiene sus casos de prueba de caja negra, diseñados con clases de equivalencia, valores límite,
escenarios, excepciones, transiciones de estado y permisos por rol. Se ejecutan solos en un navegador real y al
terminar arman el documento [PRUEBAS_CAJA_NEGRA.pdf](PRUEBAS_CAJA_NEGRA.pdf), con una captura por caso.

El mismo documento trae las **pruebas de seguridad**: casos que intentan romper el sistema a propósito (inyección
SQL, código escondido en los textos, sesiones falsas, acciones sin permiso, la comanda de otro mesero, datos
enormes y fuerza bruta). Casi todos mandan la petición directo a la API, como lo haría un atacante, y su evidencia
es la petición y la respuesta del servidor.

## Cómo se ejecutan

| Comando (desde la raíz) | Para qué |
|---|---|
| `npm run e2e:caja-negra` | Corre todos los casos con la ventana del navegador visible y arma el PDF |
| `npm run e2e:caja-negra:ui` | **En vivo:** abre la lista de casos; con ▶ se ejecutan y se ve cada caso palomearse, cada paso y la pantalla de la aplicación en tiempo real. Es solo para ver: no cambia el PDF |
| `E2E_OCULTO=1 E2E_LENTO=0 npm run e2e:caja-negra` | Igual que el primero, sin ventana y rápido (unos 3 min) |

En una computadora sin Microsoft Edge se antepone `E2E_NAVEGADOR=chromium`. En el modo en vivo conviene correr
todos con el ▶ de arriba: los casos van en orden y cada uno parte de lo que dejó el anterior.

## El flujo

```mermaid
flowchart TD
  A["npm run e2e:caja-negra"] --> B["caja-negra.config.js<br/>base nueva kitchenlink_e2e + API + aplicación compilada<br/>reloj de la aplicación: 22 sep, 19:09"]
  B --> C["Navegador real (Playwright)<br/>los casos de 01 a 14, en orden,<br/>y al final las pruebas de seguridad"]
  C --> F["Se ejecuta como una persona:<br/>escribe, hace clic y espera el texto"]
  F --> G{"¿Aparece el resultado<br/>esperado en 5 s?"}
  G -- "sí" --> H["Pasa"]
  G -- "no" --> I["Falla"]
  H --> J["Captura CN-xx-yy.jpg<br/>y resultados.jsonl"]
  I --> J
  J --> K["documento.js"]
  K --> L["docs/PRUEBAS_CAJA_NEGRA.pdf"]
  K --> M["historial.json<br/>control de versiones"]
```

## Qué hace cada pieza

| Pieza | Archivo |
|---|---|
| Configuración: base, API, aplicación y el documento al final | `e2e/caja-negra.config.js` |
| Los 14 casos de uso (descripción, actores y pantallas), las técnicas y los tipos de ataque | `e2e/caja-negra/casos-de-uso.js` |
| Los casos de prueba: técnica, datos (válidos o inválidos a propósito), pasos, resultado esperado y cómo se ejecuta | `e2e/caja-negra/01-iniciar-sesion.spec.js` … `14-supervision-y-reportes.spec.js` |
| Las pruebas de seguridad, con las peticiones directas a la API | `e2e/caja-negra/15-seguridad.spec.js` |
| El motor: ejecuta cada caso, toma la captura y guarda el resultado; también teclea de más y manda peticiones a la API | `e2e/caja-negra/comun.js` |
| Arma el PDF con los resultados y las capturas | `e2e/caja-negra/documento.js` |
| Una fila por revisión para el control de versiones | `e2e/caja-negra/historial.json` |
| Capturas y resultados de la última corrida (no se suben) | `e2e/evidencias-caja-negra/` |

## Cómo se decide el resultado

- **Pasa** si el resultado esperado aparece en pantalla, con el texto exacto, en menos de 5 segundos.
- **Falla** si no aparece; la captura guarda cómo quedó la pantalla.
- En las pruebas de seguridad, **pasa** si el sistema se defiende: rechaza el ataque, no guarda nada indebido y
  sigue funcionando.
- **Pendiente**: casos de uso que se revisan en una fecha posterior. Ya están diseñados con la especificación de
  su caso de uso.
- La base de pruebas es aparte y se instala nueva en cada corrida: la base de desarrollo no se toca.

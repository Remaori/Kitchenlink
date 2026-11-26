# Supervisión y reportes (pantalla 10)

Tarea del cronograma: **Codificación de Supervisión y reportes** (24–25 nov · se revisa el mié 25 nov, hito
beta). Permiso: «Consultar reportes».

```
10 Supervisión y reportes ── Periodo: Desde · Hasta (de 1 a 92 días) · Exportar reporte (CSV)
   ├─ Ventas · Comensales · Ticket promedio · Rotación de mesas · Cancelaciones (contra el periodo anterior)
   ├─ Ventas por hora (un día: 12 a 23 h) · por día (varios días: total, promedio diario y su línea)
   │     pasar el cursor o el foco: detalle · "Ver como tabla"
   ├─ Ventas por producto ── top 5 del periodo
   ├─ Reporte de cancelaciones ── producto, mesa, motivo, quién pidió y quién autorizó, monto, cuándo
   └─ Tiempo de rotación de mesas ── promedio por mesa: Óptimo · Alto · Crítico
```

## Rutas de la API

| Método y ruta | Qué hace |
|---|---|
| `GET /api/reportes?desde=AAAA-MM-DD&hasta=AAAA-MM-DD` | Indicadores del periodo y del anterior, barras, top 5, cancelaciones y rotación. Sin fechas: hoy |
| `GET /api/reportes/exportar?desde=&hasta=` | El mismo reporte en CSV (`reporte-2026-09-16_a_2026-09-22.csv`) |

## Decisiones (y por qué)

**Todo sale de vistas** (`v_resumen_dia`, `v_ventas_por_hora`, `v_ventas_por_producto`, `v_cancelaciones`,
`v_rotacion_mesas`): los reportes no se guardan, se calculan de las comandas, pagos y cancelaciones.

**Rotación con niveles de Configuración**: hasta 60 min es Óptimo, hasta 90 Alto, más es Crítico
(`reporte.rotacion_optima_min` y `reporte.rotacion_critica_min`).

**La gráfica**: una sola serie (sin leyenda; el título dice qué es), barras de máximo 24 px con la punta
redondeada, la más alta con su valor, detalle al pasar el cursor y una vista en tabla. Sin librerías
externas (la app funciona sin internet).

**Entre dos fechas** (`BETWEEN`, revisión del 25 nov): el reporte suma los días de las vistas entre `desde` y
`hasta`, así que sirve para una semana, un fin de semana o una catorcena. Un día se grafica por hora y varios días
por día, con el nombre del día ("mié 16") para distinguir entre semana y fin de semana. Hasta 92 días: con más,
las barras por día ya no se leen y conviene pedirlo por partes. La rotación de un periodo es por día (servicios ÷
mesas activas ÷ días).

**"vs. ayer" o "vs. los N días anteriores"**: compara con el periodo anterior del mismo largo; si no hubo servicio,
dice "Sin datos de ayer" o "Sin datos del periodo anterior".

## Pruebas automáticas (`npm test`)

En `backend/test/caja.test.js` (grupo "10 · Supervisión y reportes") — 5 pruebas: indicadores del día y de
ayer, ventas por hora de 12 a 23 h, top de productos y rotación con su nivel, un periodo entre dos fechas (una
barra por día, la suma y el periodo anterior), los límites (al revés, 93 días, una fecha que no existe), permisos
y el CSV con su periodo.

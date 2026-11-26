// 10 · Supervisión y reportes (gerente)
//
// Todo sale de vistas: v_resumen_dia, v_ventas_por_hora, v_ventas_por_producto,
// v_cancelaciones y v_rotacion_mesas. El reporte es de un periodo (del … al …, con BETWEEN)
// y se compara contra el periodo anterior del mismo largo (un día: contra ayer).
// La rotación es Óptima, Alta o Crítica según los minutos de Configuración (reporte.rotacion_*_min).
import { consulta } from '../db.js';
import { ErrorHttp } from '../errores.js';
import { revisor } from '../validacion.js';
import { csv } from './ventas.js';

const MAX_DIAS = 92; // con más, las barras por día ya no se leen: un periodo largo se pide por partes

/** El periodo de la dirección (?desde=&hasta=). Sin fechas es hoy; con una sola, ese día */
async function periodo({ desde, hasta } = {}) {
  const v = revisor();
  const d = desde ? v.fecha('desde', desde, { etiqueta: 'La fecha inicial' }) : null;
  const h = hasta ? v.fecha('hasta', hasta, { etiqueta: 'La fecha final' }) : null;
  v.terminar();
  const { rows: [p] } = await consulta(
    `SELECT a::text AS desde, b::text AS hasta, (b - a + 1) AS dias,
            (a - (b - a + 1))::text AS antes_desde, (a - 1)::text AS antes_hasta
     FROM (SELECT COALESCE($1::date, $2::date, fn_ahora()::date) AS a,
                  COALESCE($2::date, $1::date, fn_ahora()::date) AS b) x`, [d, h]);
  if (p.dias < 1) throw new ErrorHttp(400, 'PERIODO_INVALIDO', 'La fecha final no puede ser antes de la inicial.');
  if (p.dias > MAX_DIAS) throw new ErrorHttp(400, 'PERIODO_INVALIDO', `Elige un periodo de hasta ${MAX_DIAS} días.`);
  return p;
}

/** Ventas, comensales, ticket promedio, rotación y cancelaciones de los días entre `desde` y `hasta` */
async function resumen(desde, hasta) {
  const { rows: [r] } = await consulta(
    `SELECT COALESCE(SUM(ventas), 0.00) AS ventas, COALESCE(SUM(tickets), 0)::int AS tickets,
            ROUND(SUM(ventas) / NULLIF(SUM(tickets), 0), 2) AS ticket_promedio,
            COALESCE(SUM(comensales), 0)::int AS comensales,
            COALESCE(SUM(monto_cancelado), 0.00) AS monto_cancelado, COALESCE(SUM(cancelaciones), 0)::int AS cancelaciones,
            ROUND(SUM(tickets)::numeric / NULLIF((SELECT COUNT(*) FROM mesa WHERE activo), 0) / ($2::date - $1::date + 1), 1) AS rotacion_veces
     FROM v_resumen_dia WHERE dia::date BETWEEN $1::date AND $2::date`, [desde, hasta]);
  return r;
}

/** La gráfica: un día va por hora (de las 12 a las 23, el servicio, más cualquier hora con ventas); varios, por día */
async function ventas({ desde, hasta, dias }) {
  if (dias === 1) {
    const { rows } = await consulta(
      `SELECT h.hora AS etiqueta, COALESCE(v.ventas, 0) AS ventas, COALESCE(v.tickets, 0)::int AS tickets
       FROM (SELECT generate_series(12, 23) AS hora
             UNION SELECT hora FROM v_ventas_por_hora WHERE dia::date = $1::date) h
       LEFT JOIN v_ventas_por_hora v ON v.dia::date = $1::date AND v.hora = h.hora
       ORDER BY h.hora`, [desde]);
    return { por: 'hora', barras: rows };
  }
  const { rows } = await consulta(
    `SELECT g.dia::date::text AS etiqueta, COALESCE(sum(v.ventas), 0) AS ventas, COALESCE(sum(v.tickets), 0)::int AS tickets
     FROM generate_series($1::date, $2::date, interval '1 day') g(dia)
     LEFT JOIN v_ventas_por_hora v ON v.dia::date = g.dia::date
     GROUP BY g.dia ORDER BY g.dia`, [desde, hasta]);
  return { por: 'dia', barras: rows };
}

export async function reporte(consultaReporte) {
  const p = await periodo(consultaReporte);
  const entre = [p.desde, p.hasta];
  const [actual, previo, grafica, { rows: productos }, { rows: cancelaciones }, { rows: rotacion }] = await Promise.all([
    resumen(p.desde, p.hasta),
    resumen(p.antes_desde, p.antes_hasta),
    ventas(p),
    consulta(
      `SELECT nombre_producto, categoria, sum(unidades_vendidas)::int AS vendidos, sum(importe) AS importe
       FROM v_ventas_por_producto WHERE dia::date BETWEEN $1::date AND $2::date
       GROUP BY nombre_producto, categoria ORDER BY sum(importe) DESC, nombre_producto LIMIT 5`, entre),
    consulta(`SELECT id, hora, tipo::text AS tipo, tipo_etiqueta, comanda, mesa, producto, cantidad, motivo, monto, solicito, autorizo
              FROM v_cancelaciones WHERE hora::date BETWEEN $1::date AND $2::date ORDER BY hora`, entre),
    // Varios días: el promedio de cada mesa pesa sus servicios de cada día
    consulta(
      `SELECT mesa, servicios, minutos_promedio,
              CASE WHEN minutos_promedio <= fn_config_num('reporte.rotacion_optima_min', 60)  THEN 'Óptimo'
                   WHEN minutos_promedio <= fn_config_num('reporte.rotacion_critica_min', 90) THEN 'Alto'
                   ELSE 'Crítico' END AS nivel
       FROM (SELECT mesa, SUM(servicios)::int AS servicios, ROUND(SUM(minutos_promedio * servicios) / SUM(servicios))::int AS minutos_promedio
             FROM v_rotacion_mesas WHERE dia::date BETWEEN $1::date AND $2::date GROUP BY mesa) x
       ORDER BY minutos_promedio DESC, mesa`, entre),
  ]);
  return {
    desde: p.desde, hasta: p.hasta, dias: p.dias, por: grafica.por,
    resumen: actual, anterior: { desde: p.antes_desde, hasta: p.antes_hasta, ...previo },
    ventas: grafica.barras, productos, cancelaciones, rotacion,
  };
}

export async function exportar(consultaReporte) {
  const r = await reporte(consultaReporte);
  const t = r.resumen;
  return {
    nombre: r.dias === 1 ? `reporte-${r.desde}.csv` : `reporte-${r.desde}_a_${r.hasta}.csv`,
    contenido: csv([
      ['Reporte del periodo', r.desde, r.hasta],
      ['Ventas', t.ventas], ['Tickets', t.tickets], ['Ticket promedio', t.ticket_promedio ?? ''],
      ['Comensales', t.comensales], ['Rotación de mesas (veces por día)', t.rotacion_veces ?? ''],
      ['Cancelaciones', t.monto_cancelado, `${t.cancelaciones} registradas`],
      [],
      [`Ventas por ${r.por}`, 'Ventas', 'Tickets'],
      ...r.ventas.map((b) => [r.por === 'hora' ? `${b.etiqueta} h` : b.etiqueta, b.ventas, b.tickets]),
      [],
      ['Ventas por producto (top 5)', 'Categoría', 'Vendidos', 'Importe'],
      ...r.productos.map((p) => [p.nombre_producto, p.categoria, p.vendidos, p.importe]),
      [],
      ['Cancelaciones', 'Mesa', 'Producto', 'Motivo', 'Monto', 'Pidió', 'Autorizó'],
      ...r.cancelaciones.map((c) => [c.tipo_etiqueta, c.mesa, c.producto ?? `Comanda ${c.comanda}`, c.motivo, c.monto, c.solicito, c.autorizo]),
      [],
      ['Rotación de mesas', 'Servicios', 'Minutos promedio', 'Nivel'],
      ...r.rotacion.map((x) => [`Mesa ${x.mesa}`, x.servicios, x.minutos_promedio, x.nivel]),
    ]),
  };
}

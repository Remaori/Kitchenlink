// 10 · Supervisión y reportes (gerente): el reporte de un periodo, del … al …
import { useCallback, useEffect, useState } from 'react';
import { api, descargar } from '../../api.js';
import { useCambios } from '../../tiempoReal.js';
import { ahora } from '../../reloj.js';
import { contar, diaISO, dinero, duracion, fechaCorta, hora } from '../../formato.js';
import { Encabezado } from '../../componentes/Pagina.jsx';
import { Cargando, Insignia } from '../../componentes/Piezas.jsx';
import { Alerta } from '../../componentes/Campos.jsx';
import * as Ic from '../../componentes/Iconos.jsx';
import { SelectorFecha } from '../recepcion/Reservaciones.jsx';

const NIVEL = { Óptimo: 'ok', Alto: 'warn', Crítico: 'bad' };
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const fecha = (f) => new Date(`${f}T12:00:00`);
const fechaLargaAnio = (f) => fecha(f).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
const diaMes = (f) => fecha(f).toLocaleDateString('es-MX', { day: 'numeric', month: 'long' });
/** "del 16 al 22 de septiembre de 2026" (o con los dos meses, o los dos años, si cambian) */
function rango(desde, hasta) {
  if (desde.slice(0, 4) !== hasta.slice(0, 4)) return `del ${fechaLargaAnio(desde)} al ${fechaLargaAnio(hasta)}`;
  if (desde.slice(0, 7) !== hasta.slice(0, 7)) return `del ${diaMes(desde)} al ${fechaLargaAnio(hasta)}`;
  return `del ${fecha(desde).getDate()} al ${fechaLargaAnio(hasta)}`;
}

/** "+12.4 % vs. ayer": verde si sube, rojo si baja (para las cancelaciones, al revés) */
function Comparacion({ actual, anterior, contra, porcentaje = true, menosEsMejor = false }) {
  const a = Number(anterior ?? 0); const h = Number(actual ?? 0);
  if (!a) return <span className="indicador-detalle">Sin datos {contra === 'ayer' ? 'de ayer' : 'del periodo anterior'}</span>;
  const cambio = porcentaje ? ((h - a) / a) * 100 : h - a;
  const sube = cambio >= 0;
  const bueno = menosEsMejor ? !sube : sube;
  const texto = `${sube ? '+' : '−'}${Math.abs(cambio).toFixed(1)}${porcentaje ? ' %' : ''} vs. ${contra}`;
  return <span className={`indicador-detalle ${bueno ? 'sube' : 'baja'}`}>{sube ? '↑' : '↓'} {texto}</span>;
}

export default function Reportes() {
  const [desde, setDesde] = useState(() => diaISO(ahora()));
  const [hasta, setHasta] = useState(() => diaISO(ahora()));
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(null);
  // Que el periodo nunca quede al revés: mover una fecha arrastra la otra
  const elegirDesde = (f) => { setDesde(f); if (f > hasta) setHasta(f); };
  const elegirHasta = (f) => { setHasta(f); if (f < desde) setDesde(f); };

  const consulta = `desde=${desde}&hasta=${hasta}`;
  const cargar = useCallback(() => {
    setCargando(true);
    return api.get(`/reportes?${consulta}`).then((d) => { setDatos(d); setError(null); }).catch((e) => setError(e.message)).finally(() => setCargando(false));
  }, [consulta]);
  useEffect(() => { cargar(); }, [cargar]);
  useCambios(['caja', 'comandas'], cargar, { respaldoMs: 60_000 });

  const h = datos?.resumen; const a = datos?.anterior;
  const unDia = datos?.dias === 1;
  const contra = unDia ? 'ayer' : `los ${datos?.dias} días anteriores`;
  const aqui = unDia ? 'este día' : 'en este periodo';
  return (
    <>
      <Encabezado titulo="Supervisión y reportes" subtitulo={datos ? `Resumen operativo ${unDia ? `del ${fechaLargaAnio(datos.desde)}` : `${rango(datos.desde, datos.hasta)} · ${datos.dias} días`}` : 'Resumen operativo'}>
        <SelectorFecha etiqueta="Desde" valor={desde} alCambiar={elegirDesde} />
        <SelectorFecha etiqueta="Hasta" valor={hasta} alCambiar={elegirHasta} />
        <button className="boton boton-primario compacto" onClick={() => descargar(`/reportes/exportar?${consulta}`, desde === hasta ? `reporte-${desde}.csv` : `reporte-${desde}_a_${hasta}.csv`).catch((e) => setError(e.message))}>
          <Ic.IconoDescarga width={17} height={17} />Exportar reporte</button>
      </Encabezado>
      <div className="contenido">
        <Alerta>{error}</Alerta>
        {!datos && !error && <Cargando />}
        {datos && (
          <div className={cargando ? 'recargando' : undefined}>
            <div className="indicadores">
              <div className="indicador"><span className="indicador-titulo">{unDia ? 'Ventas del día' : 'Ventas del periodo'}</span><strong className="indicador-valor">{dinero(h.ventas)}</strong><Comparacion actual={h.ventas} anterior={a.ventas} contra={contra} /></div>
              <div className="indicador"><span className="indicador-titulo">Comensales atendidos</span><strong className="indicador-valor">{h.comensales}</strong><Comparacion actual={h.comensales} anterior={a.comensales} contra={contra} /></div>
              <div className="indicador"><span className="indicador-titulo">Ticket promedio</span><strong className="indicador-valor">{h.ticket_promedio ? dinero(h.ticket_promedio) : '—'}</strong><Comparacion actual={h.ticket_promedio} anterior={a.ticket_promedio} contra={contra} /></div>
              <div className="indicador"><span className="indicador-titulo">{unDia ? 'Rotación de mesas' : 'Rotación de mesas al día'}</span><strong className="indicador-valor">{h.rotacion_veces ? `${h.rotacion_veces} veces` : '—'}</strong><Comparacion actual={h.rotacion_veces} anterior={a.rotacion_veces} contra={contra} porcentaje={false} /></div>
              <div className="indicador"><span className="indicador-titulo">Cancelaciones</span><strong className="indicador-valor">{dinero(h.monto_cancelado)}</strong>
                <span className={`indicador-detalle ${h.cancelaciones ? 'baja' : ''}`}>{contar(h.cancelaciones, 'cancelación', 'cancelaciones')}</span></div>
            </div>

            <div className="reportes-rejilla">
              <section className="tarjeta grafica">
                <Columnas barras={datos.ventas} por={datos.por} total={Number(h.ventas)} dias={datos.dias} />
              </section>

              <section className="tarjeta top-productos">
                <h2>Ventas por producto</h2>
                <p className="tarjeta-sub">Top 5 {unDia ? 'del día' : 'del periodo'}</p>
                <ul>
                  {datos.productos.map((p) => (
                    <li key={p.nombre_producto}>
                      <div><strong>{p.nombre_producto}</strong><span>{dinero(p.importe)}</span></div>
                      <small>{contar(p.vendidos, 'vendido')}</small>
                      <span className="medidor" aria-hidden="true"><span style={{ width: `${(Number(p.importe) / Number(datos.productos[0].importe)) * 100}%` }} /></span>
                    </li>
                  ))}
                  {!datos.productos.length && <li className="agenda-vacia">Todavía no hay ventas {aqui}.</li>}
                </ul>
              </section>

              <section className="tarjeta cancelaciones">
                <div className="tarjeta-encabezado">
                  <div><h2>Reporte de cancelaciones</h2><p className="tarjeta-sub">Productos cancelados durante el servicio</p></div>
                  <Insignia tono={datos.cancelaciones.length ? 'bad' : 'gray'}>{datos.cancelaciones.length} {unDia ? 'hoy' : 'en el periodo'}</Insignia>
                </div>
                <table className="tabla sencilla">
                  <thead><tr><th>Producto</th><th>Mesa</th><th>Motivo</th><th>Pidió · autorizó</th><th className="num">Monto</th><th>{unDia ? 'Hora' : 'Cuándo'}</th></tr></thead>
                  <tbody>
                    {datos.cancelaciones.map((k) => (
                      <tr key={k.id}>
                        <td>{k.producto ? `${k.cantidad > 1 ? `${k.cantidad}× ` : ''}${k.producto}` : `Comanda ${k.comanda}`}</td>
                        <td>Mesa {k.mesa}</td><td className="celda-doble">{k.motivo}</td>
                        <td className="texto-gris">{k.solicito.split(' ')[0]} · {k.autorizo.split(' ')[0]}</td>
                        <td className="num">{dinero(k.monto)}</td><td>{unDia ? hora(k.hora) : `${fechaCorta(k.hora)} ${hora(k.hora)}`}</td>
                      </tr>
                    ))}
                    {!datos.cancelaciones.length && <tr><td colSpan={6} className="tabla-vacia">Sin cancelaciones {aqui}.</td></tr>}
                  </tbody>
                </table>
              </section>

              <section className="tarjeta rotacion">
                <h2>Tiempo de rotación de mesas</h2>
                <p className="tarjeta-sub">Promedio por mesa {unDia ? 'en el servicio' : 'en el periodo'}</p>
                <ul>
                  {datos.rotacion.map((x) => (
                    <li key={x.mesa}>
                      <Ic.IconoMesa width={18} height={18} /><strong>Mesa {x.mesa}</strong>
                      <span className="texto-gris">{duracion(x.minutos_promedio)}{x.servicios > 1 ? ` · ${x.servicios} servicios` : ''}</span>
                      <Insignia tono={NIVEL[x.nivel]}>{x.nivel}</Insignia>
                    </li>
                  ))}
                  {!datos.rotacion.length && <li className="agenda-vacia">Ninguna mesa ha terminado un servicio {aqui}.</li>}
                </ul>
              </section>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

// Escala "limpia" para el eje: 0, 500, 1,000… (siempre con la barra más alta adentro)
function escala(max) {
  if (max <= 0) return [0, 1];
  const paso = 10 ** Math.floor(Math.log10(max));
  const tope = [1, 2, 2.5, 5, 10].map((m) => m * paso).find((t) => t >= max);
  return [0, tope];
}

/**
 * Columnas de ventas (una serie: sin leyenda; el título dice qué es). Pasa el cursor o el foco para ver el detalle.
 * Por día: cada etiqueta lleva el día de la semana (entre semana y fin de semana se distinguen a simple vista),
 * y una línea marca el promedio diario del periodo.
 */
function Columnas({ barras, por, total, dias }) {
  const [activa, setActiva] = useState(null);
  const [tabla, setTabla] = useState(false);
  const porDia = por === 'dia';
  const valores = barras.map((b) => Number(b.ventas));
  const maximo = Math.max(...valores, 0);
  const promedio = porDia ? total / dias : null;
  const [, tope] = escala(maximo);
  const corta = (b) => (porDia ? `${DIAS[fecha(b.etiqueta).getDay()]} ${fecha(b.etiqueta).getDate()}` : `${b.etiqueta} h`);
  const larga = (b) => (porDia ? fecha(b.etiqueta).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'short' }) : `${b.etiqueta} h`);
  // A lo más ~10 etiquetas abajo: las demás se leen en el detalle o en la tabla
  const cada = Math.ceil(barras.length / 10);
  const ticks = [0, tope / 2, tope];
  const encabezado = (
    <div className="tarjeta-encabezado">
      <div>
        <h2>Ventas por {porDia ? 'día' : 'hora'}</h2>
        <p className="tarjeta-sub">Total {dinero(total)}{porDia ? ` · promedio ${dinero(promedio)} por día` : ' · durante el servicio'}</p>
      </div>
    </div>
  );
  if (tabla) {
    return (
      <>
        {encabezado}
        <table className="tabla sencilla"><thead><tr><th>{porDia ? 'Día' : 'Hora'}</th><th className="num">Ventas</th><th className="num">Tickets</th></tr></thead>
          <tbody>{barras.map((b) => <tr key={b.etiqueta}><td>{larga(b)}</td><td className="num">{dinero(b.ventas)}</td><td className="num">{b.tickets}</td></tr>)}</tbody></table>
        <button className="enlace" onClick={() => setTabla(false)}>Ver como gráfica</button>
      </>
    );
  }
  return (
    <>
      {encabezado}
      <div className="columnas" role="img" aria-label={`Ventas por ${porDia ? 'día' : 'hora'}: total ${dinero(total)}; la más alta: ${dinero(maximo)}`}>
        <div className="columnas-eje">{[...ticks].reverse().map((t) => <span key={t}>{dinero(t).replace('.00', '')}</span>)}</div>
        <div className="columnas-area" onMouseLeave={() => setActiva(null)}>
          {ticks.map((t) => <span key={t} className="columnas-guia" style={{ bottom: `${(t / tope) * 100}%` }} />)}
          {promedio > 0 && (
            <span className="columnas-promedio" style={{ bottom: `${(promedio / tope) * 100}%` }}><span>Promedio {dinero(promedio).replace('.00', '')}</span></span>
          )}
          {!total && <p className="columnas-vacio">Sin ventas en este periodo</p>}
          {barras.map((b, i) => {
            const v = Number(b.ventas);
            return (
              <div key={b.etiqueta} className={`columna${activa === i ? ' activa' : ''}`} onMouseEnter={() => setActiva(i)} onFocus={() => setActiva(i)} onBlur={() => setActiva(null)} tabIndex={0}
                aria-label={`${larga(b)}: ${dinero(v)}, ${contar(b.tickets, 'ticket')}`}>
                <span className="columna-barra" style={{ height: `${(v / tope) * 100}%` }}>
                  {v === maximo && v > 0 && <span className="columna-valor">{dinero(v).replace('.00', '')}</span>}
                </span>
                {activa === i && (
                  <span className="columna-tooltip"><strong>{dinero(v)}</strong>{larga(b)}<small>{contar(b.tickets, 'ticket')}</small></span>
                )}
              </div>
            );
          })}
        </div>
        <div className="columnas-etiquetas">{barras.map((b, i) => <span key={b.etiqueta}>{i % cada ? '' : corta(b)}</span>)}</div>
      </div>
      <button className="enlace ver-tabla" onClick={() => setTabla(true)}>Ver como tabla</button>
    </>
  );
}

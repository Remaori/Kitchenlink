// CU-14 · Supervisión y reportes (10): resumen del día, ventas por hora y por producto, cancelaciones y rotación
// Entradas: la fecha del reporte y el periodo de la gráfica (hoy, semana o mes).
import { BASE, casos, como, p, valido, vio } from './comun.js';

const caso = casos('CU-14');
const tarjeta = (titulo) => p.locator('section.tarjeta').filter({ has: p.getByRole('heading', { name: titulo }) });
const indicador = async (titulo) => (await p.locator('.indicador', { has: p.getByText(titulo, { exact: true }) })
  .locator('.indicador-valor').innerText()).trim();

async function reportes(usuario = 'lsaenz') {
  await como(usuario);
  await p.goto(`${BASE}/reportes`);
  await p.getByRole('heading', { name: 'Supervisión y reportes' }).waitFor();
  await p.getByText('Ventas del día', { exact: true }).waitFor();
}

caso({
  id: 'CN-14-01', tecnica: 'Escenario principal', titulo: 'El resumen del día',
  actor: 'Gerente (lsaenz)',
  entradas: [valido('Fecha', '2026-09-22', 'Un día con operación (hoy)')],
  pasos: ['Supervisión y reportes'],
  esperado: 'Ventas del día, comensales atendidos, ticket promedio, rotación de mesas y cancelaciones, cada uno comparado contra el día anterior.',
}, async () => {
  await reportes();
  const valores = [];
  for (const t of ['Ventas del día', 'Comensales atendidos', 'Ticket promedio', 'Rotación de mesas', 'Cancelaciones']) valores.push(`${t}: ${await indicador(t)}`);
  return valores.join(' · ');
});

caso({
  id: 'CN-14-02', tecnica: 'Escenario principal', titulo: 'Reporte de ventas por producto',
  actor: 'Gerente (lsaenz)',
  pasos: ['Supervisión y reportes → "Ventas por producto"'],
  esperado: 'Los 5 productos que más vendieron hoy, de mayor a menor importe, con cuántos se vendieron.',
}, async () => {
  await reportes();
  const productos = await tarjeta('Ventas por producto').locator('li strong').allInnerTexts();
  if (!productos.length) throw new Error('no hay productos en el reporte');
  return `${productos.length} productos: ${productos.join(', ')}`;
});

caso({
  id: 'CN-14-03', tecnica: 'Escenario principal', titulo: 'Reporte de cancelaciones con motivo y quién autorizó',
  actor: 'Gerente (lsaenz)', precondicion: 'Hoy se canceló una Limonada natural (CN-08-10) y la comanda C-1044 (CN-08-14).',
  pasos: ['Supervisión y reportes → "Reporte de cancelaciones"'],
  esperado: 'Aparecen la Limonada natural de la Mesa 11 ("Error de captura") y la comanda C-1044 de la Mesa 12 ("El cliente se retiró"), con quién pidió y quién autorizó.',
}, async () => {
  await reportes();
  const tabla = tarjeta('Reporte de cancelaciones');
  const limonada = (await tabla.locator('tr', { hasText: 'Limonada natural' }).first().innerText()).replace(/\s+/g, ' ');
  const comanda = (await tabla.locator('tr', { hasText: 'Comanda C-1044' }).innerText()).replace(/\s+/g, ' ');
  return `"${limonada.trim()}" · "${comanda.trim()}"`;
});

caso({
  id: 'CN-14-04', tecnica: 'Escenario principal', titulo: 'Reporte de tiempo de rotación de mesas',
  actor: 'Gerente (lsaenz)',
  pasos: ['Supervisión y reportes → "Tiempo de rotación de mesas"'],
  esperado: 'Cada mesa que terminó un servicio hoy con su tiempo promedio y su nivel.',
}, async () => {
  await reportes();
  const mesas = await tarjeta('Tiempo de rotación de mesas').locator('li').allInnerTexts();
  if (!mesas.length) throw new Error('no hay mesas en el reporte');
  return `${mesas.length} mesas; por ejemplo: ${mesas.slice(0, 3).map((m) => m.replace(/\s+/g, ' ').trim()).join(' · ')}`;
});

caso({
  id: 'CN-14-05', tecnica: 'Clase válida', titulo: 'Un día sin operación',
  actor: 'Gerente (lsaenz)',
  entradas: [valido('Fecha', '2026-09-01', 'Un día sin ventas ni cancelaciones')],
  pasos: ['Supervisión y reportes', 'Elegir el 1 de septiembre'],
  esperado: '"Todavía no hay ventas este día.", "Sin cancelaciones este día." y "Ninguna mesa ha terminado un servicio este día."',
}, async () => {
  await reportes();
  await p.getByLabel('Fecha').fill('2026-09-01');
  const mensajes = [
    await vio('Todavía no hay ventas este día.'),
    await vio('Sin cancelaciones este día.'),
    await vio('Ninguna mesa ha terminado un servicio este día.'),
  ];
  return mensajes.map((m) => `"${m}"`).join(' · ');
});

caso({
  id: 'CN-14-06', tecnica: 'Clase válida', titulo: 'La gráfica por hora, por semana y por mes',
  actor: 'Gerente (lsaenz)',
  entradas: [valido('Periodo', 'Hoy', 'Ventas por hora'), valido('Periodo', 'Semana', 'Ventas por día'), valido('Periodo', 'Mes', 'Ventas por día')],
  pasos: ['Supervisión y reportes → periodo "Semana"', 'Periodo "Mes"', 'Periodo "Hoy"'],
  esperado: 'Con Hoy la gráfica es "Ventas por hora"; con Semana y Mes, "Ventas por día" (los 7 días o desde el 1 del mes).',
}, async () => {
  await reportes();
  const periodo = (n) => p.getByRole('group', { name: 'Periodo' }).getByRole('button', { name: n, exact: true });
  const vistos = [];
  for (const n of ['Semana', 'Mes', 'Hoy']) {
    await periodo(n).click();
    const titulo = n === 'Hoy' ? 'Ventas por hora' : 'Ventas por día';
    await p.getByRole('heading', { name: titulo }).waitFor();
    vistos.push(`${n}: "${titulo}"`);
  }
  return vistos.join(' · ');
});

caso({
  id: 'CN-14-07', tecnica: 'Permisos por rol', titulo: 'El mesero no consulta los reportes',
  actor: 'Mesero (lmora)', precondicion: 'El rol Mesero no tiene «Consultar reportes».',
  pasos: ['Entrar como mesero', 'Abrir la dirección /reportes'],
  esperado: '/reportes muestra "Sin acceso".',
}, async () => {
  await como('lmora');
  await p.goto(`${BASE}/reportes`);
  return `/reportes muestra "${await vio('Sin acceso')}"`;
});

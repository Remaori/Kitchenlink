// CU-14 · Supervisión y reportes (10): resumen del día, ventas por hora y por producto, cancelaciones y rotación
// Entradas: el periodo del reporte, del … al … (de 1 a 92 días). Un día: gráfica por hora; varios: por día.
import { BASE, captura, casos, como, invalido, p, valido, vio } from './comun.js';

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
  entradas: [valido('Desde', '2026-09-22', 'Un día con operación (hoy)'), valido('Hasta', '2026-09-22', 'El mismo día')],
  pasos: ['Supervisión y reportes (el periodo empieza en hoy)'],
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
  entradas: [valido('Desde', '2026-09-01', 'Un día sin ventas ni cancelaciones'), valido('Hasta', '2026-09-01', 'El mismo día')],
  pasos: ['Supervisión y reportes', 'Desde y hasta el 1 de septiembre'],
  esperado: '"Todavía no hay ventas este día.", "Sin cancelaciones este día." y "Ninguna mesa ha terminado un servicio este día."',
}, async () => {
  await reportes();
  await p.getByLabel('Desde').fill('2026-09-01');
  await p.getByLabel('Hasta').fill('2026-09-01');
  const mensajes = [
    await vio('Todavía no hay ventas este día.'),
    await vio('Sin cancelaciones este día.'),
    await vio('Ninguna mesa ha terminado un servicio este día.'),
  ];
  return mensajes.map((m) => `"${m}"`).join(' · ');
});

caso({
  id: 'CN-14-06', tecnica: 'Escenario alterno', titulo: 'El reporte entre dos fechas: una semana',
  actor: 'Gerente (lsaenz)',
  entradas: [valido('Desde', '2026-09-16', 'Inicio del periodo'), valido('Hasta', '2026-09-22', 'Fin del periodo (7 días)')],
  pasos: ['Supervisión y reportes', 'Desde el 16 de septiembre', 'Hasta el 22 de septiembre'],
  esperado: 'El reporte cubre los 7 días: "Ventas del periodo", comparado contra los 7 días anteriores; la gráfica es "Ventas por día", una barra por día (de "mié 16" a "mar 22"), con el total y el promedio diario.',
}, async () => {
  await reportes();
  await p.getByLabel('Desde').fill('2026-09-16');
  await p.getByLabel('Hasta').fill('2026-09-22');
  await p.getByRole('heading', { name: 'Ventas por día' }).waitFor();
  const grafica = tarjeta('Ventas por día');
  const barras = await grafica.locator('.columna').count();
  const etiquetas = (await grafica.locator('.columnas-etiquetas span').allInnerTexts()).filter(Boolean);
  const resumen = await vio(/^Total \$/, grafica);
  const comparacion = await vio(/vs\. los 7 días anteriores$|Sin datos del periodo anterior/, p.locator('.indicador', { has: p.getByText('Ventas del periodo', { exact: true }) }));
  if (barras !== 7) throw new Error(`${barras} barras`);
  return `${barras} barras (${etiquetas[0]} a ${etiquetas.at(-1)}); "${resumen}"; Ventas del periodo: ${await indicador('Ventas del periodo')} (${comparacion})`;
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

caso({
  id: 'CN-14-08', tecnica: 'Valor límite', titulo: 'Un periodo de 92 días y uno de 93',
  actor: 'Gerente (lsaenz)',
  entradas: [invalido('Desde', '2026-06-22', 'A 93 días del 22 de septiembre: uno más que el máximo'), valido('Desde', '2026-06-23', 'A 92 días: el máximo')],
  pasos: ['Supervisión y reportes, hasta el 22 de septiembre', 'Desde el 22 de junio', 'Desde el 23 de junio'],
  esperado: 'Con 93 días: "Elige un periodo de hasta 92 días."; con 92, el reporte se muestra por día.',
}, async () => {
  await reportes();
  await p.getByLabel('Desde').fill('2026-06-22');
  const mensaje = await vio('Elige un periodo de hasta 92 días.');
  await captura('CN-14-08');
  await p.getByLabel('Desde').fill('2026-06-23');
  await p.getByText(/· 92 días$/).waitFor();
  return `93 días: "${mensaje}" · 92 días: "${await vio(/^Resumen operativo/)}"`;
});

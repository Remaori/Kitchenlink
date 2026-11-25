// CU-10 · Consultar historial de comandas (Comandas › Historial del día)
// Entrada: la fecha del día que se consulta. Nada se borra: las cerradas y las canceladas conservan su detalle.
import { BASE, casos, como, p, valido, vio } from './comun.js';

const caso = casos('CU-10');
const indicador = (titulo) => p.locator('.indicador').filter({ has: p.getByText(titulo, { exact: true }) });

async function historial(usuario = 'lsaenz') {
  await como(usuario);
  await p.goto(`${BASE}/comandas`);
  await p.getByRole('button', { name: 'Historial del día' }).click();
  await indicador('Comandas del día').waitFor();
}
const valor = async (titulo) => (await indicador(titulo).locator('.indicador-valor').innerText()).trim();

caso({
  id: 'CN-10-01', tecnica: 'Escenario principal', titulo: 'Las comandas del día, abiertas, cerradas y canceladas',
  actor: 'Gerente (lsaenz)',
  entradas: [valido('Fecha', '2026-09-22', 'Un día con comandas (hoy)')],
  pasos: ['Comandas → "Historial del día"'],
  esperado: 'Los totales del día (comandas, cerradas con su importe, abiertas o por cobrar y canceladas) y la lista con mesa, folio, mesero, hora de apertura y de término, estado, total y pagado.',
}, async () => {
  await historial();
  const totales = [];
  for (const t of ['Comandas del día', 'Cerradas', 'Abiertas o por cobrar', 'Canceladas']) totales.push(`${t}: ${await valor(t)}`);
  const filas = await p.locator('tbody tr.clicable').count();
  return `${totales.join(' · ')}; ${filas} comandas en la lista`;
});

caso({
  id: 'CN-10-02', tecnica: 'Clase válida', titulo: 'Un día sin comandas',
  actor: 'Gerente (lsaenz)',
  entradas: [valido('Fecha', '2026-09-01', 'Un día sin comandas')],
  pasos: ['Historial del día', 'Elegir el 1 de septiembre'],
  esperado: '"No hubo comandas ese día." y los totales en cero.',
}, async () => {
  await historial();
  await p.getByLabel('Fecha').fill('2026-09-01');
  const mensaje = await vio('No hubo comandas ese día.');
  return `"${mensaje}"; Comandas del día: ${await valor('Comandas del día')}`;
});

caso({
  id: 'CN-10-03', tecnica: 'Escenario principal', titulo: 'Una comanda cerrada conserva su detalle y sus pagos',
  actor: 'Gerente (lsaenz)', precondicion: 'Hay comandas cobradas hoy.',
  pasos: ['Historial del día', 'Tocar una comanda Cerrada'],
  esperado: 'Abre su detalle de solo consulta: "La comanda está cerrada (ya se cobró): no se reabre." con sus productos y, en Movimientos, sus pagos.',
}, async () => {
  await historial();
  await p.locator('tbody tr.clicable', { hasText: 'Cerrada' }).first().click();
  const titulo = await vio(/^Mesa \d+ · Comanda C-\d+$/);
  const aviso = await vio(/La comanda está cerrada \(ya se cobró\)/);
  const pago = await vio(/^Pago con /);
  return `"${titulo}": "${aviso.split(':')[0]}"; en Movimientos: "${pago}"`;
});

caso({
  id: 'CN-10-04', tecnica: 'Escenario alterno', titulo: 'Una comanda cancelada conserva su detalle y quién la autorizó',
  actor: 'Gerente (lsaenz)', precondicion: 'La C-1044 se canceló con autorización del gerente (CN-08-14).',
  pasos: ['Historial del día', 'Tocar la C-1044'],
  esperado: '"La comanda está cancelada: no se reabre." y en Movimientos la cancelación con su motivo, quién la pidió y quién la autorizó.',
}, async () => {
  await historial();
  await p.locator('tbody tr.clicable', { hasText: 'C-1044' }).click();
  await p.getByRole('heading', { name: 'Mesa 12 · Comanda C-1044' }).waitFor();
  const aviso = await vio(/La comanda está cancelada/);
  const cancelacion = await vio(/^Cancelación de la comanda/);
  const quien = await vio(/pidió Carlos Ruiz, autorizó /);
  return `"${aviso.split(':')[0]}"; "${cancelacion}" (${quien})`;
});

caso({
  id: 'CN-10-05', tecnica: 'Permisos por rol', titulo: 'El mesero ve en su historial solo las comandas que abrió',
  actor: 'Mesero (cruiz)',
  pasos: ['Entrar como Carlos Ruiz → Comandas → "Historial del día"'],
  esperado: 'El total dice "Que abriste tú" y la lista no tiene la columna Mesero: solo aparecen sus comandas.',
}, async () => {
  await historial('cruiz');
  const detalle = await vio('Que abriste tú', indicador('Comandas del día'));
  const columnaMesero = await p.getByRole('columnheader', { name: 'Mesero' }).count();
  if (columnaMesero) throw new Error('el mesero ve las comandas de todos');
  return `"${detalle}": ${await valor('Comandas del día')} comandas, sin la columna Mesero`;
});

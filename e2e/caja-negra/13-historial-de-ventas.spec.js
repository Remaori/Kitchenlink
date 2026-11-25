// CU-13 · Historial de ventas (08): tickets del día, cortes por mesero, arqueo y corte Z
// Entradas: la fecha; en el arqueo y el corte Z, el efectivo contado (cantidad ≥ 0) contra el esperado en el cajón.
import { BASE, captura, casos, como, invalido, p, valido, vio } from './comun.js';

const caso = casos('CU-13');
const dialogo = () => p.getByRole('dialog');
const pesos = (texto) => Number(texto.replace(/[^\d.]/g, ''));
const CONTADO_MAL = 'El efectivo contado: escribe una cantidad como 120 o 120.50.';

async function ventas(usuario = 'mdiaz') {
  await como(usuario);
  await p.goto(`${BASE}/ventas`);
  await p.getByRole('heading', { name: 'Historial de ventas' }).waitFor();
}
async function corteZ() {
  await ventas();
  await p.getByRole('button', { name: 'Generar corte Z' }).click();
  await dialogo().getByLabel('Efectivo contado').waitFor();
  return pesos(await dialogo().locator('dd.total').innerText());
}

caso({
  id: 'CN-13-01', tecnica: 'Escenario principal', titulo: 'Las ventas del día por método de pago y sus tickets',
  actor: 'Cajera (mdiaz)', precondicion: 'Hoy se cobraron, entre otras, la C-1041 (Mesa 02) y la de la Mesa 11 (CU-12).',
  pasos: ['Historial de ventas → "Tickets del día"'],
  esperado: 'Las ventas del día con su efectivo, tarjeta, transferencia y cancelaciones, y la lista de tickets con folio, mesa, mesero, método, hora y total.',
}, async () => {
  await ventas();
  const totales = [];
  for (const t of ['Ventas del día', 'Efectivo', 'Tarjeta', 'Cancelaciones']) {
    totales.push(`${t}: ${(await p.locator('.indicador', { has: p.getByText(t, { exact: true }) }).locator('.indicador-valor').innerText()).trim()}`);
  }
  await p.locator('tbody tr', { hasText: 'C-1041' }).waitFor();
  await p.locator('tbody tr', { hasText: 'Mesa 11' }).waitFor();
  return `${totales.join(' · ')}; ${await p.locator('tbody tr.clicable').count()} tickets, entre ellos C-1041 y el de la Mesa 11`;
});

caso({
  id: 'CN-13-02', tecnica: 'Escenario principal', titulo: 'Vista previa del ticket para reimprimirlo',
  actor: 'Cajera (mdiaz)', precondicion: 'La Mesa 11 se cobró en dos pagos (CN-12-09).',
  pasos: ['Historial de ventas → tocar el ticket de la Mesa 11'],
  esperado: 'La vista previa del ticket trae el folio, la mesa, sus productos, el TOTAL ($127.60) y los dos pagos (tarjeta y efectivo), con "Reimprimir ticket".',
}, async () => {
  await ventas();
  await p.locator('tbody tr', { hasText: 'Mesa 11' }).click();
  const ticket = p.locator('aside.vista-ticket');
  await ticket.getByText('Mesa').first().waitFor();
  const total = await vio('$127.60', ticket.locator('dd.total'));
  const pagos = (await ticket.locator('dl.pagos').innerText()).replace(/\s+/g, ' ').trim();
  await ticket.getByRole('button', { name: 'Reimprimir ticket' }).waitFor();
  return `TOTAL ${total}; pagos: ${pagos}; botón "Reimprimir ticket"`;
});

caso({
  id: 'CN-13-03', tecnica: 'Escenario principal', titulo: 'Cortes por mesero',
  actor: 'Cajera (mdiaz)',
  pasos: ['Historial de ventas → "Cortes por mesero"'],
  esperado: 'Cada mesero con sus cuentas cobradas, comensales, efectivo, tarjeta y transferencia y total cobrado, y el total del día.',
}, async () => {
  await ventas();
  await p.getByRole('button', { name: 'Cortes por mesero' }).click();
  const filas = await p.locator('tbody tr:not(.fila-total)').allInnerTexts();
  const total = (await p.locator('tr.fila-total').innerText()).replace(/\s+/g, ' ').trim();
  return `${filas.length} meseros (${filas.map((f) => f.split('\t')[0]).join(', ')}); ${total}`;
});

caso({
  id: 'CN-13-04', tecnica: 'Escenario alterno', titulo: 'Arqueo de caja: contar el cajón sin cerrar el corte',
  actor: 'Cajera (mdiaz)',
  entradas: [valido('Efectivo contado', 'el esperado en el cajón', 'Igual al esperado')],
  pasos: ['Cobro → "Arqueo de caja"', 'Escribir el efectivo contado igual a "Debe haber en el cajón"'],
  esperado: 'Dice "Cuadra $0.00" y el corte sigue abierto (el arqueo no lo cierra).',
}, async () => {
  await como('mdiaz');
  await p.goto(`${BASE}/cobro`);
  await p.getByRole('button', { name: 'Arqueo de caja' }).click();
  const esperado = (await dialogo().locator('dd.total').innerText()).trim();
  await dialogo().getByLabel('Efectivo contado').fill(String(pesos(esperado)));
  const cuadra = await vio(/^Cuadra/, dialogo());
  await captura('CN-13-04');
  await dialogo().getByRole('button', { name: 'Listo' }).click();
  await p.getByText('Caja abierta', { exact: true }).waitFor();
  return `Debe haber ${esperado}: "${cuadra.replace(/\s+/g, ' ')}"; la caja sigue abierta`;
});

caso({
  id: 'CN-13-05', tecnica: 'Clase inválida', titulo: 'Corte Z sin efectivo contado o con letras',
  actor: 'Cajera (mdiaz)',
  entradas: [invalido('Efectivo contado', '', 'Vacío (es obligatorio)'), invalido('Efectivo contado', 'abc', 'No es una cantidad')],
  pasos: ['Historial de ventas → "Generar corte Z"', 'Sin efectivo contado → "Cerrar corte"', '"abc" → "Cerrar corte"'],
  esperado: 'Vacío: "Escribe el efectivo contado."; "abc": "' + CONTADO_MAL + '" El corte no se cierra.',
}, async () => {
  await corteZ();
  await dialogo().getByRole('button', { name: 'Cerrar corte' }).click();
  const vacio = await vio('Escribe el efectivo contado.', dialogo());
  await dialogo().getByLabel('Efectivo contado').fill('abc');
  await dialogo().getByRole('button', { name: 'Cerrar corte' }).click();
  const letras = await vio(CONTADO_MAL, dialogo());
  await captura('CN-13-05');
  await dialogo().getByRole('button', { name: 'Cancelar' }).click();
  return `"${vacio}" · "${letras}"`;
});

caso({
  id: 'CN-13-06', tecnica: 'Valor límite', titulo: 'Corte Z: un centavo de menos, exacto y un centavo de más',
  actor: 'Cajera (mdiaz)',
  entradas: [
    valido('Efectivo contado', 'esperado − 0.01', 'Menor que el esperado: diferencia negativa'),
    valido('Efectivo contado', 'esperado', 'Igual al esperado'),
    valido('Efectivo contado', 'esperado + 0.01', 'Mayor que el esperado: diferencia positiva'),
  ],
  pasos: ['"Generar corte Z"', 'Escribir el esperado menos un centavo, el esperado y el esperado más un centavo (sin cerrar)'],
  esperado: 'Antes de cerrar dice "Falta $0.01", "Cuadra exacto" y "Sobra $0.01", respectivamente.',
}, async () => {
  const esperado = await corteZ();
  const ver = [];
  for (const contado of [esperado - 0.01, esperado, esperado + 0.01]) {
    await dialogo().getByLabel('Efectivo contado').fill(contado.toFixed(2));
    ver.push((await vio(/^(Falta|Cuadra exacto|Sobra)/, dialogo())).replace(/\s+/g, ' '));
  }
  await dialogo().getByRole('button', { name: 'Cancelar' }).click();
  return `Esperado $${esperado.toFixed(2)}: ${ver.map((v) => `"${v}"`).join(' · ')}`;
});

caso({
  id: 'CN-13-07', tecnica: 'Transición de estado', titulo: 'Cerrar el corte Z cuando el efectivo cuadra',
  actor: 'Cajera (mdiaz)',
  entradas: [valido('Efectivo contado', 'el esperado', 'Igual al esperado')],
  pasos: ['"Generar corte Z"', 'Efectivo contado igual al esperado → "Cerrar corte"', 'Pestaña "Cortes Z"'],
  esperado: 'Abierto → Cerrado: "Se cerró el corte Z-…. Diferencia: $0.00." y en Cortes Z aparece Cerrado; para seguir cobrando hay que abrir caja otra vez.',
}, async () => {
  const esperado = await corteZ();
  const folio = (await dialogo().getByRole('heading').first().innerText()).match(/Z-\d+/)[0];
  await dialogo().getByLabel('Efectivo contado').fill(esperado.toFixed(2));
  await dialogo().getByRole('button', { name: 'Cerrar corte' }).click();
  const aviso = await vio(`Se cerró el corte ${folio}. Diferencia: $0.00.`);
  await p.locator('tr', { hasText: folio }).getByText('Cerrado').waitFor();
  return `"${aviso}"; ${folio} aparece Cerrado en Cortes Z`;
});

caso({
  id: 'CN-13-08', tecnica: 'Permisos por rol', titulo: 'El mesero no consulta el historial de ventas',
  actor: 'Mesero (lmora)',
  pasos: ['Entrar como mesero', 'Abrir la dirección /ventas'],
  esperado: '/ventas muestra "Sin acceso".',
}, async () => {
  await como('lmora');
  await p.goto(`${BASE}/ventas`);
  return `/ventas muestra "${await vio('Sin acceso')}"`;
});

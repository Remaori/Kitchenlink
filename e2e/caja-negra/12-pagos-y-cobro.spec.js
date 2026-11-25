// CU-12 · Gestión de pagos y cobro (07)
// Entradas: fondo inicial al abrir caja (cantidad ≥ 0); método de pago; monto de este pago (> 0, hasta 2
// decimales); monto recibido en efectivo (≥ el monto); referencia de tarjeta o transferencia (hasta 60).
// Por cobrar: la C-1041 (Mesa 02, de los datos de demostración) y la comanda de la Mesa 11 (CN-08-13, $127.60).
import { BASE, captura, casos, como, escribirDeMas, invalido, otraVentana, p, valido, vio } from './comun.js';

const caso = casos('CU-12');
const pago = () => p.locator('form.registrar-pago');
const cuenta = (mesa) => p.locator('.lista-cuentas li button').filter({ hasText: `Mesa ${mesa}` });
const MONTO_MAL = (campo) => `${campo}: escribe una cantidad como 120 o 120.50.`;
const SIN_CAJA = 'Para registrar pagos, primero abre tu caja con «Abrir caja», arriba: cada quien cobra en su propia caja.';

async function cobro(usuario = 'mdiaz') {
  await como(usuario);
  await p.goto(`${BASE}/cobro`);
  await p.getByRole('heading', { name: 'Cobro', exact: true }).waitFor();
}
async function elegirCuenta(mesa) {
  await cuenta(mesa).click();
  await p.getByRole('heading', { name: `Cuenta · Mesa ${mesa}` }).waitFor();
}
const metodo = (nombre) => pago().getByRole('button', { name: nombre, exact: true });

caso({
  id: 'CN-12-01', tecnica: 'Excepción', titulo: 'Sin caja abierta no se puede cobrar',
  actor: 'Gerente (lsaenz)', precondicion: 'El gerente no tiene una caja abierta; hay cuentas por cobrar.',
  pasos: ['Entrar como gerente → Cobro', 'Elegir una cuenta por cobrar'],
  esperado: `Pide "Abrir caja" con el fondo inicial; "Registrar pago" está deshabilitado y junto a él explica: "${SIN_CAJA}"`,
}, async () => {
  await cobro('lsaenz');
  await p.getByRole('heading', { name: 'Abrir caja' }).waitFor();
  const deshabilitado = await pago().getByRole('button', { name: 'Registrar pago' }).isDisabled();
  if (!deshabilitado) throw new Error('se puede cobrar sin caja abierta');
  const aviso = await vio(SIN_CAJA, pago());
  return `Muestra "Abrir caja" y "Registrar pago" deshabilitado; subtítulo: "${await vio('Abre caja para empezar a cobrar')}"; junto al botón: "${aviso}"`;
});

caso({
  id: 'CN-12-02', tecnica: 'Clase inválida', titulo: 'Fondo inicial escrito con letras',
  actor: 'Gerente (lsaenz)',
  entradas: [invalido('Fondo inicial', 'mil', 'No es una cantidad')],
  pasos: ['Cobro → Abrir caja', 'Fondo inicial "mil" → "Abrir caja"'],
  esperado: `No abre la caja: "${MONTO_MAL('El fondo inicial')}"`,
}, async () => {
  await cobro('lsaenz');
  await p.getByLabel('Fondo inicial').fill('mil');
  await p.locator('form.abrir-caja').getByRole('button', { name: 'Abrir caja' }).click();
  return `"${await vio(MONTO_MAL('El fondo inicial'))}"`;
});

caso({
  id: 'CN-12-03', tecnica: 'Escenario principal', titulo: 'Abrir caja con el fondo inicial y el turno',
  actor: 'Gerente (lsaenz)',
  entradas: [valido('Fondo inicial', '1500', 'Cantidad ≥ 0 con hasta 2 decimales'), valido('Turno', 'Vespertino', 'Opcional, hasta 30 caracteres')],
  pasos: ['Cobro → Abrir caja', 'Escribir el fondo y el turno', 'Presionar "Abrir caja"'],
  esperado: 'La pantalla dice "Caja abierta" y "Caja abierta desde las 19:09"; "Registrar pago" se habilita y el aviso de abrir caja desaparece.',
}, async () => {
  await cobro('lsaenz');
  await p.getByLabel('Fondo inicial').fill('1500');
  await p.getByLabel('Turno').fill('Vespertino');
  await p.locator('form.abrir-caja').getByRole('button', { name: 'Abrir caja' }).click();
  const subtitulo = await vio(/^Caja abierta desde las/);
  await pago().getByText(SIN_CAJA).waitFor({ state: 'detached' });
  return `"${subtitulo}"; "Registrar pago" habilitado: ${await pago().getByRole('button', { name: 'Registrar pago' }).isEnabled() ? 'sí' : 'no'}; el aviso de abrir caja ya no aparece`;
});

caso({
  id: 'CN-12-04', tecnica: 'Escenario principal', titulo: 'El gerente, con su caja abierta, registra un pago',
  actor: 'Gerente (lsaenz)', precondicion: 'El gerente abrió su caja (CN-12-03); la C-1041 de la Mesa 02 ($980.20) pidió la cuenta.',
  entradas: [valido('Método', 'Tarjeta', 'Efectivo, tarjeta o transferencia'), valido('Monto de este pago', '100', 'Mayor que cero y hasta lo que falta'),
    valido('Referencia', 'AUT-1800', 'Hasta 60 caracteres')],
  pasos: ['Cobro → Mesa 02', 'Tarjeta, monto 100, referencia AUT-1800', 'Presionar "Registrar pago"'],
  esperado: '"Se registró el pago. Falta $880.20." La cuenta sigue en Por cobrar con lo que falta, y el pago entra a la caja del gerente.',
}, async () => {
  await cobro('lsaenz');
  await elegirCuenta('02');
  await metodo('Tarjeta').click();
  await pago().getByLabel('Monto de este pago').fill('100');
  await pago().getByLabel('Referencia').fill('AUT-1800');
  await pago().getByRole('button', { name: 'Registrar pago' }).click();
  const aviso = await vio('Se registró el pago. Falta $880.20.');
  const sigue = await cuenta('02').innerText();
  return `"${aviso}"; en Por cobrar: "${sigue.replace(/\s+/g, ' ')}"`;
});

caso({
  id: 'CN-12-05', tecnica: 'Valor límite', titulo: 'Escribir de más en el monto y la referencia',
  actor: 'Gerente (lsaenz)', precondicion: 'La Mesa 02 sigue por cobrar ($880.20).',
  entradas: [invalido('Monto de este pago', '20 cifras (1234567890…)', 'Más de 14 caracteres ($99,999,999.99)'),
    invalido('Referencia', '80 caracteres (abcdefghij…)', 'Más del máximo de 60')],
  pasos: ['Cobro → Mesa 02 → Tarjeta', 'Teclear 20 cifras en el monto y 80 caracteres en la referencia', 'Presionar "Cancelar cobro"'],
  esperado: 'El monto se detiene en 14 caracteres y la referencia en 60; no se registra nada.',
}, async () => {
  await cobro('lsaenz');
  await elegirCuenta('02');
  await metodo('Tarjeta').click();
  const monto = await escribirDeMas(pago().getByLabel('Monto de este pago'), 20, { cifras: true });
  const referencia = await escribirDeMas(pago().getByLabel('Referencia'), 80);
  await captura('CN-12-05');
  await pago().getByRole('button', { name: 'Cancelar cobro' }).click();
  if (monto !== 14 || referencia !== 60) throw new Error(`quedaron ${monto} y ${referencia}`);
  return `Monto: ${monto} de 20 caracteres · referencia: ${referencia} de 80`;
});

caso({
  id: 'CN-12-06', tecnica: 'Escenario principal', titulo: 'Cobrar en efectivo con cambio: la mesa queda libre',
  actor: 'Cajera (mdiaz)', precondicion: 'La C-1041 de la Mesa 02 pidió la cuenta y ya tiene un pago de $100 del gerente (CN-12-04); la cajera tiene la caja abierta.',
  entradas: [valido('Método', 'Efectivo', 'Efectivo, tarjeta o transferencia'), valido('Monto de este pago', 'lo que falta', 'Mayor que cero'), valido('Monto recibido', '5000', 'Mayor o igual que el monto')],
  pasos: ['Cobro → Mesa 02', 'Efectivo, con el monto que falta', 'Monto recibido 5000', 'Presionar "Registrar pago"'],
  esperado: 'Muestra "Cambio a entregar" antes de cobrar; al registrar: "La comanda C-1041 se cerró: se generó el ticket y la Mesa 02 quedó libre."',
}, async () => {
  await cobro();
  await elegirCuenta('02');
  await pago().getByLabel('Monto recibido').fill('5000');
  const cambio = await vio(/^Cambio a entregar/, pago());
  await pago().getByRole('button', { name: 'Registrar pago' }).click();
  const aviso = await vio('La comanda C-1041 se cerró: se generó el ticket y la Mesa 02 quedó libre.');
  return `"${cambio.replace(/\s+/g, ' ')}"; "${aviso}"`;
});

caso({
  id: 'CN-12-07', tecnica: 'Clase inválida', titulo: 'El efectivo recibido no alcanza',
  actor: 'Cajera (mdiaz)', precondicion: 'La comanda de la Mesa 11 pidió la cuenta (CN-08-13).',
  entradas: [invalido('Monto recibido', '1', 'Menor que el monto del pago')],
  pasos: ['Cobro → Mesa 11', 'Efectivo, monto recibido 1', 'Presionar "Registrar pago"'],
  esperado: 'Avisa "No alcanza: faltan $…" y al intentar cobrar: "El monto recibido no alcanza para este pago." No se registra nada.',
}, async () => {
  await cobro();
  await elegirCuenta(11);
  await pago().getByLabel('Monto recibido').fill('1');
  const falta = await vio(/^No alcanza: faltan/, pago());
  await pago().getByRole('button', { name: 'Registrar pago' }).click();
  const mensaje = await vio('El monto recibido no alcanza para este pago.', pago());
  await captura('CN-12-07');
  return `"${falta.replace(/\s+/g, ' ')}"; "${mensaje}"`;
});

caso({
  id: 'CN-12-08', tecnica: 'Valor límite', titulo: 'Un pago de $0',
  actor: 'Cajera (mdiaz)',
  entradas: [invalido('Monto de este pago', '0', 'No mayor que cero (0: el límite)'), valido('Método', 'Tarjeta', 'Efectivo, tarjeta o transferencia')],
  pasos: ['Cobro → Mesa 11', 'Tarjeta, monto 0', 'Presionar "Registrar pago"'],
  esperado: '"El monto de este pago debe ser mayor que cero." y no se registra.',
}, async () => {
  await cobro();
  await elegirCuenta(11);
  await metodo('Tarjeta').click();
  await pago().getByLabel('Monto de este pago').fill('0');
  await pago().getByRole('button', { name: 'Registrar pago' }).click();
  return `"${await vio('El monto de este pago debe ser mayor que cero.', pago())}"`;
});

caso({
  id: 'CN-12-09', tecnica: 'Escenario alterno', titulo: 'Dividir la cuenta: una parte con tarjeta y el resto en efectivo',
  actor: 'Cajera (mdiaz)', precondicion: 'La comanda de la Mesa 11 ($127.60) pidió la cuenta.',
  entradas: [
    valido('Método', 'Tarjeta', 'Efectivo, tarjeta o transferencia'), valido('Monto de este pago', '50.00', 'Mayor que cero y menor que el total'),
    valido('Referencia', 'AUT-4521', 'Hasta 60 caracteres'), valido('Monto recibido', '77.60', 'Igual al monto (sin cambio)'),
  ],
  pasos: ['Cobro → Mesa 11', 'Tarjeta, 50.00, referencia AUT-4521 → "Registrar pago"', 'Efectivo por lo que falta, recibido 77.60 → "Registrar pago"'],
  esperado: 'Primer pago: "Se registró el pago. Falta $77.60."; segundo: "La comanda … se cerró: se generó el ticket y la Mesa 11 quedó libre."',
}, async () => {
  await cobro();
  await elegirCuenta(11);
  await metodo('Tarjeta').click();
  await pago().getByLabel('Monto de este pago').fill('50.00');
  await pago().getByLabel('Referencia').fill('AUT-4521');
  await pago().getByRole('button', { name: 'Registrar pago' }).click();
  const parcial = await vio(/^Se registró el pago\. Falta \$/);
  await metodo('Efectivo').click();
  await pago().getByLabel('Monto recibido').fill(await pago().getByLabel('Monto de este pago').inputValue());
  await pago().getByRole('button', { name: 'Registrar pago' }).click();
  const cierre = await vio(/se cerró: se generó el ticket y la Mesa 11 quedó libre\.$/);
  return `"${parcial}" · "${cierre}"`;
});

caso({
  id: 'CN-12-10', tecnica: 'Escenario alterno', titulo: 'Cancelar el pre-ticket: la comanda vuelve a Abierta',
  actor: 'Cajera (mdiaz) · Mesero (cruiz) en su tablet', precondicion: 'Carlos Ruiz pide la cuenta de la Mesa 08 (C-1042) desde su tablet.',
  pasos: ['En su tablet, el mesero presiona "Pedir la cuenta" en la C-1042', 'Cobro → Mesa 08 → "Cancelar pre-ticket"'],
  esperado: '"Se canceló el pre-ticket: la comanda C-1042 volvió a Abierta y Carlos puede agregar." y la Mesa 08 sale de Por cobrar.',
}, async () => {
  const mesero = await otraVentana('cruiz');
  try {
    await mesero.goto(`${BASE}/mis-mesas`);
    await mesero.locator('article.tarjeta-mi-mesa', { hasText: 'C-1042' }).getByRole('button', { name: 'Continuar comanda' }).click();
    await mesero.getByRole('button', { name: 'Pedir la cuenta' }).click();
    await mesero.getByText('Se pidió la cuenta: caja ya puede imprimir el pre-ticket.').waitFor();
  } finally {
    await mesero.close();
  }
  await cobro();
  await elegirCuenta('08');
  await p.getByRole('button', { name: 'Cancelar pre-ticket' }).click();
  const aviso = await vio('Se canceló el pre-ticket: la comanda C-1042 volvió a Abierta y Carlos puede agregar.');
  await cuenta('08').waitFor({ state: 'detached' });
  return `"${aviso}"; la Mesa 08 salió de Por cobrar`;
});

caso({
  id: 'CN-12-11', tecnica: 'Permisos por rol', titulo: 'El mesero no entra a Cobro',
  actor: 'Mesero (lmora)', precondicion: 'El rol Mesero no tiene «Registrar pagos».',
  pasos: ['Entrar como mesero', 'Abrir la dirección /cobro'],
  esperado: '"Cobro" no aparece en su menú y /cobro muestra "Sin acceso".',
}, async () => {
  await como('lmora');
  const enMenu = await p.getByRole('link', { name: 'Cobro' }).count();
  await p.goto(`${BASE}/cobro`);
  return `"Cobro" en el menú: ${enMenu ? 'sí' : 'no'}; /cobro muestra "${await vio('Sin acceso')}"`;
});

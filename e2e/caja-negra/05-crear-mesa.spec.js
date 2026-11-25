// CU-05 · Crear mesa (04)
// Entradas: número (obligatorio, entero del 1 al 999, a lo más 3 caracteres; "7" es la Mesa 07 y no se repite),
// capacidad (1 a 30, con los botones − y +) y zona (opcional, hasta 60).
import { BASE, captura, casos, como, escribirDeMas, invalido, p, tarjetaMesa as tarjeta, valido, vio } from './comun.js';

const caso = casos('CU-05');
const NUMERO_MAL = 'El número: solo números enteros del 1 al 999 (ej. 7 o 22).';
const dialogo = () => p.getByRole('dialog');
const numero = () => dialogo().getByLabel('Número');
const crear = () => dialogo().getByRole('button', { name: 'Crear mesa' });

async function crearMesa() {
  await como('lsaenz');
  await p.goto(`${BASE}/mesas`);
  await p.getByRole('button', { name: 'Crear mesa' }).first().click();
  await numero().waitFor();
}
const cancelar = () => dialogo().getByRole('button', { name: 'Cancelar' }).click();

caso({
  id: 'CN-05-01', tecnica: 'Escenario principal', titulo: 'Crear una mesa con número, capacidad y zona',
  actor: 'Gerente (lsaenz)',
  entradas: [
    valido('Número', '22', 'Entero del 1 al 999, no repetido'),
    valido('Capacidad', '4', 'Del 1 al 30'),
    valido('Zona', 'Terraza', 'Opcional, hasta 60 caracteres'),
  ],
  pasos: ['Mesas → Crear mesa', 'Escribir el número y la zona (capacidad 4)', 'Presionar "Crear mesa"'],
  esperado: '"Se creó la Mesa 22: ya aparece en el salón como Libre." y su tarjeta aparece en el salón para 4 personas.',
}, async () => {
  await crearMesa();
  await numero().fill('22');
  await dialogo().getByLabel('Zona').fill('Terraza');
  await crear().click();
  const aviso = await vio('Se creó la Mesa 22: ya aparece en el salón como Libre.');
  const capacidad = await vio('4 personas', tarjeta(22));
  return `"${aviso}"; la tarjeta de la Mesa 22 aparece en el salón (${capacidad})`;
});

caso({
  id: 'CN-05-02', tecnica: 'Clase inválida', titulo: 'Números de mesa que no son enteros positivos',
  actor: 'Gerente (lsaenz)',
  entradas: [
    invalido('Número', 'T1', 'Con letras'), invalido('Número', '-3', 'Negativo'),
    invalido('Número', '+5', 'Con signo'), invalido('Número', '2.5', 'Con decimales'),
  ],
  pasos: ['Crear mesa', 'Escribir cada valor en el campo Número'],
  esperado: 'El campo solo deja escribir dígitos (revisión del 11 nov): la letra, el signo y el punto no entran, así que no se puede capturar ninguno de los cuatro.',
}, async () => {
  await crearMesa();
  const quedaron = [];
  for (const n of ['T1', '-3', '+5', '2.5']) {
    await numero().fill('');
    await numero().pressSequentially(n, { delay: 0 });
    const valor = await numero().inputValue();
    if (/\D/.test(valor)) throw new Error(`el campo aceptó "${valor}"`);
    quedaron.push(`"${n}" → "${valor}"`);
  }
  await captura('CN-05-02');
  await cancelar();
  return `Solo entraron los dígitos: ${quedaron.join(', ')}; no se creó ninguna mesa`;
});

caso({
  id: 'CN-05-03', tecnica: 'Valor límite', titulo: 'Número 0 y número 1000: fuera del rango 1 a 999',
  actor: 'Gerente (lsaenz)',
  entradas: [
    invalido('Número', '0', 'Menor que el mínimo (0: el mínimo − 1)'),
    invalido('Número', '1000', 'Mayor que el máximo (1000: el máximo + 1)'),
  ],
  pasos: ['Crear mesa', 'Número "0" → "Crear mesa"', 'Escribir "1000" en el campo'],
  esperado: `"0" se rechaza con "${NUMERO_MAL}"; en "1000" el campo se detiene en 3 dígitos, así que no se puede escribir.`,
}, async () => {
  await crearMesa();
  await numero().fill('0');
  await crear().click();
  const mensaje = await vio(NUMERO_MAL, dialogo());
  await captura('CN-05-03');
  await numero().fill('');
  await numero().pressSequentially('1000', { delay: 0 });
  const escrito = await numero().inputValue();
  if (escrito.length !== 3) throw new Error(`el campo aceptó "${escrito}"`);
  await cancelar();
  return `"0": "${mensaje}"; al escribir "1000" el campo quedó en "${escrito}" (máximo 3 dígitos)`;
});

caso({
  id: 'CN-05-04', tecnica: 'Valor límite', titulo: 'Número 999 y capacidad en sus límites (1 y 30)',
  actor: 'Gerente (lsaenz)',
  entradas: [
    valido('Número', '999', 'Entero del 1 al 999, no repetido (999: el máximo)'),
    valido('Capacidad', '1', 'Del 1 al 30 (1: el mínimo)'),
    valido('Capacidad', '30', 'Del 1 al 30 (30: el máximo)'),
  ],
  pasos: ['Crear mesa con número 999', 'Bajar la capacidad con "−" hasta donde deje', 'Subirla con "+" hasta donde deje', 'Presionar "Crear mesa"'],
  esperado: '"−" se deshabilita en 1 persona y "+" en 30 (no se puede salir del rango); se crea la Mesa 999 para 30 personas.',
}, async () => {
  await crearMesa();
  await numero().fill('999');
  const menos = dialogo().getByRole('button', { name: 'Una persona menos' });
  const mas = dialogo().getByRole('button', { name: 'Una persona más' });
  while (await menos.isEnabled()) await menos.click();
  const minimo = await vio(/^\d+ personas?$/, dialogo());
  while (await mas.isEnabled()) await mas.click();
  const maximo = await vio(/^\d+ personas?$/, dialogo());
  await crear().click();
  const aviso = await vio('Se creó la Mesa 999: ya aparece en el salón como Libre.');
  return `"−" se detuvo en ${minimo} y "+" en ${maximo}; "${aviso}"`;
});

caso({
  id: 'CN-05-05', tecnica: 'Clase inválida', titulo: 'Número vacío y número repetido ("7" es la Mesa 07)',
  actor: 'Gerente (lsaenz)', precondicion: 'Existe la Mesa 07.',
  entradas: [invalido('Número', '', 'Vacío (es obligatorio)'), invalido('Número', '7', 'Igual al de una mesa existente')],
  pasos: ['Crear mesa', 'Sin número → "Crear mesa"', 'Número "7" → "Crear mesa"'],
  esperado: 'Vacío: "Escribe el número."; "7": "Ya existe la Mesa 07." (los números de un dígito se guardan con dos).',
}, async () => {
  await crearMesa();
  await crear().click();
  const vacio = await vio('Escribe el número.', dialogo());
  await numero().fill('7');
  await crear().click();
  const repetido = await vio('Ya existe la Mesa 07.', dialogo());
  await captura('CN-05-05');
  await cancelar();
  return `"${vacio}" · "${repetido}"`;
});

caso({
  id: 'CN-05-06', tecnica: 'Excepción', titulo: 'La capacidad no baja de una reservación ya hecha',
  actor: 'Gerente (lsaenz)', precondicion: 'La Mesa 03 tiene la reservación de Ana Martínez para 6 personas.',
  entradas: [invalido('Capacidad', '4', 'Menor que una reservación de la mesa (6)')],
  pasos: ['Mesa 03 → "Editar mesa"', 'Bajar la capacidad a 4', 'Presionar "Guardar cambios"'],
  esperado: '"Tiene la reservación de Ana Martínez para 6 personas: cámbiala de mesa primero." y la capacidad no cambia.',
}, async () => {
  await como('lsaenz');
  await p.goto(`${BASE}/mesas`);
  await tarjeta('03').click();
  await dialogo().getByRole('button', { name: 'Editar mesa' }).click();
  for (let i = 0; i < 2; i += 1) await dialogo().getByRole('button', { name: 'Una persona menos' }).click();
  await dialogo().getByRole('button', { name: 'Guardar cambios' }).click();
  const mensaje = await vio('Tiene la reservación de Ana Martínez para 6 personas: cámbiala de mesa primero.', dialogo());
  await captura('CN-05-06');
  await cancelar();
  return `"${mensaje}"`;
});

caso({
  id: 'CN-05-07', tecnica: 'Escenario principal', titulo: 'Modificar la zona de una mesa',
  actor: 'Gerente (lsaenz)', precondicion: 'Existe la Mesa 22 (CN-05-01).',
  entradas: [valido('Zona', 'Ventana', 'Opcional, hasta 60 caracteres')],
  pasos: ['Mesa 22 → "Editar mesa"', 'Cambiar la zona', 'Presionar "Guardar cambios"'],
  esperado: '"Se guardaron los cambios de la Mesa 22." y al volver a editarla la zona es "Ventana".',
}, async () => {
  await como('lsaenz');
  await p.goto(`${BASE}/mesas`);
  await tarjeta(22).click();
  await dialogo().getByRole('button', { name: 'Editar mesa' }).click();
  await dialogo().getByLabel('Zona').fill('Ventana');
  await dialogo().getByRole('button', { name: 'Guardar cambios' }).click();
  const aviso = await vio('Se guardaron los cambios de la Mesa 22.');
  await captura('CN-05-07');
  await tarjeta(22).click();
  await dialogo().getByRole('button', { name: 'Editar mesa' }).click();
  const zona = await dialogo().getByLabel('Zona').inputValue();
  await cancelar();
  if (zona !== 'Ventana') throw new Error(`la zona quedó "${zona}"`);
  return `"${aviso}"; al volver a editarla, la zona es "${zona}"`;
});

caso({
  id: 'CN-05-08', tecnica: 'Transición de estado', titulo: 'Dar de baja y reactivar una mesa, sin borrarla',
  actor: 'Gerente (lsaenz)', precondicion: 'La Mesa 999 está libre y sin reservaciones (CN-05-04).',
  pasos: ['Mesa 999 → "Editar mesa" → "Dar de baja" → "Sí, dar de baja"', 'En "Mesas dadas de baja", "Reactivar" la Mesa 999'],
  esperado: 'En el salón → dada de baja: "La Mesa 999 quedó dada de baja." y pasa a "Mesas dadas de baja"; '
    + 'dada de baja → en el salón: "La Mesa 999 regresó al salón."',
}, async () => {
  await como('lsaenz');
  await p.goto(`${BASE}/mesas`);
  await tarjeta(999).click();
  await dialogo().getByRole('button', { name: 'Editar mesa' }).click();
  await dialogo().getByRole('button', { name: 'Dar de baja' }).click();
  await dialogo().getByRole('button', { name: 'Sí, dar de baja' }).click();
  const baja = await vio('La Mesa 999 quedó dada de baja.');
  await p.locator('.mesas-baja li', { hasText: 'Mesa 999' }).waitFor();
  await captura('CN-05-08');
  await p.locator('.mesas-baja li', { hasText: 'Mesa 999' }).getByRole('button', { name: 'Reactivar' }).click();
  const regreso = await vio('La Mesa 999 regresó al salón.');
  return `"${baja}" (en "Mesas dadas de baja"); "${regreso}"`;
});

caso({
  id: 'CN-05-09', tecnica: 'Valor límite', titulo: 'Escribir de más en el número y la zona',
  actor: 'Gerente (lsaenz)',
  entradas: [invalido('Número', '123456', 'Más de 3 cifras (el máximo es 999)'), invalido('Zona', '80 caracteres (abcdefghij…)', 'Más del máximo de 60')],
  pasos: ['Mesas → Crear mesa', 'Teclear 6 cifras en el número y 80 caracteres en la zona', 'Cancelar'],
  esperado: 'El número se detiene en 3 cifras ("123") y la zona en 60 caracteres.',
}, async () => {
  await crearMesa();
  const n = await escribirDeMas(numero(), 6, { cifras: true });
  const zona = await escribirDeMas(dialogo().getByLabel('Zona'), 80);
  const escrito = await numero().inputValue();
  await captura('CN-05-09');
  await cancelar();
  if (n !== 3 || zona !== 60) throw new Error(`quedaron ${n} y ${zona}`);
  return `Número: "${escrito}" (${n} de 6 cifras) · zona: ${zona} de 80 caracteres`;
});

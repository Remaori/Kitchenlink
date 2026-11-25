// CU-06 · Gestión de reservaciones (03a) y tiempos de espera (03b) · la hora de la aplicación es 19:09
// Entradas de la reservación: fecha (hasta un año adelante), hora (futura), personas (entero 1 a 30), mesa,
// nombre (letras, al menos 2) y teléfono (opcional, 10 dígitos). De la lista de espera: nombre, personas,
// teléfono y espera estimada (entero 0 a 240 min).
import { BASE, captura, casos, como, escribirDeMas, invalido, p, valido, vio } from './comun.js';

const caso = casos('CU-06');
const formulario = () => p.locator('form.formulario-reservacion');
const espera = () => p.locator('form.agregar-espera');
const filaReservacion = (nombre) => p.locator('li.agenda-fila', { hasText: nombre });
const grupo = (nombre) => p.locator('.espera-lista li', { hasText: nombre });
const NOMBRE_MAL = 'El nombre: usa solo letras (sin números ni símbolos).';
const TELEFONO_MAL = 'El teléfono: 10 dígitos (ej. 55 1234 5678).';

async function reservaciones() {
  await como('alopez');
  await p.goto(`${BASE}/reservaciones`);
  await p.getByRole('heading', { name: 'Reservaciones' }).waitFor();
}
/** Llena la nueva reservación; espera a que el sistema sugiera la mesa si hay una que sirva */
async function reservar({ fecha, hora, personas, nombre, telefono = '' }) {
  if (fecha) await formulario().getByLabel('Fecha').fill(fecha);
  if (hora) await formulario().getByLabel('Hora').fill(hora);
  if (personas != null) await formulario().getByLabel('Personas').fill(personas);
  if (/^\d+$/.test(personas ?? '4') && Number(personas ?? 4) <= 30 && Number(personas ?? 4) >= 1) {
    await formulario().getByLabel('Mesa', { exact: true }).locator('option:checked:not([value=""])').waitFor({ state: 'attached' });
  }
  await formulario().getByLabel('Nombre').fill(nombre);
  await formulario().getByLabel('Teléfono').fill(telefono);
  await formulario().getByRole('button', { name: 'Registrar reservación' }).click();
}
async function listaEspera() {
  await como('alopez');
  await p.goto(`${BASE}/lista-espera`);
  await p.getByRole('heading', { name: 'Lista de espera', exact: true }).waitFor();
}
async function agregarEspera({ nombre, personas, telefono = '', estimada = '' }) {
  await espera().getByLabel('Nombre').fill(nombre);
  await espera().getByLabel('Personas').fill(personas);
  await espera().getByLabel('Teléfono (opcional)').fill(telefono);
  await espera().getByLabel('Espera estimada (min)').fill(estimada);
  await espera().getByRole('button', { name: 'Agregar', exact: true }).click();
}

// ---------- 03a · Reservaciones ----------
caso({
  id: 'CN-06-01', tecnica: 'Escenario principal', titulo: 'Registrar una reservación con la mesa que sugiere el sistema',
  actor: 'Hostess (alopez)',
  entradas: [
    valido('Hora', '21:00', 'Hora futura'),
    valido('Personas', '4', 'Entero del 1 al 30'),
    valido('Nombre del cliente', 'Jorge Salinas', 'Solo letras, al menos 2'),
    valido('Teléfono', '(55) 2468-1357', '10 dígitos, con paréntesis, espacios o guiones'),
  ],
  pasos: ['Reservaciones', 'Hora 21:00 y 4 personas (el sistema sugiere la mesa)', 'Escribir nombre y teléfono', 'Presionar "Registrar reservación"'],
  esperado: '"Se registró la reservación de Jorge Salinas (Mesa N, 21:00). Queda Por confirmar." y el teléfono se guarda con un solo formato ("Llamar al 55 2468 1357").',
}, async () => {
  await reservaciones();
  await reservar({ hora: '21:00', personas: '4', nombre: 'Jorge Salinas', telefono: '(55) 2468-1357' });
  const aviso = await vio(/^Se registró la reservación de Jorge Salinas \(Mesa \d+, 21:00\)\. Queda Por confirmar\.$/);
  const detalle = await vio(/^Llamar al /, filaReservacion('Jorge Salinas'));
  return `"${aviso}"; en la agenda: "${detalle}"`;
});

caso({
  id: 'CN-06-02', tecnica: 'Clase inválida', titulo: 'Nombre con números, teléfono sin dígitos y personas en notación científica',
  actor: 'Hostess (alopez)',
  entradas: [
    invalido('Nombre del cliente', '12345', 'Con números o símbolos'),
    invalido('Teléfono', '+++++++', 'Sin dígitos'),
    invalido('Personas', '1e1', 'No es un entero escrito con cifras'),
    valido('Hora', '21:30', 'Hora futura'),
  ],
  pasos: ['Nueva reservación a las 21:30', 'Escribir los datos', 'Presionar "Registrar reservación"'],
  esperado: `No se registra; un mensaje por campo: "${NOMBRE_MAL}", "${TELEFONO_MAL}" y "Las personas debe ser un número entero."`,
}, async () => {
  await reservaciones();
  await reservar({ hora: '21:30', personas: '1e1', nombre: '12345', telefono: '+++++++' });
  const mensajes = [await vio(NOMBRE_MAL), await vio(TELEFONO_MAL), await vio('Las personas debe ser un número entero.')];
  await captura('CN-06-02');
  return `Rechazado: ${mensajes.map((m) => `"${m}"`).join(' · ')}`;
});

caso({
  id: 'CN-06-03', tecnica: 'Valor límite', titulo: 'Reservación para 0 y para 31 personas',
  actor: 'Hostess (alopez)',
  entradas: [
    invalido('Personas', '0', 'Menor que el mínimo (0: el mínimo − 1)'),
    invalido('Personas', '31', 'Mayor que el máximo (31: el máximo + 1)'),
    valido('Nombre del cliente', 'Grupo Rivera', 'Solo letras, al menos 2'),
  ],
  pasos: ['Nueva reservación a las 21:30', 'Personas 0 → "Registrar reservación"', 'Personas 31 → "Registrar reservación"'],
  esperado: 'Con 0: "Las personas: mínimo 1."; con 31: "Las personas: máximo 30." No se registra.',
}, async () => {
  await reservaciones();
  await reservar({ hora: '21:30', personas: '0', nombre: 'Grupo Rivera' });
  const minimo = await vio('Las personas: mínimo 1.');
  await reservar({ personas: '31', nombre: 'Grupo Rivera' });
  const maximo = await vio('Las personas: máximo 30.');
  await captura('CN-06-03');
  return `"${minimo}" · "${maximo}"`;
});

caso({
  id: 'CN-06-04', tecnica: 'Valor límite', titulo: 'Nombre de una sola letra y teléfono de 9 dígitos',
  actor: 'Hostess (alopez)',
  entradas: [
    invalido('Nombre del cliente', 'A', 'Una sola letra (el mínimo es 2)'),
    invalido('Teléfono', '55 1234 567', 'Menos de 10 dígitos (9: el exacto − 1)'),
    valido('Personas', '2', 'Entero del 1 al 30'),
  ],
  pasos: ['Nueva reservación a las 21:30 para 2', 'Nombre "A" y teléfono de 9 dígitos', 'Presionar "Registrar reservación"'],
  esperado: `"${NOMBRE_MAL}" y "${TELEFONO_MAL}"`,
}, async () => {
  await reservaciones();
  await reservar({ hora: '21:30', personas: '2', nombre: 'A', telefono: '55 1234 567' });
  const nombre = await vio(NOMBRE_MAL);
  const telefono = await vio(TELEFONO_MAL);
  return `"${nombre}" · "${telefono}"`;
});

caso({
  id: 'CN-06-05', tecnica: 'Excepción', titulo: 'Una reservación es para una hora futura',
  actor: 'Hostess (alopez)', precondicion: 'La hora de la aplicación es 19:09.',
  entradas: [invalido('Hora', '19:05', 'Hora que ya pasó'), valido('Personas', '2', 'Entero del 1 al 30'), valido('Nombre del cliente', 'Pareja Núñez', 'Solo letras, al menos 2')],
  pasos: ['Nueva reservación a las 19:05 para 2', 'Presionar "Registrar reservación"'],
  esperado: '"Una reservación aparta mesa para una hora futura. Si el cliente ya llegó, va a la lista de espera."',
}, async () => {
  await reservaciones();
  await reservar({ hora: '19:05', personas: '2', nombre: 'Pareja Núñez' });
  return `"${await vio('Una reservación aparta mesa para una hora futura. Si el cliente ya llegó, va a la lista de espera.')}"`;
});

caso({
  id: 'CN-06-06', tecnica: 'Valor límite', titulo: 'Fecha a un año y un día: más allá del límite',
  actor: 'Hostess (alopez)', precondicion: 'Hoy es el 22 de septiembre de 2026 en la aplicación.',
  entradas: [invalido('Fecha', '2027-09-23', 'Más de un año adelante (el máximo + 1 día)'), valido('Hora', '20:00', 'Hora futura'), valido('Nombre del cliente', 'Boda Ramírez', 'Solo letras, al menos 2')],
  pasos: ['Nueva reservación con fecha 23/09/2027, 20:00, 4 personas', 'Presionar "Registrar reservación"'],
  esperado: '"La fecha: las reservaciones se toman hasta con un año de anticipación." y no se registra.',
}, async () => {
  await reservaciones();
  await reservar({ fecha: '2027-09-23', hora: '20:00', personas: '4', nombre: 'Boda Ramírez' });
  return `"${await vio('La fecha: las reservaciones se toman hasta con un año de anticipación.')}"`;
});

caso({
  id: 'CN-06-07', tecnica: 'Transición de estado', titulo: 'Confirmar una reservación',
  actor: 'Hostess (alopez)', precondicion: 'La reservación de Jorge Salinas está Por confirmar (CN-06-01).',
  pasos: ['En la agenda, "Confirmar" en Jorge Salinas'],
  esperado: 'Por confirmar → Confirmada: "Se confirmó la reservación de Jorge Salinas."',
}, async () => {
  await reservaciones();
  await filaReservacion('Jorge Salinas').getByRole('button', { name: 'Confirmar' }).click();
  const aviso = await vio('Se confirmó la reservación de Jorge Salinas.');
  return `"${aviso}"; la agenda la muestra como ${await vio('Confirmada', filaReservacion('Jorge Salinas'))}`;
});

caso({
  id: 'CN-06-08', tecnica: 'Transición de estado', titulo: 'Cancelar una reservación',
  actor: 'Hostess (alopez)', precondicion: 'La reservación de Jorge Salinas está Confirmada (CN-06-07).',
  pasos: ['En la agenda, tocar el nombre Jorge Salinas', 'Presionar "Cancelar reservación"'],
  esperado: 'Confirmada → Cancelada: "Se canceló la reservación de Jorge Salinas." y su mesa vuelve a estar disponible a esa hora.',
}, async () => {
  await reservaciones();
  await filaReservacion('Jorge Salinas').getByRole('button', { name: 'Jorge Salinas' }).click();
  await p.getByRole('button', { name: 'Cancelar reservación' }).click();
  const aviso = await vio('Se canceló la reservación de Jorge Salinas.');
  return `"${aviso}"; en la agenda: ${await vio('Cancelada', filaReservacion('Jorge Salinas'))}`;
});

caso({
  id: 'CN-06-09', tecnica: 'Escenario principal', titulo: 'Marcar la llegada de un cliente dentro de su tolerancia',
  actor: 'Hostess (alopez)', precondicion: 'Roberto Díaz reservó a las 19:00 en la Mesa 04; a las 19:09 está dentro de la tolerancia (15 min).',
  pasos: ['En la agenda, "Marcar llegada" en Roberto Díaz'],
  esperado: '"Roberto Díaz llegó: la Mesa 04 queda Por atender."',
}, async () => {
  await reservaciones();
  await filaReservacion('Roberto Díaz').getByRole('button', { name: 'Marcar llegada' }).click();
  return `"${await vio('Roberto Díaz llegó: la Mesa 04 queda Por atender.')}"`;
});

// ---------- 03b · Lista de espera ----------
caso({
  id: 'CN-06-10', tecnica: 'Escenario principal', titulo: 'Agregar un grupo a la lista de espera con su estimado',
  actor: 'Hostess (alopez)',
  entradas: [
    valido('Nombre del cliente', 'Carlos Peña', 'Solo letras, al menos 2'),
    valido('Personas', '2', 'Entero del 1 al 30'),
    valido('Espera estimada (min)', '20', 'Entero del 0 al 240'),
  ],
  pasos: ['Lista de espera', 'Escribir nombre, personas y espera estimada', 'Presionar "Agregar"'],
  esperado: '"Carlos Peña quedó en la lista de espera." al final de la lista, "Esperando 0 min" y "Estimado: mesa en ~20 min".',
}, async () => {
  await listaEspera();
  await agregarEspera({ nombre: 'Carlos Peña', personas: '2', estimada: '20' });
  const aviso = await vio('Carlos Peña quedó en la lista de espera.');
  const tiempo = await vio('Esperando 0 min', grupo('Carlos Peña'));
  const estimado = await vio('Estimado: mesa en ~20 min', grupo('Carlos Peña'));
  return `"${aviso}"; "${tiempo}" · "${estimado}"`;
});

caso({
  id: 'CN-06-11', tecnica: 'Clase inválida', titulo: 'Lista de espera: nombre que no es nombre, personas con decimales y teléfono corto',
  actor: 'Hostess (alopez)',
  entradas: [
    invalido('Nombre del cliente', 'Mesa 4', 'Con números o símbolos'),
    invalido('Personas', '2.5', 'Con decimales'),
    invalido('Teléfono', '123', 'Menos de 10 dígitos'),
  ],
  pasos: ['Lista de espera', 'Escribir los datos', 'Presionar "Agregar"'],
  esperado: `No se agrega: "${NOMBRE_MAL}", "Las personas debe ser un número entero." y "${TELEFONO_MAL}"`,
}, async () => {
  await listaEspera();
  await agregarEspera({ nombre: 'Mesa 4', personas: '2.5', telefono: '123' });
  const mensajes = [await vio(NOMBRE_MAL), await vio('Las personas debe ser un número entero.'), await vio(TELEFONO_MAL)];
  await captura('CN-06-11');
  return `Rechazado: ${mensajes.map((m) => `"${m}"`).join(' · ')}`;
});

caso({
  id: 'CN-06-12', tecnica: 'Valor límite', titulo: 'Lista de espera: 31 personas y 241 minutos de espera estimada',
  actor: 'Hostess (alopez)',
  entradas: [
    invalido('Personas', '31', 'Mayor que el máximo (31: el máximo + 1)'),
    invalido('Espera estimada (min)', '241', 'Mayor que el máximo (241: el máximo + 1)'),
    valido('Nombre del cliente', 'Familia Ochoa', 'Solo letras, al menos 2'),
  ],
  pasos: ['Lista de espera', 'Escribir los datos', 'Presionar "Agregar"'],
  esperado: 'No se agrega: "Las personas: máximo 30." y "La espera estimada: máximo 240."',
}, async () => {
  await listaEspera();
  await agregarEspera({ nombre: 'Familia Ochoa', personas: '31', estimada: '241' });
  const personas = await vio('Las personas: máximo 30.');
  const estimada = await vio('La espera estimada: máximo 240.');
  await captura('CN-06-12');
  return `"${personas}" · "${estimada}"`;
});

caso({
  id: 'CN-06-13', tecnica: 'Escenario principal', titulo: 'Asignar mesa a un grupo de la lista: sale de la lista',
  actor: 'Hostess (alopez)', precondicion: 'Carlos Peña (2 personas) espera mesa (CN-06-10).',
  pasos: ['Lista de espera → elegir a Carlos Peña', 'En "Asignar mesa", "Asignar" en la primera mesa disponible de su tamaño'],
  esperado: '"Carlos Peña pasó a la Mesa N: queda Por atender para que el mesero abra la comanda." y ya no está en la lista.',
}, async () => {
  await listaEspera();
  await grupo('Carlos Peña').locator('button.espera-grupo').click();
  await p.getByRole('heading', { name: 'Asignar mesa a Carlos Peña' }).waitFor();
  await p.locator('.asignar-mesa').getByRole('button', { name: 'Asignar' }).first().click();
  const aviso = await vio(/^Carlos Peña pasó a la Mesa \d+: queda Por atender para que el mesero abra la comanda\.$/);
  await grupo('Carlos Peña').waitFor({ state: 'detached' });
  return `"${aviso}"; Carlos Peña ya no está en la lista`;
});

caso({
  id: 'CN-06-14', tecnica: 'Escenario alterno', titulo: 'Un grupo que se cansa de esperar se retira de la lista',
  actor: 'Hostess (alopez)',
  entradas: [valido('Nombre del cliente', 'Lucía Torres', 'Solo letras, al menos 2'), valido('Personas', '3', 'Entero del 1 al 30')],
  pasos: ['Agregar a Lucía Torres (3 personas)', 'En su fila, "Retirar"'],
  esperado: '"Lucía Torres se retiró de la lista." y ya no aparece.',
}, async () => {
  await listaEspera();
  await agregarEspera({ nombre: 'Lucía Torres', personas: '3' });
  await vio('Lucía Torres quedó en la lista de espera.');
  await grupo('Lucía Torres').getByRole('button', { name: 'Retirar' }).click();
  const aviso = await vio('Lucía Torres se retiró de la lista.');
  await grupo('Lucía Torres').waitFor({ state: 'detached' });
  return `"${aviso}"`;
});

caso({
  id: 'CN-06-15', tecnica: 'Valor límite', titulo: 'Escribir de más en la reservación y en la lista de espera',
  actor: 'Hostess (alopez)',
  entradas: [invalido('Nombre', '150 caracteres (abcdefghij…)', 'Más del máximo de 120'), invalido('Teléfono', '30 caracteres (1234567890…)', 'Más del máximo de 20'),
    invalido('Solicitudes especiales', '350 caracteres (abcdefghij…)', 'Más del máximo de 300'), invalido('Nota (opcional)', '200 caracteres (abcdefghij…)', 'Más del máximo de 160'),
    invalido('Personas', '10 cifras (1234567890)', 'Más de 3 cifras (el máximo es 30)'), invalido('Espera estimada (min)', '10 cifras (1234567890)', 'Más de 3 cifras (el máximo es 240)')],
  pasos: ['Reservaciones: teclear de más en las personas, el nombre, el teléfono y las solicitudes', 'Lista de espera: teclear de más en las personas, el nombre, la nota y la espera estimada', 'Salir sin registrar'],
  esperado: 'Cada campo se detiene en su máximo: nombre 120, teléfono 20, solicitudes 300, nota 160, y las personas y la espera estimada en 3 cifras.',
}, async () => {
  await reservaciones();
  const nombre = await escribirDeMas(formulario().getByLabel('Nombre'), 150);
  const telefono = await escribirDeMas(formulario().getByLabel('Teléfono'), 30, { cifras: true });
  const solicitudes = await escribirDeMas(formulario().locator('#solicitudes'), 350);
  const personas = await escribirDeMas(formulario().getByLabel('Personas'), 10, { cifras: true });
  await listaEspera();
  const nombreEspera = await escribirDeMas(espera().getByLabel('Nombre'), 150);
  const nota = await escribirDeMas(espera().getByLabel('Nota (opcional)'), 200);
  const personasEspera = await escribirDeMas(espera().getByLabel('Personas'), 10, { cifras: true });
  const estimada = await escribirDeMas(espera().getByLabel('Espera estimada (min)'), 10, { cifras: true });
  const quedaron = [nombre, telefono, solicitudes, nombreEspera, nota, personas, personasEspera, estimada].join();
  if (quedaron !== '120,20,300,120,160,3,3,3') throw new Error(`quedaron ${quedaron}`);
  return `Reservación: nombre ${nombre} de 150, teléfono ${telefono} de 30, solicitudes ${solicitudes} de 350 · lista de espera: nombre ${nombreEspera} de 150, nota ${nota} de 200 · personas ${personas} y ${personasEspera} cifras de 10, espera estimada ${estimada} de 10`;
});

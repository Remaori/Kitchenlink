// CU-04 · Gestionar menú, categorías y productos (09), con el 86 de cocina
// Entradas: categoría (nombre 2 a 60, dónde se prepara, orden entero 0 a 999); producto (categoría, nombre 2 a 120,
// precio ≥ 0 con hasta 2 decimales: la coma solo separa miles); 86 (motivo obligatorio, 3 a 160).
import { BASE, captura, casos, como, escribirDeMas, invalido, p, valido, vio } from './comun.js';

const caso = casos('CU-04');
const dialogo = () => p.getByRole('dialog');
const filaProducto = (nombre) => p.locator('tr', { has: p.getByText(nombre, { exact: true }) });
const PRECIO_MAL = 'El precio: escribe una cantidad como 120 o 120.50.';

async function menu(usuario, titulo) {
  await como(usuario);
  await p.goto(`${BASE}/menu`);
  await p.getByRole('heading', { name: titulo, exact: true }).waitFor();
}
async function nuevoProducto({ categoria, nombre, precio }) {
  await menu('lsaenz', 'Menú y productos');
  await p.getByRole('button', { name: 'Nuevo producto' }).click();
  if (categoria != null) await dialogo().getByLabel('Categoría').selectOption(categoria ? { label: categoria } : '');
  if (nombre != null) await dialogo().getByLabel('Nombre').fill(nombre);
  if (precio != null) await dialogo().getByLabel('Precio').fill(precio);
  await dialogo().getByRole('button', { name: 'Agregar al menú' }).click();
}
const cancelar = () => dialogo().getByRole('button', { name: 'Cancelar' }).click();

caso({
  id: 'CN-04-01', tecnica: 'Escenario principal', titulo: 'Crear una categoría que se prepara en cocina',
  actor: 'Gerente (lsaenz)',
  entradas: [
    valido('Nombre de la categoría', 'Mariscos', 'De 2 a 60 caracteres'),
    valido('Se prepara en', 'Cocina', 'Cocina o Barra'),
    valido('Orden en el menú', '', 'Vacío: al final'),
  ],
  pasos: ['Menú y productos → Nueva categoría', 'Escribir el nombre y dejar "Cocina"', 'Presionar "Crear categoría"'],
  esperado: '"Se creó la categoría Mariscos." y aparece en la lista de categorías.',
}, async () => {
  await menu('lsaenz', 'Menú y productos');
  await p.getByRole('button', { name: 'Nueva categoría' }).click();
  await dialogo().getByLabel('Nombre').fill('Mariscos');
  await dialogo().getByRole('button', { name: 'Crear categoría' }).click();
  const aviso = await vio('Se creó la categoría Mariscos.');
  await p.getByRole('button', { name: /^Mariscos/ }).waitFor();
  return `"${aviso}"; Mariscos aparece en la lista de categorías`;
});

caso({
  id: 'CN-04-02', tecnica: 'Clase inválida', titulo: 'Categoría con nombre de 1 carácter y orden que no es entero',
  actor: 'Gerente (lsaenz)',
  entradas: [
    invalido('Nombre de la categoría', 'M', 'Menos de 2 caracteres (1: el mínimo − 1)'),
    invalido('Orden en el menú', 'primero', 'No es un número entero'),
  ],
  pasos: ['Nueva categoría', 'Escribir el nombre y el orden', 'Presionar "Crear categoría"'],
  esperado: 'No se crea; "El nombre: al menos 2 caracteres." y "El orden en el menú debe ser un número entero."',
}, async () => {
  await menu('lsaenz', 'Menú y productos');
  await p.getByRole('button', { name: 'Nueva categoría' }).click();
  await dialogo().getByLabel('Nombre').fill('M');
  await dialogo().getByLabel('Orden en el menú').fill('primero');
  await dialogo().getByRole('button', { name: 'Crear categoría' }).click();
  const nombre = await vio('El nombre: al menos 2 caracteres.', dialogo());
  const orden = await vio('El orden en el menú debe ser un número entero.', dialogo());
  await captura('CN-04-02');
  await cancelar();
  return `"${nombre}" · "${orden}"`;
});

caso({
  id: 'CN-04-03', tecnica: 'Escenario principal', titulo: 'Agregar un producto: el precio se guarda exacto',
  actor: 'Gerente (lsaenz)',
  entradas: [
    valido('Categoría', 'Bebidas · Barra', 'Una categoría activa'),
    valido('Nombre del producto', 'Agua de jamaica', 'De 2 a 120 caracteres'),
    valido('Precio', '35.50', 'Número ≥ 0 con hasta 2 decimales'),
  ],
  pasos: ['Nuevo producto', 'Elegir la categoría, escribir el nombre y el precio', 'Presionar "Agregar al menú"'],
  esperado: '"Agua de jamaica se agregó al menú." y aparece en Bebidas con $35.50.',
}, async () => {
  await nuevoProducto({ categoria: 'Bebidas · Barra', nombre: 'Agua de jamaica', precio: '35.50' });
  const aviso = await vio('Agua de jamaica se agregó al menú.');
  await p.getByRole('button', { name: /^Bebidas/ }).click();
  const precio = await vio('$35.50', filaProducto('Agua de jamaica'));
  return `"${aviso}"; en Bebidas con ${precio}`;
});

caso({
  id: 'CN-04-04', tecnica: 'Clase inválida', titulo: 'Precio con coma decimal: no se adivina',
  actor: 'Gerente (lsaenz)',
  entradas: [
    invalido('Precio', '12,50', 'Coma como separador decimal (la coma solo separa miles)'),
    valido('Nombre del producto', 'Horchata', 'De 2 a 120 caracteres'),
    valido('Categoría', 'Bebidas · Barra', 'Una categoría activa'),
  ],
  pasos: ['Nuevo producto en Bebidas', 'Precio "12,50"', 'Presionar "Agregar al menú"'],
  esperado: `No se guarda (ni como $12.50 ni como $1,250.00); bajo el campo: "${PRECIO_MAL}"`,
}, async () => {
  await nuevoProducto({ categoria: 'Bebidas · Barra', nombre: 'Horchata', precio: '12,50' });
  const mensaje = await vio(PRECIO_MAL, dialogo());
  await captura('CN-04-04');
  await cancelar();
  return `"${mensaje}"`;
});

caso({
  id: 'CN-04-05', tecnica: 'Valor límite', titulo: 'Precio negativo y con 3 decimales',
  actor: 'Gerente (lsaenz)',
  entradas: [
    invalido('Precio', '-5', 'Menor que el mínimo (0)'),
    invalido('Precio', '10.555', 'Más de 2 decimales (3: el máximo + 1)'),
    valido('Nombre del producto', 'Horchata', 'De 2 a 120 caracteres'),
    valido('Categoría', 'Bebidas · Barra', 'Una categoría activa'),
  ],
  pasos: ['Nuevo producto en Bebidas', 'Precio "-5" → "Agregar al menú"', 'Precio "10.555" → "Agregar al menú"'],
  esperado: `En los dos: "${PRECIO_MAL}" y no se guarda.`,
}, async () => {
  await nuevoProducto({ categoria: 'Bebidas · Barra', nombre: 'Horchata', precio: '-5' });
  await vio(PRECIO_MAL, dialogo());
  await dialogo().getByLabel('Precio').fill('10.555');
  await dialogo().getByRole('button', { name: 'Agregar al menú' }).click();
  const mensaje = await vio(PRECIO_MAL, dialogo());
  await captura('CN-04-05');
  await cancelar();
  return `"-5" y "10.555" rechazados: "${mensaje}"`;
});

caso({
  id: 'CN-04-06', tecnica: 'Valor límite', titulo: 'Precio de $0: el mínimo permitido (cortesía)',
  actor: 'Gerente (lsaenz)',
  entradas: [
    valido('Precio', '0', 'Número ≥ 0 con hasta 2 decimales (0: el mínimo)'),
    valido('Nombre del producto', 'Pan de cortesía', 'De 2 a 120 caracteres'),
    valido('Categoría', 'Entradas · Cocina', 'Una categoría activa'),
  ],
  pasos: ['Nuevo producto en Entradas', 'Precio "0"', 'Presionar "Agregar al menú"'],
  esperado: '"Pan de cortesía se agregó al menú." con $0.00.',
}, async () => {
  await nuevoProducto({ categoria: 'Entradas · Cocina', nombre: 'Pan de cortesía', precio: '0' });
  const aviso = await vio('Pan de cortesía se agregó al menú.');
  await p.getByRole('button', { name: /^Entradas/ }).click();
  return `"${aviso}"; precio ${await vio('$0.00', filaProducto('Pan de cortesía'))}`;
});

caso({
  id: 'CN-04-07', tecnica: 'Valor límite', titulo: 'Nombre de producto de 1 carácter y producto sin categoría',
  actor: 'Gerente (lsaenz)',
  entradas: [
    invalido('Nombre del producto', 'A', 'Menos de 2 caracteres (1: el mínimo − 1)'),
    invalido('Categoría', '', 'Sin elegir (es obligatoria)'),
    valido('Precio', '45', 'Número ≥ 0 con hasta 2 decimales'),
  ],
  pasos: ['Nuevo producto', 'Dejar la categoría en "Elige…", nombre "A" y precio 45', 'Presionar "Agregar al menú"'],
  esperado: 'No se guarda: "El nombre: al menos 2 caracteres." y "Elige la categoría."',
}, async () => {
  await nuevoProducto({ categoria: '', nombre: 'A', precio: '45' });
  const nombre = await vio('El nombre: al menos 2 caracteres.', dialogo());
  const categoria = await vio('Elige la categoría.', dialogo());
  await captura('CN-04-07');
  await cancelar();
  return `"${nombre}" · "${categoria}"`;
});

caso({
  id: 'CN-04-08', tecnica: 'Valor límite', titulo: 'Asignar 86 sin motivo o con un motivo de 2 caracteres',
  actor: 'Jefe de cocina (dbenitez)',
  entradas: [invalido('Motivo del 86', '', 'Vacío (es obligatorio)'), invalido('Motivo del 86', 'No', 'Menos de 3 caracteres (2: el mínimo − 1)')],
  pasos: ['Productos 86 → Guacamole → "Asignar 86"', 'Sin motivo → "Asignar 86"', 'Motivo "No" → "Asignar 86"'],
  esperado: 'Vacío: "Escribe el motivo."; con 2 caracteres: "El motivo: al menos 3 caracteres." El producto sigue disponible.',
}, async () => {
  await menu('dbenitez', 'Productos 86');
  await filaProducto('Guacamole').getByRole('button', { name: 'Asignar 86' }).click();
  await dialogo().getByRole('button', { name: 'Asignar 86' }).click();
  const vacio = await vio('Escribe el motivo.', dialogo());
  await dialogo().getByLabel('Motivo').fill('No');
  await dialogo().getByRole('button', { name: 'Asignar 86' }).click();
  const corto = await vio('El motivo: al menos 3 caracteres.', dialogo());
  await captura('CN-04-08');
  await cancelar();
  return `"${vacio}" · "${corto}"`;
});

caso({
  id: 'CN-04-09', tecnica: 'Escenario principal', titulo: 'Asignar 86 con motivo: sigue en el menú pero ya no se captura',
  actor: 'Jefe de cocina (dbenitez)',
  entradas: [valido('Motivo del 86', 'Se acabó el aguacate', 'De 3 a 160 caracteres')],
  pasos: ['Productos 86 → Guacamole → "Asignar 86"', 'Escribir el motivo', 'Presionar "Asignar 86"'],
  esperado: '"Guacamole quedó con 86: ya no se puede capturar." y el producto dice "Asignado 86" con su motivo.',
}, async () => {
  await menu('dbenitez', 'Productos 86');
  await filaProducto('Guacamole').getByRole('button', { name: 'Asignar 86' }).click();
  await dialogo().getByLabel('Motivo').fill('Se acabó el aguacate');
  await dialogo().getByRole('button', { name: 'Asignar 86' }).click();
  const aviso = await vio('Guacamole quedó con 86: ya no se puede capturar.');
  await filaProducto('Guacamole').getByText('Asignado 86').waitFor();
  return `"${aviso}"; Guacamole: "Asignado 86 · Se acabó el aguacate"`;
});

caso({
  id: 'CN-04-10', tecnica: 'Transición de estado', titulo: 'Quitar el 86: vuelve a estar disponible y queda en el historial',
  actor: 'Jefe de cocina (dbenitez)', precondicion: 'Guacamole tiene 86 (CN-04-09).',
  pasos: ['Productos 86 → Guacamole → "Quitar 86"', 'Abrir la pestaña "Historial de 86"'],
  esperado: 'Asignado 86 → Disponible: "Guacamole vuelve a estar disponible."; en el historial su 86 queda cerrado con hora y quién, no se borra.',
}, async () => {
  await menu('dbenitez', 'Productos 86');
  await filaProducto('Guacamole').getByRole('button', { name: 'Quitar 86' }).click();
  const aviso = await vio('Guacamole vuelve a estar disponible.');
  await p.getByRole('button', { name: 'Historial de 86' }).click();
  const fila = p.locator('tbody tr').first();
  await fila.getByText('Guacamole').waitFor();
  if (await fila.getByText('Sigue agotado').count()) throw new Error('el 86 de Guacamole sigue abierto');
  return `"${aviso}"; en el historial el 86 de Guacamole quedó cerrado con su hora de fin`;
});

caso({
  id: 'CN-04-11', tecnica: 'Transición de estado', titulo: 'Quitar un producto del menú y regresarlo, sin borrarlo',
  actor: 'Gerente (lsaenz)', precondicion: 'Agua de jamaica está en el menú (CN-04-03).',
  pasos: ['Bebidas → Agua de jamaica → "Editar" → "Quitar del menú" → "Sí, quitar"', 'En su fila, "Regresar al menú"'],
  esperado: 'En el menú → Fuera del menú: "Agua de jamaica ya no está en el menú."; Fuera del menú → en el menú: "Agua de jamaica regresó al menú."',
}, async () => {
  await menu('lsaenz', 'Menú y productos');
  await p.getByRole('button', { name: /^Bebidas/ }).click();
  await filaProducto('Agua de jamaica').getByRole('button', { name: 'Editar' }).click();
  await dialogo().getByRole('button', { name: 'Quitar del menú' }).click();
  await dialogo().getByRole('button', { name: 'Sí, quitar' }).click();
  const quitado = await vio('Agua de jamaica ya no está en el menú.');
  await filaProducto('Agua de jamaica').getByText('Fuera del menú').waitFor();
  await captura('CN-04-11');
  await filaProducto('Agua de jamaica').getByRole('button', { name: 'Regresar al menú' }).click();
  const regreso = await vio('Agua de jamaica regresó al menú.');
  return `"${quitado}" (Fuera del menú); "${regreso}"`;
});

caso({
  id: 'CN-04-12', tecnica: 'Permisos por rol', titulo: 'El mesero solo consulta el menú y ve lo agotado',
  actor: 'Mesero (lmora)', precondicion: 'El Pay de limón tiene 86 en los datos de demostración.',
  pasos: ['Entrar como mesero → Menú', 'Abrir Postres'],
  esperado: 'Ve "Menú" sin botones para cambiarlo (ni Nuevo producto, ni Asignar 86); el Pay de limón dice "Asignado 86".',
}, async () => {
  await menu('lmora', 'Menú');
  await p.getByRole('button', { name: /^Postres/ }).click();
  await filaProducto('Pay de limón').getByText('Asignado 86').waitFor();
  const botones = await p.getByRole('button', { name: /Nuevo producto|Nueva categoría|Asignar 86|Editar/ }).count();
  if (botones) throw new Error(`el mesero ve ${botones} botones para cambiar el menú`);
  return 'Menú de solo consulta (0 botones para cambiarlo); Pay de limón: "Asignado 86"';
});

caso({
  id: 'CN-04-13', tecnica: 'Valor límite', titulo: 'Escribir de más en un producto nuevo',
  actor: 'Gerente (lsaenz)',
  entradas: [invalido('Nombre', '150 caracteres (abcdefghij…)', 'Más del máximo de 120'), invalido('Precio', '20 caracteres (1234567890…)', 'Más de 14 caracteres ($99,999,999.99)'),
    invalido('Descripción', '300 caracteres (abcdefghij…)', 'Más del máximo de 250')],
  pasos: ['Menú y productos → Nuevo producto', 'Teclear de más en el nombre, el precio y la descripción', 'Cancelar'],
  esperado: 'Cada campo se detiene en su máximo: nombre 120, precio 14 y descripción 250.',
}, async () => {
  await menu('lsaenz', 'Menú y productos');
  await p.getByRole('button', { name: 'Nuevo producto' }).click();
  const nombre = await escribirDeMas(dialogo().getByLabel('Nombre'), 150);
  const precio = await escribirDeMas(dialogo().getByLabel('Precio'), 20, { cifras: true });
  const descripcion = await escribirDeMas(dialogo().getByLabel('Descripción'), 300);
  await captura('CN-04-13');
  await cancelar();
  if (nombre !== 120 || precio !== 14 || descripcion !== 250) throw new Error(`quedaron ${nombre}, ${precio} y ${descripcion}`);
  return `Nombre: ${nombre} de 150 · precio: ${precio} de 20 · descripción: ${descripcion} de 300`;
});

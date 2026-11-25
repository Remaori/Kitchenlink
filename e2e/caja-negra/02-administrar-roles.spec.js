// CU-02 · Administrar roles (02c)
// Entradas: nombre del rol (obligatorio, 3 a 50 caracteres, no repetido sin importar mayúsculas),
// descripción (opcional, hasta 200) y las casillas de los 17 permisos.
import { BASE, captura, casos, como, invalido, p, valido, vio } from './comun.js';

const caso = casos('CU-02');
const nombre = () => p.getByLabel('Nombre del rol');
const crear = () => p.getByRole('button', { name: 'Crear rol' });
const elegirRol = async (rol) => {
  await p.getByRole('button', { name: new RegExp(`^${rol}`) }).click();
  await p.getByRole('heading', { name: `Rol: ${rol}` }).waitFor();
};
async function nuevoRol() {
  await como('lsaenz');
  await p.goto(`${BASE}/roles`);
  await p.getByRole('button', { name: 'Nuevo rol' }).click();
  await p.getByRole('heading', { name: 'Nuevo rol' }).waitFor();
}
async function cancelarNuevo() {
  await p.getByRole('button', { name: 'Cancelar' }).click();
  const descartar = p.getByRole('dialog').getByRole('button', { name: 'Descartar' });
  if (await descartar.isVisible({ timeout: 1000 }).catch(() => false)) await descartar.click();
}
const LARGO = 'Encargado general del turno nocturno de fin de semana'; // 53 caracteres

caso({
  id: 'CN-02-01', tecnica: 'Escenario principal', titulo: 'Crear un rol con nombre, descripción y permisos',
  actor: 'Gerente (lsaenz)',
  entradas: [
    valido('Nombre del rol', 'Supervisor de piso', 'De 3 a 50 caracteres, no repetido'),
    valido('Descripción', 'Revisa el salón y los reportes del turno', 'Opcional, hasta 200 caracteres'),
    valido('Permisos', 'Ver el estado de las mesas · Consultar reportes', 'Una o más casillas'),
  ],
  pasos: ['Usuarios y roles → Roles y permisos → Nuevo rol', 'Escribir el nombre y la descripción', 'Marcar las dos casillas', 'Presionar "Crear rol"'],
  esperado: '"Se creó el rol Supervisor de piso. Ya lo puedes asignar en Usuarios." y el rol aparece en la lista con 2 de 17 permisos activos.',
}, async () => {
  await nuevoRol();
  await nombre().fill('Supervisor de piso');
  await p.getByLabel('Descripción').fill('Revisa el salón y los reportes del turno');
  await p.getByLabel('Ver el estado de las mesas').check();
  await p.getByLabel('Consultar reportes').check();
  await crear().click();
  const aviso = await vio('Se creó el rol Supervisor de piso. Ya lo puedes asignar en Usuarios.');
  return `"${aviso}"; ${await vio(/de 17 permisos activos/)}`;
});

caso({
  id: 'CN-02-02', tecnica: 'Clase inválida', titulo: 'Crear un rol sin nombre',
  actor: 'Gerente (lsaenz)',
  entradas: [invalido('Nombre del rol', '', 'Vacío (es obligatorio)')],
  pasos: ['Nuevo rol', 'Dejar el nombre vacío', 'Presionar "Crear rol"'],
  esperado: 'No se crea; bajo el campo: "Escribe el nombre del rol."',
}, async () => {
  await nuevoRol();
  await crear().click();
  const mensaje = await vio('Escribe el nombre del rol.');
  await captura('CN-02-02');
  await cancelarNuevo();
  return `"${mensaje}"; no se creó ningún rol`;
});

caso({
  id: 'CN-02-03', tecnica: 'Valor límite', titulo: 'Nombre de 2 caracteres: uno menos del mínimo',
  actor: 'Gerente (lsaenz)',
  entradas: [invalido('Nombre del rol', 'Ab', 'Menos de 3 caracteres (2: el mínimo − 1)')],
  pasos: ['Nuevo rol', 'Escribir un nombre de 2 caracteres', 'Presionar "Crear rol"'],
  esperado: 'No se crea; bajo el campo: "El nombre del rol: al menos 3 caracteres."',
}, async () => {
  await nuevoRol();
  await nombre().fill('Ab');
  await crear().click();
  const mensaje = await vio('El nombre del rol: al menos 3 caracteres.');
  await captura('CN-02-03');
  await cancelarNuevo();
  return `"${mensaje}"`;
});

caso({
  id: 'CN-02-04', tecnica: 'Valor límite', titulo: 'Nombre de más de 50 caracteres: el campo se detiene en 50',
  actor: 'Gerente (lsaenz)',
  entradas: [invalido('Nombre del rol', LARGO, 'Más de 50 caracteres (53: el máximo + 3)')],
  pasos: ['Nuevo rol', 'Escribir un nombre de 53 caracteres'],
  esperado: 'El campo acepta solo los primeros 50 caracteres (el máximo); no se puede escribir un nombre más largo.',
}, async () => {
  await nuevoRol();
  await nombre().pressSequentially(LARGO, { delay: 0 });
  const escrito = await nombre().inputValue();
  if (escrito.length !== 50) throw new Error(`el campo quedó con ${escrito.length} caracteres`);
  await captura('CN-02-04');
  await cancelarNuevo();
  return `De ${LARGO.length} caracteres escritos, el campo conservó ${escrito.length}: "${escrito}"`;
});

caso({
  id: 'CN-02-05', tecnica: 'Clase inválida', titulo: 'Nombre repetido, escrito con otras mayúsculas',
  actor: 'Gerente (lsaenz)', precondicion: 'Existe el rol Mesero.',
  entradas: [invalido('Nombre del rol', 'MESERO', 'Igual a un rol existente sin importar mayúsculas')],
  pasos: ['Nuevo rol', 'Escribir "MESERO"', 'Presionar "Crear rol"'],
  esperado: 'No se crea; bajo el campo: "Ya existe el rol «Mesero»."',
}, async () => {
  await nuevoRol();
  await nombre().fill('MESERO');
  await crear().click();
  const mensaje = await vio('Ya existe el rol «Mesero».');
  await captura('CN-02-05');
  await cancelarNuevo();
  return `"${mensaje}"`;
});

caso({
  id: 'CN-02-06', tecnica: 'Escenario principal', titulo: 'Modificar los permisos de un rol',
  actor: 'Gerente (lsaenz)', precondicion: 'Hostess tiene «Crear y bloquear mesas» y no tiene «Consultar reportes».',
  entradas: [
    valido('Permisos', 'quitar «Crear y bloquear mesas»', 'Desmarcar una casilla'),
    valido('Permisos', 'agregar «Consultar reportes»', 'Marcar una casilla'),
  ],
  pasos: ['Elegir el rol Hostess', 'Desmarcar «Crear y bloquear mesas» y marcar «Consultar reportes»', 'Presionar "Guardar cambios"',
    'Regresar las dos casillas como estaban y guardar'],
  esperado: '"Se guardaron los cambios del rol Hostess." con el contador de permisos actualizado; al regresarlas, el rol queda como estaba.',
}, async () => {
  await como('lsaenz');
  await p.goto(`${BASE}/roles`);
  await elegirRol('Hostess');
  const antes = await vio(/de 17 permisos activos/);
  await p.getByLabel('Crear y bloquear mesas').uncheck();
  await p.getByLabel('Consultar reportes').check();
  await p.getByRole('button', { name: 'Guardar cambios' }).click();
  const aviso = await vio('Se guardaron los cambios del rol Hostess.');
  const despues = await vio(/de 17 permisos activos/);
  await captura('CN-02-06');
  // El rol se deja como estaba: los casos de mesas los hace la hostess
  await p.getByLabel('Crear y bloquear mesas').check();
  await p.getByLabel('Consultar reportes').uncheck();
  await p.getByRole('button', { name: 'Guardar cambios' }).click();
  await vio(antes);
  return `"${aviso}"; ${antes} → ${despues}; después se regresó a ${antes}`;
});

caso({
  id: 'CN-02-07', tecnica: 'Escenario alterno', titulo: 'Cambiar de rol con casillas sin guardar pide confirmación',
  actor: 'Gerente (lsaenz)',
  entradas: [valido('Permisos', 'desmarcar «Ver el estado de las mesas» (Hostess)', 'Desmarcar una casilla')],
  pasos: ['Elegir Hostess y desmarcar una casilla', 'Sin guardar, elegir el rol Cajera', 'En el aviso, presionar "Descartar"'],
  esperado: 'Pregunta "Tienes cambios sin guardar en el rol Hostess."; al descartar abre Cajera y Hostess conserva la casilla marcada.',
}, async () => {
  await como('lsaenz');
  await p.goto(`${BASE}/roles`);
  await elegirRol('Hostess');
  await p.getByLabel('Ver el estado de las mesas').uncheck();
  await p.getByRole('button', { name: /^Cajera/ }).click();
  const pregunta = await vio('Tienes cambios sin guardar en el rol Hostess.', p.getByRole('dialog'));
  await captura('CN-02-07');
  await p.getByRole('button', { name: 'Descartar' }).click();
  await p.getByRole('heading', { name: 'Rol: Cajera' }).waitFor();
  await elegirRol('Hostess');
  const sigue = await p.getByLabel('Ver el estado de las mesas').isChecked();
  return `"${pregunta}"; tras descartar, Hostess conserva «Ver el estado de las mesas»: ${sigue ? 'sí' : 'no'}`;
});

caso({
  id: 'CN-02-08', tecnica: 'Excepción', titulo: 'El rol Gerente es del sistema y no se modifica',
  actor: 'Gerente (lsaenz)',
  pasos: ['Elegir el rol Gerente'],
  esperado: 'Las 17 casillas y el nombre están bloqueados y "Dar de baja rol" está deshabilitado: siempre hay alguien que administre.',
}, async () => {
  await como('lsaenz');
  await p.goto(`${BASE}/roles`);
  await elegirRol('Gerente');
  const bloqueadas = await p.locator('.modulos input:disabled').count();
  const nombreBloqueado = await nombre().isDisabled();
  const baja = await p.getByRole('button', { name: 'Dar de baja rol' }).isDisabled();
  if (bloqueadas !== 17 || !nombreBloqueado || !baja) throw new Error('el rol Gerente se puede modificar');
  return `${bloqueadas} de 17 casillas bloqueadas; nombre bloqueado; "Dar de baja rol" deshabilitado`;
});

caso({
  id: 'CN-02-09', tecnica: 'Excepción', titulo: 'Un rol con usuarios no se da de baja',
  actor: 'Gerente (lsaenz)', precondicion: 'El rol Mesero tiene usuarios activos.',
  pasos: ['Elegir el rol Mesero'],
  esperado: '"Dar de baja rol" deshabilitado, con el aviso "No se puede dar de baja este rol mientras tenga usuarios asignados."',
}, async () => {
  await como('lsaenz');
  await p.goto(`${BASE}/roles`);
  await elegirRol('Mesero');
  const aviso = await vio('No se puede dar de baja este rol mientras tenga usuarios asignados.');
  const baja = await p.getByRole('button', { name: 'Dar de baja rol' }).isDisabled();
  return `"${aviso}"; "Dar de baja rol" deshabilitado: ${baja ? 'sí' : 'no'}`;
});

caso({
  id: 'CN-02-10', tecnica: 'Transición de estado', titulo: 'Dar de baja y reactivar un rol sin usuarios',
  actor: 'Gerente (lsaenz)', precondicion: 'El rol Supervisor de piso existe y no tiene usuarios (CN-02-01).',
  pasos: ['Elegir Supervisor de piso → "Dar de baja rol" → confirmar', 'Revisar que no se puede asignar en Nuevo usuario', 'Regresar al rol → "Reactivar rol"'],
  esperado: 'Activo → Dado de baja: "El rol Supervisor de piso quedó dado de baja: ya no se puede asignar." y no aparece al dar de alta un usuario; '
    + 'Dado de baja → Activo: "El rol Supervisor de piso se reactivó."',
}, async () => {
  await como('lsaenz');
  await p.goto(`${BASE}/roles`);
  await elegirRol('Supervisor de piso');
  await p.getByRole('button', { name: 'Dar de baja rol' }).click();
  await p.getByRole('dialog').getByRole('button', { name: 'Dar de baja rol' }).click();
  const baja = await vio('El rol Supervisor de piso quedó dado de baja: ya no se puede asignar.');
  await captura('CN-02-10');
  await p.goto(`${BASE}/usuarios/nuevo`);
  const opciones = await p.getByLabel('Rol').locator('option').allTextContents();
  if (opciones.includes('Supervisor de piso')) throw new Error('el rol dado de baja se puede asignar');
  await p.goto(`${BASE}/roles`);
  await elegirRol('Supervisor de piso');
  await p.getByRole('button', { name: 'Reactivar rol' }).click();
  const reactivado = await vio('El rol Supervisor de piso se reactivó.');
  return `"${baja}"; no aparece entre los ${opciones.length - 1} roles de Nuevo usuario; "${reactivado}"`;
});

caso({
  id: 'CN-02-11', tecnica: 'Permisos por rol', titulo: 'Un rol sin el permiso no entra a Roles y permisos',
  actor: 'Mesero (lmora)', precondicion: 'El rol Mesero no tiene «Administrar roles y permisos».',
  pasos: ['Entrar como mesero', 'Revisar el menú lateral', 'Abrir la dirección /roles'],
  esperado: '"Usuarios y roles" no aparece en su menú y la dirección /roles muestra "Sin acceso".',
}, async () => {
  await como('lmora');
  const enMenu = await p.getByRole('link', { name: 'Usuarios y roles' }).count();
  await p.goto(`${BASE}/roles`);
  const sinAcceso = await vio('Sin acceso');
  return `"Usuarios y roles" en el menú: ${enMenu ? 'sí' : 'no'}; /roles muestra "${sinAcceso}"`;
});

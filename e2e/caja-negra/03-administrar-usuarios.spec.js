// CU-03 · Administrar usuarios (02a lista · 02b alta y edición)
// Entradas: nombre completo (letras, 3 a 120), teléfono (opcional, 10 dígitos), correo (opcional),
// nombre de usuario (3 a 40: letras sin acentos, números, punto, guion o guion bajo; no repetido) y rol.
import { BASE, captura, casos, como, escribirDeMas, invalido, p, valido, vio } from './comun.js';

const caso = casos('CU-03');
const fila = (nombre) => p.locator('tr', { hasText: nombre });
const crear = () => p.getByRole('button', { name: 'Crear usuario' });

/** 02b con los datos del alta; los que no se pasan quedan como los deja la pantalla */
async function alta({ nombre, telefono, correo, usuario, rol }) {
  await como('lsaenz');
  await p.goto(`${BASE}/usuarios/nuevo`);
  await p.getByLabel('Contraseña temporal').filter({ hasText: /\d/ }).waitFor(); // "Crear usuario" espera la temporal
  if (nombre != null) await p.getByLabel('Nombre completo').fill(nombre);
  if (telefono != null) await p.getByLabel('Teléfono').fill(telefono);
  if (correo != null) await p.getByLabel('Correo electrónico (opcional)').fill(correo);
  if (usuario != null) await p.getByLabel('Nombre de usuario').fill(usuario);
  if (rol) await p.getByRole('combobox', { name: 'Rol' }).selectOption({ label: rol });
}

caso({
  id: 'CN-03-01', tecnica: 'Escenario principal', titulo: 'Dar de alta un usuario con contraseña temporal',
  actor: 'Gerente (lsaenz)',
  entradas: [
    valido('Nombre completo', 'Paola Ríos Vega', 'Solo letras, de 3 a 120 caracteres'),
    valido('Teléfono', '55 2233 4455', '10 dígitos'),
    valido('Nombre de usuario', 'prios', 'De 3 a 40: minúsculas, números, punto o guion; no repetido'),
    valido('Rol', 'Mesero', 'Un rol activo'),
  ],
  pasos: ['Usuarios y roles → Nuevo usuario', 'Escribir el nombre y el teléfono (el usuario se sugiere solo)', 'Elegir el rol Mesero', 'Presionar "Crear usuario"'],
  esperado: 'Sugiere el usuario «prios» y una contraseña temporal; al crear: "Se creó a Paola Ríos Vega como Pendiente. Entrégale su usuario «prios» y la contraseña temporal." y aparece en la lista como Pendiente.',
}, async () => {
  await alta({ nombre: 'Paola Ríos Vega', telefono: '55 2233 4455', rol: 'Mesero' });
  const sugerido = await p.getByLabel('Nombre de usuario').inputValue();
  const temporal = (await p.getByLabel('Contraseña temporal').textContent()).trim();
  await crear().click();
  const aviso = await vio(/^Se creó a Paola Ríos Vega como Pendiente\./);
  const estado = (await fila('Paola Ríos Vega').locator('.insignia').textContent()).trim();
  return `Usuario sugerido «${sugerido}», temporal de ${temporal.length} caracteres; "${aviso}"; en la lista: ${estado}`;
});

caso({
  id: 'CN-03-02', tecnica: 'Clase inválida', titulo: 'Nombre con números, teléfono sin dígitos y correo sin dominio',
  actor: 'Gerente (lsaenz)',
  entradas: [
    invalido('Nombre completo', '123', 'Con números o símbolos'),
    invalido('Teléfono', '+++++++', 'Sin dígitos'),
    invalido('Correo', 'paola@correo', 'Sin dominio (falta ".com", ".mx"…)'),
    valido('Nombre de usuario', 'pvega', 'De 3 a 40: minúsculas, números, punto o guion; no repetido'),
    valido('Rol', 'Mesero', 'Un rol activo'),
  ],
  pasos: ['Nuevo usuario', 'Escribir los datos', 'Presionar "Crear usuario"'],
  esperado: 'No se crea; bajo cada campo su mensaje: "El nombre completo: usa solo letras (sin números ni símbolos).", '
    + '"El teléfono: 10 dígitos (ej. 55 1234 5678)." y "El correo no tiene un formato válido."',
}, async () => {
  await alta({ nombre: '123', telefono: '+++++++', correo: 'paola@correo', usuario: 'pvega', rol: 'Mesero' });
  await crear().click();
  const mensajes = [
    await vio('El nombre completo: usa solo letras (sin números ni símbolos).'),
    await vio('El teléfono: 10 dígitos (ej. 55 1234 5678).'),
    await vio('El correo no tiene un formato válido.'),
  ];
  await captura('CN-03-02');
  return `Rechazado, con un mensaje por campo: ${mensajes.map((m) => `"${m}"`).join(' · ')}`;
});

caso({
  id: 'CN-03-03', tecnica: 'Valor límite', titulo: 'Teléfono con 9 y con 11 dígitos',
  actor: 'Gerente (lsaenz)',
  entradas: [
    invalido('Teléfono', '55 1234 567', 'Menos de 10 dígitos (9: el exacto − 1)'),
    invalido('Teléfono', '55 1234 56789', 'Más de 10 dígitos (11: el exacto + 1)'),
    valido('Nombre completo', 'Paola Vega', 'Solo letras, de 3 a 120 caracteres'),
    valido('Rol', 'Mesero', 'Un rol activo'),
  ],
  pasos: ['Nuevo usuario con nombre y rol válidos', 'Teléfono de 9 dígitos → "Crear usuario"', 'Teléfono de 11 dígitos → "Crear usuario"'],
  esperado: 'En los dos: "El teléfono: 10 dígitos (ej. 55 1234 5678)." y no se crea el usuario.',
}, async () => {
  await alta({ nombre: 'Paola Vega', telefono: '55 1234 567', rol: 'Mesero' });
  await crear().click();
  await vio('El teléfono: 10 dígitos (ej. 55 1234 5678).');
  await p.getByLabel('Teléfono').fill('55 1234 56789');
  await crear().click();
  const mensaje = await vio('El teléfono: 10 dígitos (ej. 55 1234 5678).');
  return `9 dígitos y 11 dígitos rechazados: "${mensaje}"`;
});

caso({
  id: 'CN-03-04', tecnica: 'Valor límite', titulo: 'Nombre de usuario de 2 caracteres y de más de 40',
  actor: 'Gerente (lsaenz)',
  entradas: [
    invalido('Nombre de usuario', 'pv', 'Menos de 3 caracteres (2: el mínimo − 1)'),
    invalido('Nombre de usuario', 'paola.vega.rios.mesera.del.turno.nocturno', 'Más de 40 caracteres (41: el máximo + 1)'),
    valido('Nombre completo', 'Paola Vega', 'Solo letras, de 3 a 120 caracteres'),
    valido('Rol', 'Mesero', 'Un rol activo'),
  ],
  pasos: ['Nuevo usuario con nombre y rol válidos', 'Usuario de 2 caracteres → "Crear usuario"', 'Escribir un usuario de 41 caracteres'],
  esperado: 'Con 2: "De 3 a 40 caracteres: letras sin acentos, números, punto, guion o guion bajo."; con 41, el campo se detiene en 40.',
}, async () => {
  await alta({ nombre: 'Paola Vega', usuario: 'pv', rol: 'Mesero' });
  await crear().click();
  const mensaje = await vio('De 3 a 40 caracteres: letras sin acentos, números, punto, guion o guion bajo.');
  await captura('CN-03-04');
  const largo = 'paola.vega.rios.mesera.del.turno.nocturno';
  await p.getByLabel('Nombre de usuario').fill('');
  await p.getByLabel('Nombre de usuario').pressSequentially(largo, { delay: 0 });
  const escrito = await p.getByLabel('Nombre de usuario').inputValue();
  if (escrito.length !== 40) throw new Error(`el campo quedó con ${escrito.length} caracteres`);
  return `2 caracteres: "${mensaje}"; de ${largo.length} caracteres escritos el campo conservó ${escrito.length}`;
});

caso({
  id: 'CN-03-05', tecnica: 'Clase inválida', titulo: 'Nombre de usuario con acento y espacio, y uno que ya existe',
  actor: 'Gerente (lsaenz)', precondicion: 'Existe el usuario lsaenz.',
  entradas: [
    invalido('Nombre de usuario', 'paola ríos', 'Con acentos o espacios'),
    invalido('Nombre de usuario', 'LSAENZ', 'Igual a uno existente (sin importar mayúsculas)'),
    valido('Nombre completo', 'Paola Vega', 'Solo letras, de 3 a 120 caracteres'),
    valido('Rol', 'Mesero', 'Un rol activo'),
  ],
  pasos: ['Nuevo usuario con nombre y rol válidos', 'Usuario "paola ríos" → "Crear usuario"', 'Usuario "LSAENZ" → "Crear usuario"'],
  esperado: 'Con acento y espacio: "De 3 a 40 caracteres: letras sin acentos, números, punto, guion o guion bajo."; '
    + 'el repetido: "Ya existe: no puede repetirse con otro usuario."',
}, async () => {
  await alta({ nombre: 'Paola Vega', usuario: 'paola ríos', rol: 'Mesero' });
  await crear().click();
  const formato = await vio('De 3 a 40 caracteres: letras sin acentos, números, punto, guion o guion bajo.');
  await p.getByLabel('Nombre de usuario').fill('LSAENZ');
  await crear().click();
  const repetido = await vio('Ya existe: no puede repetirse con otro usuario.');
  return `"paola ríos": "${formato}"; "LSAENZ": "${repetido}"`;
});

caso({
  id: 'CN-03-06', tecnica: 'Clase inválida', titulo: 'Alta sin elegir rol',
  actor: 'Gerente (lsaenz)',
  entradas: [invalido('Rol', '', 'Sin elegir (es obligatorio)'), valido('Nombre completo', 'Paola Vega', 'Solo letras, de 3 a 120 caracteres')],
  pasos: ['Nuevo usuario con nombre válido', 'Dejar "Elige un rol"', 'Presionar "Crear usuario"'],
  esperado: 'No se crea; bajo el campo Rol: "Elige un rol."',
}, async () => {
  await alta({ nombre: 'Paola Vega' });
  await crear().click();
  return `"${await vio('Elige un rol.')}"`;
});

caso({
  id: 'CN-03-07', tecnica: 'Escenario principal', titulo: 'Modificar los datos de un usuario',
  actor: 'Gerente (lsaenz)', precondicion: 'Existe Paola Ríos Vega (CN-03-01).',
  entradas: [valido('Teléfono', '(55) 9988-7766', '10 dígitos, con paréntesis y guion')],
  pasos: ['En la lista, "Editar" en Paola Ríos Vega', 'Cambiar el teléfono', 'Presionar "Guardar cambios"'],
  esperado: '"Se guardaron los cambios de Paola Ríos Vega." y el teléfono se guarda con un solo formato: "55 9988 7766".',
}, async () => {
  await como('lsaenz');
  await p.goto(`${BASE}/usuarios`);
  await fila('Paola Ríos Vega').getByRole('link', { name: 'Editar' }).click();
  await p.getByLabel('Teléfono').fill('(55) 9988-7766');
  await p.getByRole('button', { name: 'Guardar cambios' }).click();
  const aviso = await vio('Se guardaron los cambios de Paola Ríos Vega.');
  await captura('CN-03-07');
  await fila('Paola Ríos Vega').getByRole('link', { name: 'Editar' }).click();
  const guardado = await p.getByLabel('Teléfono').inputValue();
  return `"${aviso}"; el teléfono quedó como "${guardado}"`;
});

caso({
  id: 'CN-03-08', tecnica: 'Escenario alterno', titulo: 'Restablecer la contraseña de un usuario',
  actor: 'Gerente (lsaenz)', precondicion: 'Existe Paola Ríos Vega.',
  pasos: ['En la lista, "Restablecer contraseña" en Paola Ríos Vega', 'Confirmar'],
  esperado: '"Contraseña restablecida" con una temporal nueva que se muestra una sola vez; al entrar se le pedirá crear su contraseña.',
}, async () => {
  await como('lsaenz');
  await p.goto(`${BASE}/usuarios`);
  await fila('Paola Ríos Vega').getByRole('button', { name: 'Restablecer contraseña' }).click();
  await p.getByRole('dialog').getByRole('button', { name: 'Restablecer contraseña' }).click();
  await p.getByRole('heading', { name: 'Contraseña restablecida' }).waitFor();
  const temporal = (await p.locator('.temporal-valor').textContent()).trim();
  await captura('CN-03-08');
  await p.getByRole('button', { name: 'Listo' }).click();
  return `"Contraseña restablecida": temporal nueva de ${temporal.length} caracteres (${/^[A-Za-z]{6}\d{4}$/.test(temporal) ? '6 letras y 4 números' : temporal})`;
});

caso({
  id: 'CN-03-09', tecnica: 'Excepción', titulo: 'El gerente no se da de baja ni se restablece la contraseña a sí mismo',
  actor: 'Gerente (lsaenz)',
  pasos: ['En la lista, revisar las acciones de su propia fila', 'Abrir "Editar" en su propio usuario'],
  esperado: 'En su fila "Restablecer contraseña" está deshabilitado; en su edición "Dar de baja" y el Rol están deshabilitados.',
}, async () => {
  await como('lsaenz');
  await p.goto(`${BASE}/usuarios`);
  const restablecer = await fila('lsaenz').getByRole('button', { name: 'Restablecer contraseña' }).isDisabled();
  await fila('lsaenz').getByRole('link', { name: 'Editar' }).click();
  await p.getByRole('heading', { name: 'Estado de la cuenta' }).waitFor();
  const baja = await p.getByRole('button', { name: 'Dar de baja' }).isDisabled();
  const rol = await p.getByRole('combobox', { name: 'Rol' }).isDisabled();
  if (!restablecer || !baja || !rol) throw new Error('el gerente puede darse de baja o cambiar su rol');
  return '"Restablecer contraseña", "Dar de baja" y Rol deshabilitados para su propia cuenta';
});

caso({
  id: 'CN-03-10', tecnica: 'Transición de estado', titulo: 'Dar de baja y reactivar un usuario',
  actor: 'Gerente (lsaenz)', precondicion: 'Paola Ríos Vega está Pendiente.',
  pasos: ['Editar a Paola Ríos Vega → "Dar de baja" → confirmar', 'En la lista, "Reactivar" en su fila → confirmar'],
  esperado: 'Pendiente → Dado de baja: "Paola Ríos Vega quedó dado de baja. Sus sesiones abiertas se cerraron."; '
    + 'Dado de baja → Pendiente: "Paola Ríos Vega se reactivó: queda Pendiente." (nunca entró).',
}, async () => {
  await como('lsaenz');
  await p.goto(`${BASE}/usuarios`);
  await fila('Paola Ríos Vega').getByRole('link', { name: 'Editar' }).click();
  await p.getByRole('button', { name: 'Dar de baja' }).click();
  await p.getByRole('dialog').getByRole('button', { name: 'Dar de baja' }).click();
  const baja = await vio('Paola Ríos Vega quedó dado de baja. Sus sesiones abiertas se cerraron.');
  const estado = (await fila('Paola Ríos Vega').locator('.insignia').textContent()).trim();
  await captura('CN-03-10');
  await fila('Paola Ríos Vega').getByRole('button', { name: 'Reactivar' }).click();
  await p.getByRole('dialog').getByRole('button', { name: 'Reactivar' }).click();
  const reactivada = await vio(/^Paola Ríos Vega se reactivó: queda /);
  return `"${baja}" (estado: ${estado}); "${reactivada}"`;
});

caso({
  id: 'CN-03-11', tecnica: 'Valor límite', titulo: 'Escribir de más en el alta de un usuario',
  actor: 'Gerente (lsaenz)',
  entradas: [invalido('Nombre completo', '150 caracteres (abcdefghij…)', 'Más del máximo de 120'), invalido('Teléfono', '30 caracteres (1234567890…)', 'Más del máximo de 20'),
    invalido('Nombre de usuario', '60 caracteres (abcdefghij…)', 'Más del máximo de 40')],
  pasos: ['Usuarios y roles → Nuevo usuario', 'Teclear de más en el nombre, el teléfono y el nombre de usuario', 'Salir sin crear'],
  esperado: 'Cada campo se detiene en su máximo: nombre completo 120, teléfono 20 y nombre de usuario 40.',
}, async () => {
  await alta({});
  const nombre = await escribirDeMas(p.getByLabel('Nombre completo'), 150);
  const telefono = await escribirDeMas(p.getByLabel('Teléfono'), 30, { cifras: true });
  const usuario = await escribirDeMas(p.getByLabel('Nombre de usuario'), 60);
  await p.goto(`${BASE}/usuarios`);
  if (nombre !== 120 || telefono !== 20 || usuario !== 40) throw new Error(`quedaron ${nombre}, ${telefono} y ${usuario}`);
  return `Nombre completo: ${nombre} de 150 · teléfono: ${telefono} de 30 · nombre de usuario: ${usuario} de 60`;
});

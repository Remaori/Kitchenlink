// CU-01 · Iniciar sesión (01) y crear la contraseña en el primer inicio (01b)
// Entradas: usuario y contraseña; en 01b, la contraseña nueva (al menos 8 caracteres, un número, que coincida).
// Los intentos fallidos se cuentan por usuario y por equipo: aquí suman 7, lejos del límite del equipo (20).
import { BASE, casos, entrar, escribirDeMas, invalido, p, sinSesion, valido, vio } from './comun.js';

const caso = casos('CU-01');
const INCORRECTOS = 'Usuario o contraseña incorrectos.';
const contrasena = () => p.getByLabel('Contraseña', { exact: true });
const nueva = () => p.getByLabel('Nueva contraseña', { exact: true });
const confirmar = () => p.getByLabel('Confirmar nueva contraseña');
const guardar = () => p.getByRole('button', { name: 'Guardar y entrar' });
const reglaCumplida = (texto) => p.locator('.reglas li.cumple', { hasText: texto }).count();

caso({
  id: 'CN-01-01', tecnica: 'Escenario principal', titulo: 'Entrar con usuario y contraseña correctos',
  actor: 'Gerente (lsaenz)', precondicion: 'La cuenta lsaenz está activa.',
  entradas: [valido('Usuario', 'lsaenz', 'Usuario existente y activo'), valido('Contraseña', 'Kitchen2026', 'La contraseña vigente del usuario')],
  pasos: ['Abrir el inicio de sesión', 'Escribir el usuario y la contraseña', 'Presionar "Iniciar sesión"'],
  esperado: 'Entra a Inicio con el saludo "Hola, Luis", su rol y sus 17 permisos; el menú lateral muestra los módulos de su rol.',
}, async () => {
  await sinSesion();
  await entrar('lsaenz', 'Kitchen2026');
  const saludo = await vio(/^Hola, Luis/);
  const permisos = await vio(/17 permisos/);
  return `Entró: "${saludo}"; "${permisos}"`;
});

caso({
  id: 'CN-01-02', tecnica: 'Clase inválida', titulo: 'Contraseña incorrecta',
  actor: 'Gerente (lsaenz)',
  entradas: [valido('Usuario', 'lsaenz', 'Usuario existente y activo'), invalido('Contraseña', 'Equivocada1', 'Contraseña que no es la del usuario')],
  pasos: ['Escribir el usuario y una contraseña equivocada', 'Presionar "Iniciar sesión"'],
  esperado: `No entra; muestra "${INCORRECTOS}" y borra la contraseña escrita.`,
}, async () => {
  await sinSesion();
  await entrar('lsaenz', 'Equivocada1');
  const mensaje = await vio(INCORRECTOS);
  return `"${mensaje}"; el campo Contraseña quedó ${await contrasena().inputValue() === '' ? 'vacío' : 'con texto'}`;
});

caso({
  id: 'CN-01-03', tecnica: 'Clase inválida', titulo: 'Usuario que no existe: el mismo mensaje que una contraseña incorrecta',
  actor: 'Sin sesión',
  entradas: [invalido('Usuario', 'nadie.aqui', 'Usuario que no existe'), valido('Contraseña', 'Kitchen2026', 'Contraseña escrita (no vacía)')],
  pasos: ['Escribir un usuario que no existe y una contraseña', 'Presionar "Iniciar sesión"'],
  esperado: `Muestra el mismo "${INCORRECTOS}", sin revelar si el usuario existe.`,
}, async () => {
  await sinSesion();
  await entrar('nadie.aqui', 'Kitchen2026');
  return `"${await vio(INCORRECTOS)}" (idéntico al de CN-01-02)`;
});

caso({
  id: 'CN-01-04', tecnica: 'Clase inválida', titulo: 'Campos vacíos o con solo espacios',
  actor: 'Sin sesión',
  entradas: [
    invalido('Usuario', '', 'Vacío o solo espacios'), invalido('Contraseña', '', 'Vacía'),
    invalido('Usuario', '   ', 'Vacío o solo espacios'),
  ],
  pasos: ['Presionar "Iniciar sesión" sin escribir nada', 'Escribir solo espacios en Usuario y una contraseña', 'Presionar "Iniciar sesión"'],
  esperado: 'En los dos intentos: "Escribe tu usuario y tu contraseña." y no se envía nada al servidor.',
}, async () => {
  await sinSesion();
  await p.getByRole('button', { name: 'Iniciar sesión' }).click();
  const vacio = await vio('Escribe tu usuario y tu contraseña.');
  await entrar('   ', 'Kitchen2026');
  await vio('Escribe tu usuario y tu contraseña.');
  return `"${vacio}" con los campos vacíos y también con el usuario de solo espacios`;
});

caso({
  id: 'CN-01-05', tecnica: 'Clase válida', titulo: 'El usuario no distingue mayúsculas ni espacios alrededor',
  actor: 'Gerente (lsaenz)',
  entradas: [valido('Usuario', '  LSAENZ  ', 'Usuario existente escrito en mayúsculas o con espacios alrededor'), valido('Contraseña', 'Kitchen2026', 'La contraseña vigente del usuario')],
  pasos: ['Escribir el usuario en mayúsculas y con espacios', 'Escribir la contraseña', 'Presionar "Iniciar sesión"'],
  esperado: 'Entra como Luis Sáenz Jiménez, igual que con "lsaenz".',
}, async () => {
  await sinSesion();
  await entrar('  LSAENZ  ', 'Kitchen2026');
  return `Entró: "${await vio(/^Hola, Luis/)}"`;
});

caso({
  id: 'CN-01-06', tecnica: 'Excepción', titulo: 'Una cuenta dada de baja no entra',
  actor: 'Encargado de barra dado de baja (jvega)', precondicion: 'La cuenta jvega está dada de baja.',
  entradas: [valido('Usuario', 'jvega', 'Usuario existente, dado de baja'), valido('Contraseña', 'Kitchen2026', 'La contraseña vigente del usuario')],
  pasos: ['Escribir el usuario y su contraseña correcta', 'Presionar "Iniciar sesión"'],
  esperado: 'No entra: "Tu cuenta está dada de baja. Si es un error, habla con el gerente."',
}, async () => {
  await sinSesion();
  await entrar('jvega', 'Kitchen2026');
  return `"${await vio('Tu cuenta está dada de baja. Si es un error, habla con el gerente.')}"`;
});

caso({
  id: 'CN-01-07', tecnica: 'Valor límite', titulo: 'Después de 5 intentos fallidos se bloquea, aun con la contraseña correcta',
  actor: 'Mesero (aruiz)', precondicion: 'La cuenta aruiz está activa y sin intentos fallidos.',
  entradas: [
    valido('Usuario', 'aruiz', 'Usuario existente y activo'),
    invalido('Contraseña', 'Mala2026', 'Contraseña que no es la del usuario'),
    invalido('Intentos fallidos seguidos', '6', 'Uno más del límite (5 intentos en 15 minutos)'),
    valido('Contraseña', 'Kitchen2026', 'La contraseña vigente del usuario'),
  ],
  pasos: ['Intentar entrar 5 veces como aruiz con una contraseña equivocada', 'Intentar una sexta vez con la contraseña correcta'],
  esperado: `Los intentos 1 a 5 dicen "${INCORRECTOS}"; el sexto no entra: "Demasiados intentos fallidos. Espera 15 min o pide al gerente que restablezca tu contraseña."`,
}, async () => {
  await sinSesion();
  for (let i = 1; i <= 5; i += 1) {
    await entrar('aruiz', 'Mala2026');
    await vio(INCORRECTOS);
  }
  await entrar('aruiz', 'Kitchen2026');
  const bloqueo = await vio(/^Demasiados intentos fallidos\. Espera \d+ min/);
  return `Intentos 1 a 5: "${INCORRECTOS}"; intento 6 con la contraseña correcta: "${bloqueo}"`;
});

caso({
  id: 'CN-01-08', tecnica: 'Escenario alterno', titulo: 'Primer inicio: pide crear una contraseña propia',
  actor: 'Mesero recién dado de alta (smendez)', precondicion: 'La cuenta smendez está Pendiente, con la contraseña temporal Temporal2026.',
  entradas: [valido('Usuario', 'smendez', 'Usuario existente, Pendiente (primer inicio)'), valido('Contraseña', 'Temporal2026', 'La contraseña vigente del usuario')],
  pasos: ['Escribir el usuario y la contraseña temporal', 'Presionar "Iniciar sesión"'],
  esperado: 'En lugar de Inicio abre 01b "Crea tu contraseña", con las tres reglas sin cumplir y "Guardar y entrar" deshabilitado.',
}, async () => {
  await sinSesion();
  await entrar('smendez', 'Temporal2026');
  await p.getByRole('heading', { name: 'Crea tu contraseña' }).waitFor();
  return `Abrió "Crea tu contraseña" (${p.url().replace(BASE, '')}); "Guardar y entrar" deshabilitado: ${await guardar().isDisabled() ? 'sí' : 'no'}`;
});

caso({
  id: 'CN-01-09', tecnica: 'Valor límite', titulo: 'Contraseña nueva de 7 caracteres: uno menos del mínimo',
  actor: 'Mesero recién dado de alta (smendez)', precondicion: 'Continúa en 01b (CN-01-08).',
  entradas: [invalido('Nueva contraseña', 'Sofia20', 'Menos de 8 caracteres (7: el mínimo − 1)'), valido('Confirmar', 'Sofia20', 'Igual a la nueva')],
  pasos: ['Escribir la contraseña nueva y su confirmación'],
  esperado: '"Al menos 8 caracteres" queda sin cumplir y "Guardar y entrar" sigue deshabilitado.',
}, async () => {
  await nueva().fill('Sofia20');
  await confirmar().fill('Sofia20');
  const ocho = await reglaCumplida('Al menos 8 caracteres');
  return `"Al menos 8 caracteres": ${ocho ? 'cumplida' : 'sin cumplir'}; "Guardar y entrar" deshabilitado: ${await guardar().isDisabled() ? 'sí' : 'no'}`;
});

caso({
  id: 'CN-01-10', tecnica: 'Clase inválida', titulo: 'Contraseña nueva sin número y confirmación distinta',
  actor: 'Mesero recién dado de alta (smendez)', precondicion: 'Continúa en 01b.',
  entradas: [invalido('Nueva contraseña', 'Sofiaaaa', 'Sin ningún número'), invalido('Confirmar', 'Sofiaaab', 'Distinta de la nueva')],
  pasos: ['Escribir la contraseña nueva sin números', 'Escribir una confirmación distinta'],
  esperado: '"Incluye al menos un número" y "Las dos contraseñas coinciden" quedan sin cumplir; "Guardar y entrar" deshabilitado.',
}, async () => {
  await nueva().fill('Sofiaaaa');
  await confirmar().fill('Sofiaaab');
  const numero = await reglaCumplida('Incluye al menos un número');
  const coinciden = await reglaCumplida('Las dos contraseñas coinciden');
  return `Número: ${numero ? 'cumplida' : 'sin cumplir'}; coinciden: ${coinciden ? 'cumplida' : 'sin cumplir'}; botón deshabilitado: ${await guardar().isDisabled() ? 'sí' : 'no'}`;
});

caso({
  id: 'CN-01-11', tecnica: 'Valor límite', titulo: 'Contraseña nueva de exactamente 8 caracteres con un número',
  actor: 'Mesero recién dado de alta (smendez)', precondicion: 'Continúa en 01b.',
  entradas: [valido('Nueva contraseña', 'Sofia202', '8 o más caracteres con al menos un número (8: el mínimo)'), valido('Confirmar', 'Sofia202', 'Igual a la nueva')],
  pasos: ['Escribir la contraseña nueva y su confirmación', 'Presionar "Guardar y entrar"'],
  esperado: 'Las tres reglas se cumplen; al guardar entra a Inicio ("Hola, Sofía") y su cuenta pasa a Activo.',
}, async () => {
  await nueva().fill('Sofia202');
  await confirmar().fill('Sofia202');
  const cumplidas = await p.locator('.reglas li.cumple').count();
  await guardar().click();
  return `${cumplidas} de 3 reglas cumplidas; entró: "${await vio(/^Hola, Sofía/)}"`;
});

caso({
  id: 'CN-01-12', tecnica: 'Valor límite', titulo: 'Escribir de más en el usuario y en la contraseña',
  actor: 'Cualquier persona en el inicio de sesión',
  entradas: [invalido('Usuario', '60 caracteres (abcdefghij…)', 'Más del máximo de 40'), invalido('Contraseña', '100 caracteres (abcdefghij…)', 'Más del máximo de 72')],
  pasos: ['Abrir el inicio de sesión', 'Teclear 60 caracteres en el usuario', 'Teclear 100 caracteres en la contraseña'],
  esperado: 'Los campos dejan de aceptar letras al llegar a su máximo: el usuario se queda con 40 caracteres y la contraseña con 72.',
}, async () => {
  await sinSesion();
  const usuario = await escribirDeMas(p.getByLabel('Usuario'), 60);
  const clave = await escribirDeMas(contrasena(), 100);
  if (usuario !== 40 || clave !== 72) throw new Error(`el usuario quedó con ${usuario} y la contraseña con ${clave}`);
  return `De 60 caracteres, el usuario se quedó con ${usuario}; de 100, la contraseña se quedó con ${clave}`;
});

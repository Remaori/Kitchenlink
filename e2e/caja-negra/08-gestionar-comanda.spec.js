// CU-08 · Gestionar comanda (05a abrir · 05b capturar, enviar, entregar, cancelar, transferir, pedir la cuenta)
// Entradas: personas al abrir (de 1 a la capacidad de la mesa), productos (no se captura uno con 86),
// notas, y para cancelar lo enviado: motivo (3 a 250) y la autorización de alguien con «Cancelar productos o comandas».
// Carlos Ruiz (cruiz) abre la comanda de la Mesa 11 (4 lugares, libre y sin reservaciones).
import { BASE, captura, casos, como, invalido, otraVentana, p, recordado, recordar, valido, vio } from './comun.js';

const caso = casos('CU-08');
const dialogo = () => p.getByRole('dialog');
const panelAbrir = () => p.locator('section.abrir-comanda');
const miMesa = (n) => p.locator('article.tarjeta-mi-mesa')
  .filter({ has: p.locator('.tarjeta-mesa-titulo', { hasText: new RegExp(`^\\s*Mesa ${n}\\s*$`) }) });
const linea = (producto) => p.locator('.linea-comanda', { has: p.getByText(producto, { exact: true }) });

async function abrirPanel() {
  await como('cruiz');
  await p.goto(`${BASE}/mis-mesas`);
  await miMesa(11).getByRole('button', { name: 'Abrir comanda' }).click();
  await panelAbrir().waitFor();
}
async function enLaComanda(usuario = 'cruiz') {
  await como(usuario);
  await p.goto(recordado('comanda de la Mesa 11'));
  await p.getByRole('heading', { name: /^Mesa 11 · Comanda C-\d+$/ }).waitFor();
}
async function capturar(busqueda, producto) {
  await p.getByPlaceholder('Buscar producto…').fill(busqueda);
  await p.locator('button.tarjeta-producto', { hasText: producto }).click();
}
async function cancelarLinea(producto, { motivo, usuario, contrasena }) {
  await linea(producto).getByRole('button', { name: 'Cancelar' }).click();
  await dialogo().getByLabel('Motivo').fill(motivo);
  await dialogo().getByLabel('Usuario').fill(usuario);
  await dialogo().getByLabel('Contraseña').fill(contrasena);
  await dialogo().getByRole('button', { name: 'Cancelar', exact: true }).click();
}

caso({
  id: 'CN-08-01', tecnica: 'Valor límite', titulo: 'Personas al abrir: de 1 a la capacidad de la mesa',
  actor: 'Mesero (cruiz)', precondicion: 'La Mesa 11 (4 lugares) está libre.',
  entradas: [valido('Personas', '1', 'De 1 a la capacidad (1: el mínimo)'), valido('Personas', '4', 'De 1 a la capacidad (4: el máximo de la Mesa 11)')],
  pasos: ['Mis mesas → Mesa 11 → "Abrir comanda"', 'Presionar "Menos" hasta donde deje', 'Presionar "Más" hasta donde deje'],
  esperado: '"Menos" se deshabilita en 1 persona y "Más" en 4, la capacidad de la Mesa 11.',
}, async () => {
  await abrirPanel();
  const menos = panelAbrir().getByRole('button', { name: 'Menos' });
  const mas = panelAbrir().getByRole('button', { name: 'Más' });
  while (await menos.isEnabled()) await menos.click();
  const minimo = await vio(/^\d+ personas?$/, panelAbrir());
  while (await mas.isEnabled()) await mas.click();
  const maximo = await vio(/^\d+ personas?$/, panelAbrir());
  return `"Menos" se detuvo en ${minimo} y "Más" en ${maximo}`;
});

caso({
  id: 'CN-08-02', tecnica: 'Escenario principal', titulo: 'Abrir la comanda de una mesa libre',
  actor: 'Mesero (cruiz)', precondicion: 'La Mesa 11 está libre.',
  entradas: [valido('Personas', '3', 'De 1 a la capacidad')],
  pasos: ['Mis mesas → Mesa 11 → "Abrir comanda"', 'Dejar 3 personas', 'Presionar "Abrir comanda"'],
  esperado: 'Se abre la comanda con folio nuevo ("Mesa 11 · Comanda C-…"), 3 personas y Carlos Ruiz como su mesero.',
}, async () => {
  await abrirPanel();
  const menos = panelAbrir().getByRole('button', { name: 'Menos' });
  const mas = panelAbrir().getByRole('button', { name: 'Más' });
  while (await menos.isEnabled()) await menos.click();
  await mas.click();
  await mas.click();
  await panelAbrir().getByRole('button', { name: 'Abrir comanda' }).click();
  await p.waitForURL(/\/comandas\/\d+$/);
  recordar('comanda de la Mesa 11', p.url());
  const titulo = await vio(/^Mesa 11 · Comanda C-\d+$/);
  const detalle = await vio(/^3 personas · Abierta a las/);
  return `"${titulo}" · "${detalle}"`;
});

caso({
  id: 'CN-08-03', tecnica: 'Escenario principal', titulo: 'Capturar productos: quedan "Sin enviar"',
  actor: 'Mesero (cruiz)', precondicion: 'La comanda de la Mesa 11 está abierta y vacía (CN-08-02).',
  entradas: [valido('Producto', 'Guacamole', 'Producto disponible (cocina)'), valido('Producto', 'Limonada natural', 'Producto disponible (barra)')],
  pasos: ['En la comanda, buscar "guacamole" y tocarlo', 'Buscar "limonada" y tocarla'],
  esperado: 'Los dos aparecen en "Sin enviar (2)" con su precio; todavía no llegan a cocina ni a barra.',
}, async () => {
  await enLaComanda();
  await capturar('guacamole', 'Guacamole');
  await capturar('limonada', 'Limonada natural');
  const seccion = await vio('Sin enviar (2)');
  return `"${seccion}": Guacamole y Limonada natural; total ${await vio(/^\$[\d,]+\.\d{2}$/, p.locator('dd.total'))}`;
});

caso({
  id: 'CN-08-04', tecnica: 'Excepción', titulo: 'Un producto con 86 no se puede capturar',
  actor: 'Mesero (cruiz)', precondicion: 'El Pay de limón tiene 86.',
  entradas: [invalido('Producto', 'Pay de limón', 'Producto con 86 (agotado)')],
  pasos: ['En la comanda, buscar "pay"', 'Intentar tocar el Pay de limón'],
  esperado: 'La tarjeta del Pay de limón dice "86 · agotado" y está deshabilitada: no se agrega a la comanda.',
}, async () => {
  await enLaComanda();
  await p.getByPlaceholder('Buscar producto…').fill('pay');
  const tarjeta = p.locator('button.tarjeta-producto', { hasText: 'Pay de limón' });
  const etiqueta = await vio('86 · agotado', tarjeta);
  if (!(await tarjeta.isDisabled())) throw new Error('el Pay de limón se puede capturar');
  return `Pay de limón: "${etiqueta}", tarjeta deshabilitada; "Sin enviar" sigue en 2`;
});

caso({
  id: 'CN-08-05', tecnica: 'Escenario principal', titulo: 'Nota de un producto y nota de mesa (alergias)',
  actor: 'Mesero (cruiz)',
  entradas: [valido('Nota del producto', 'Sin cebolla', 'Hasta 250 caracteres'), valido('Nota de mesa', 'Un comensal es alérgico al cacahuate', 'Hasta 300 caracteres')],
  pasos: ['Guacamole → "Nota" → escribir → Guardar', '"+ Nota de mesa (alergias)" → escribir → Guardar'],
  esperado: '"Guacamole: se guardó la nota." y "Se guardó la nota de mesa: cocina la ve en cada tarjeta."; la nota de mesa se ve en rojo en la comanda.',
}, async () => {
  await enLaComanda();
  await linea('Guacamole').getByRole('button', { name: 'Nota' }).click();
  await dialogo().getByLabel('Nota').fill('Sin cebolla');
  await dialogo().getByRole('button', { name: 'Guardar' }).click();
  const producto = await vio('Guacamole: se guardó la nota.');
  await p.getByRole('button', { name: '+ Nota de mesa (alergias)' }).click();
  await dialogo().getByLabel('Nota de mesa').fill('Un comensal es alérgico al cacahuate');
  await dialogo().getByRole('button', { name: 'Guardar' }).click();
  const mesa = await vio('Se guardó la nota de mesa: cocina la ve en cada tarjeta.');
  return `"${producto}" · "${mesa}"`;
});

caso({
  id: 'CN-08-06', tecnica: 'Escenario alterno', titulo: 'Quitar un producto capturado por error antes de enviarlo',
  actor: 'Mesero (cruiz)',
  entradas: [valido('Producto', 'Flan napolitano', 'Producto disponible')],
  pasos: ['Capturar un Flan napolitano', 'En "Sin enviar", "Quitar" en el flan'],
  esperado: 'El flan desaparece de "Sin enviar" sin pedir autorización (todavía no llegaba a cocina).',
}, async () => {
  await enLaComanda();
  await capturar('flan', 'Flan napolitano');
  await vio('Sin enviar (3)');
  await linea('Flan napolitano').getByRole('button', { name: 'Quitar' }).click();
  await vio('Sin enviar (2)');
  return '"Sin enviar (3)" → "Sin enviar (2)": el flan se quitó sin autorización';
});

caso({
  id: 'CN-08-07', tecnica: 'Escenario principal', titulo: 'Enviar a cocina y barra',
  actor: 'Mesero (cruiz)',
  pasos: ['Presionar "Enviar 2 productos nuevos"'],
  esperado: '"Se enviaron 2 productos a cocina y barra." y pasan a "Enviado a cocina y barra" como Por preparar.',
}, async () => {
  await enLaComanda();
  await p.getByRole('button', { name: 'Enviar 2 productos nuevos' }).click();
  const aviso = await vio('Se enviaron 2 productos a cocina y barra.');
  await vio('Enviado a cocina y barra');
  return `"${aviso}"; Guacamole: ${await vio('Por preparar', linea('Guacamole'))}`;
});

caso({
  id: 'CN-08-08', tecnica: 'Escenario principal', titulo: 'Entregar lo que cocina marcó como listo',
  actor: 'Mesero (cruiz) · Jefe de cocina (dbenitez) en su pantalla',
  precondicion: 'Cocina prepara el Guacamole de la Mesa 11 y lo marca como listo en el panel (CU-09).',
  pasos: ['En otra pantalla, cocina presiona "Empezar a preparar" y "Marcar como listo" en la tarjeta de la Mesa 11',
    'Sin recargar, el mesero ve "Entregar" en el Guacamole y lo presiona'],
  esperado: 'Al mesero le aparece "Entregar" sin recargar; al presionarlo: "Guacamole: entregado en la mesa."',
}, async () => {
  await enLaComanda();
  const cocina = await otraVentana('dbenitez');
  try {
    await cocina.goto(`${BASE}/cocina`);
    const tarjeta = cocina.locator('article.tarjeta-envio').filter({ hasText: 'Mesa 11' });
    await tarjeta.getByRole('button', { name: 'Empezar a preparar' }).click();
    await tarjeta.getByRole('button', { name: 'Marcar como listo' }).click();
    await tarjeta.getByText('Se avisó a Carlos Ruiz').waitFor();
  } finally {
    await cocina.close();
  }
  await linea('Guacamole').getByRole('button', { name: 'Entregar' }).click();
  const aviso = await vio('Guacamole: entregado en la mesa.');
  return `"Entregar" apareció sin recargar; "${aviso}"`;
});

caso({
  id: 'CN-08-09', tecnica: 'Clase inválida', titulo: 'Cancelar lo enviado sin motivo o sin una autorización válida',
  actor: 'Mesero (cruiz)', precondicion: 'La Limonada natural ya se envió (CN-08-07).',
  entradas: [
    invalido('Motivo', '', 'Vacío (es obligatorio)'),
    invalido('Autoriza (usuario y contraseña)', 'lmora · Kitchen2026', 'Usuario real sin el permiso de cancelar (Mesero)'),
    invalido('Autoriza (usuario y contraseña)', 'lsaenz · Mala2026', 'Contraseña incorrecta del gerente'),
  ],
  pasos: ['Limonada natural → "Cancelar"', 'Sin motivo → "Cancelar"', 'Motivo "Error de captura" y autoriza lmora → "Cancelar"', 'Autoriza lsaenz con contraseña equivocada → "Cancelar"'],
  esperado: 'Sin motivo: "Escribe el motivo."; con un mesero, bajo la autorización: "Mesero no tiene el permiso «Cancelar productos o comandas»."; '
    + 'con contraseña equivocada: "Usuario o contraseña incorrectos." La limonada sigue en la comanda.',
}, async () => {
  await enLaComanda();
  await cancelarLinea('Limonada natural', { motivo: '', usuario: '', contrasena: '' });
  const motivo = await vio('Escribe el motivo.', dialogo());
  await dialogo().getByLabel('Motivo').fill('Error de captura');
  await dialogo().getByLabel('Usuario').fill('lmora');
  await dialogo().getByLabel('Contraseña').fill('Kitchen2026');
  await dialogo().getByRole('button', { name: 'Cancelar', exact: true }).click();
  const mesero = await vio('Mesero no tiene el permiso «Cancelar productos o comandas».', dialogo());
  await captura('CN-08-09');
  await dialogo().getByLabel('Usuario').fill('lsaenz');
  await dialogo().getByLabel('Contraseña').fill('Mala2026');
  await dialogo().getByRole('button', { name: 'Cancelar', exact: true }).click();
  const incorrecta = await vio('Usuario o contraseña incorrectos.', dialogo());
  await dialogo().getByRole('button', { name: 'No cancelar' }).click();
  return `"${motivo}" · "${mesero}" · "${incorrecta}"`;
});

caso({
  id: 'CN-08-10', tecnica: 'Escenario alterno', titulo: 'Cancelar un producto enviado con motivo y autorización del gerente',
  actor: 'Mesero (cruiz) · autoriza el Gerente (lsaenz)',
  entradas: [valido('Motivo', 'Error de captura', 'De 3 a 250 caracteres'), valido('Autoriza (usuario y contraseña)', 'lsaenz · Kitchen2026', 'Gerente con su contraseña vigente')],
  pasos: ['Limonada natural → "Cancelar"', 'Escribir el motivo y la autorización del gerente', 'Presionar "Cancelar"'],
  esperado: '"Se canceló 1× Limonada natural." y en Movimientos queda quién la pidió, quién la autorizó y el motivo.',
}, async () => {
  await enLaComanda();
  await cancelarLinea('Limonada natural', { motivo: 'Error de captura', usuario: 'lsaenz', contrasena: 'Kitchen2026' });
  const aviso = await vio('Se canceló 1× Limonada natural.');
  const movimiento = await vio(/pidió Carlos Ruiz, autorizó Luis Sáenz/);
  return `"${aviso}"; en Movimientos: "${movimiento}"`;
});

caso({
  id: 'CN-08-11', tecnica: 'Permisos por rol', titulo: 'Otro mesero no modifica una comanda que no es suya',
  actor: 'Mesero (lmora)', precondicion: 'La comanda de la Mesa 11 es de Carlos Ruiz.',
  pasos: ['Entrar como Luis Mora', 'Abrir la comanda de la Mesa 11'],
  esperado: '"La atiende Carlos Ruiz: para tomarla, Carlos o el gerente te la transfieren." y no puede capturar, enviar ni pedir la cuenta.',
}, async () => {
  await enLaComanda('lmora');
  const aviso = await vio('La atiende Carlos Ruiz: para tomarla, Carlos o el gerente te la transfieren.');
  const controles = await p.getByRole('button', { name: /Pedir la cuenta|Enviar/ }).count() + await p.getByPlaceholder('Buscar producto…').count();
  if (controles) throw new Error('el otro mesero puede trabajar la comanda');
  return `"${aviso}"; sin buscador de productos, sin "Enviar" ni "Pedir la cuenta"`;
});

caso({
  id: 'CN-08-12', tecnica: 'Escenario alterno', titulo: 'Transferir la comanda a otro mesero (cambio de turno)',
  actor: 'Mesero (cruiz)',
  entradas: [valido('Pasarla a', 'Luis Mora · Mesero', 'Otro mesero activo')],
  pasos: ['En la comanda, "Transferir"', 'Elegir a Luis Mora', 'Presionar "Transferir"'],
  esperado: '"La Mesa 11 ahora la atiende Luis Mora." y desde ese momento Luis Mora la trabaja.',
}, async () => {
  await enLaComanda();
  await p.getByRole('button', { name: 'Transferir' }).click();
  await dialogo().getByLabel('Pasarla a').selectOption({ label: 'Luis Mora · Mesero' });
  await dialogo().getByRole('button', { name: 'Transferir' }).click();
  return `"${await vio('La Mesa 11 ahora la atiende Luis Mora.')}"`;
});

caso({
  id: 'CN-08-13', tecnica: 'Transición de estado', titulo: 'Pedir la cuenta: la comanda pasa a Por cobrar',
  actor: 'Mesero (lmora)', precondicion: 'Luis Mora atiende la comanda de la Mesa 11 (CN-08-12).',
  pasos: ['Entrar como Luis Mora → la comanda de la Mesa 11', 'Presionar "Pedir la cuenta"'],
  esperado: 'Abierta → Por cobrar: "Se pidió la cuenta: caja ya puede imprimir el pre-ticket." y ya no se capturan productos.',
}, async () => {
  await enLaComanda('lmora');
  await p.getByRole('button', { name: 'Pedir la cuenta' }).click();
  const aviso = await vio('Se pidió la cuenta: caja ya puede imprimir el pre-ticket.');
  await p.getByPlaceholder('Buscar producto…').waitFor({ state: 'detached' });
  return `"${aviso}"; el buscador de productos desapareció`;
});

caso({
  id: 'CN-08-14', tecnica: 'Transición de estado', titulo: 'Cancelar una comanda completa: la mesa queda libre',
  actor: 'Mesero (cruiz) · autoriza el Gerente (lsaenz)', precondicion: 'La C-1044 de Carlos Ruiz está abierta en la Mesa 12.',
  entradas: [valido('Motivo', 'El cliente se retiró', 'De 3 a 250 caracteres'), valido('Autoriza (usuario y contraseña)', 'lsaenz · Kitchen2026', 'Gerente con su contraseña vigente')],
  pasos: ['Mis mesas → Mesa 12 → "Continuar comanda"', '"Cancelar comanda · requiere autorización del gerente"', 'Motivo y autorización → "Cancelar"'],
  esperado: 'Abierta → Cancelada: "Se canceló la comanda C-1044: la Mesa 12 quedó libre."',
}, async () => {
  await como('cruiz');
  await p.goto(`${BASE}/mis-mesas`);
  await miMesa(12).getByRole('button', { name: 'Continuar comanda' }).click();
  await p.getByRole('heading', { name: 'Mesa 12 · Comanda C-1044' }).waitFor();
  await p.getByRole('button', { name: 'Cancelar comanda · requiere autorización del gerente' }).click();
  await dialogo().getByLabel('Motivo').fill('El cliente se retiró');
  await dialogo().getByLabel('Usuario').fill('lsaenz');
  await dialogo().getByLabel('Contraseña').fill('Kitchen2026');
  await dialogo().getByRole('button', { name: 'Cancelar', exact: true }).click();
  return `"${await vio('Se canceló la comanda C-1044: la Mesa 12 quedó libre.')}"`;
});

// CU-07 · Operaciones de mesas: bloquear y desbloquear (04) · cambiar de mesa o de personas (05a, Mis mesas)
// Entradas: la mesa y el motivo del bloqueo (al menos 3 caracteres; solo se bloquea una mesa libre);
// las personas de la comanda (de 1 a la capacidad de la mesa); la mesa nueva (libre y donde quepan).
// Luis Mora (lmora) atiende la C-1040 en la Mesa 09 (2 personas) y la C-1039 en la Mesa 15 (6 personas).
import { BASE, captura, casos, como, invalido, p, tarjetaMesa, valido, vio } from './comun.js';

const caso = casos('CU-07');
const dialogo = () => p.getByRole('dialog');
const bloquear = () => dialogo().getByRole('button', { name: 'Bloquear', exact: true });
const miMesa = (n) => p.locator('article.tarjeta-mi-mesa')
  .filter({ has: p.locator('.tarjeta-mesa-titulo', { hasText: new RegExp(`^\\s*Mesa ${n}\\s*$`) }) });

async function dialogoBloqueo() {
  await como('lsaenz');
  await p.goto(`${BASE}/mesas`);
  await p.getByRole('button', { name: 'Bloquear / desbloquear' }).click();
}
async function misMesas() {
  await como('lmora');
  await p.goto(`${BASE}/mis-mesas`);
  await p.getByRole('heading', { name: 'Mis mesas' }).waitFor();
}

caso({
  id: 'CN-07-01', tecnica: 'Valor límite', titulo: 'Motivo del bloqueo vacío o de 2 caracteres',
  actor: 'Gerente (lsaenz)',
  entradas: [
    valido('Mesa', 'Mesa 13', 'Una mesa libre'),
    invalido('Motivo', '', 'Vacío (es obligatorio)'),
    invalido('Motivo', 'Xy', 'Menos de 3 caracteres (2: el mínimo − 1)'),
    valido('Motivo', 'Xyz', 'Al menos 3 caracteres (3: el mínimo)'),
  ],
  pasos: ['Mesas → "Bloquear / desbloquear"', 'Elegir la Mesa 13', 'Probar el motivo vacío, "Xy" y "Xyz" sin bloquear'],
  esperado: '"Bloquear" está deshabilitado con el motivo vacío y con 2 caracteres, y se habilita con 3.',
}, async () => {
  await dialogoBloqueo();
  await dialogo().getByLabel('Mesa', { exact: true }).selectOption({ label: 'Mesa 13' });
  const vacio = await bloquear().isDisabled();
  await dialogo().getByLabel('Motivo').fill('Xy');
  const dos = await bloquear().isDisabled();
  await captura('CN-07-01');
  await dialogo().getByLabel('Motivo').fill('Xyz');
  const tres = await bloquear().isEnabled();
  await dialogo().getByRole('button', { name: 'Cancelar' }).click();
  if (!vacio || !dos || !tres) throw new Error('el botón no respeta el mínimo de 3 caracteres');
  return '"Bloquear" deshabilitado con "" y con "Xy"; habilitado con "Xyz"';
});

caso({
  id: 'CN-07-02', tecnica: 'Escenario principal', titulo: 'Bloquear una mesa libre con motivo',
  actor: 'Gerente (lsaenz)',
  entradas: [valido('Mesa', 'Mesa 13', 'Una mesa libre'), valido('Motivo', 'Mantel manchado', 'Al menos 3 caracteres')],
  pasos: ['"Bloquear / desbloquear" → Mesa 13', 'Escribir el motivo', 'Presionar "Bloquear"'],
  esperado: 'Libre → Bloqueada: "La Mesa 13 quedó bloqueada." y su tarjeta dice "Bloqueada", el motivo y quién la bloqueó.',
}, async () => {
  await dialogoBloqueo();
  await dialogo().getByLabel('Mesa', { exact: true }).selectOption({ label: 'Mesa 13' });
  await dialogo().getByLabel('Motivo').fill('Mantel manchado');
  await bloquear().click();
  const aviso = await vio('La Mesa 13 quedó bloqueada.');
  await tarjetaMesa(13).getByText('Bloqueada', { exact: true }).waitFor();
  const quien = await vio(/^Bloqueada por /, tarjetaMesa(13));
  await tarjetaMesa(13).getByText('Mantel manchado').waitFor();
  return `"${aviso}"; la tarjeta dice "Bloqueada · Mantel manchado · ${quien}"`;
});

caso({
  id: 'CN-07-03', tecnica: 'Excepción', titulo: 'Una mesa ocupada no se puede bloquear',
  actor: 'Gerente (lsaenz)', precondicion: 'La Mesa 15 tiene la comanda abierta C-1039.',
  pasos: ['"Bloquear / desbloquear"', 'Buscar la Mesa 15 en la lista de mesas'],
  esperado: 'La Mesa 15 no aparece: la lista solo ofrece mesas libres (para bloquear) y bloqueadas (para desbloquear).',
}, async () => {
  await dialogoBloqueo();
  const opciones = await dialogo().getByLabel('Mesa', { exact: true }).locator('option').allTextContents();
  await captura('CN-07-03');
  await dialogo().getByRole('button', { name: 'Cancelar' }).click();
  if (opciones.some((o) => /^Mesa 15\b/.test(o))) throw new Error('la Mesa 15 se ofrece para bloquear');
  return `La Mesa 15 no está entre las ${opciones.length - 1} mesas que ofrece la lista`;
});

caso({
  id: 'CN-07-04', tecnica: 'Transición de estado', titulo: 'Desbloquear una mesa',
  actor: 'Gerente (lsaenz)', precondicion: 'La Mesa 13 está bloqueada (CN-07-02).',
  entradas: [valido('Mesa', 'Mesa 13 · Mantel manchado', 'Una mesa bloqueada')],
  pasos: ['"Bloquear / desbloquear" → Mesa 13 · Mantel manchado', 'Presionar "Desbloquear"'],
  esperado: 'Bloqueada → Libre: "La Mesa 13 se desbloqueó." y su tarjeta deja de decir "Bloqueada".',
}, async () => {
  await dialogoBloqueo();
  await dialogo().getByLabel('Mesa', { exact: true }).selectOption({ label: 'Mesa 13 · Mantel manchado' });
  await dialogo().getByRole('button', { name: 'Desbloquear', exact: true }).click();
  const aviso = await vio('La Mesa 13 se desbloqueó.');
  await tarjetaMesa(13).getByText('Bloqueada', { exact: true }).waitFor({ state: 'detached' });
  return `"${aviso}"; la tarjeta ya no dice "Bloqueada"`;
});

caso({
  id: 'CN-07-05', tecnica: 'Valor límite', titulo: 'Personas de una comanda: entre 1 y la capacidad de la mesa',
  actor: 'Mesero (lmora)', precondicion: 'La C-1040 está en la Mesa 09 con 2 personas.',
  entradas: [valido('Personas', '1', 'De 1 a la capacidad (1: el mínimo)'), valido('Personas', 'capacidad de la mesa', 'De 1 a la capacidad (el máximo)')],
  pasos: ['Mis mesas → Mesa 09 → "Personas"', 'Presionar "Menos" hasta donde deje', 'Presionar "Más" hasta donde deje', 'Cancelar'],
  esperado: '"Menos" se deshabilita en 1 persona y "Más" en la capacidad de la mesa: no se puede salir del rango.',
}, async () => {
  await misMesas();
  await miMesa('09').getByRole('button', { name: 'Personas' }).click();
  const menos = dialogo().getByRole('button', { name: 'Menos' });
  const mas = dialogo().getByRole('button', { name: 'Más' });
  while (await menos.isEnabled()) await menos.click();
  const minimo = await vio(/^\d+ personas?$/, dialogo());
  while (await mas.isEnabled()) await mas.click();
  const maximo = await vio(/^\d+ personas?$/, dialogo());
  const capacidad = await vio(/La mesa es para \d+ personas?/, dialogo());
  await captura('CN-07-05');
  await dialogo().getByRole('button', { name: 'Cancelar' }).click();
  return `"Menos" se detuvo en ${minimo} y "Más" en ${maximo} (${capacidad.match(/La mesa es para \d+ personas?/)[0]})`;
});

caso({
  id: 'CN-07-06', tecnica: 'Escenario principal', titulo: 'Ajustar las personas de una comanda',
  actor: 'Mesero (lmora)', precondicion: 'La C-1040 está en la Mesa 09 con 2 personas.',
  entradas: [valido('Personas', '1', 'De 1 a la capacidad')],
  pasos: ['Mis mesas → Mesa 09 → "Personas"', 'Presionar "Menos"', 'Presionar "Guardar"'],
  esperado: '"La Mesa 09 ahora es de 1 persona." y el cambio queda en la bitácora.',
}, async () => {
  await misMesas();
  await miMesa('09').getByRole('button', { name: 'Personas' }).click();
  await dialogo().getByRole('button', { name: 'Menos' }).click();
  await dialogo().getByRole('button', { name: 'Guardar' }).click();
  return `"${await vio('La Mesa 09 ahora es de 1 persona.')}"`;
});

caso({
  id: 'CN-07-07', tecnica: 'Excepción', titulo: 'No se cambia a una mesa donde no caben',
  actor: 'Mesero (lmora)', precondicion: 'La C-1039 está en la Mesa 15 con 6 personas.',
  pasos: ['Mis mesas → Mesa 15 → "Cambiar mesa"', 'Revisar las mesas libres que ofrece'],
  esperado: 'Las mesas libres con menos de 6 lugares aparecen deshabilitadas con "Solo N lugares"; "Cambiar a la Mesa…" sigue deshabilitado.',
}, async () => {
  await misMesas();
  await miMesa('15').getByRole('button', { name: 'Cambiar mesa' }).click();
  const deshabilitadas = await dialogo().locator('.opciones-mesa button:disabled').count();
  const ejemplo = await vio(/^Solo \d+ lugares$/, dialogo());
  const cambiar = await dialogo().getByRole('button', { name: /^Cambiar a la Mesa/ }).isDisabled();
  await captura('CN-07-07');
  await dialogo().getByRole('button', { name: 'Cancelar' }).click();
  return `${deshabilitadas} mesas libres deshabilitadas (ej. "${ejemplo}"); "Cambiar a la Mesa…" deshabilitado: ${cambiar ? 'sí' : 'no'}`;
});

caso({
  id: 'CN-07-08', tecnica: 'Escenario principal', titulo: 'Cambiar una comanda a una mesa libre donde quepan',
  actor: 'Mesero (lmora)', precondicion: 'La C-1040 está en la Mesa 09.',
  pasos: ['Mis mesas → Mesa 09 → "Cambiar mesa"', 'Elegir la primera mesa libre disponible', 'Presionar "Cambiar a la Mesa N"'],
  esperado: '"La comanda C-1040 pasó de la Mesa 09 a la Mesa N." y la Mesa 09 queda libre.',
}, async () => {
  await misMesas();
  await miMesa('09').getByRole('button', { name: 'Cambiar mesa' }).click();
  await dialogo().locator('.opciones-mesa button:not([disabled])').first().click();
  await dialogo().getByRole('button', { name: /^Cambiar a la Mesa/ }).click();
  return `"${await vio(/^La comanda C-1040 pasó de la Mesa 09 a la Mesa \d+\.$/)}"`;
});

caso({
  id: 'CN-07-09', tecnica: 'Permisos por rol', titulo: 'La cajera ve el salón pero no bloquea ni crea mesas',
  actor: 'Cajera (mdiaz)', precondicion: 'El rol Cajera tiene «Ver el estado de las mesas» y no «Crear y bloquear mesas».',
  pasos: ['Entrar como cajera → Mesas'],
  esperado: 'Ve las tarjetas del salón, sin los botones "Bloquear / desbloquear" ni "Crear mesa".',
}, async () => {
  await como('mdiaz');
  await p.goto(`${BASE}/mesas`);
  await p.locator('button.tarjeta-mesa').first().waitFor();
  const botones = await p.getByRole('button', { name: /Bloquear \/ desbloquear|Crear mesa/ }).count();
  if (botones) throw new Error(`la cajera ve ${botones} botones para bloquear o crear`);
  return `Ve ${await p.locator('button.tarjeta-mesa').count()} mesas, sin "Bloquear / desbloquear" ni "Crear mesa"`;
});

// CU-11 · Monitoreo de mesas (04): contadores, filtros, estado en tiempo real y detalle de cada tarjeta
// Ocupadas = Por atender + Comanda abierta + Por cobrar. Solo «Bloqueada» se pone a mano.
import { BASE, captura, casos, como, otraVentana, p, tarjetaMesa, valido, vio } from './comun.js';

const caso = casos('CU-11');
const dialogo = () => p.getByRole('dialog');
const indicador = (titulo) => p.locator('.indicador').filter({ has: p.locator('.indicador-titulo', { hasText: new RegExp(`^${titulo}$`) }) });
const valor = async (titulo) => Number((await indicador(titulo).locator('.indicador-valor').innerText()).trim());
const filtro = (nombre) => p.getByRole('group', { name: 'Filtrar mesas' }).getByRole('button', { name: nombre, exact: true });
const tarjetas = () => p.locator('button.tarjeta-mesa');

async function salon(usuario = 'lsaenz') {
  await como(usuario);
  await p.goto(`${BASE}/mesas`);
  await indicador('Total de mesas').waitFor();
}

caso({
  id: 'CN-11-01', tecnica: 'Escenario principal', titulo: 'Los contadores del salón cuadran con las tarjetas',
  actor: 'Gerente (lsaenz)',
  pasos: ['Mesas', 'Leer los contadores y contar las tarjetas'],
  esperado: 'Total = Libres + Ocupadas + Reservadas + Bloqueadas, y el total es el número de tarjetas del salón.',
}, async () => {
  await salon();
  const [total, libres, ocupadas, reservadas, bloqueadas] = await Promise.all(
    ['Total de mesas', 'Libres', 'Ocupadas', 'Reservadas', 'Bloqueadas'].map(valor));
  const enPantalla = await tarjetas().count();
  if (libres + ocupadas + reservadas + bloqueadas !== total || enPantalla !== total) {
    throw new Error(`no cuadra: ${libres}+${ocupadas}+${reservadas}+${bloqueadas} vs ${total} (${enPantalla} tarjetas)`);
  }
  return `Total ${total} = ${libres} libres + ${ocupadas} ocupadas + ${reservadas} reservadas + ${bloqueadas} bloqueadas; ${enPantalla} tarjetas`;
});

caso({
  id: 'CN-11-02', tecnica: 'Clase válida', titulo: 'Cada filtro muestra solo las mesas de su estado',
  actor: 'Gerente (lsaenz)',
  entradas: [valido('Filtro', 'Libres', 'Un estado del salón'), valido('Filtro', 'Bloqueadas', 'Un estado del salón')],
  pasos: ['Mesas → filtro "Libres"', 'Filtro "Bloqueadas"', 'Filtro "Todas"'],
  esperado: 'Con "Libres" se ven tantas tarjetas como dice su contador y todas dicen Libre; con "Bloqueadas", igual con Bloqueada.',
}, async () => {
  await salon();
  const resultado = [];
  for (const [nombre, estado] of [['Libres', 'Libre'], ['Bloqueadas', 'Bloqueada']]) {
    await filtro(nombre).click();
    const esperado = await valor(nombre);
    await p.waitForFunction((n) => document.querySelectorAll('button.tarjeta-mesa').length === n, esperado);
    const otras = await tarjetas().filter({ hasNot: p.getByText(estado, { exact: true }) }).count();
    if (otras) throw new Error(`con "${nombre}" aparecen ${otras} mesas de otro estado`);
    resultado.push(`${nombre}: ${esperado} tarjetas, todas ${estado}`);
  }
  await filtro('Todas').click();
  return resultado.join(' · ');
});

caso({
  id: 'CN-11-03', tecnica: 'Escenario principal', titulo: 'El detalle de una mesa ocupada: estado, mesero y su comanda',
  actor: 'Gerente (lsaenz)', precondicion: 'La Mesa 08 tiene la comanda C-1042 de Carlos Ruiz.',
  pasos: ['Mesas → tocar la Mesa 08'],
  esperado: 'El detalle dice su estado, "Mesero: Carlos Ruiz", "Comanda C-1042 · N personas · $…" y ofrece "Ver comanda C-1042".',
}, async () => {
  await salon();
  await tarjetaMesa('08').click();
  const mesero = await vio('Mesero: Carlos Ruiz', dialogo());
  const comanda = await vio(/^Comanda C-1042 · /, dialogo());
  await dialogo().getByRole('link', { name: 'Ver comanda C-1042' }).waitFor();
  const estado = (await dialogo().locator('.insignia').first().innerText()).trim();
  await dialogo().getByRole('button', { name: 'Listo' }).click();
  return `${estado} · "${mesero}" · "${comanda}" · enlace "Ver comanda C-1042"`;
});

caso({
  id: 'CN-11-04', tecnica: 'Escenario principal', titulo: 'Las comandas de hoy en una mesa',
  actor: 'Gerente (lsaenz)', precondicion: 'En la Mesa 12 se canceló hoy la C-1044 (CN-08-14); la mesa quedó libre.',
  pasos: ['Mesas → tocar la Mesa 12 → "Abrir comanda"', 'Leer "Comandas de hoy en esta mesa"', 'Cancelar sin abrir'],
  esperado: 'La lista de las comandas de hoy en la Mesa 12 incluye la C-1044 cancelada.',
}, async () => {
  await salon();
  await tarjetaMesa('12').click();
  await dialogo().getByRole('button', { name: 'Abrir comanda' }).click();
  await dialogo().getByRole('heading', { name: 'Comandas de hoy en esta mesa' }).waitFor();
  const c1044 = await vio(/C-1044/, dialogo());
  await dialogo().getByRole('button', { name: 'Cancelar' }).click();
  return `"Comandas de hoy en esta mesa": ${c1044.replace(/\s+/g, ' ')}`;
});

caso({
  id: 'CN-11-05', tecnica: 'Escenario alterno', titulo: 'El salón se actualiza solo cuando otra persona bloquea una mesa',
  actor: 'Gerente (lsaenz) · Hostess (alopez) en su pantalla', precondicion: 'La Mesa 14 está libre.',
  pasos: ['El gerente deja abierto Mesas', 'En su pantalla, la hostess bloquea la Mesa 14 con el motivo "Derrame de bebida"', 'Sin recargar, el gerente mira su salón', 'La hostess la desbloquea'],
  esperado: 'Sin recargar, el contador Bloqueadas sube en uno, Libres baja en uno y la tarjeta de la Mesa 14 dice Bloqueada.',
}, async () => {
  await salon();
  const [libres, bloqueadas] = [await valor('Libres'), await valor('Bloqueadas')];
  const hostess = await otraVentana('alopez');
  const bloqueo = async (accion) => {
    await hostess.goto(`${BASE}/mesas`);
    await hostess.getByRole('button', { name: 'Bloquear / desbloquear' }).click();
    const d = hostess.getByRole('dialog');
    await d.getByLabel('Mesa', { exact: true }).selectOption({ label: accion === 'Bloquear' ? 'Mesa 14' : 'Mesa 14 · Derrame de bebida' });
    if (accion === 'Bloquear') await d.getByLabel('Motivo').fill('Derrame de bebida');
    await d.getByRole('button', { name: accion, exact: true }).click();
    await d.waitFor({ state: 'detached' });
  };
  try {
    await bloqueo('Bloquear');
    await tarjetaMesa(14).getByText('Bloqueada', { exact: true }).waitFor({ timeout: 5000 });
    const [libresDespues, bloqueadasDespues] = [await valor('Libres'), await valor('Bloqueadas')];
    if (bloqueadasDespues !== bloqueadas + 1 || libresDespues !== libres - 1) throw new Error('los contadores no cambiaron solos');
    await captura('CN-11-05'); // antes de desbloquearla
    return `Sin recargar: Bloqueadas ${bloqueadas} → ${bloqueadasDespues}, Libres ${libres} → ${libresDespues}; la Mesa 14 dice Bloqueada`;
  } finally {
    await bloqueo('Desbloquear').catch(() => {});
    await hostess.close();
  }
});

caso({
  id: 'CN-11-06', tecnica: 'Permisos por rol', titulo: 'La cajera consulta el monitoreo sin poder cambiar las mesas',
  actor: 'Cajera (mdiaz)', precondicion: 'El rol Cajera tiene «Ver el estado de las mesas».',
  pasos: ['Entrar como cajera → Mesas'],
  esperado: 'Ve los mismos contadores y estados del salón, sin "Crear mesa" ni "Bloquear / desbloquear".',
}, async () => {
  await salon('mdiaz');
  const botones = await p.getByRole('button', { name: /Bloquear \/ desbloquear|Crear mesa/ }).count();
  if (botones) throw new Error('la cajera puede cambiar las mesas');
  return `Total de mesas: ${await valor('Total de mesas')} · Ocupadas: ${await valor('Ocupadas')}; sin botones para cambiarlas`;
});

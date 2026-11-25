// CU-09 · Consultar comandas pendientes y cambiar estado (06 · panel de cocina y de barra)
// Cada envío del mesero es una tarjeta que avanza de Por preparar a En preparación y a Listo; la categoría
// del producto decide si va a cocina o a barra. La C-1042 (Mesa 08, Carlos Ruiz) tiene nota de mesa (alergia).
import { BASE, casos, como, otraVentana, p, vio } from './comun.js';

const caso = casos('CU-09');
const tarjeta = (texto, pagina = p) => pagina.locator('article.tarjeta-envio').filter({ hasText: texto });
// Los productos que esa pantalla prepara (la tarjeta también menciona lo que hace la otra en el resto del envío)
const prepara = (producto) => p.locator('article.tarjeta-envio .tarjeta-envio-productos', { hasText: producto });
const columna = (titulo) => p.locator('section.panel-columna').filter({ has: p.getByRole('heading', { name: titulo }) });

async function panel(destino = 'cocina') {
  await como('dbenitez');
  await p.goto(`${BASE}/${destino}`);
  await p.getByRole('heading', { name: `Panel de ${destino}` }).waitFor();
}

caso({
  id: 'CN-09-01', tecnica: 'Escenario principal', titulo: 'El panel de cocina muestra los envíos por estado, con la nota de mesa',
  actor: 'Jefe de cocina (dbenitez)', precondicion: 'Hay envíos de cocina en los tres estados; la C-1042 tiene la nota "Un comensal es alérgico al cacahuate".',
  pasos: ['Entrar como jefe de cocina → Panel de cocina'],
  esperado: 'Tres columnas (Por preparar, En preparación, Listo para entregar) con cuántos envíos tiene cada una; las tarjetas de la Mesa 08 muestran la nota de mesa en rojo.',
}, async () => {
  await panel();
  const conteos = [];
  for (const titulo of ['Por preparar', 'En preparación', 'Listo para entregar']) {
    conteos.push(`${titulo}: ${(await columna(titulo).locator('.insignia').first().innerText()).trim()}`);
  }
  const alergia = await vio('Un comensal es alérgico al cacahuate', tarjeta('Mesa 08').first());
  return `${conteos.join(' · ')}; Mesa 08 en rojo: "${alergia}"`;
});

caso({
  id: 'CN-09-02', tecnica: 'Transición de estado', titulo: 'Una tarjeta avanza de Por preparar a En preparación y a Listo',
  actor: 'Jefe de cocina (dbenitez)', precondicion: 'Los Tacos de camarón de la Mesa 08 están Por preparar.',
  pasos: ['En la tarjeta de los Tacos de camarón, "Empezar a preparar"', 'En la misma tarjeta, "Marcar como listo"'],
  esperado: 'Por preparar → En preparación → Listo para entregar; al marcarla lista dice "Se avisó a Carlos Ruiz".',
}, async () => {
  await panel();
  await tarjeta('Tacos de camarón').getByRole('button', { name: 'Empezar a preparar' }).click();
  await columna('En preparación').locator('article.tarjeta-envio', { hasText: 'Tacos de camarón' }).waitFor();
  await tarjeta('Tacos de camarón').getByRole('button', { name: 'Marcar como listo' }).click();
  await columna('Listo para entregar').locator('article.tarjeta-envio', { hasText: 'Tacos de camarón' }).waitFor();
  return `Tacos de camarón: Por preparar → En preparación → Listo para entregar; "${await vio('Se avisó a Carlos Ruiz', tarjeta('Tacos de camarón'))}"`;
});

caso({
  id: 'CN-09-03', tecnica: 'Escenario alterno', titulo: 'Un envío nuevo aparece solo, marcado como nuevo',
  actor: 'Jefe de cocina (dbenitez) · Mesero (cruiz) en su tablet',
  precondicion: 'La C-1042 tiene sin enviar un Flan napolitano y dos Cafés de olla.',
  pasos: ['Cocina deja el panel abierto', 'En su tablet, el mesero abre la comanda de la Mesa 08 y presiona "Enviar 2 productos nuevos"', 'Sin recargar, cocina mira su panel'],
  esperado: 'La tarjeta del Flan napolitano aparece sola en Por preparar con la etiqueta "Nuevo" y el aviso "1 envío nuevo".',
}, async () => {
  await panel();
  const mesero = await otraVentana('cruiz');
  try {
    await mesero.goto(`${BASE}/mis-mesas`);
    await mesero.locator('article.tarjeta-mi-mesa', { hasText: 'C-1042' }).getByRole('button', { name: 'Continuar comanda' }).click();
    await mesero.getByRole('button', { name: 'Enviar 2 productos nuevos' }).click();
    await mesero.getByText('Se enviaron 2 productos a cocina y barra.').waitFor();
  } finally {
    await mesero.close();
  }
  const nueva = p.locator('article.tarjeta-envio.nueva').filter({ hasText: 'Flan napolitano' });
  await nueva.getByText('Nuevo', { exact: true }).waitFor({ timeout: 5000 });
  return `Apareció sin recargar la tarjeta de la Mesa 08 con el Flan napolitano y "Nuevo"; aviso: "${await vio(/envío nuevo/)}"`;
});

caso({
  id: 'CN-09-04', tecnica: 'Escenario principal', titulo: 'Barra solo ve lo que se prepara en barra',
  actor: 'Jefe de cocina (dbenitez)', precondicion: 'El envío de CN-09-03 llevó un flan (cocina) y cafés de olla (barra).',
  pasos: ['Panel → Barra', 'Revisar las tarjetas de la Mesa 08', 'Regresar a Cocina'],
  esperado: 'Barra prepara el Café de olla y no el flan; cocina prepara el flan y no el café (solo dice que lo hace barra).',
}, async () => {
  await panel('barra');
  await prepara('Café de olla').first().waitFor();
  const flanEnBarra = await prepara('Flan napolitano').count();
  await p.goto(`${BASE}/cocina`);
  await prepara('Flan napolitano').first().waitFor();
  const cafeEnCocina = await prepara('Café de olla').count();
  const resto = await vio(/Café de olla/, tarjeta('Flan napolitano').filter({ hasText: 'Mesa 08' }));
  if (flanEnBarra || cafeEnCocina) throw new Error('un producto llegó al panel equivocado');
  return `Barra prepara el Café de olla (sin el flan) · Cocina prepara el Flan napolitano (sin el café) y solo lo menciona: "${resto}"`;
});

caso({
  id: 'CN-09-05', tecnica: 'Permisos por rol', titulo: 'El mesero no entra al panel de cocina',
  actor: 'Mesero (lmora)', precondicion: 'El rol Mesero no tiene «Ver el panel de cocina y barra».',
  pasos: ['Entrar como mesero', 'Revisar el menú lateral', 'Abrir la dirección /cocina'],
  esperado: '"Panel de cocina" no aparece en su menú y /cocina muestra "Sin acceso".',
}, async () => {
  await como('lmora');
  const enMenu = await p.getByRole('link', { name: 'Panel de cocina' }).count();
  await p.goto(`${BASE}/cocina`);
  return `"Panel de cocina" en el menú: ${enMenu ? 'sí' : 'no'}; /cocina muestra "${await vio('Sin acceso')}"`;
});

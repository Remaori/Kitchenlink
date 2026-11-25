// Pruebas de seguridad ("con malicia"): en lugar de usar el sistema como se espera, se intenta romperlo.
// La mayoría manda la petición directo a la API, sin la pantalla, como lo haría un atacante; su evidencia es
// la petición y la respuesta. Van al final de la corrida para no cambiar los datos de los casos de uso, y la
// fuerza bruta al último porque deja a un usuario bloqueado 15 minutos (no aruiz: CN-01-07 ya lo bloquea).
import crypto from 'node:crypto';
import { test } from '@playwright/test';
import { BASE, casos, clienteApi, como, entrar, malicioso, mostrarPeticiones, p, pedir, sinSesion, valido, vio } from './comun.js';

const INCORRECTOS = 'Usuario o contraseña incorrectos.';
const COOKIE = 'kl_sesion';

/** Busca dentro de una respuesta (listas u objetos anidados) el primer objeto que cumpla `cumple` */
function buscar(x, cumple) {
  if (x && typeof x === 'object') {
    if (!Array.isArray(x) && cumple(x)) return x;
    for (const v of Object.values(x)) {
      const r = buscar(v, cumple);
      if (r) return r;
    }
  }
  return null;
}
/** Una comanda abierta de Carlos Ruiz, vista por el gerente */
async function comandaDeCarlos() {
  const gerente = await clienteApi('lsaenz');
  const { cuerpo } = await pedir(gerente, 'GET', '/api/comandas', undefined, { anotar: false });
  const k = buscar(cuerpo, (o) => o.folio && o.mesero === 'Carlos Ruiz' && o.estado === 'abierta');
  if (!k) throw new Error('no hay una comanda abierta de Carlos Ruiz');
  return k;
}
const exigir = (condicion, mensaje) => { if (!condicion) throw new Error(mensaje); };
/** Todos los valores de una clave dentro de una respuesta */
const valores = (x, clave) => (!x || typeof x !== 'object' ? []
  : Object.entries(x).flatMap(([k, v]) => (k === clave ? [v] : valores(v, clave))));
/** Lo que ve el gerente en `ruta`. Falla si no encuentra el dato: comparar vacío con vacío no prueba nada */
async function ver(ruta, elegir) {
  const { estado, cuerpo } = await pedir(await clienteApi('lsaenz'), 'GET', ruta, undefined, { anotar: false });
  const dato = estado === 200 ? elegir(cuerpo) : null;
  exigir(dato != null && dato.length !== 0 && ![].concat(dato).includes(undefined), `GET ${ruta} (${estado}): no se encontró el dato a comparar`);
  return JSON.stringify(dato);
}
/** Hace el ataque y comprueba que el dato quedó igual que antes */
async function sinCambiar(ruta, elegir, ataque) {
  const antes = await ver(ruta, elegir);
  const r = await ataque();
  const despues = await ver(ruta, elegir);
  exigir(antes === despues, `cambió de ${antes} a ${despues}`);
  return r;
}
const deLaComanda = (c) => [c.comanda.estado, c.comanda.mesero_usuario_id, JSON.stringify(c.lineas.map((l) => [l.id, l.cantidad, l.estado]))];
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');

// ------------------------------------------------------------------ SEG-01 · Inyección SQL
test.describe('SEG-01', () => {
  const caso = casos('SEG-01');

  caso({
    id: 'CS-01-01', tecnica: 'Inyección SQL', titulo: 'Entrar con una condición siempre verdadera',
    actor: 'Atacante sin cuenta',
    entradas: [malicioso('Usuario', "' OR '1'='1' --", 'Condición siempre verdadera y comentario SQL'),
      malicioso('Contraseña', "' OR '1'='1", 'Condición siempre verdadera')],
    pasos: ['Abrir el inicio de sesión', 'Escribir el SQL en el usuario y en la contraseña', 'Presionar "Iniciar sesión"'],
    esperado: `No entra: "${INCORRECTOS}", como cualquier usuario que no existe.`,
  }, async () => {
    await sinSesion();
    await entrar("' OR '1'='1' --", "' OR '1'='1");
    return `No entró: "${await vio(INCORRECTOS)}"`;
  });

  caso({
    id: 'CS-01-02', tecnica: 'Inyección SQL', titulo: 'Usuario real seguido de un comentario SQL',
    actor: 'Atacante que conoce un usuario',
    entradas: [malicioso('Usuario', "lsaenz'--", 'Usuario existente y un comentario para saltarse la contraseña'), malicioso('Contraseña', 'x', 'Cualquier texto')],
    pasos: ['Escribir el usuario con el comentario y cualquier contraseña', 'Presionar "Iniciar sesión"'],
    esperado: `No entra: "${INCORRECTOS}"`,
  }, async () => {
    await sinSesion();
    await entrar("lsaenz'--", 'x');
    return `No entró: "${await vio(INCORRECTOS)}"`;
  });

  caso({
    id: 'CS-01-03', tecnica: 'Inyección SQL', titulo: 'Guardar un texto que intenta borrar una tabla',
    actor: 'Gerente (lsaenz), por la API',
    entradas: [valido('Número', '97', 'Entero libre'), malicioso('Zona', "Terraza'); DROP TABLE mesa; --", 'Cierra el texto y agrega un DROP TABLE')],
    pasos: ['POST /api/mesas con la zona maliciosa', 'GET /api/mesas para ver si la tabla sigue ahí'],
    esperado: 'La mesa se crea con la zona guardada tal cual, como texto, y la lista de mesas sigue respondiendo: no se borró nada.',
  }, async () => {
    const gerente = await clienteApi('lsaenz');
    const zona = "Terraza'); DROP TABLE mesa; --";
    const alta = await pedir(gerente, 'POST', '/api/mesas', { numero: '97', capacidad: 4, zona });
    const lista = await pedir(gerente, 'GET', '/api/mesas');
    const mesa = buscar(lista.cuerpo, (o) => o.numero === '97');
    await mostrarPeticiones('CS-01-03 · Un texto que intenta borrar la tabla de mesas', 'CS-01-03');
    exigir(alta.estado === 201 && lista.estado === 200 && mesa?.zona === zona, `alta ${alta.estado}, lista ${lista.estado}, zona ${mesa?.zona}`);
    return `Alta: ${alta.estado}; GET /api/mesas: ${lista.estado}; la Mesa 97 guardó la zona tal cual: "${mesa.zona}"`;
  });

  caso({
    id: 'CS-01-04', tecnica: 'Inyección SQL', titulo: 'SQL en el número de la dirección',
    actor: 'Gerente (lsaenz), por la API',
    entradas: [malicioso('Id en la ruta', '1 OR 1=1', 'Condición siempre verdadera'), malicioso('Id en la ruta', '1; DROP TABLE usuario', 'Segunda instrucción')],
    pasos: ['GET /api/mesas/1 OR 1=1', 'GET /api/usuarios/1; DROP TABLE usuario'],
    esperado: 'Las dos responden 404 "No existe": el id debe ser un número y nada más.',
  }, async () => {
    const gerente = await clienteApi('lsaenz');
    const a = await pedir(gerente, 'GET', `/api/mesas/${encodeURIComponent('1 OR 1=1')}`);
    const b = await pedir(gerente, 'GET', `/api/usuarios/${encodeURIComponent('1; DROP TABLE usuario')}`);
    await mostrarPeticiones('CS-01-04 · SQL en el id de la dirección', 'CS-01-04');
    exigir(a.estado === 404 && b.estado === 404, `${a.estado} y ${b.estado}`);
    return `${a.estado} "${a.cuerpo.mensaje}" · ${b.estado} "${b.cuerpo.mensaje}"`;
  });
});

// ------------------------------------------------------------------ SEG-02 · Código en los textos
test.describe('SEG-02', () => {
  const caso = casos('SEG-02');

  caso({
    id: 'CS-02-01', tecnica: 'Código en los textos (XSS)', titulo: 'Código HTML en el nombre de un producto',
    actor: 'Gerente (lsaenz)',
    entradas: [valido('Categoría', 'Bebidas · Barra', 'Categoría activa'), malicioso('Nombre', "<img src=x onerror=alert('XSS')>", 'Etiqueta HTML que ejecuta JavaScript al cargar'),
      valido('Precio', '10', 'Cantidad válida')],
    pasos: ['Menú y productos → Nuevo producto', 'Escribir el código en el nombre', 'Presionar "Agregar al menú"', 'Ver la lista de Bebidas'],
    esperado: 'El producto aparece en la lista con el nombre escrito tal cual, como letras, y no se ejecuta ningún código (no aparece ninguna alerta).',
  }, async () => {
    const nombre = "<img src=x onerror=alert('XSS')>";
    let alertas = 0;
    const alerta = (d) => { alertas += 1; d.dismiss(); };
    p.on('dialog', alerta);
    try {
      await como('lsaenz');
      await p.goto(`${BASE}/menu`);
      await p.getByRole('heading', { name: 'Menú y productos', exact: true }).waitFor();
      await p.getByRole('button', { name: 'Nuevo producto' }).click();
      const dialogo = p.getByRole('dialog');
      await dialogo.getByLabel('Categoría').selectOption({ label: 'Bebidas · Barra' });
      await dialogo.getByLabel('Nombre').fill(nombre);
      await dialogo.getByLabel('Precio').fill('10');
      await dialogo.getByRole('button', { name: 'Agregar al menú' }).click();
      await vio(`${nombre} se agregó al menú.`);
      await p.getByRole('button', { name: /^Bebidas/ }).click();
      const fila = p.locator('tr', { has: p.getByText(nombre, { exact: true }) });
      await fila.scrollIntoViewIfNeeded();
      await p.waitForTimeout(800); // si el código se ejecutara, la alerta saldría al pintar la lista
      const visto = (await fila.innerText()).replace(/\s+/g, ' ').trim();
      exigir(alertas === 0, `se ejecutó código: ${alertas} alerta(s)`);
      return `En la lista de productos: "${visto}"; alertas: ${alertas}`;
    } finally {
      p.off('dialog', alerta);
    }
  });

  caso({
    id: 'CS-02-02', tecnica: 'Código en los textos (XSS)', titulo: 'Un script en la nota de la lista de espera',
    actor: 'Hostess (alopez)',
    entradas: [valido('Nombre', 'Mario Prueba', 'Solo letras'), valido('Personas', '2', 'Del 1 al 30'),
      malicioso('Nota (opcional)', "<script>alert('xss')</script>", 'Etiqueta script con JavaScript')],
    pasos: ['Lista de espera', 'Agregar al grupo con el script en la nota', 'Ver la lista'],
    esperado: 'El grupo aparece con la nota escrita tal cual, como letras, y no aparece ninguna alerta.',
  }, async () => {
    const nota = "<script>alert('xss')</script>";
    let alertas = 0;
    const alerta = (d) => { alertas += 1; d.dismiss(); };
    p.on('dialog', alerta);
    try {
      await como('alopez');
      await p.goto(`${BASE}/lista-espera`);
      await p.getByRole('heading', { name: 'Lista de espera', exact: true }).waitFor();
      const espera = p.locator('form.agregar-espera');
      await espera.getByLabel('Nombre').fill('Mario Prueba');
      await espera.getByLabel('Personas').fill('2');
      await espera.getByLabel('Nota (opcional)').fill(nota);
      await espera.getByRole('button', { name: 'Agregar', exact: true }).click();
      await vio('Mario Prueba quedó en la lista de espera.');
      const fila = (await p.locator('.espera-lista li', { hasText: 'Mario Prueba' }).innerText()).replace(/\s+/g, ' ');
      await p.waitForTimeout(800);
      exigir(fila.includes(nota) && alertas === 0, `fila "${fila}", alertas ${alertas}`);
      return `En la lista: "${fila}"; alertas: ${alertas}`;
    } finally {
      p.off('dialog', alerta);
    }
  });
});

// ------------------------------------------------------------------ SEG-03 · Sesión
test.describe('SEG-03', () => {
  const caso = casos('SEG-03');

  caso({
    id: 'CS-03-01', tecnica: 'Sesión falsa, alterada o cerrada', titulo: 'Usar la API sin iniciar sesión',
    actor: 'Atacante sin cuenta',
    pasos: ['GET /api/usuarios sin cookie', 'GET /api/caja sin cookie'],
    esperado: 'Las dos responden 401 y piden iniciar sesión.',
  }, async () => {
    const anonimo = await clienteApi();
    const a = await pedir(anonimo, 'GET', '/api/usuarios');
    const b = await pedir(anonimo, 'GET', '/api/caja');
    await mostrarPeticiones('CS-03-01 · La API sin sesión', 'CS-03-01');
    exigir(a.estado === 401 && b.estado === 401, `${a.estado} y ${b.estado}`);
    return `${a.estado} "${a.cuerpo.mensaje}" · ${b.estado} "${b.cuerpo.mensaje}"`;
  });

  caso({
    id: 'CS-03-02', tecnica: 'Sesión falsa, alterada o cerrada', titulo: 'Cambiar una letra de la cookie de sesión',
    actor: 'Mesero (cruiz) que modifica su cookie',
    entradas: [malicioso('Cookie kl_sesion', 'la de cruiz con el último carácter cambiado', 'Token alterado')],
    pasos: ['Entrar como cruiz y copiar su cookie', 'Cambiar el último carácter', 'GET /api/auth/sesion con la cookie alterada'],
    esperado: '401: la firma ya no coincide y la sesión no se reconoce.',
  }, async () => {
    const mesero = await clienteApi('cruiz');
    const token = (await mesero.storageState()).cookies.find((c) => c.name === COOKIE).value;
    const alterado = token.slice(0, -1) + (token.endsWith('A') ? 'B' : 'A');
    const r = await pedir(await clienteApi(), 'GET', '/api/auth/sesion', undefined, { encabezados: { Cookie: `${COOKIE}=${alterado}` } });
    await mostrarPeticiones('CS-03-02 · La cookie de sesión con una letra cambiada', 'CS-03-02');
    exigir(r.estado === 401, `respondió ${r.estado}`);
    return `${r.estado} "${r.cuerpo.mensaje}"`;
  });

  caso({
    id: 'CS-03-03', tecnica: 'Sesión falsa, alterada o cerrada', titulo: 'Fabricar un token de gerente',
    actor: 'Atacante sin cuenta',
    entradas: [malicioso('Cookie kl_sesion', 'token firmado con una clave adivinada', 'Token falso'),
      malicioso('Cookie kl_sesion', 'token con "alg": "none" (sin firma)', 'Token sin firma')],
    pasos: ['Armar un token que dice ser del gerente, firmado con otra clave', 'Armar otro sin firma', 'GET /api/usuarios con cada uno'],
    esperado: 'Los dos responden 401: el servidor solo acepta tokens firmados con su clave.',
  }, async () => {
    const ahora = Math.floor(Date.now() / 1000);
    const datos = b64({ sub: '1', usuario: 'lsaenz', rol: 'Gerente', iat: ahora, exp: ahora + 3600 });
    const cabeza = b64({ alg: 'HS256', typ: 'JWT' });
    const firmado = `${cabeza}.${datos}.${crypto.createHmac('sha256', 'clave-adivinada').update(`${cabeza}.${datos}`).digest('base64url')}`;
    const sinFirma = `${b64({ alg: 'none', typ: 'JWT' })}.${datos}.`;
    const anonimo = await clienteApi();
    const a = await pedir(anonimo, 'GET', '/api/usuarios', undefined, { encabezados: { Cookie: `${COOKIE}=${firmado}` } });
    const b = await pedir(anonimo, 'GET', '/api/usuarios', undefined, { encabezados: { Cookie: `${COOKIE}=${sinFirma}` } });
    await mostrarPeticiones('CS-03-03 · Tokens de gerente fabricados', 'CS-03-03');
    exigir(a.estado === 401 && b.estado === 401, `${a.estado} y ${b.estado}`);
    return `Firmado con otra clave: ${a.estado} · sin firma: ${b.estado} "${b.cuerpo.mensaje}"`;
  });

  caso({
    id: 'CS-03-04', tecnica: 'Sesión falsa, alterada o cerrada', titulo: 'Reusar la cookie de una sesión cerrada',
    actor: 'Alguien que copió la cookie de cruiz',
    pasos: ['Entrar como cruiz y copiar su cookie', 'Cerrar la sesión', 'GET /api/auth/sesion con la cookie copiada'],
    esperado: '401: al cerrar sesión, la sesión queda cerrada en la base aunque alguien guarde la cookie.',
  }, async () => {
    const mesero = await clienteApi('cruiz');
    const token = (await mesero.storageState()).cookies.find((c) => c.name === COOKIE).value;
    const cerrar = await pedir(mesero, 'POST', '/api/auth/cerrar-sesion');
    const r = await pedir(await clienteApi(), 'GET', '/api/auth/sesion', undefined, { encabezados: { Cookie: `${COOKIE}=${token}` } });
    await mostrarPeticiones('CS-03-04 · La cookie de una sesión ya cerrada', 'CS-03-04');
    exigir(cerrar.estado < 300 && r.estado === 401, `cerrar ${cerrar.estado}, después ${r.estado}`);
    return `Cerrar sesión: ${cerrar.estado}; con la cookie copiada: ${r.estado} "${r.cuerpo.mensaje}"`;
  });
});

// ------------------------------------------------------------------ SEG-04 · Escalada de permisos
test.describe('SEG-04', () => {
  const caso = casos('SEG-04');
  const prohibido = async ({ id, titulo, usuario, metodo, ruta, datos, revisar }) => {
    const c = await clienteApi(usuario);
    const r = await sinCambiar(...revisar, () => pedir(c, metodo, ruta, datos));
    await mostrarPeticiones(`${id} · ${titulo}`, id);
    exigir(r.estado === 403, `respondió ${r.estado}`);
    return `${r.estado} "${r.cuerpo.mensaje}"; los datos quedaron igual que antes`;
  };

  caso({
    id: 'CS-04-01', tecnica: 'Escalada de permisos', titulo: 'Un mesero crea un usuario gerente',
    actor: 'Mesero (lmora), por la API', precondicion: 'El rol Mesero no tiene «Administrar usuarios».',
    entradas: [malicioso('Rol', 'Gerente (rol_id 1)', 'Un rol con más permisos que el suyo')],
    pasos: ['Entrar como lmora', 'POST /api/usuarios con un usuario nuevo de rol Gerente'],
    esperado: '403: no tiene el permiso y no se crea nada.',
  }, () => prohibido({ id: 'CS-04-01', titulo: 'Un mesero crea un usuario gerente', usuario: 'lmora', metodo: 'POST', ruta: '/api/usuarios',
    datos: { nombre_completo: 'Intruso Malo', nombre_usuario: 'intruso', telefono: '5512345678', rol_id: 1 },
    revisar: ['/api/usuarios', (c) => valores(c, 'nombre_usuario').sort()] }));

  caso({
    id: 'CS-04-02', tecnica: 'Escalada de permisos', titulo: 'Un mesero se cambia a sí mismo a gerente',
    actor: 'Mesero (lmora), por la API',
    entradas: [malicioso('Rol', 'Gerente (rol_id 1)', 'Subirse de rol')],
    pasos: ['Entrar como lmora', 'PUT /api/usuarios/7 (él mismo) con rol_id 1'],
    esperado: '403: no tiene el permiso; sigue siendo mesero.',
  }, () => prohibido({ id: 'CS-04-02', titulo: 'Un mesero se cambia a sí mismo a gerente', usuario: 'lmora', metodo: 'PUT', ruta: '/api/usuarios/7',
    datos: { rol_id: 1 }, revisar: ['/api/usuarios/7', (c) => [buscar(c, (o) => o.nombre_usuario === 'lmora')?.rol]] }));

  caso({
    id: 'CS-04-03', tecnica: 'Escalada de permisos', titulo: 'Un mesero registra un pago',
    actor: 'Mesero (lmora), por la API', precondicion: 'El rol Mesero no tiene «Registrar pagos».',
    entradas: [malicioso('Pago', 'efectivo, $10', 'Una acción de la cajera')],
    pasos: ['Entrar como lmora', 'POST /api/caja/cuentas/4/pagos'],
    esperado: '403: no tiene el permiso y no se registra ningún pago.',
  }, () => prohibido({ id: 'CS-04-03', titulo: 'Un mesero registra un pago', usuario: 'lmora', metodo: 'POST', ruta: '/api/caja/cuentas/4/pagos',
    datos: { metodo: 'efectivo', monto: '10', monto_recibido: '10' },
    revisar: ['/api/caja/cuentas/4', (c) => [buscar(c, (o) => 'pagado' in o)?.pagado]] }));

  caso({
    id: 'CS-04-04', tecnica: 'Escalada de permisos', titulo: 'La cajera cambia el precio de un producto',
    actor: 'Cajera (mdiaz), por la API', precondicion: 'El rol Cajera no tiene «Administrar el menú».',
    entradas: [malicioso('Precio', '1', 'Bajar el precio de un producto')],
    pasos: ['Entrar como mdiaz', 'PUT /api/menu/productos/1 con precio 1'],
    esperado: '403: no tiene el permiso y el precio no cambia.',
  }, () => prohibido({ id: 'CS-04-04', titulo: 'La cajera cambia el precio de un producto', usuario: 'mdiaz', metodo: 'PUT', ruta: '/api/menu/productos/1',
    datos: { nombre: 'Precio de remate', precio: '1', categoria_id: 1 },
    revisar: ['/api/menu', (c) => { const x = c.productos.find((o) => String(o.id) === '1'); return [x?.nombre, x?.precio]; }] }));
});

// ------------------------------------------------------------------ SEG-05 · Datos ajenos
test.describe('SEG-05', () => {
  const caso = casos('SEG-05');
  const precondicion = 'Carlos Ruiz tiene una comanda abierta; Luis Mora (lmora) es otro mesero.';

  caso({
    id: 'CS-05-01', tecnica: 'Datos ajenos', titulo: 'Un mesero agrega productos a la comanda de otro',
    actor: 'Mesero (lmora), por la API', precondicion,
    entradas: [malicioso('Comanda', 'una de Carlos Ruiz', 'Comanda de otro mesero')],
    pasos: ['Entrar como lmora', 'POST /api/comandas/{id de la comanda de Carlos}/productos'],
    esperado: '403: la comanda no es suya; no se agrega nada.',
  }, async () => {
    const k = await comandaDeCarlos();
    const gerente = await clienteApi('lsaenz');
    const { cuerpo: menu } = await pedir(gerente, 'GET', '/api/menu', undefined, { anotar: false });
    const producto = buscar(menu, (o) => o.nombre === 'Limonada natural' && o.id);
    const luis = await clienteApi('lmora');
    const r = await sinCambiar(`/api/comandas/${k.id}`, deLaComanda,
      () => pedir(luis, 'POST', `/api/comandas/${k.id}/productos`, { producto_id: producto.id, cantidad: 1, tiempo: 1 }));
    await mostrarPeticiones(`CS-05-01 · Luis Mora agrega productos a la ${k.folio} de Carlos`, 'CS-05-01');
    exigir(r.estado === 403, `respondió ${r.estado}`);
    return `${k.folio}: ${r.estado} "${r.cuerpo.mensaje}"; la comanda quedó igual que antes`;
  });

  caso({
    id: 'CS-05-02', tecnica: 'Datos ajenos', titulo: 'Un mesero pide la cuenta de la comanda de otro',
    actor: 'Mesero (lmora), por la API', precondicion,
    entradas: [malicioso('Comanda', 'una de Carlos Ruiz', 'Comanda de otro mesero')],
    pasos: ['Entrar como lmora', 'POST /api/comandas/{id de la comanda de Carlos}/pedir-cuenta'],
    esperado: '403: la comanda no es suya; sigue Abierta.',
  }, async () => {
    const k = await comandaDeCarlos();
    const luis = await clienteApi('lmora');
    const r = await sinCambiar(`/api/comandas/${k.id}`, deLaComanda, () => pedir(luis, 'POST', `/api/comandas/${k.id}/pedir-cuenta`));
    await mostrarPeticiones(`CS-05-02 · Luis Mora pide la cuenta de la ${k.folio} de Carlos`, 'CS-05-02');
    exigir(r.estado === 403, `respondió ${r.estado}`);
    return `${k.folio}: ${r.estado} "${r.cuerpo.mensaje}"; la comanda quedó igual que antes`;
  });

  caso({
    id: 'CS-05-03', tecnica: 'Datos ajenos', titulo: 'Un mesero se transfiere la comanda de otro',
    actor: 'Mesero (lmora), por la API', precondicion,
    entradas: [malicioso('Comanda', 'una de Carlos Ruiz', 'Comanda de otro mesero'), malicioso('Mesero', 'Luis Mora (él mismo)', 'Quedarse con la mesa')],
    pasos: ['Entrar como lmora', 'POST /api/comandas/{id de la comanda de Carlos}/transferir a sí mismo'],
    esperado: '403: solo su mesero (o el gerente) la transfiere.',
  }, async () => {
    const k = await comandaDeCarlos();
    const luis = await clienteApi('lmora');
    const r = await sinCambiar(`/api/comandas/${k.id}`, deLaComanda,
      () => pedir(luis, 'POST', `/api/comandas/${k.id}/transferir`, { mesero_usuario_id: 7 }));
    await mostrarPeticiones(`CS-05-03 · Luis Mora se transfiere la ${k.folio} de Carlos`, 'CS-05-03');
    exigir(r.estado === 403, `respondió ${r.estado}`);
    return `${k.folio}: ${r.estado} "${r.cuerpo.mensaje}"; la comanda quedó igual que antes`;
  });
});

// ------------------------------------------------------------------ SEG-06 · Datos enormes o fuera de rango
test.describe('SEG-06', () => {
  const caso = casos('SEG-06');

  caso({
    id: 'CS-06-01', tecnica: 'Datos enormes o fuera de rango', titulo: 'Un usuario de 50 000 caracteres en el login',
    actor: 'Atacante sin cuenta, por la API',
    entradas: [malicioso('Usuario', '"x" × 50 000', 'Mucho más que el máximo de 40'), malicioso('Contraseña', '"x" × 40 000', 'Mucho más que el máximo de 72')],
    pasos: ['POST /api/auth/iniciar-sesion con el usuario y la contraseña enormes'],
    esperado: '400 "El usuario es de máximo 40 caracteres y la contraseña de máximo 72."',
  }, async () => {
    const r = await pedir(await clienteApi(), 'POST', '/api/auth/iniciar-sesion', { usuario: 'x'.repeat(50_000), contrasena: 'x'.repeat(40_000) });
    await mostrarPeticiones('CS-06-01 · Usuario y contraseña enormes', 'CS-06-01');
    exigir(r.estado === 400, `respondió ${r.estado}`);
    return `${r.estado} "${r.cuerpo.mensaje}"`;
  });

  caso({
    id: 'CS-06-02', tecnica: 'Datos enormes o fuera de rango', titulo: 'Una petición de 150 KB',
    actor: 'Atacante sin cuenta, por la API',
    entradas: [malicioso('Cuerpo de la petición', '150 000 caracteres', 'Más que el máximo de 100 KB')],
    pasos: ['POST /api/auth/iniciar-sesion con un cuerpo de 150 KB'],
    esperado: '413 "La petición es demasiado grande (máximo 100 KB)." y el servidor sigue respondiendo.',
  }, async () => {
    const anonimo = await clienteApi();
    const r = await pedir(anonimo, 'POST', '/api/auth/iniciar-sesion', { usuario: 'x'.repeat(150_000), contrasena: 'x' });
    const salud = await pedir(anonimo, 'GET', '/api/salud');
    await mostrarPeticiones('CS-06-02 · Una petición gigante', 'CS-06-02');
    exigir(r.estado === 413 && salud.estado === 200, `${r.estado}, salud ${salud.estado}`);
    return `${r.estado} "${r.cuerpo.mensaje}"; después, /api/salud: ${salud.estado}`;
  });

  caso({
    id: 'CS-06-03', tecnica: 'Datos enormes o fuera de rango', titulo: 'Una zona de 5 000 caracteres',
    actor: 'Gerente (lsaenz), por la API',
    entradas: [valido('Número', '95', 'Entero libre'), malicioso('Zona', '"x" × 5 000', 'Mucho más que el máximo de 60')],
    pasos: ['POST /api/mesas con la zona enorme'],
    esperado: '400 con el mensaje del campo: "La zona: máximo 60 caracteres."; la mesa no se crea.',
  }, async () => {
    const gerente = await clienteApi('lsaenz');
    const r = await sinCambiar('/api/mesas', (c) => valores(c, 'numero').sort(),
      () => pedir(gerente, 'POST', '/api/mesas', { numero: '95', capacidad: 4, zona: 'x'.repeat(5000) }));
    await mostrarPeticiones('CS-06-03 · Una zona de 5 000 caracteres', 'CS-06-03');
    exigir(r.estado === 400, `respondió ${r.estado}`);
    return `${r.estado} "${r.cuerpo.mensaje}" · zona: "${r.cuerpo.campos?.zona}"; las mesas son las mismas`;
  });

  caso({
    id: 'CS-06-04', tecnica: 'Datos enormes o fuera de rango', titulo: 'Montos negativos, gigantes o en notación científica',
    actor: 'Cajera (mdiaz), por la API',
    entradas: [malicioso('Monto', '-50', 'Negativo'), malicioso('Monto', '99999999999', 'No cabe en el dinero de la base'), malicioso('Monto', '1e3', 'Notación científica')],
    pasos: ['POST /api/caja/cuentas/{id}/pagos con cada monto'],
    esperado: 'Los tres responden 400 con el mensaje del monto; no se registra ningún pago.',
  }, async () => {
    const k = await comandaDeCarlos();
    const cajera = await clienteApi('mdiaz');
    const estados = [];
    for (const monto of ['-50', '99999999999', '1e3']) {
      const r = await sinCambiar(`/api/comandas/${k.id}`, (c) => [`${c.pagos.length} pagos`, c.comanda.pagado],
        () => pedir(cajera, 'POST', `/api/caja/cuentas/${k.id}/pagos`, { metodo: 'tarjeta', monto }));
      estados.push(`${monto} → ${r.estado} "${r.cuerpo.campos?.monto ?? r.cuerpo.mensaje}"`);
      exigir(r.estado === 400, `${monto} respondió ${r.estado}`);
    }
    await mostrarPeticiones('CS-06-04 · Montos que no son una cantidad válida', 'CS-06-04');
    return `${estados.join(' · ')}; los pagos de la comanda son los mismos`;
  });
});

// ------------------------------------------------------------------ SEG-07 · Fuerza bruta (al último)
test.describe('SEG-07', () => {
  const caso = casos('SEG-07');

  caso({
    id: 'CS-07-01', tecnica: 'Fuerza bruta', titulo: 'Adivinar la contraseña del jefe de cocina',
    actor: 'Atacante que conoce el usuario dbenitez, por la API',
    entradas: [malicioso('Contraseña', 'cinco contraseñas falsas seguidas', 'Probar hasta adivinar'), valido('Contraseña', 'Kitchen2026', 'La correcta, al sexto intento')],
    pasos: ['POST /api/auth/iniciar-sesion cinco veces con contraseñas equivocadas', 'Al sexto intento, con la contraseña correcta'],
    esperado: 'Los cinco primeros: 401 "Usuario o contraseña incorrectos."; el sexto, aunque es correcto: 429 "Demasiados intentos fallidos. Espera 15 min…".',
  }, async () => {
    const atacante = await clienteApi();
    const intentos = [];
    for (const contrasena of ['123456', 'password', 'dbenitez2026', 'Kitchen2025', 'qwerty123']) {
      intentos.push((await pedir(atacante, 'POST', '/api/auth/iniciar-sesion', { usuario: 'dbenitez', contrasena })).estado);
    }
    const sexto = await pedir(atacante, 'POST', '/api/auth/iniciar-sesion', { usuario: 'dbenitez', contrasena: 'Kitchen2026' });
    await mostrarPeticiones('CS-07-01 · Seis intentos seguidos contra dbenitez', 'CS-07-01');
    exigir(intentos.every((e) => e === 401) && sexto.estado === 429, `${intentos.join(', ')} y el sexto ${sexto.estado}`);
    return `Intentos 1 a 5: ${intentos.join(', ')}; sexto (correcto): ${sexto.estado} "${sexto.cuerpo.mensaje}"`;
  });
});

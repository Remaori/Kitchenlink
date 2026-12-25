// Pruebas de `npm run db:instalar`: una base que ya está instalada no se borra sin pedirlo (--recrear)
import './entorno.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { config } from '../src/config.js';
import { instalarBase } from '../scripts/lib/instalador.js';

const nombre = config.bd.database;

// Conexión de administrador de una sola consulta: --recrear cierra las que sigan abiertas
async function bd(sql, params) {
  const c = new pg.Client({ ...config.bdAdmin, database: nombre, options: '-c search_path=kitchenlink,public' });
  await c.connect();
  try {
    return (await c.query(sql, params)).rows;
  } finally {
    await c.end();
  }
}
const usuarios = async () => (await bd('SELECT nombre_usuario FROM usuario ORDER BY nombre_usuario')).map((u) => u.nombre_usuario);

test('--sin-demo instala el esquema y los catálogos, sin usuarios ni datos', async () => {
  const r = await instalarBase({ nombre, recrear: true, demo: false });
  assert.equal(r.codificacion, 'UTF8');
  assert.equal(r.usuariosDemo, undefined);
  assert.deepEqual(await usuarios(), []);
  const [{ n }] = await bd('SELECT count(*)::int AS n FROM permiso');
  assert.equal(n, 17);
});

test('sobre una base instalada se detiene y no toca sus datos, con o sin --sin-demo', async () => {
  // Un restaurante real: su gerente y ningún dato de demostración
  await bd(`INSERT INTO usuario (rol_id, nombre_completo, nombre_usuario, contrasena_hash)
            SELECT id, 'Dueña Real', 'duena', 'x' FROM rol WHERE es_sistema`);
  for (const demo of [true, false]) {
    await assert.rejects(instalarBase({ nombre, demo }), (e) => {
      assert.equal(e.code, 'YA_INSTALADA');
      assert.match(e.message, /ya está instalada/);
      return true;
    });
    assert.deepEqual(await usuarios(), ['duena']);
  }
});

test('--recrear la borra y la instala de nuevo, aunque haya conexiones abiertas', async () => {
  const abierta = new pg.Client({ ...config.bdAdmin, database: nombre });
  abierta.on('error', () => {}); // la corta DROP DATABASE … WITH (FORCE)
  await abierta.connect();
  const r = await instalarBase({ nombre, recrear: true, demo: true });
  assert.equal(r.prueba.resultado, 'TODO CORRECTO');
  const lista = await usuarios();
  assert.equal(lista.length, 9);
  assert.ok(!lista.includes('duena'));
  await abierta.end().catch(() => {});
});

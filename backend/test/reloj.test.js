// Pruebas del reloj de la aplicación (reloj.js)
import './entorno.js';
import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import { ahora, fijarReloj } from '../src/reloj.js';
import { prepararBase, cerrarBase, entrar, bd, relojDePantallas } from './ayudantes.js';

let gerente;

before(async () => {
  await prepararBase();
  ({ agente: gerente } = await entrar('lsaenz'));
});
after(async () => {
  fijarReloj(null);
  await cerrarBase();
});

describe('Reloj de la aplicación', () => {
  test('cada respuesta lleva la hora de la aplicación (X-Ahora)', async () => {
    fijarReloj(null);
    const r = await gerente.get('/api/salud').expect(200);
    assert.ok(Math.abs(Date.parse(r.headers['x-ahora']) - Date.now()) < 5000);
  });

  test('con el reloj de demostración la base vive a la hora de las pantallas', async () => {
    relojDePantallas();
    const r = await gerente.get('/api/salud').expect(200);
    assert.equal(r.headers['x-ahora'], '2026-09-23T01:09:00.000Z');
    assert.equal(new Date(r.body.base_de_datos.hora).toISOString(), '2026-09-23T01:09:00.000Z');
  });

  test('si corre, avanza desde la hora de inicio; la sesión sigue venciendo con la hora real', async () => {
    fijarReloj('2026-09-22T19:09:00-06:00', { corre: true });
    await new Promise((r) => setTimeout(r, 60));
    const t = ahora().getTime() - Date.parse('2026-09-22T19:09:00-06:00');
    assert.ok(t >= 50 && t < 5000, `avanzó ${t} ms`);
    const { r, agente } = await entrar('cruiz');
    const cookie = r.headers['set-cookie'][0];
    const vence = Date.parse(/Expires=([^;]+)/.exec(cookie)[1]);
    assert.ok(vence > Date.now() + 11 * 3_600_000, 'la cookie vence en 12 h de hora real');
    await agente.get('/api/auth/sesion').expect(200);
    const [s] = await bd("SELECT emitida_en FROM sesion WHERE usuario_id = (SELECT id FROM usuario WHERE nombre_usuario = 'cruiz') ORDER BY id DESC LIMIT 1");
    assert.equal(new Date(s.emitida_en).toISOString().slice(0, 16), '2026-09-23T01:09'); // la fila, con el reloj de la aplicación
  });
});

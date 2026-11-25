// Ayudantes de las pruebas de caja negra. Cada caso se declara con lo que necesita el documento
// (técnica, datos de entrada válidos o inválidos a propósito, pasos y resultado esperado) y una
// función que lo ejecuta en la ventana como una persona y regresa lo obtenido. Al terminar cada caso
// quedan su captura (CN-xx-yy.jpg) y su resultado (resultados.jsonl) en e2e/evidencias-caja-negra/.
// Un caso de uso que todavía no se revisa según el cronograma queda Pendiente y no se ejecuta.
import fs from 'node:fs';
import path from 'node:path';
import { request, test } from '@playwright/test';
import { habilitado } from '../../backend/src/cronograma.js';
import { BASE, entrar, p, usar } from '../validacion/comun.js';
import { ATAQUES, CASOS_DE_USO } from './casos-de-uso.js';

export { BASE, entrar, p };
export const DIR = path.join(import.meta.dirname, '..', 'evidencias-caja-negra');
export const RESULTADOS = path.join(DIR, 'resultados.jsonl');

/** Un dato de entrada y la clase de equivalencia que representa */
export const valido = (campo, valor, clase) => ({ campo, valor, clase, valido: true });
/** Un dato inválido a propósito, para probar que el sistema lo rechaza */
export const invalido = (campo, valor, clase) => ({ campo, valor, clase, valido: false });
/** Un dato con mala intención (un ataque), para probar que el sistema se defiende */
export const malicioso = (campo, valor, clase) => ({ campo, valor, clase, valido: false, malicioso: true });

let quien = null; // usuario con la sesión abierta en la ventana

/** Registra los casos de un caso de uso (CU-xx) o de un tipo de ataque (SEG-xx); devuelve `caso(datos, fn)` */
export function casos(cu) {
  const { modulo } = [...CASOS_DE_USO, ...ATAQUES].find((c) => c.id === cu);
  test.beforeAll(async ({ browser }) => {
    usar(await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: 'es-MX' }));
    quien = null;
  });
  test.afterAll(async () => { await p.close(); });

  return function caso(datos, fn) {
    test(`${datos.id} · ${datos.titulo}`, async () => {
      const registro = { cu, entradas: [], ...datos };
      if (!habilitado(modulo)) {
        anotar({ ...registro, estado: 'PENDIENTE' });
        test.skip(true, `${cu} todavía no se revisa según el cronograma`);
      }
      const inicio = Date.now();
      try {
        const obtenido = await fn();
        await p.waitForTimeout(400); // que terminen las transiciones de CSS
        // Si el caso ya tomó su captura en el momento clave, no se sobrescribe
        if (!fs.existsSync(path.join(DIR, `${datos.id}.jpg`))) await captura(datos.id);
        anotar({ ...registro, estado: 'PASA', obtenido, ms: Date.now() - inicio });
      } catch (e) {
        await captura(datos.id).catch(() => {});
        anotar({ ...registro, estado: 'FALLA', obtenido: e.message.split('\n')[0], ms: Date.now() - inicio });
        throw e;
      }
    });
  };
}

function anotar(r) {
  fs.mkdirSync(DIR, { recursive: true });
  fs.appendFileSync(RESULTADOS, `${JSON.stringify(r)}\n`);
}

export async function captura(id) {
  fs.mkdirSync(DIR, { recursive: true });
  await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(DIR, `${id}.jpg`), type: 'jpeg', quality: 70 });
}

/** Entra como `usuario` (si la ventana ya tiene su sesión, no vuelve a entrar) */
export async function como(usuario) {
  if (quien === usuario) return;
  await sinSesion();
  await entrar(usuario);
  await p.getByRole('heading', { name: /^Hola, / }).waitFor();
  quien = usuario;
}

/** Cierra la sesión que haya y deja la ventana en el inicio de sesión */
export async function sinSesion() {
  await p.context().clearCookies();
  quien = null;
  await p.goto(`${BASE}/iniciar-sesion`);
  await p.getByLabel('Usuario').waitFor();
}

// Lo que un caso deja para los siguientes (ej. la dirección de una comanda). Va en un archivo porque,
// cuando un caso falla, Playwright reinicia el proceso y las variables se pierden.
const MEMORIA = path.join(DIR, 'memoria.json');
const memoria = () => { try { return JSON.parse(fs.readFileSync(MEMORIA, 'utf8')); } catch { return {}; } };
export function recordar(clave, valor) {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(MEMORIA, JSON.stringify({ ...memoria(), [clave]: valor }));
}
export const recordado = (clave) => memoria()[clave];

/** Otra persona en su propio dispositivo (otra ventana con su sesión), para lo que ocurre en dos pantallas */
export async function otraVentana(usuario) {
  const pagina = await p.context().browser().newPage({ viewport: { width: 1440, height: 900 }, locale: 'es-MX' });
  await pagina.goto(`${BASE}/iniciar-sesion`);
  await pagina.getByLabel('Usuario').fill(usuario);
  await pagina.getByLabel('Contraseña', { exact: true }).fill('Kitchen2026');
  await pagina.getByRole('button', { name: 'Iniciar sesión' }).click();
  await pagina.getByRole('heading', { name: /^Hola, / }).waitFor();
  return pagina;
}

/** La tarjeta de una mesa en 04 por su título ("Mesa 22"): su nombre accesible pega el número a la capacidad */
export const tarjetaMesa = (n) => p.locator('button.tarjeta-mesa')
  .filter({ has: p.locator('.tarjeta-mesa-titulo', { hasText: new RegExp(`^\\s*Mesa ${n}\\s*$`) }) });

/** Espera un texto en pantalla (5 s como máximo) y lo regresa tal como se ve */
export async function vio(texto, dentro = p) {
  const el = dentro.getByText(texto).first();
  await el.waitFor({ timeout: 5000 });
  return (await el.innerText()).trim();
}

/** Teclea `largo` caracteres en un campo, como alguien que escribe de más, y regresa cuántos se quedaron */
export async function escribirDeMas(campo, largo, { cifras = false } = {}) {
  const texto = (cifras ? '1234567890' : 'abcdefghij').repeat(Math.ceil(largo / 10)).slice(0, largo);
  await campo.fill('');
  await campo.pressSequentially(texto);
  return (await campo.inputValue()).length;
}

// ---------- Peticiones directas a la API (pruebas de seguridad) ----------
// Un atacante no usa la pantalla: manda la petición que quiera. Cada caso guarda lo que mandó y lo que le
// respondieron, y al final lo muestra en la ventana para que la captura sea su evidencia.
let bitacoraApi = [];

/** Un "cliente" de la API con su propia cookie; si se da `usuario`, entra primero con su contraseña */
export async function clienteApi(usuario) {
  const cliente = await request.newContext({ baseURL: BASE });
  if (usuario) {
    const r = await cliente.post('/api/auth/iniciar-sesion', { data: { usuario, contrasena: 'Kitchen2026' } });
    if (!r.ok()) throw new Error(`${usuario} no pudo entrar: ${r.status()}`);
  }
  return cliente;
}

/** Manda una petición y la anota para la evidencia. Regresa { estado, cuerpo } */
export async function pedir(cliente, metodo, ruta, datos, { anotar = true, encabezados } = {}) {
  const r = await cliente.fetch(ruta, { method: metodo, data: datos, headers: encabezados, failOnStatusCode: false });
  const texto = await r.text();
  let cuerpo; try { cuerpo = JSON.parse(texto); } catch { cuerpo = texto; }
  if (anotar) bitacoraApi.push({ metodo, ruta, datos, estado: r.status(), cuerpo, encabezados });
  return { estado: r.status(), cuerpo };
}

const corto = (v) => JSON.stringify(v, (_k, x) => (typeof x === 'string' && x.length > 90
  ? `${x.slice(0, 40)}… (${x.length.toLocaleString('es-MX')} caracteres)` : x), 2);
const html = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

/** Muestra en la ventana las peticiones del caso y sus respuestas (la captura del caso es esa pantalla) */
export async function mostrarPeticiones(titulo, id) {
  const filas = bitacoraApi.map((x) => `
    <div class="pet">
      <div class="linea"><span class="metodo">${x.metodo}</span><code>${html(x.ruta)}</code></div>
      ${x.encabezados ? `<pre class="enviado">${html(Object.entries(x.encabezados).map(([k, v]) => `${k}: ${String(v).slice(0, 70)}…`).join('\n'))}</pre>` : ''}
      ${x.datos !== undefined ? `<pre class="enviado">${html(corto(x.datos))}</pre>` : ''}
      <div class="linea"><span class="estado e${String(x.estado)[0]}">${x.estado}</span><span>respuesta del servidor</span></div>
      <pre>${html(corto(x.cuerpo))}</pre>
    </div>`).join('');
  bitacoraApi = [];
  // Más angosta que la ventana de los casos (1440): en el PDF la evidencia se lee sin acercarse
  const ventana = p.viewportSize();
  await p.setViewportSize({ width: 820, height: 400 });
  await p.setContent(`<!doctype html><html lang="es"><head><meta charset="utf-8"><style>
    body { font: 15px system-ui, sans-serif; margin: 22px; color: #1d1d27; background: #f6f5fb; }
    h1 { font-size: 18px; margin: 0 0 4px; } p.sub { margin: 0 0 18px; color: #5b5b6e; }
    .pet { background: #fff; border: 1px solid #ddd9ee; border-radius: 10px; padding: 12px 16px; margin-bottom: 12px; }
    .linea { display: flex; gap: 10px; align-items: center; margin: 4px 0; }
    .metodo { background: #4b33c9; color: #fff; border-radius: 6px; padding: 2px 8px; font-weight: 700; font-size: 12px; }
    .estado { border-radius: 6px; padding: 2px 8px; font-weight: 700; font-size: 12px; color: #fff; }
    .e2 { background: #2e9d5b; } .e3 { background: #8a8aa0; } .e4 { background: #c47a00; } .e5 { background: #d14343; }
    pre { background: #1d1d27; color: #e9e7f5; border-radius: 8px; padding: 8px 12px; margin: 6px 0; white-space: pre-wrap; word-break: break-all; font-size: 13.5px; }
    pre.enviado { background: #efeafe; color: #2a2150; }
  </style></head><body><h1>${html(titulo)}</h1>
  <p class="sub">Peticiones enviadas directo a la API, sin pasar por la pantalla, como lo haría un atacante.</p>${filas}</body></html>`);
  fs.mkdirSync(DIR, { recursive: true });
  await p.screenshot({ path: path.join(DIR, `${id}.jpg`), type: 'jpeg', quality: 75, fullPage: true });
  await p.setViewportSize(ventana);
}

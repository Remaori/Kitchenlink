// Arma el documento de las pruebas de caja negra con lo que dejaron los casos en e2e/evidencias-caja-negra/
// (resultados.jsonl y una captura por caso) y lo imprime en docs/PRUEBAS_CAJA_NEGRA.pdf.
// Es el globalSetup de caja-negra.config.js: limpia las evidencias antes de la corrida y arma el
// documento al terminar, aunque algún caso falle. Para volver a armarlo con la última corrida:
//   node caja-negra/documento.js          (desde e2e/)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import pg from 'pg';
import { config } from '../../backend/src/config.js';
import { hoyReal } from '../../backend/src/reloj.js';
import { BASE as BASE_DE_DATOS } from '../direcciones.js';
import { ATAQUES, CASOS_DE_USO, TECNICAS } from './casos-de-uso.js';
import { DIR, RESULTADOS } from './comun.js';

const RAIZ = path.resolve(import.meta.dirname, '..', '..');
const PDF = path.join(RAIZ, 'docs', 'PRUEBAS_CAJA_NEGRA.pdf');
const HISTORIAL = path.join(import.meta.dirname, 'historial.json');
const CANAL = process.env.E2E_NAVEGADOR || 'msedge';

// Usuarios de los datos de demostración con los que se ejecutan los casos (database/README.md)
const LOGO = fs.readFileSync(path.join(RAIZ, 'frontend', 'public', 'logo.svg'), 'utf8');
const AUTORES = ['Luis Antonio Sáenz Jiménez', 'Diego Jerónimo Benítez'];

const USUARIOS = [
  ['lsaenz', 'Luis Sáenz Jiménez', 'Gerente', 'Activo'],
  ['alopez', 'Ana López', 'Hostess', 'Activo'],
  ['cruiz · lmora · aruiz', 'Carlos Ruiz · Luis Mora · Ana Ruiz', 'Mesero', 'Activo'],
  ['dbenitez', 'Diego Benítez', 'Jefe de cocina', 'Activo'],
  ['mdiaz', 'Marta Díaz', 'Cajera', 'Activo'],
  ['jvega', 'Jorge Vega', 'Encargado de barra', 'Dado de baja'],
  ['smendez', 'Sofía Méndez Ortega', 'Mesero', 'Pendiente (contraseña temporal)'],
];

/** globalSetup: evidencias vacías antes de la corrida; el documento se arma al terminar */
export default function prepararCorrida() {
  fs.rmSync(DIR, { recursive: true, force: true });
  return generarDocumento;
}

export async function generarDocumento() {
  if (!fs.existsSync(RESULTADOS)) {
    console.log('Pruebas de caja negra: no hay resultados en e2e/evidencias-caja-negra/, no se armó el documento.');
    return;
  }
  // El último resultado de cada caso, en orden de ID
  const porId = new Map(fs.readFileSync(RESULTADOS, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).map((r) => [r.id, r]));
  const resultados = [...porId.values()].sort((a, b) => a.id.localeCompare(b.id));
  const revision = hoyReal();
  // Una corrida filtrada (--grep, un solo archivo) o el modo en vivo (--ui, solo para ver) no reemplazan el
  // documento entregable ni el historial
  const completa = !process.argv.some((a) => a.startsWith('--ui'))
    && [...CASOS_DE_USO, ...ATAQUES].every((g) => resultados.some((r) => r.cu === g.id));

  const totales = contar(resultados);
  const historial = actualizarHistorial({
    revision,
    ejecutada: fs.statSync(RESULTADOS).mtime.toISOString(), // cuándo terminaron las pruebas, aunque el PDF se arme después
    casos_de_uso: new Set(resultados.filter((r) => r.estado !== 'PENDIENTE' && r.cu.startsWith('CU-')).map((r) => r.cu)).size,
    ...totales,
  }, completa);

  const navegador = await chromium.launch({ channel: CANAL });
  try {
    const entorno = {
      so: sistemaOperativo(),
      node: process.version.slice(1),
      postgres: await versionPostgres(),
      navegador: `${{ msedge: 'Microsoft Edge', chrome: 'Google Chrome', chromium: 'Chromium' }[CANAL] ?? CANAL} ${navegador.version()}`,
      app: JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8')).version,
      commit: commitActual(),
    };
    const archivo = path.join(DIR, 'documento.html');
    fs.writeFileSync(archivo, documento({ resultados, revision, totales, historial, entorno }));
    const pagina = await navegador.newPage();
    await pagina.goto(pathToFileURL(archivo).href);
    await pagina.evaluate(() => document.fonts.ready);
    const destino = completa ? PDF : path.join(DIR, 'PRUEBAS_CAJA_NEGRA.pdf');
    await pagina.pdf({
      path: destino, printBackground: true, preferCSSPageSize: true, // tamaño, márgenes y número de página: @page en ESTILOS
    });
    console.log(`\nPruebas de caja negra: ${totales.pasan} pasan · ${totales.fallan} fallan · ${totales.pendientes} pendientes`
      + `\nDocumento: ${destino}${completa ? '' : '\n(corrida parcial o en vivo: el documento de docs/ no se tocó)'}`);
  } finally {
    await navegador.close();
  }
}

function contar(lista) {
  const n = (estado) => lista.filter((r) => r.estado === estado).length;
  return { casos: lista.length, pasan: n('PASA'), fallan: n('FALLA'), pendientes: n('PENDIENTE') };
}

// Una entrada por revisión. Se guarda solo la de una corrida completa y de una revisión que ya llegó
function actualizarHistorial(entrada, completa) {
  const previo = fs.existsSync(HISTORIAL) ? JSON.parse(fs.readFileSync(HISTORIAL, 'utf8')) : [];
  const historial = [...previo.filter((h) => h.revision !== entrada.revision), entrada]
    .sort((a, b) => a.revision.localeCompare(b.revision));
  if (completa) fs.writeFileSync(HISTORIAL, `${JSON.stringify(historial, null, 2)}\n`);
  return historial;
}

async function versionPostgres() {
  const cliente = new pg.Client({ ...config.bd, database: BASE_DE_DATOS });
  try {
    await cliente.connect();
    return (await cliente.query('SHOW server_version')).rows[0].server_version;
  } catch {
    return 'no disponible';
  } finally {
    await cliente.end().catch(() => {});
  }
}

function sistemaOperativo() {
  if (process.platform === 'darwin') return `macOS ${execSync('sw_vers -productVersion').toString().trim()}`;
  return os.version();
}

function commitActual() {
  try {
    const hash = execSync('git rev-parse --short HEAD', { cwd: RAIZ }).toString().trim();
    const cambios = execSync('git status --porcelain', { cwd: RAIZ }).toString().trim();
    return cambios ? `${hash} (con cambios sin commit)` : hash;
  } catch {
    return 'no disponible';
  }
}

// ---------------------------------------------------------------- HTML del documento

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const dia = (fecha, opciones) => new Intl.DateTimeFormat('es-MX', { timeZone: 'UTC', ...opciones }).format(new Date(`${fecha}T12:00:00Z`));
const fechaLarga = (fecha) => dia(fecha, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const fechaCorta = (fecha) => dia(fecha, { day: 'numeric', month: 'short', year: 'numeric' });
const ESTADO = { PASA: 'Pasa', FALLA: 'Falla', PENDIENTE: 'Pendiente' };

/** "" → (vacío), "   " → (solo espacios); el resto tal cual, con sus espacios */
function valor(v) {
  if (v === '') return '<span class="tenue">(vacío)</span>';
  if (/^\s+$/.test(v)) return '<span class="tenue">(solo espacios)</span>';
  return `<code>${esc(v)}</code>`;
}

function documento({ resultados, revision, totales, historial, entorno }) {
  const delCu = (cu) => resultados.filter((r) => r.cu === cu.id);
  const conCasos = CASOS_DE_USO.filter((cu) => delCu(cu).length);
  const ejecutados = conCasos.filter((cu) => delCu(cu).some((r) => r.estado !== 'PENDIENTE'));
  const pendientes = conCasos.filter((cu) => !ejecutados.includes(cu));
  const conAtaques = ATAQUES.filter((a) => delCu(a).length);
  const deCasosDeUso = contar(resultados.filter((r) => r.cu.startsWith('CU-')));
  const deSeguridad = contar(resultados.filter((r) => r.cu.startsWith('SEG-')));
  const ejecutada = new Date(historial.find((h) => h.revision === revision).ejecutada)
    .toLocaleString('es-MX', { timeZone: config.zonaHoraria, dateStyle: 'long', timeStyle: 'short' });

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>KitchenLink · Pruebas de caja negra por caso de uso</title>
<style>${ESTILOS}</style>
</head>
<body>

<section class="portada">
  <p class="portada-marca">${LOGO}KitchenLink</p>
  <div>
    <p class="portada-tipo">Documento técnico</p>
    <h1>Pruebas de caja negra y de seguridad</h1>
    <p class="portada-sub">Casos de prueba de los ${CASOS_DE_USO.length} casos de uso y pruebas de seguridad, con sus resultados y su evidencia</p>
  </div>
  <table class="portada-datos">
    <tr><th>Sistema</th><td>KitchenLink · sistema de gestión de restaurante</td></tr>
    <tr><th>Versión</th><td>${esc(entorno.app)}</td></tr>
    <tr><th>Fecha</th><td>${fechaLarga(revision)}</td></tr>
    <tr><th>Elaboraron</th><td>${AUTORES.map(esc).join('<br>')}</td></tr>
  </table>
</section>

<section>
  <h2>Control de versiones</h2>
  <table>
    <tr><th>Versión</th><th>Revisión</th><th>Casos de uso probados</th><th>Casos</th><th>Pasan</th><th>Fallan</th><th>Pendientes</th></tr>
    ${historial.map((h, i) => `<tr${h.revision === revision ? ' class="actual"' : ''}><td>${i + 1}</td><td>${fechaCorta(h.revision)}</td>
      <td class="num">${h.casos_de_uso}</td><td class="num">${h.casos}</td><td class="num">${h.pasan}</td>
      <td class="num">${h.fallan}</td><td class="num">${h.pendientes}</td></tr>`).join('')}
  </table>
  <p class="tenue">Cada revisión (los miércoles) agregó los casos de uso que se revisaron ese día; el documento
  se vuelve a generar completo con una corrida nueva de todos los casos.</p>

  <h2>Contenido</h2>
  <ol class="contenido">
    <li><a href="#objetivo">Objetivo y alcance</a></li>
    <li><a href="#tecnicas">Técnicas de caja negra</a></li>
    <li><a href="#entorno">Entorno, datos y procedimiento</a></li>
    <li><a href="#resumen">Resumen de resultados</a></li>
    <li>Casos de prueba por caso de uso
      <ol>${conCasos.map((cu) => `<li><a href="#${cu.id}">${cu.id} · ${esc(cu.nombre)}</a></li>`).join('')}</ol>
    </li>
    ${conAtaques.length ? `<li><a href="#seguridad">Pruebas de seguridad</a>
      <ol>${conAtaques.map((a) => `<li><a href="#${a.id}">${a.id} · ${esc(a.nombre)}</a></li>`).join('')}</ol>
    </li>` : ''}
    <li><a href="#cobertura">Matriz de cobertura</a></li>
  </ol>
</section>

<section class="salto">
  <h2 id="objetivo">1. Objetivo y alcance</h2>
  <p>Verificar, sin mirar el código, que cada caso de uso de KitchenLink responde como dice su especificación: acepta
  los datos válidos, rechaza los inválidos con un mensaje que explica qué corregir y respeta las reglas del negocio.
  Cada caso de prueba se diseñó a partir de las entradas del caso de uso (clases de equivalencia y valores límite) y de
  sus escenarios (principal, alternos y excepciones), y se ejecuta en la aplicación completa: navegador → aplicación
  compilada → API → PostgreSQL.</p>
  <p>Además, la sección 6 intenta romper el sistema a propósito (<strong>pruebas de seguridad</strong>): inyección SQL,
  código escondido en los textos, sesiones falsas, acciones sin permiso, datos de otra persona, datos enormes y fuerza
  bruta. Ahí se verifica que el sistema se defiende.</p>
  <p>Esta versión incluye los casos de uso revisados hasta el ${fechaLarga(revision)}:</p>
  <table>
    <tr><th>Caso de uso</th><th>Pantallas</th><th>Actores</th><th>Se revisó</th></tr>
    ${ejecutados.map((cu) => `<tr><td>${cu.id} · ${esc(cu.nombre)}</td><td>${esc(cu.pantallas)}</td><td>${esc(cu.actores)}</td>
      <td>${fechaCorta(cu.revision)}</td></tr>`).join('')}
  </table>
  ${pendientes.length ? `<p>Los casos de prueba de estos casos de uso ya están diseñados y se ejecutan en cuanto llega su revisión:</p>
  <table>
    <tr><th>Caso de uso</th><th>Pantallas</th><th>Se revisa</th><th>Casos diseñados</th></tr>
    ${pendientes.map((cu) => `<tr><td>${cu.id} · ${esc(cu.nombre)}</td><td>${esc(cu.pantallas)}</td>
      <td>${fechaCorta(cu.revision)}</td><td class="num">${delCu(cu).length}</td></tr>`).join('')}
  </table>` : ''}

  <h2 id="tecnicas">2. Técnicas de caja negra</h2>
  <table>
    <tr><th>Técnica</th><th>En qué consiste</th></tr>
    ${Object.entries(TECNICAS).map(([t, d]) => `<tr><td class="nowrap">${t}</td><td>${esc(d)}</td></tr>`).join('')}
  </table>
  <p>En la tabla de datos de entrada de cada caso, un dato marcado como <span class="etiqueta invalido">Inválido a propósito</span>
  se ingresó mal de forma intencional, para comprobar que el sistema lo rechaza y explica qué corregir. En las
  pruebas de seguridad, un dato <span class="etiqueta invalido">Malicioso a propósito</span> es un ataque.</p>

  <h2 id="entorno">3. Entorno, datos y procedimiento</h2>
  <table class="dos">
    <tr><th>Ejecución</th><td>${esc(ejecutada)} · automatizada con Playwright (un navegador real, como una persona: escribe, hace clic y espera el texto)</td></tr>
    <tr><th>Fecha de la corrida</th><td>${fechaLarga(revision)}</td></tr>
    <tr><th>Versión de KitchenLink</th><td>${esc(entorno.app)} · commit ${esc(entorno.commit)}</td></tr>
    <tr><th>Sistema operativo</th><td>${esc(entorno.so)}</td></tr>
    <tr><th>Navegador</th><td>${esc(entorno.navegador)} · ventana de 1440 × 900</td></tr>
    <tr><th>Servidor</th><td>Node.js ${esc(entorno.node)} · PostgreSQL ${esc(entorno.postgres)}</td></tr>
    <tr><th>Base de datos</th><td>${esc(BASE_DE_DATOS)}, recién instalada con los datos de demostración (un restaurante de ejemplo con su personal, menú, mesas, reservaciones y comandas)</td></tr>
    <tr><th>Hora de la aplicación</th><td>Martes 22 de septiembre de 2026, 19:09 (reloj detenido), la hora de los datos de demostración y de las pantallas del diseño</td></tr>
  </table>
  <p><strong>Usuarios de prueba.</strong> Todos con la contraseña <code>Kitchen2026</code>, salvo la cuenta pendiente (<code>Temporal2026</code>).</p>
  <table>
    <tr><th>Usuario</th><th>Nombre</th><th>Rol</th><th>Estado</th></tr>
    ${USUARIOS.map((u) => `<tr>${u.map((c, i) => `<td>${i ? esc(c) : `<code>${esc(c)}</code>`}</td>`).join('')}</tr>`).join('')}
  </table>
  <p><strong>Procedimiento.</strong> Los casos se ejecutan en el orden de este documento y cada uno parte del estado
  que dejó el anterior, como un turno del restaurante. Un caso <strong>pasa</strong> si el resultado esperado aparece
  en pantalla, con el texto exacto, en menos de 5 segundos; si no aparece, <strong>falla</strong>. Al terminar cada
  caso se guarda la captura de la pantalla como evidencia. Cuando un formulario muestra un mensaje bajo cada campo, un
  mismo caso prueba varias clases inválidas a la vez: cada una se verifica con su propio mensaje. Muchas pruebas de
  seguridad mandan la petición directo a la API, sin la pantalla, como lo haría un atacante; su evidencia es la petición
  enviada y la respuesta del servidor. Los pasos de cada
  caso se pueden repetir a mano. Los casos están en <code>e2e/caja-negra/</code> y se ejecutan con
  <code>npm run e2e:caja-negra</code>.</p>

  <h2 id="resumen">4. Resumen de resultados</h2>
  <table>
    <tr><th>Caso de uso</th><th>Casos</th><th>Pasan</th><th>Fallan</th><th>Pendientes</th><th>Resultado</th></tr>
    ${conCasos.map((cu) => {
      const t = contar(delCu(cu));
      const estado = t.pendientes === t.casos ? `Pendiente (${fechaCorta(cu.revision)})` : t.fallan ? 'Con fallas' : 'Pasa';
      return `<tr><td>${cu.id} · ${esc(cu.nombre)}</td><td class="num">${t.casos}</td><td class="num">${t.pasan}</td>
        <td class="num">${t.fallan}</td><td class="num">${t.pendientes}</td>
        <td><span class="etiqueta ${t.fallan ? 'falla' : t.pendientes === t.casos ? 'pendiente' : 'pasa'}">${estado}</span></td></tr>`;
    }).join('')}
    <tr class="total"><td>Total de los casos de uso</td><td class="num">${deCasosDeUso.casos}</td><td class="num">${deCasosDeUso.pasan}</td>
      <td class="num">${deCasosDeUso.fallan}</td><td class="num">${deCasosDeUso.pendientes}</td><td></td></tr>
  </table>
  ${conAtaques.length ? `<table>
    <tr><th>Prueba de seguridad</th><th>Casos</th><th>Pasan</th><th>Fallan</th><th>Resultado</th></tr>
    ${conAtaques.map((a) => {
      const t = contar(delCu(a));
      return `<tr><td>${a.id} · ${esc(a.nombre)}</td><td class="num">${t.casos}</td><td class="num">${t.pasan}</td>
        <td class="num">${t.fallan}</td><td><span class="etiqueta ${t.fallan ? 'falla' : 'pasa'}">${t.fallan ? 'Con fallas' : 'Se defiende'}</span></td></tr>`;
    }).join('')}
    <tr class="total"><td>Total de seguridad</td><td class="num">${deSeguridad.casos}</td><td class="num">${deSeguridad.pasan}</td>
      <td class="num">${deSeguridad.fallan}</td><td></td></tr>
  </table>` : ''}
  <p><strong>Total del documento:</strong> ${totales.casos} casos · ${totales.pasan} pasan · ${totales.fallan} fallan · ${totales.pendientes} pendientes.</p>
</section>

<h2 class="salto">5. Casos de prueba por caso de uso</h2>
${conCasos.map((cu) => seccion(cu, delCu(cu))).join('')}

${conAtaques.length ? `<section class="salto">
  <h2 id="seguridad">6. Pruebas de seguridad</h2>
  <p>Estas pruebas no usan el sistema como se espera: intentan romperlo, como lo haría alguien con malas intenciones.
  Un caso <strong>pasa</strong> cuando el sistema se defiende: rechaza el ataque, no guarda nada indebido y sigue
  funcionando.</p>
  <table>
    <tr><th>Ataque</th><th>Qué intenta el atacante</th><th>Defensa esperada</th><th>Casos</th></tr>
    ${conAtaques.map((a) => `<tr><td class="nowrap">${a.id} · ${esc(a.nombre)}</td><td>${esc(a.intento)}</td><td>${esc(a.defensa)}</td>
      <td class="num">${delCu(a).length}</td></tr>`).join('')}
  </table>
</section>
${conAtaques.map((a) => seccionAtaque(a, delCu(a))).join('')}` : ''}

<section class="salto">
  <h2 id="cobertura">${conAtaques.length ? 7 : 6}. Matriz de cobertura</h2>
  <p>Los casos de prueba de cada caso de uso, según la técnica con la que se diseñaron.</p>
  ${cobertura(conCasos, delCu)}
</section>

</body>
</html>`;
}

function seccion(cu, lista) {
  const pendiente = lista.every((r) => r.estado === 'PENDIENTE');
  // Tabla de clases de equivalencia: por campo (en el orden en que aparecen), cada clase con los valores
  // que la representan y los casos que la prueban; primero las válidas
  const clases = new Map();
  for (const r of lista) {
    for (const e of r.entradas) {
      const k = `${e.campo}|${e.clase}|${e.valido}`;
      const c = clases.get(k) ?? { ...e, valores: [], casos: [] };
      if (!c.valores.includes(e.valor)) c.valores.push(e.valor);
      if (!c.casos.includes(r.id)) c.casos.push(r.id);
      clases.set(k, c);
    }
  }
  const campos = [...new Set([...clases.values()].map((c) => c.campo))];
  const filas = [...clases.values()].sort((a, b) => campos.indexOf(a.campo) - campos.indexOf(b.campo) || b.valido - a.valido);
  return `
<section class="cu${cu.id === 'CU-01' ? '' : ' salto'}" id="${cu.id}">
  <h3>${cu.id} · ${esc(cu.nombre)}</h3>
  <table class="dos">
    <tr><th>Descripción</th><td>${esc(cu.descripcion)}</td></tr>
    <tr><th>Actores</th><td>${esc(cu.actores)}</td></tr>
    <tr><th>Pantallas</th><td>${esc(cu.pantallas)}</td></tr>
    <tr><th>Tarea del cronograma</th><td>${esc(cu.prueba)}</td></tr>
    <tr><th>Revisión</th><td>${fechaLarga(cu.revision)}${pendiente ? ' · <strong>todavía no se ejecuta</strong>' : ''}</td></tr>
  </table>
  ${filas.length ? `<h4>Clases de equivalencia y valores límite</h4>
  <table class="clases">
    <tr><th>Campo</th><th>Clase de equivalencia</th><th>Tipo</th><th>Valores probados</th><th>Casos</th></tr>
    ${filas.map((f) => `<tr><td>${esc(f.campo)}</td><td>${esc(f.clase)}</td>
      <td><span class="etiqueta ${f.valido ? 'valido' : 'invalido'}">${f.valido ? 'Válida' : 'Inválida'}</span></td>
      <td>${f.valores.map(valor).join(' ')}</td><td>${f.casos.map((id) => id.slice(3)).join(', ')}</td></tr>`).join('')}
  </table>` : ''}
  ${lista.map(ficha).join('')}
</section>`;
}

function seccionAtaque(a, lista) {
  return `
<section class="cu salto" id="${a.id}">
  <h3>${a.id} · ${esc(a.nombre)}</h3>
  <table class="dos">
    <tr><th>Qué intenta el atacante</th><td>${esc(a.intento)}</td></tr>
    <tr><th>Defensa esperada</th><td>${esc(a.defensa)}</td></tr>
  </table>
  ${lista.map(ficha).join('')}
</section>`;
}

function ficha(r) {
  const clase = r.estado.toLowerCase();
  return `
<div class="ficha">
  <div class="cabeza"><span>${r.id} · ${esc(r.titulo)}</span><span class="etiqueta ${clase}">${ESTADO[r.estado]}</span></div>
  <table class="dos">
    <tr><th>${r.cu.startsWith('SEG-') ? 'Ataque' : 'Técnica'}</th><td>${esc(r.tecnica)}</td></tr>
    <tr><th>Actor</th><td>${esc(r.actor)}</td></tr>
    ${r.precondicion ? `<tr><th>Precondiciones</th><td>${esc(r.precondicion)}</td></tr>` : ''}
    ${r.entradas.length ? `<tr><th>Datos de entrada</th><td class="anidada"><table>
      <tr><th>Campo</th><th>Valor ingresado</th><th>Clase de equivalencia</th><th>Dato</th></tr>
      ${r.entradas.map((e) => `<tr><td>${esc(e.campo)}</td><td>${valor(e.valor)}</td><td>${esc(e.clase)}</td>
        <td>${e.valido ? '<span class="etiqueta valido">Válido</span>'
          : `<span class="etiqueta invalido">${e.malicioso ? 'Malicioso' : 'Inválido'} a propósito</span>`}</td></tr>`).join('')}
    </table></td></tr>` : ''}
    <tr><th>Pasos</th><td><ol>${r.pasos.map((p) => `<li>${esc(p)}</li>`).join('')}</ol></td></tr>
    <tr><th>Resultado esperado</th><td>${esc(r.esperado)}</td></tr>
    <tr><th>Resultado obtenido</th><td>${r.estado === 'PENDIENTE' ? '<span class="tenue">Se ejecuta a partir de la revisión de este caso de uso.</span>' : esc(r.obtenido)}</td></tr>
  </table>
  ${r.estado === 'PENDIENTE' ? '' : `<div class="evidencia"><img src="${r.id}.jpg" alt="Captura de ${r.id}"><p>Evidencia ${r.id}</p></div>`}
</div>`;
}

function cobertura(conCasos, delCu) {
  const tecnicas = Object.keys(TECNICAS);
  return `<table class="cobertura">
    <tr><th>Caso de uso</th>${tecnicas.map((t) => `<th>${t}</th>`).join('')}</tr>
    ${conCasos.map((cu) => `<tr><td>${cu.id}</td>${tecnicas.map((t) => {
      const ids = delCu(cu).filter((r) => r.tecnica === t).map((r) => r.id.slice(3));
      return `<td>${ids.join('<br>') || '<span class="tenue">—</span>'}</td>`;
    }).join('')}</tr>`).join('')}
  </table>
  <p class="tenue">Los números son el ID del caso sin el prefijo CN- (por ejemplo, 05-03 es CN-05-03).</p>`;
}

const FUENTE = (peso) => `@font-face { font-family: Inter; font-weight: ${peso};
  src: url('../../node_modules/@fontsource/inter/files/inter-latin-${peso}-normal.woff2') format('woff2'); }`;

const ESTILOS = `
${[400, 500, 600, 700].map(FUENTE).join('\n')}
* { box-sizing: border-box; }
body { font-family: Inter, system-ui, sans-serif; font-size: 8.6pt; line-height: 1.45; color: #1d1d27; margin: 0; }
h1 { font-size: 22pt; margin: 4pt 0; letter-spacing: -0.01em; }
h2 { font-size: 13pt; margin: 16pt 0 6pt; padding-bottom: 3pt; border-bottom: 1.5pt solid #7c5cfc; }
h3 { font-size: 12pt; margin: 0 0 6pt; color: #4b33c9; }
h4 { font-size: 9.5pt; margin: 10pt 0 4pt; }
p { margin: 4pt 0 6pt; }
a { color: #4b33c9; text-decoration: none; }
code { font-family: 'SF Mono', Menlo, Consolas, monospace; font-size: 8pt; background: #f2f2f6; padding: 0 2pt; border-radius: 2pt; white-space: pre-wrap; }
table { width: 100%; border-collapse: collapse; margin: 4pt 0 8pt; }
th, td { border: 0.6pt solid #cfcfdb; padding: 3pt 5pt; text-align: left; vertical-align: top; }
th { background: #f1effe; font-weight: 600; }
table.dos > tbody > tr > th { width: 24%; }
td.num { text-align: right; font-variant-numeric: tabular-nums; }
td.anidada { padding: 0; } td.anidada table { margin: 0; } td.anidada table th, td.anidada table td { border-width: 0 0.6pt 0.6pt 0; }
tr.total td { font-weight: 700; background: #f7f7fa; }
tr.actual td { background: #f7f5ff; font-weight: 600; }
ol { margin: 0; padding-left: 14pt; }
.nowrap { white-space: nowrap; }
.tenue { color: #77778a; }
.salto { break-before: page; }
.etiqueta { display: inline-block; padding: 0.5pt 5pt; border-radius: 8pt; font-size: 7.5pt; font-weight: 600; white-space: nowrap; }
.pasa, .valido { background: #e2f5e9; color: #146c35; }
.falla, .invalido { background: #fde6e6; color: #a3191c; }
.pendiente { background: #fff2d6; color: #875900; }
@page { size: Letter; margin: 16mm 18mm;
  @bottom-right { content: "Página " counter(page) " de " counter(pages); font: 7pt Inter, Helvetica, sans-serif; color: #77778a; } }
@page :first { @bottom-right { content: none; } }
.portada { height: 240mm; display: flex; flex-direction: column; justify-content: space-between; break-after: page; padding: 8mm 0 4mm; }
.portada-marca { display: flex; align-items: center; gap: 8pt; font-size: 15pt; font-weight: 700; color: #7c5cfc; letter-spacing: -0.01em; margin: 0; }
.portada-marca svg { width: 30pt; height: 30pt; }
.portada-tipo { font-size: 10pt; font-weight: 600; text-transform: uppercase; letter-spacing: 0.08em; color: #6b6b7e; margin: 0 0 8pt; }
.portada h1 { font-size: 30pt; line-height: 1.15; margin: 0 0 12pt; padding-left: 14pt; border-left: 4pt solid #7c5cfc; }
.portada-sub { font-size: 12pt; color: #4b4b5c; max-width: 130mm; margin: 0; }
.portada-datos { width: auto; margin: 0; }
.portada-datos th, .portada-datos td { border: 0; border-top: 0.6pt solid #e2e0ec; padding: 6pt 18pt 6pt 0; font-size: 10.5pt; background: none; vertical-align: top; }
.portada-datos th { color: #6b6b7e; font-weight: 600; }
.contenido li { margin: 2pt 0; }
.ficha { margin: 12pt 0 16pt; break-inside: avoid; }
.ficha .cabeza { display: flex; justify-content: space-between; align-items: center; gap: 8pt; background: #26263a; color: #fff;
  padding: 4pt 6pt; font-weight: 600; font-size: 9pt; }
.ficha > table { margin: 0; }
.evidencia { margin-top: 4pt; text-align: center; }
.evidencia img { width: 68%; border: 0.6pt solid #cfcfdb; }
.evidencia p { margin: 1pt 0 0; font-size: 7pt; color: #77778a; }
table.clases td:nth-child(2) { width: 38%; }
table.cobertura { font-size: 7pt; } table.cobertura th { font-size: 6.8pt; }
`;

if (import.meta.main) await generarDocumento();

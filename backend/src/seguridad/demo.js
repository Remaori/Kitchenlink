// Cuentas que siguen con una contraseña de demostración (database/04_contrasenas_demo.sql).
// Están publicadas en el repositorio: sirven para presentar, no para un restaurante real.
import { consulta } from '../db.js';

// Los mismos hashes de 04_contrasenas_demo.sql; instalador.test.js revisa que no se separen
const HASHES = [
  '$2b$12$FXy8y2jQGGbCVu26G1YPw.grUlO2pwdODPRlKy8ww7qvPT7X/l096', // Kitchen2026
  '$2b$12$B/O2aUq1vrldZo8R/5CjUeAZSHGL6n62TAPf9Umrulh6kedGU0FKq', // Temporal2026
];

/** Usuarios que pueden entrar con una contraseña de demostración (los dados de baja, no) */
export async function cuentasDemo() {
  const { rows } = await consulta(
    `SELECT nombre_usuario FROM usuario
     WHERE contrasena_hash = ANY($1::text[]) AND estado <> 'dado_de_baja' ORDER BY nombre_usuario`, [HASHES]);
  return rows.map((u) => u.nombre_usuario);
}

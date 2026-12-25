// Nadie da lo que no tiene
//
// Restablecerle la contraseña a alguien es poder entrar como esa persona, y dar de alta una cuenta o marcar una
// casilla es repartir permisos. Por eso, con «Administrar usuarios» o «Administrar roles y permisos» no se llega
// a un permiso que el propio rol no tenga: si no, cualquiera de los dos equivaldría a ser Gerente.
import { ErrorHttp } from '../errores.js';

// De las casillas de un rol, o de una lista de claves, las que no tiene el rol de quien opera
// (sus nombres, en el orden de 02c)
async function lasQueNoTiene(c, actorId, { rolId = null, claves = [] }) {
  const { rows } = await c.query(
    `SELECT p.nombre FROM permiso p
     WHERE (p.clave = ANY($2::text[]) OR p.id IN (SELECT permiso_id FROM rol_permiso WHERE rol_id = $3::bigint))
       AND NOT EXISTS (SELECT 1 FROM usuario yo JOIN rol_permiso mio ON mio.rol_id = yo.rol_id
                       WHERE yo.id = $1 AND mio.permiso_id = p.id)
     ORDER BY p.orden`, [actorId, claves, rolId]);
  return rows.map((p) => `«${p.nombre}»`);
}

// «A» · «A» y «B» · «A», «B», «C» y 13 más
function enLista(nombres) {
  const partes = nombres.length > 4 ? [...nombres.slice(0, 3), `${nombres.length - 3} más`] : nombres;
  return partes.length === 1 ? partes[0] : `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}`;
}

/** 02a · Editar, restablecer, dar de baja o reactivar a alguien (`u` = su cuenta, con rol y rol_id) */
export async function exigirPoderAdministrar(c, actorId, u) {
  const faltan = await lasQueNoTiene(c, actorId, { rolId: u.rol_id });
  if (faltan.length) {
    throw new ErrorHttp(403, 'SIN_PERMISO',
      `No puedes administrar la cuenta de ${u.nombre_completo}: el rol ${u.rol} tiene permisos que el tuyo no tiene (${enLista(faltan)}).`);
  }
}

/** 02b · Elegir un rol para una cuenta */
export async function exigirPoderAsignar(c, actorId, rolId, rol) {
  const faltan = await lasQueNoTiene(c, actorId, { rolId });
  if (faltan.length) {
    throw new ErrorHttp(403, 'SIN_PERMISO', `No puedes asignar el rol ${rol}: tiene permisos que el tuyo no tiene.`,
      { campos: { rol_id: `El rol ${rol} tiene permisos que el tuyo no tiene (${enLista(faltan)}): elige otro o pídeselo a un gerente.` } });
  }
}

/** 02c · Marcar casillas en un rol */
export async function exigirPoderDar(c, actorId, claves) {
  const faltan = await lasQueNoTiene(c, actorId, { claves });
  if (faltan.length) {
    throw new ErrorHttp(403, 'SIN_PERMISO', 'No puedes dar permisos que tu rol no tiene.',
      { campos: { permisos: `Tu rol no tiene ${enLista(faltan)}: pídeselo a un gerente.` } });
  }
}

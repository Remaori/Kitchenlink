// Marco de la aplicación: menú lateral + la pantalla de la ruta.
// El menú se arma con los PERMISOS del rol (no con el nombre del rol),
// porque en 02c el gerente puede crear roles y cambiar sus casillas.
import { useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useSesion } from '../sesion/ContextoSesion.jsx';
import { Logo } from './Campos.jsx';
import * as Ic from './Iconos.jsx';

const alguno = (...claves) => (t) => claves.some(t);
const caja = alguno('pago.registrar', 'ticket.pre_ticket');

// Orden pensado para que cada rol vea sus módulos en el orden del diseño.
// `ver(t)` decide con los permisos (t = tienePermiso).
export const MODULOS = [
  { nombre: 'Reservaciones', icono: Ic.IconoCalendario, ver: alguno('reservacion.gestionar'), ruta: '/reservaciones' },
  { nombre: 'Lista de espera', icono: Ic.IconoArena, ver: alguno('reservacion.gestionar'), ruta: '/lista-espera' },
  { nombre: 'Cobro', icono: Ic.IconoRecibo, ver: caja, ruta: '/cobro' },
  // La cajera ve las cuentas abiertas de todas las mesas; el mesero las suyas en Comandas
  { nombre: 'Cuentas abiertas', icono: Ic.IconoLista, ver: (t) => caja(t) && !t('comanda.abrir'), ruta: '/cuentas' },
  { nombre: 'Cortes de caja', icono: Ic.IconoGrafica, ver: alguno('caja.corte', 'ticket.emitir'), ruta: '/ventas' },
  // Quien administra o solo consulta el salón ve el mapa completo (04); quien atiende mesas, "Mis mesas" (05a)
  { nombre: 'Mesas', icono: Ic.IconoMesa, ver: (t) => t('mesa.administrar') || (t('mesa.ver') && !t('comanda.abrir')), ruta: '/mesas' },
  { nombre: 'Mis mesas', icono: Ic.IconoMesa, ver: (t) => t('comanda.abrir') && !t('mesa.administrar'), ruta: '/mis-mesas' },
  { nombre: 'Comandas', icono: Ic.IconoLista, ver: alguno('comanda.abrir'), ruta: '/comandas' },
  { nombre: 'Panel de cocina', icono: Ic.IconoCocina, ver: alguno('produccion.ver'), ruta: '/cocina' },
  { nombre: 'Barra', icono: Ic.IconoVaso, ver: alguno('produccion.ver'), ruta: '/barra' },
  {
    nombre: (t) => (t('menu.administrar') ? 'Menú y productos' : t('menu.asignar_86') ? 'Productos 86' : 'Menú'),
    icono: Ic.IconoMenu, ver: alguno('menu.administrar', 'menu.asignar_86', 'comanda.abrir'), ruta: '/menu',
  },
  {
    nombre: 'Usuarios y roles', icono: Ic.IconoPersonas, ver: alguno('usuario.administrar', 'rol.administrar'),
    ruta: (t) => (t('usuario.administrar') ? '/usuarios' : '/roles'),
    activo: (ruta) => /^\/(usuarios|roles)(\/|$)/.test(ruta),
  },
  { nombre: 'Reportes', icono: Ic.IconoGrafica, ver: alguno('reporte.ver'), ruta: '/reportes' },
];

export default function Marco() {
  const { datos, cerrarSesion, tienePermiso, refrescar } = useSesion();
  const navegar = useNavigate();
  const { pathname } = useLocation();
  const { usuario } = datos;
  const modulos = MODULOS.filter((m) => m.ver(tienePermiso));

  // Al cambiar de pantalla se releen los permisos: así el menú refleja los
  // cambios que el gerente haga en 02c sin tener que volver a entrar.
  useEffect(() => { refrescar(); }, [pathname, refrescar]);

  async function salir() {
    await cerrarSesion();
    navegar('/iniciar-sesion', { replace: true });
  }

  return (
    <div className="marco">
      <aside className="lateral">
        <div className="lateral-marca"><Logo tam={32} /><span>KitchenLink</span></div>
        <nav className="lateral-menu" aria-label="Módulos">
          <NavLink to="/" end className={({ isActive }) => (isActive ? 'activo' : '')}><Ic.IconoInicio />Inicio</NavLink>
          {modulos.map(({ nombre, icono: Icono, ruta, activo }) => {
            const texto = typeof nombre === 'function' ? nombre(tienePermiso) : nombre;
            const a = typeof ruta === 'function' ? ruta(tienePermiso) : ruta;
            const marcado = activo ? activo(pathname) : pathname === a || pathname.startsWith(`${a}/`);
            return <NavLink key={texto} to={a} className={marcado ? 'activo' : ''}><Icono />{texto}</NavLink>;
          })}
        </nav>
        <div className="lateral-perfil">
          <span className="avatar">{usuario.iniciales}</span>
          <div className="lateral-perfil-texto">
            <strong title={usuario.nombre_completo}>{usuario.rol}</strong>
            <small>Sesión activa</small>
          </div>
          <button className="boton-icono" onClick={salir} title="Cerrar sesión" aria-label="Cerrar sesión"><Ic.IconoSalir /></button>
        </div>
      </aside>
      <div className="principal">
        <Outlet />
      </div>
    </div>
  );
}

/** Muestra la pantalla solo si el rol tiene alguno de los permisos. */
export function ConPermiso({ alguno: claves, children }) {
  const { tienePermiso } = useSesion();
  if (claves.some(tienePermiso)) return children;
  return (
    <div className="pantalla-centrada">
      <div className="tarjeta sin-permiso">
        <h2 className="tarjeta-titulo"><Ic.IconoCandado /> Sin acceso</h2>
        <p className="texto-tenue">Tu rol no tiene permiso para esta pantalla. Si lo necesitas, pídeselo al gerente.</p>
        <NavLink className="boton boton-secundario" to="/">Ir al inicio</NavLink>
      </div>
    </div>
  );
}

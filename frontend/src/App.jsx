import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useSesion } from './sesion/ContextoSesion.jsx';
import IniciarSesion from './paginas/IniciarSesion.jsx';
import CambiarContrasena from './paginas/CambiarContrasena.jsx';
import Inicio from './paginas/Inicio.jsx';
import Usuarios from './paginas/usuarios/Usuarios.jsx';
import FormularioUsuario from './paginas/usuarios/FormularioUsuario.jsx';
import Roles from './paginas/roles/Roles.jsx';
import Menu from './paginas/menu/Menu.jsx';
import Mesas from './paginas/mesas/Mesas.jsx';
import MisMesas from './paginas/mesas/MisMesas.jsx';
import Reservaciones from './paginas/recepcion/Reservaciones.jsx';
import ListaEspera from './paginas/recepcion/ListaEspera.jsx';
import Comandas from './paginas/comandas/Comandas.jsx';
import Comanda from './paginas/comandas/Comanda.jsx';
import Panel from './paginas/produccion/Panel.jsx';
import Cobro from './paginas/caja/Cobro.jsx';
import Ventas from './paginas/caja/Ventas.jsx';
import Reportes from './paginas/reportes/Reportes.jsx';
import Marco, { ConPermiso } from './componentes/Marco.jsx';
import { Logo } from './componentes/Campos.jsx';

// Reglas de navegación:
//   sin sesión                 -> 01 Iniciar sesión
//   con contraseña temporal    -> 01b (no puede ir a ningún otro lado)
//   con sesión normal          -> la aplicación
function Guardia({ children, requiere }) {
  const { cargando, datos } = useSesion();
  const ubicacion = useLocation();
  if (cargando) return <div className="pantalla-centrada"><Logo /></div>;
  const temporal = datos?.usuario.requiere_cambio_pw;
  const destino =
    !datos ? (requiere === 'sin-sesion' ? null : '/iniciar-sesion')
      : temporal ? (requiere === 'temporal' ? null : '/cambiar-contrasena')
        : (requiere === 'sesion' ? null : '/');
  if (destino && destino !== ubicacion.pathname) return <Navigate to={destino} replace />;
  return children;
}

const usuarios = (pantalla) => <ConPermiso alguno={['usuario.administrar']}>{pantalla}</ConPermiso>;
const roles = (pantalla) => <ConPermiso alguno={['rol.administrar']}>{pantalla}</ConPermiso>;

export default function App() {
  return (
    <Routes>
      <Route path="/iniciar-sesion" element={<Guardia requiere="sin-sesion"><IniciarSesion /></Guardia>} />
      <Route path="/cambiar-contrasena" element={<Guardia requiere="temporal"><CambiarContrasena /></Guardia>} />
      <Route element={<Guardia requiere="sesion"><Marco /></Guardia>}>
        <Route index element={<Inicio />} />
        {/* 02a, 02b · Usuarios */}
        <Route path="usuarios" element={usuarios(<Usuarios />)} />
        <Route path="usuarios/nuevo" element={usuarios(<FormularioUsuario key="nuevo" />)} />
        <Route path="usuarios/:id" element={usuarios(<FormularioUsuario />)} />
        {/* 02c · Roles y permisos */}
        <Route path="roles" element={roles(<Roles />)} />
        <Route path="roles/:id" element={roles(<Roles />)} />
        {/* 09 · Menú y productos (también "Menú" del mesero y "Productos 86" de cocina) */}
        <Route path="menu" element={<ConPermiso alguno={['menu.administrar', 'menu.asignar_86', 'comanda.abrir', 'produccion.ver']}><Menu /></ConPermiso>} />
        {/* 04 · Mesas (crear, bloquear y monitoreo) */}
        <Route path="mesas" element={<ConPermiso alguno={['mesa.ver', 'mesa.administrar', 'reservacion.gestionar']}><Mesas /></ConPermiso>} />
        {/* 03a · Reservaciones y 03b · Lista de espera */}
        <Route path="reservaciones" element={<ConPermiso alguno={['reservacion.gestionar']}><Reservaciones /></ConPermiso>} />
        <Route path="lista-espera" element={<ConPermiso alguno={['reservacion.gestionar']}><ListaEspera /></ConPermiso>} />
        {/* 05a · Mis mesas (operaciones de mesas; abrir comanda desde Gestionar comanda) */}
        <Route path="mis-mesas" element={<ConPermiso alguno={['comanda.abrir']}><MisMesas /></ConPermiso>} />
        {/* 05b · Comanda y la lista de comandas (con su historial) */}
        <Route path="comandas" element={<ConPermiso alguno={['comanda.abrir']}><Comandas /></ConPermiso>} />
        <Route path="comandas/:id" element={<ConPermiso alguno={['comanda.abrir', 'reporte.ver']}><Comanda /></ConPermiso>} />
        {/* 06 · Panel de cocina y barra */}
        <Route path="cocina" element={<ConPermiso alguno={['produccion.ver']}><Panel key="cocina" destino="cocina" /></ConPermiso>} />
        <Route path="barra" element={<ConPermiso alguno={['produccion.ver']}><Panel key="barra" destino="barra" /></ConPermiso>} />
        {/* 07 · Cobro y cuentas abiertas */}
        <Route path="cobro" element={<ConPermiso alguno={['pago.registrar', 'ticket.pre_ticket']}><Cobro /></ConPermiso>} />
        <Route path="cuentas" element={<ConPermiso alguno={['pago.registrar', 'ticket.pre_ticket']}><Comandas caja /></ConPermiso>} />
        {/* 08 · Historial de ventas y cortes Z */}
        <Route path="ventas" element={<ConPermiso alguno={['caja.corte', 'ticket.emitir', 'reporte.ver']}><Ventas /></ConPermiso>} />
        {/* 10 · Supervisión y reportes */}
        <Route path="reportes" element={<ConPermiso alguno={['reporte.ver']}><Reportes /></ConPermiso>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

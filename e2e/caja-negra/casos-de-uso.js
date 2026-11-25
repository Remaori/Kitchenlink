// Los casos de uso que se prueban, en el orden del cronograma (ProjectLibre). `modulo` es la clave
// de backend/src/cronograma.js: un caso de uso se prueba desde el miércoles en que se revisa.
// `prueba` es la tarea de la fase de Transición que cubren sus casos.
export const CASOS_DE_USO = [
  {
    id: 'CU-01', nombre: 'Iniciar sesión', modulo: 'seguridad', pantallas: '01 · 01b', actores: 'Todos los usuarios',
    prueba: 'Prueba de: Iniciar sesión y Administrar roles',
    descripcion: 'El usuario entra con su nombre de usuario y su contraseña. Si es su primer inicio o el gerente '
      + 'la restableció, crea una contraseña nueva (al menos 8 caracteres y un número). Un usuario inexistente y una '
      + 'contraseña incorrecta reciben el mismo mensaje; tras 5 intentos fallidos el usuario espera 15 minutos.',
  },
  {
    id: 'CU-02', nombre: 'Administrar roles', modulo: 'seguridad', pantallas: '02c', actores: 'Gerente',
    prueba: 'Prueba de: Iniciar sesión y Administrar roles',
    descripcion: 'El gerente crea roles, marca sus permisos (17, agrupados por área), los modifica, los da de baja '
      + 'y los reactiva. El rol Gerente es del sistema y no se modifica; un rol con usuarios no se da de baja.',
  },
  {
    id: 'CU-03', nombre: 'Administrar usuarios', modulo: 'seguridad', pantallas: '02a · 02b', actores: 'Gerente',
    prueba: 'Prueba de: Administrar usuarios',
    descripcion: 'El gerente da de alta usuarios con una contraseña temporal, los edita, restablece su contraseña, '
      + 'los da de baja (conservando su historial) y los reactiva.',
  },
  {
    id: 'CU-04', nombre: 'Gestionar menú, categorías y productos', modulo: 'menu', pantallas: '09',
    actores: 'Gerente · Jefe de cocina (86) · Mesero (consulta)', prueba: 'Prueba de: Gestionar menú, categorías y productos',
    descripcion: 'El gerente administra categorías (dónde se preparan) y productos con precio exacto; cocina marca '
      + 'con 86 lo que se agotó, con motivo; el mesero solo consulta el menú.',
  },
  {
    id: 'CU-05', nombre: 'Crear mesa', modulo: 'mesas', pantallas: '04', actores: 'Gerente · Hostess',
    prueba: 'Prueba de: Crear mesa y Monitoreo de mesas',
    descripcion: 'Se da de alta una mesa con número (entero del 1 al 999), capacidad (1 a 30) y zona; se edita, '
      + 'se da de baja y se reactiva sin perder su historial.',
  },
  {
    id: 'CU-06', nombre: 'Gestión de reservaciones y tiempos de espera', modulo: 'recepcion', pantallas: '03a · 03b',
    actores: 'Hostess · Gerente', prueba: 'Prueba de: Gestión de reservaciones y tiempos de espera',
    descripcion: 'La hostess registra reservaciones con la mesa que sugiere el sistema, las confirma, marca la '
      + 'llegada o las cancela, y lleva la lista de espera con el tiempo de cada grupo.',
  },
  {
    id: 'CU-07', nombre: 'Operaciones de mesas', modulo: 'operaciones_mesas', pantallas: '04 · 05a',
    actores: 'Gerente · Hostess (bloqueo) · Mesero (cambio de mesa o de personas)',
    prueba: 'Prueba de: Operaciones de mesas (cambio de mesa/personas, bloqueo/desbloqueo)',
    descripcion: 'Una mesa libre se bloquea con motivo y se desbloquea; el mesero cambia su comanda a otra mesa '
      + 'libre donde quepan o ajusta el número de personas.',
  },
  {
    id: 'CU-08', nombre: 'Gestionar comanda', modulo: 'comandas', pantallas: '05a · 05b', actores: 'Mesero · Gerente',
    prueba: 'Prueba de: Gestionar comanda (incluye historial de comandas)',
    descripcion: 'El mesero abre la comanda de una mesa, captura productos por tiempos y con nota, los envía a '
      + 'cocina y barra, entrega lo que está listo y pide la cuenta. Cancelar requiere motivo y autorización del gerente.',
  },
  {
    id: 'CU-09', nombre: 'Consultar comandas pendientes y cambiar estado', modulo: 'produccion', pantallas: '06',
    actores: 'Jefe de cocina · Encargado de barra',
    prueba: 'Prueba de: Panel de cocina y barra (comandas pendientes y cambio de estado)',
    descripcion: 'Cocina y barra ven cada envío como una tarjeta que avanza de Por preparar a En preparación y a '
      + 'Listo; al marcarlo listo se avisa al mesero.',
  },
  {
    id: 'CU-10', nombre: 'Consultar historial de comandas', modulo: 'historial_comandas', pantallas: 'Comandas › Historial del día',
    actores: 'Mesero · Gerente', prueba: 'Prueba de: Gestionar comanda (incluye historial de comandas)',
    descripcion: 'Las comandas de cualquier día, abiertas, cerradas y canceladas, con sus envíos, pagos, '
      + 'cancelaciones y movimientos. Nada se borra.',
  },
  {
    id: 'CU-11', nombre: 'Monitoreo de mesas', modulo: 'monitoreo', pantallas: '04', actores: 'Gerente · Hostess · Cajera',
    prueba: 'Prueba de: Crear mesa y Monitoreo de mesas',
    descripcion: 'El salón con los contadores por estado, filtros, el estado de cada mesa en tiempo real y el '
      + 'detalle de cada tarjeta con las comandas de hoy en esa mesa.',
  },
  {
    id: 'CU-12', nombre: 'Gestión de pagos y cobro', modulo: 'cobro', pantallas: '07', actores: 'Cajera',
    prueba: 'Prueba de: Gestión de pagos, cobro e historial de ventas',
    descripcion: 'La cajera abre la caja con su fondo, cobra las cuentas por cobrar en efectivo, tarjeta o '
      + 'transferencia y genera el ticket; la mesa queda libre.',
  },
  {
    id: 'CU-13', nombre: 'Historial de ventas (cortes de mesero y cortes Z)', modulo: 'ventas', pantallas: '08',
    actores: 'Cajera · Gerente', prueba: 'Prueba de: Gestión de pagos, cobro e historial de ventas',
    descripcion: 'Las ventas del día, los cortes por mesero y el corte Z, que compara el efectivo contado contra '
      + 'el esperado.',
  },
  {
    id: 'CU-14', nombre: 'Supervisión y reportes', modulo: 'reportes', pantallas: '10', actores: 'Gerente',
    prueba: 'Prueba de: Supervisión y reportes',
    descripcion: 'Reportes de ventas por producto, comensales, cancelaciones y rotación de mesas.',
  },
];

// Las técnicas de caja negra con las que se diseñó cada caso (el documento las explica)
export const TECNICAS = {
  'Escenario principal': 'El flujo básico del caso de uso, con datos válidos, de principio a fin.',
  'Escenario alterno': 'Un camino distinto que el caso de uso permite (por ejemplo, el primer inicio de sesión).',
  Excepción: 'Una condición del negocio que impide la operación aunque los datos estén bien escritos.',
  'Clase válida': 'Partición de equivalencia: un valor representativo de los que el sistema debe aceptar.',
  'Clase inválida': 'Partición de equivalencia: un valor representativo de los que el sistema debe rechazar, ingresado a propósito.',
  'Valor límite': 'El valor justo en el borde de un rango y el que queda inmediatamente fuera.',
  'Transición de estado': 'El cambio de estado de un registro (por ejemplo, de activo a dado de baja y de regreso).',
  'Permisos por rol': 'Lo que un rol puede y no puede hacer, según los permisos que tiene.',
};

// Pruebas de seguridad ("con malicia"): en lugar de usar el sistema como se espera, se intenta romperlo.
// Cada tipo de ataque agrupa sus casos (CS-xx-yy) igual que un caso de uso agrupa los suyos.
export const ATAQUES = [
  {
    id: 'SEG-01', nombre: 'Inyección SQL', modulo: 'seguridad',
    intento: 'Escribir pedazos de SQL en los campos o en la dirección para cambiar la consulta: entrar sin contraseña, leer o borrar tablas.',
    defensa: 'Las consultas mandan los datos como parámetros: el texto se trata como dato y nunca como SQL. No se entra, no se borra nada y el texto se guarda tal cual.',
  },
  {
    id: 'SEG-02', nombre: 'Código en los textos (XSS)', modulo: 'seguridad',
    intento: 'Guardar código HTML o JavaScript en un nombre o una nota para que se ejecute en la pantalla de otra persona.',
    defensa: 'La pantalla muestra el texto tal cual, como letras: el código no se ejecuta.',
  },
  {
    id: 'SEG-03', nombre: 'Sesión falsa, alterada o cerrada', modulo: 'seguridad',
    intento: 'Usar la API sin iniciar sesión, con la cookie modificada, con un token fabricado o con la cookie de una sesión que ya se cerró.',
    defensa: 'La API responde 401 y pide iniciar sesión: el token va firmado por el servidor y cada sesión se revisa en la base.',
  },
  {
    id: 'SEG-04', nombre: 'Escalada de permisos', modulo: 'seguridad',
    intento: 'Un usuario con pocos permisos llama directo a la API de lo que solo pueden hacer el gerente o la cajera.',
    defensa: 'La API responde 403 y dice qué permiso falta: los permisos se revisan en el servidor, no solo en el menú.',
  },
  {
    id: 'SEG-05', nombre: 'Datos ajenos', modulo: 'seguridad',
    intento: 'Un mesero cambia el número de la comanda en la petición para modificar la de otro mesero.',
    defensa: 'La base revisa que la comanda sea de quien la modifica y lo rechaza con un mensaje.',
  },
  {
    id: 'SEG-06', nombre: 'Datos enormes o fuera de rango', modulo: 'seguridad',
    intento: 'Mandar textos de miles de caracteres, peticiones gigantes, montos negativos o números que no caben.',
    defensa: 'La API responde 400 o 413 con un mensaje claro; no guarda nada y el servidor sigue funcionando.',
  },
  {
    id: 'SEG-07', nombre: 'Fuerza bruta', modulo: 'seguridad',
    intento: 'Probar contraseñas una tras otra, muy rápido, hasta adivinar la de un usuario.',
    defensa: 'Tras 5 intentos fallidos el usuario debe esperar 15 minutos, aunque después escriba la contraseña correcta.',
  },
];

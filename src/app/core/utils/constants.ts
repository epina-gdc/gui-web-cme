export const DEPENDIENTES = [
  { name: 'Padres', key: 'A' },
  { name: 'Hijos', key: 'M' },
  { name: 'Cónyuge', key: 'P' },
  { name: 'Otros', key: 'R' },
  { name: 'Ninguno', key: 'N' }
]

export const BOOLEAN_OPCIONES = [
  { name: 'Sí', key: '1' },
  { name: 'No', key: '0' }
]

export const INSTITUCIONES = [
  { name: 'Pública', key: '1' },
  { name: 'Privada', key: '2' }
]

export const CME_TOKEN: string = "access_token";

export const PERFILES_MODULO_1 = [1, 2, 3, 4, 5, 6, 13];
export const PERFILES_COMPLETOS = [...PERFILES_MODULO_1, 7, 8, 9, 10, 11, 12, 13];

export const PERFIL_ADMINISTRADOR: number = 1;

// Posiciones internas históricas de captura/caché, no IDs del catálogo Oracle.
// La presentación coloca primero Tarjetón (posición 2), después INE (1) y BT09 (3).
export const DOCUMENTOS_PERSONALES_ENFERMERIA = [
  'Identificación oficial (INE o Pasaporte)',
  'Comprobante de pago (Tarjetón)',
  'Propuesta para la ocupación de plaza vacante (BT09), Nombramiento Definitivo para la ocupación a plaza vacante o último Dictamen escalafonario'
] as const;

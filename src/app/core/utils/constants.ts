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

// E04.03: orden de captura local; las posiciones no son IDs del catálogo Oracle.
export const DOCUMENTOS_PERSONALES_ENFERMERIA = [
  'Identificación oficial (INE o Pasaporte)',
  'Tarjetón de pago',
  'BT09, nombramiento definitivo o último dictamen escalafonario'
] as const;

export interface ErrorCargaCita {
  hoja: string | null;
  fila: number | null;
  columna: string;
  codigo: string;
  mensaje: string;
}

export interface ControlCargaCita {
  idControlCargaCita: number;
  nomArchivo: string;
  idEstatusCarga: number;
  numFilas: number;
  numFilasError: number;
  numErrores: number;
  stpInicioProceso: string;
  stpFinProceso: string;
  refResultado: string;
  indActivo: number;
}

export interface CitaLayout {
  idCitaLayout: number;
  cveMatricula: string;
  nomAspirante: string;
  refEspecialidad: string;
  refMesa: string;
  refLugarDraft: string;
  stpInicioCita: string;
  stpFinCita: string;
}

export interface ResumenCargaCita {
  totalAspirantes: number;
  totalProgramados: number;
  aspirantesSinCita: { idParticipacion: number; matricula: string; nombre: string }[];
  ultimoEnvio?: { stpFechaInicio: string | null; stpFechaFin: string | null } | null;
  intentos?: IntentoCita[];
  ultimaCarga: ControlCargaCita | null;
  cargaVigente: ControlCargaCita | null;
  historial: ControlCargaCita[];
  citas: CitaLayout[];
  errores: ErrorCargaCita[];
  puedeCargar: boolean;
  motivoBloqueo: string | null;
  enviadas: number;
  pendientes: number;
  fallidas: number;
  inciertas: number;
  enProceso: number;
}

export interface IntentoCita {
  idIntento: number;
  idCita: number;
  numero: number;
  destinatario: string;
  estado: string;
  inicio: string | null;
  fin: string | null;
  resultado: string | null;
}

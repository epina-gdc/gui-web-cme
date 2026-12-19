export interface SolicitudGuardarDocumentacion {
  idGrupoAcademico: number,
  datosPersonales: {
    idUsuario: number
  },
  documentosObligatorios: SolicitudDocumentoObligatorio[],
  especialidadesDocumentos: DocumentoEspecialidad[],
  documentosConstancias?: DocumentoConstancia [],
  datosEmpleo?: DatosEmpleo,
  documentosEspecialidadesEliminar?: number[],
  documentosConstanciasEliminar?: number[],
}

export interface SolicitudDocumentoObligatorio {
  idDocumentoObligatorio?: number,
  tipoDocumentoObligatorio: {
    idDocumentoObligatorio: number
    // E04.03: antes "TITULO" | "CEDULA PROFESIONAL"; descripción del catálogo personal.
    desDocumentoObligatorio?: string
  },
  documento: {
    refGuid: string
  }
}

export interface DocumentoEspecialidad {
  cveEspecialidad: string,
  desEspecialidad: string,
  documentosEspecialidad: RefDocumentoEspecialidad[]
}

export interface RefDocumentoEspecialidad {
  idDocumentoEspecialidad?: number,
  tipoDocumentoEspecialidad: {
    idTipoDocumentoEspecialidad: number
  },
  documento: {
    refGuid: string
  },
  desInstitucionEgreso?: string
}


export interface DocumentoConstancia {
  idDocumentoConstancia?: number,
  refConstancia: string,
  documento: {
    refGuid: string
  }
}

export interface DatosEmpleo {
  indOtroEmpleo: 1 | 0,
  indMedicoSustituto?: 1 | 0, // E04.07: compatibilidad; captura omitida.
  tipoInstitucion: TipoInstitucion | null,
  nomEspecificacionInstitucion: string | null,
  cveOoad?: string | null,
  desOoad?: string | null,
  refJornadaInicio: string | null,
  refJornadaFin: string | null,
  diaSemanaInicio: {
    idDiaSemana: string | null
  },
  diaSemanaFin: {
    idDiaSemana: string | null
  }
}

export interface TipoInstitucion {
  idTipoInstitucion: 1 | 2
}

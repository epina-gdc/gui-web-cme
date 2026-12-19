export interface GrupoAcademico {
  idGrupoAcademico: number;
  descripcion: string;
}

export interface DocumentoPersonal {
  idDocumentoObligatorio: number;
  desDocumentoObligatorio: string;
}

export interface DocumentoAcademico {
  idTipoDocumentoEspecialidad: number;
  descripcion: string;
  orden: number;
  obligatorio: number;
}

export interface FiltroEspecialidadEnfermeria {
  idPerfil: number;
  contratacion: string;
  estatus: string;
  categoria: string;
  marca: string;
}

export interface EspecialidadEnfermeria {
  cveEspecialidad: string;
  desEspecialidad: string;
}

export interface EspecialidadPermitida {
  claveAr: string;
}

import {DatosGeneralesResponse} from './datosGenerales';
import {DatosEmpleo, SolicitudDocumentoObligatorio} from './solicitud-guardar-documentacion.interface';
import {EspecialidadEnfermeria, GrupoAcademico} from './catalogos-enfermeria.interface';

export interface DocumentoAcademicoVistaPrevia {
  idTipoDocumentoEspecialidad: number;
  descripcion: string;
  obligatorio: number;
  refGuid: string | null;
  desInstitucionEgreso?: string;
}

export interface DocumentacionAcademicaVistaPrevia {
  grupoAcademico: GrupoAcademico | null;
  especialidad: EspecialidadEnfermeria | null;
  documentos: DocumentoAcademicoVistaPrevia[];
}

export interface VistaPreviaRegistro {
  datosGenerales: DatosGeneralesResponse;
  datosEmpleo: DatosEmpleo;
  documentosObligatorios: SolicitudDocumentoObligatorio[];
  documentacionAcademica: DocumentacionAcademicaVistaPrevia;
}

import {FormBuilder} from '@angular/forms';
import {QueryList, signal} from '@angular/core';
import {of, Subject, throwError} from 'rxjs';
import {InicioComponent} from './inicio.component';
import {AlertService} from '@services/alert.service';
import {CatalogosGeneralesService} from '@services/catalogos-generales.service';
import {RegistroMedicoService} from '@services/registro-medico.service';
import {DocumentoAcademico, FiltroEspecialidadEnfermeria} from '@models/catalogos-enfermeria.interface';
import {RespuestaConsultaDocumentos} from '@models/respuesta-consulta-documentos.interface';
import {HttpRespuesta} from '@models/http-respuesta.interface';
import {SesionUser} from '@models/sesion-user.interface';
import {UploadDocumentComponent} from '@components/upload-document/upload-document.component';

describe('Documentación académica de enfermería', () => {
  let component: InicioComponent;
  let catalogos: jasmine.SpyObj<CatalogosGeneralesService>;
  let registro: jasmine.SpyObj<RegistroMedicoService>;
  let alertas: jasmine.SpyObj<AlertService>;
  const filtro: FiltroEspecialidadEnfermeria = {idPerfil: 91, contratacion: '02', estatus: '1', categoria: '21210080', marca: '00'};

  beforeEach(() => {
    component = Object.create(InicioComponent.prototype) as InicioComponent;
    component.fb = new FormBuilder();
    component.formDocumentosEspecialidad = component.asignarFormularioDocumentosEspecialidad();
    component.registrosDocumentosEspecialidad = signal([]);
    component.gruposAcademicos = [{label: 'Postécnico', value: 71}, {label: 'Posgrado', value: 72}];
    component.userData = {idUsuario: 91, indPerfilInterno: 1} as SesionUser;
    component['grupoAcademicoActual'] = null; component['solicitudDocumentosGrupo'] = 0;
    component['lstTiposDocumentosBase'] = [];
    component.requisitosAcademicos = [];
    component.lstTiposDocumentosCopy = []; component.lstTiposDocumentos = [];
    component.uploaders = new QueryList<UploadDocumentComponent>();
    catalogos = jasmine.createSpyObj('CatalogosGeneralesService', ['getDocumentosAcademicos', 'getEspecialidadesFiltradas']);
    registro = jasmine.createSpyObj('RegistroMedicoService', ['getDatosLaboralesEnfermeria']);
    alertas = jasmine.createSpyObj('AlertService', ['error', 'alerta']);
    component['_CatalogoGenService'] = catalogos; component['_RegistroMedicoService'] = registro;
    component['_alertServices'] = alertas;
  });
  const documentos = (id: number, cantidad: number = 4): HttpRespuesta<DocumentoAcademico[]> => ({exito: true, mensaje: '',
    respuesta: Array.from({length: cantidad}, (_, indice) => ({idTipoDocumentoEspecialidad: id + indice,
      descripcion: 'Requisito ' + (indice + 1), orden: indice + 1, obligatorio: 1}))});

  it('exige seleccionar grupo académico', () => {
    expect(component.formDocumentosEspecialidad.get('grupoAcademico')?.hasError('required')).toBeTrue();
  });
  it('carga tipos únicamente del grupo seleccionado sin IDs fijos', () => {
    catalogos.getDocumentosAcademicos.and.returnValue(of(documentos(93)));
    component.cambiarGrupoAcademico(71);
    expect(catalogos.getDocumentosAcademicos).toHaveBeenCalledWith(71);
    expect(component.lstTiposDocumentos.length).toBe(4);
    expect(component.lstTiposDocumentos[0].value).toBe(93);
  });
  it('descarta una respuesta anterior al cambiar de grupo rápidamente', () => {
    const primero = new Subject<HttpRespuesta<DocumentoAcademico[]>>();
    const segundo = new Subject<HttpRespuesta<DocumentoAcademico[]>>();
    catalogos.getDocumentosAcademicos.and.returnValues(primero, segundo);
    component.cambiarGrupoAcademico(71); component.cambiarGrupoAcademico(72);
    segundo.next(documentos(94, 6)); primero.next(documentos(93));
    expect(component.lstTiposDocumentos.length).toBe(6);
    expect(component.lstTiposDocumentos[0].value).toBe(94);
  });
  it('no pierde archivos al intentar cambiar de grupo con documentos cargados', () => {
    component['grupoAcademicoActual'] = 71;
    component.registrosDocumentosEspecialidad.set([{especialidad: 'Especialidad', documentos: []}]);
    component.cambiarGrupoAcademico(72);
    expect(component.formDocumentosEspecialidad.get('grupoAcademico')?.value).toBe(71);
    expect(component.registrosDocumentosEspecialidad().length).toBe(1);
    expect(catalogos.getDocumentosAcademicos).not.toHaveBeenCalled();
  });
  it('no consulta tipos para un grupo ajeno al catálogo', () => {
    component.cambiarGrupoAcademico(999);
    expect(component.lstTiposDocumentos).toEqual([]);
    expect(catalogos.getDocumentosAcademicos).not.toHaveBeenCalled();
  });
  it('filtra con datos laborales obtenidos del micro de registro', () => {
    registro.getDatosLaboralesEnfermeria.and.returnValue(of({exito: true, mensaje: '', respuesta: filtro}));
    catalogos.getEspecialidadesFiltradas.and.returnValue(of({exito: true, mensaje: '',
      respuesta: [{cveEspecialidad: '04', desEspecialidad: 'MEDICINA FAMILIAR'}]}));
    component.cargarEspecialidadesEnfermeria();
    expect(registro.getDatosLaboralesEnfermeria).toHaveBeenCalledWith(91);
    expect(catalogos.getEspecialidadesFiltradas).toHaveBeenCalledWith(filtro);
    expect(component.especialidades).toEqual([{label: 'MEDICINA FAMILIAR', value: '04'}]);
    expect(component.especialidadesDisponibles).toBeTrue();
  });
  it('falla cerrado ante un error SIAP y no carga el catálogo completo', () => {
    registro.getDatosLaboralesEnfermeria.and.returnValue(throwError(() => new Error('SIAP no disponible')));
    component.cargarEspecialidadesEnfermeria();
    expect(component.especialidades).toEqual([]); expect(component.especialidadesDisponibles).toBeFalse();
    expect(catalogos.getEspecialidadesFiltradas).not.toHaveBeenCalled();
  });
  it('conserva una sola especialidad por expediente', () => {
    component.registrosDocumentosEspecialidad.set([{especialidad: 'A', documentos: []}]);
    expect(component.yaExistenEspecilidadesPermitidas('B')).toBeTrue();
    expect(component.yaExistenEspecilidadesPermitidas('A')).toBeFalse();
  });
  it('limpia la captura del PDF conservando grupo y especialidad elegidos', () => {
    component.formDocumentosEspecialidad.patchValue({grupoAcademico: 71, especialidad: '04', documento: 93});
    component.limpiarDocumentoEspecialidad();
    expect(component.formDocumentosEspecialidad.get('grupoAcademico')?.value).toBe(71);
    expect(component.formDocumentosEspecialidad.get('especialidad')?.value).toBe('04');
    expect(component.formDocumentosEspecialidad.get('documento')?.value).toBeNull();
  });
  function cargarRequisitos(grupo: number, cantidad: number, cargados: number = cantidad) {
    component.formDocumentosEspecialidad.get('grupoAcademico')?.setValue(grupo);
    component.requisitosAcademicos = documentos(101, cantidad).respuesta;
    component.registrosDocumentosEspecialidad.set([{especialidad: 'MEDICINA FAMILIAR',
      documentos: component.requisitosAcademicos.slice(0, cargados).map(tipo => ({idDocumento: tipo.idTipoDocumentoEspecialidad,
        tipoDocumento: tipo.descripcion, especialidadMedica: 'MEDICINA FAMILIAR', cveEspecialidad: '04', guid: 'pdf-' + tipo.orden}))}]);
  }
  it('finaliza Postécnico con cuatro tipos y un PDF por requisito', () => {
    cargarRequisitos(71, 4);
    expect(component.validarRequisitosAcademicos(true)).toBeNull();
    expect(component.documentacionAcademicaCompleta).toBeTrue();
  });
  it('finaliza Posgrado con seis tipos sin depender de IDs de DS', () => {
    cargarRequisitos(72, 6);
    expect(component.validarRequisitosAcademicos(true)).toBeNull();
  });
  it('permite avance incompleto pero exige todos los documentos para finalizar', () => {
    cargarRequisitos(71, 4, 1);
    expect(component.validarRequisitosAcademicos(false)).toBeNull();
    expect(component.validarRequisitosAcademicos(true)).toContain('Requisito 2');
    expect(component.documentacionAcademicaCompleta).toBeFalse();
  });
  it('rechaza dos PDF del mismo tipo aunque el conteo parezca suficiente', () => {
    cargarRequisitos(71, 4);
    const docs = component.registrosDocumentosEspecialidad()[0].documentos;
    docs[1] = {...docs[0], guid: 'otro-pdf'};
    expect(component.validarRequisitosAcademicos(true)).toContain('un PDF');
  });
  it('no permite tipos de otro grupo ni archivos sin GUID', () => {
    cargarRequisitos(71, 4);
    component.registrosDocumentosEspecialidad()[0].documentos[0].idDocumento = 999;
    expect(component.validarRequisitosAcademicos(true)).not.toBeNull();
    cargarRequisitos(71, 4);
    component.registrosDocumentosEspecialidad()[0].documentos[0].guid = '';
    expect(component.validarRequisitosAcademicos(true)).not.toBeNull();
  });
  it('rechaza configuración que declare opcional un requisito', () => {
    cargarRequisitos(71, 4);
    component.requisitosAcademicos[0].obligatorio = 0;
    expect(component.validarRequisitosAcademicos(true)).not.toBeNull();
  });
  it('muestra el estado de cada requisito desde los PDF cargados', () => {
    cargarRequisitos(71, 4, 1);
    expect(component.tieneDocumentoAcademico(101)).toBeTrue();
    expect(component.tieneDocumentoAcademico(102)).toBeFalse();
  });

  it('recupera grupo y especialidad persistidos sin inferirlos por los tipos', () => {
    const cambiar = spyOn(component, 'cambiarGrupoAcademico');
    component.restaurarSeleccionAcademica({idGrupoAcademico: 71,
      especialidadesDocumentos: [{cveEspecialidad: '04'}]} as unknown as RespuestaConsultaDocumentos);
    expect(component.formDocumentosEspecialidad.get('grupoAcademico')?.value).toBe(71);
    expect(component.formDocumentosEspecialidad.get('especialidad')?.value).toBe('04');
    expect(cambiar).toHaveBeenCalledWith(71);
  });
  it('no adivina un grupo inexistente al recuperar documentos', () => {
    const cambiar = spyOn(component, 'cambiarGrupoAcademico');
    component.restaurarSeleccionAcademica({especialidadesDocumentos: [{cveEspecialidad: '04'}]} as unknown as RespuestaConsultaDocumentos);
    expect(component.formDocumentosEspecialidad.get('grupoAcademico')?.value).toBeNull();
    expect(cambiar).not.toHaveBeenCalled();
  });
  it('incluye el grupo elegido en la solicitud de guardado', () => {
    component.formDatosEmpleo = component.asignarFormularioDatosEmpleo();
    component.formDocumentosEspecialidad.get('grupoAcademico')?.setValue(71);
    component.documentosLocalStorageService = jasmine.createSpyObj('DocumentosLocalstorageService', ['obtenerRefConstanciaCompleta']);
    spyOn(component, 'generarDocumentosObligatorios').and.returnValue([]);
    spyOn(component, 'generarDocumentosEspecialidad').and.returnValue([]);
    expect(component.generarSolicitudGuardarDocumentacion().idGrupoAcademico).toBe(71);
  });

  it('conserva las bajas de documentos persistidos al limpiar toda la sección', () => {
    cargarRequisitos(71, 4, 1);
    component.registrosDocumentosEspecialidad()[0].documentos[0].idDocumentoEspecialidad = 501;
    component.especialidadesPorEliminar = [501];
    component.estatusPendienteDocumentacion = false;
    component.formDatosEmpleo = component.fb.group({otroEmpleo: ['0'], sustituto: ['0']});
    component.documentosLocalStorageService = jasmine.createSpyObj('DocumentosLocalstorageService', ['limpiar']);
    spyOn(component, 'eliminarConstancia');
    spyOn(component, 'eliminarDocumentosObligatorios');
    component.limpiarSegundaSeccion();
    expect(component.especialidadesPorEliminar).toEqual([501]);
    expect(component.registrosDocumentosEspecialidad()).toEqual([]);
  });

});

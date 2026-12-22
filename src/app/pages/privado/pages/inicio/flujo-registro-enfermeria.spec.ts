import {FormBuilder} from '@angular/forms';
import {signal} from '@angular/core';
import {of, Subject, throwError} from 'rxjs';
import {InicioComponent} from './inicio.component';
import {SesionUser} from '@models/sesion-user.interface';
import {SolicitudGuardarDocumentacion} from '@models/solicitud-guardar-documentacion.interface';
import {RespuestaConsultaDocumentos} from '@models/respuesta-consulta-documentos.interface';
import {DOCUMENTOS_PERSONALES_ENFERMERIA} from '@utils/constants';

describe('Limpiar Guardar Finalizar y cierre del registro de enfermería', () => {
  let componente: InicioComponent;
  let convocatoria: jasmine.SpyObj<any>;
  let almacenamiento: jasmine.SpyObj<any>;
  let alertas: jasmine.SpyObj<any>;
  beforeEach(() => {
    componente = Object.create(InicioComponent.prototype) as InicioComponent;
    componente.fb = new FormBuilder();
    componente.formRegistro = componente.fb.group({nombre: ['Prueba']});
    componente.formZonaInteres = componente.fb.group({});
    componente.formDocumentosEspecialidad = componente.asignarFormularioDocumentosEspecialidad();
    componente.formDocumentosEspecialidad.get('grupoAcademico')?.setValue(71);
    componente.formDatosEmpleo = componente.asignarFormularioDatosEmpleo();
    componente.gruposAcademicos = [{label: 'Postécnico', value: 71}];
    componente.requisitosAcademicos = Array.from({length: 4}, (_, i) => ({idTipoDocumentoEspecialidad: 101+i,
      descripcion: 'Requisito ' + i, orden: i, obligatorio: 1}));
    componente.registrosDocumentosEspecialidad = signal([{especialidad: 'MEDICINA FAMILIAR', documentos: [{
      idDocumento: 101, idDocumentoEspecialidad: 501, tipoDocumento: 'Requisito 0', cveEspecialidad: '04',
      especialidadMedica: 'MEDICINA FAMILIAR', guid: 'pdf-academico', indInstitucionEgreso: 0}]}]);
    componente.documentosPersonales = DOCUMENTOS_PERSONALES_ENFERMERIA.map((descripcion, i) => ({
      idDocumentoObligatorio: 201+i, desDocumentoObligatorio: descripcion}));
    componente.userData = {idUsuario: 91} as SesionUser;
    componente.especialidadesPorEliminar = []; componente.constanciasPorEliminar = [];
    componente.indice = signal(1); componente.steps = [{label: 'Datos'}, {label: 'Documentos'}, {label: 'Preguntas frecuentes'}] as typeof componente.steps;
    componente.estadoOfertaService = jasmine.createSpyObj('EstadoOfertaService', ['actualizarTab']);
    spyOn<any>(componente, 'esPerfilExterno').and.returnValue(false);
    convocatoria = jasmine.createSpyObj('ConvocatoriaService', ['guardarDatosDocumentosEscolares', 'terminarRegistro', 'getDatosDocumentosEscolares']);
    almacenamiento = jasmine.createSpyObj('DocumentosLocalstorageService', ['obtenerRefGuid', 'obtenerRefGuidEspecialidad', 'obtenerRefConstancia', 'limpiar']);
    almacenamiento.obtenerRefGuid.and.callFake((id: number) => 'personal-' + id);
    almacenamiento.obtenerRefGuidEspecialidad.and.callFake(() => componente.registrosDocumentosEspecialidad());
    alertas = jasmine.createSpyObj('AlertService', ['error', 'exito', 'alerta']);
    componente['_ConvocatoriaService'] = convocatoria; componente['_alertServices'] = alertas;
    componente['_Mensajes'] = {MSG037: 'Faltan documentos', MSG026: 'Guardado', MSG039: 'Finalizado'} as typeof componente['_Mensajes'];
    componente.documentosLocalStorageService = almacenamiento;
  });
  it('ambos perfiles internos bloquean Guardar y Finalizar si Otros datos esta incompleto', () => {
    componente.suscribirObservablesDatosEmpleo();
    const guardar = spyOn(componente, 'guardarSegundaSeccion');
    const modal = spyOn(componente, 'mostrarModalValidacion');
    for (const idPerfil of [14, 15]) {
      componente.userData = {idUsuario: 91, idPerfil, indPerfilInterno: 1} as SesionUser;
      componente.formDatosEmpleo.get('otroEmpleo')?.setValue('1');
      expect(componente.banderaCargarDocumentacion).toBeTrue();
      componente.guardarDocumentacion();
      componente.guardarDocumentacion(true);
    }
    expect(guardar).not.toHaveBeenCalled(); expect(modal).not.toHaveBeenCalled();
  });

  it('guardar admite avance académico y finalización incompleta no abre modal', () => {
    spyOn(componente, 'limpiarDocumentoEspecialidad');
    const guardar = spyOn(componente, 'guardarSegundaSeccion'); const modal = spyOn(componente, 'mostrarModalValidacion');
    componente.guardarDocumentacion(); expect(guardar).toHaveBeenCalledTimes(1);
    componente.guardarDocumentacion(true); expect(modal).not.toHaveBeenCalled(); expect(alertas.error).toHaveBeenCalled();
  });
  it('una caché antigua de cursos no bloquea Guardar', () => {
    almacenamiento.obtenerRefConstancia.and.returnValue({refGuid: 'curso-viejo', nombre: ''});
    expect(componente.banderaCargarDocumentacion).toBeFalse();
    expect(almacenamiento.obtenerRefConstancia).not.toHaveBeenCalled();
  });
  it('tipos duplicados no pueden contarse como avance válido', () => {
    const guardar = spyOn(componente, 'guardarSegundaSeccion');
    componente.registrosDocumentosEspecialidad()[0].documentos.push({...componente.registrosDocumentosEspecialidad()[0].documentos[0]});
    componente.guardarDocumentacion(); expect(guardar).not.toHaveBeenCalled(); expect(alertas.error).toHaveBeenCalled();
  });
  it('Limpiar conserva bajas persistidas y recalcula tipos con la lista ya vacía', () => {
    spyOn(componente, 'eliminarDocumentosObligatorios');
    spyOn(componente, 'limpiarDocumentoEspecialidad').and.callFake(() => expect(componente.registrosDocumentosEspecialidad()).toEqual([]));
    componente.limpiarSegundaSeccion();
    expect(componente.especialidadesPorEliminar).toEqual([501]); expect(almacenamiento.limpiar).toHaveBeenCalledTimes(1);
  });
  it('un registro cerrado rechaza acciones directas antes de leer o limpiar caché', () => {
    componente.estatusPendienteDocumentacion = true;
    const reset = spyOn(componente.formRegistro, 'reset');
    componente.guardarDocumentacion(); componente.limpiarSegundaSeccion(); componente.limpiarPrimeraSeccion();
    componente.eliminarDocumentosObligatorios(1);
    expect(reset).not.toHaveBeenCalled(); expect(almacenamiento.obtenerRefGuid).not.toHaveBeenCalled();
    expect(almacenamiento.limpiar).not.toHaveBeenCalled();
  });
  it('revisión permite documentos y bloquea Limpiar información personal', () => {
    componente.estatusRevisionDocumentacion = true;
    const reset = spyOn(componente.formRegistro, 'reset'); componente.limpiarPrimeraSeccion();
    expect(reset).not.toHaveBeenCalled(); expect(componente.bloqueoEdicionDocumentos).toBeFalse();
  });
  it('Guardar no duplica peticiones mientras está en curso y conserva borrador al rechazar', () => {
    const respuesta = new Subject<any>(); convocatoria.guardarDatosDocumentosEscolares.and.returnValue(respuesta);
    const solicitud = {} as SolicitudGuardarDocumentacion;
    componente.guardarSegundaSeccion(solicitud); componente.guardarSegundaSeccion(solicitud);
    expect(convocatoria.guardarDatosDocumentosEscolares).toHaveBeenCalledTimes(1);
    expect(componente.procesandoRegistro).toBeTrue();
    respuesta.next({exito: false, mensaje: 'No se guardó'}); respuesta.complete();
    expect(componente.procesandoRegistro).toBeFalse(); expect(almacenamiento.limpiar).not.toHaveBeenCalled();
    expect(componente.registrosDocumentosEspecialidad()[0].documentos[0].guid).toBe('pdf-academico');
  });
  it('error HTTP libera el bloqueo y conserva bajas pendientes', () => {
    componente.especialidadesPorEliminar = [501];
    convocatoria.guardarDatosDocumentosEscolares.and.returnValue(throwError(() => ({mensaje: 'Error'})));
    componente.guardarSegundaSeccion({} as SolicitudGuardarDocumentacion);
    expect(componente.procesandoRegistro).toBeFalse(); expect(componente.especialidadesPorEliminar).toEqual([501]);
  });
  it('Finalizar se envía una vez y al tener éxito conserva el cierre', () => {
    const respuesta = new Subject<any>(); convocatoria.terminarRegistro.and.returnValue(respuesta);
    spyOn(componente, 'desactivarForms'); spyOn(componente, 'recargarInfo');
    const solicitud = {} as SolicitudGuardarDocumentacion;
    componente.finalizarRegistro(solicitud); componente.finalizarRegistro(solicitud);
    expect(convocatoria.terminarRegistro).toHaveBeenCalledTimes(1);
    respuesta.next({exito: true}); respuesta.complete(); componente.finalizarRegistro(solicitud);
    expect(convocatoria.terminarRegistro).toHaveBeenCalledTimes(1); expect(componente.bloqueoEdicionDocumentos).toBeTrue();
  });
  function estado(id: number): RespuestaConsultaDocumentos {
    return {participacion: {resultadoVerificacion: {estatusVerificacion: {idEstatusVerificacion: id}}}} as RespuestaConsultaDocumentos;
  }
  it('Pendiente Cumple NoCumple y desconocidos cierran; Revisión reabre sólo documentación', () => {
    for (const id of [1, 3, 4, 999]) {
      componente.actualizarEstadoRegistro(estado(id)); expect(componente.bloqueoEdicionDocumentos).toBeTrue();
    }
    componente.actualizarEstadoRegistro(estado(2));
    expect(componente.bloqueoEdicionDocumentos).toBeFalse(); expect(componente.formDocumentosEspecialidad.enabled).toBeTrue();
    expect(componente.formRegistro.disabled).toBeTrue();
  });
  for (const id of [1, 3, 4]) {
    it('abre automáticamente preguntas al recuperar el expediente finalizado con estado ' + id, () => {
      componente.indice.set(0);
      convocatoria.getDatosDocumentosEscolares.and.returnValue(of({exito: true, respuesta: estado(id)}));
      componente.obtenerDatosDocumentosEscolaridad();
      expect(componente.indice()).toBe(2);
      expect(componente.estadoOfertaService.actualizarTab).toHaveBeenCalledWith(2);
      expect(componente.bloqueoEdicionDocumentos).toBeTrue();
      expect(componente.formRegistro.disabled).toBeTrue();
      expect(componente.formDocumentosEspecialidad.disabled).toBeTrue();
      expect(convocatoria.terminarRegistro).not.toHaveBeenCalled();
    });
  }
  it('regresa de preguntas a documentación cuando se solicitan correcciones', () => {
    componente.actualizarEstadoRegistro(estado(3));
    expect(componente.indice()).toBe(2);
    componente.actualizarEstadoRegistro(estado(2));
    expect(componente.indice()).toBe(1);
    expect(componente.estadoOfertaService.actualizarTab).toHaveBeenCalledWith(1);
    expect(componente.formDocumentosEspecialidad.enabled).toBeTrue();
    expect(componente.formDatosEmpleo.enabled).toBeTrue();
    expect(componente.formRegistro.disabled).toBeTrue();
  });
  it('no redirige automáticamente un registro que todavía no ha finalizado', () => {
    componente.indice.set(0);
    componente.actualizarEstadoRegistro({} as RespuestaConsultaDocumentos);
    expect(componente.indice()).toBe(0);
    expect(componente.bloqueoEdicionDocumentos).toBeFalse();
    expect(componente.estadoOfertaService.actualizarTab).not.toHaveBeenCalled();
  });
  it('guardar un borrador conserva documentación y no abre preguntas', () => {
    spyOn(componente, 'recargarInfo');
    convocatoria.guardarDatosDocumentosEscolares.and.returnValue(of({exito: true}));
    componente.guardarSegundaSeccion({} as SolicitudGuardarDocumentacion);
    expect(componente.indice()).toBe(1);
    expect(componente.estadoOfertaService.actualizarTab).not.toHaveBeenCalled();
    expect(convocatoria.terminarRegistro).not.toHaveBeenCalled();
  });
  it('si la finalización falla no abre preguntas ni cierra la edición', () => {
    convocatoria.terminarRegistro.and.returnValue(of({exito: false, mensaje: 'No finalizado'}));
    componente.finalizarRegistro({} as SolicitudGuardarDocumentacion);
    expect(componente.indice()).toBe(1);
    expect(componente.bloqueoEdicionDocumentos).toBeFalse();
    expect(componente.estadoOfertaService.actualizarTab).not.toHaveBeenCalled();
  });
  it('una consulta anterior no vuelve editable un registro que la respuesta nueva cerró', () => {
    const vieja = new Subject<any>(), nueva = new Subject<any>();
    convocatoria.getDatosDocumentosEscolares.and.returnValues(vieja, nueva);
    componente.obtenerDatosDocumentosEscolaridad(); componente.obtenerDatosDocumentosEscolaridad();
    nueva.next({exito: true, respuesta: estado(1)}); vieja.next({exito: true, respuesta: {}});
    expect(componente.bloqueoEdicionDocumentos).toBeTrue();
  });
  for (const soloPersonal of [false, true]) {
    it('conserva las selecciones guardadas al bloquear ' + (soloPersonal ? 'datos personales' : 'todo el registro'), () => {
      componente.formRegistro = componente.fb.group({paisNacimiento: [{value: 103}], estadoNacimiento: [1]});
      componente.formRegistro.get('paisNacimiento')!.valueChanges.subscribe(() => {
        componente.formRegistro.get('estadoNacimiento')!.reset();
      });
      if (soloPersonal) componente.desactivarFormsPrimeraSeccion();
      else componente.desactivarForms();
      expect(componente.formRegistro.getRawValue().estadoNacimiento).toBe(1);
      expect(componente.formRegistro.disabled).toBeTrue();
    });
  }
  it('una respuesta personal tardía conserva el bloqueo que ya recibió del expediente', () => {
    const respuesta = new Subject<any>();
    convocatoria.getDatosGenerales = jasmine.createSpy().and.returnValue(respuesta);
    spyOn<any>(componente, 'actualizarCatalogoTiposDocumentosPorPerfil');
    spyOn<any>(componente, 'setDatosGenerales').and.callFake(() => componente.formRegistro.enable());
    componente.obtenerDatosGenerales(91);
    componente.estatusPendienteDocumentacion = true;
    respuesta.next({exito: true, respuesta: {}});
    expect(componente.formRegistro.disabled).toBeTrue();
  });
  it('aplica el cierre después de restaurar los controles dependientes de empleo', () => {
    convocatoria.getDatosDocumentosEscolares.and.returnValue(of({exito: true, respuesta: {
      datosEmpleo: {}, participacion: {resultadoVerificacion: {estatusVerificacion: {idEstatusVerificacion: 1}}}
    }}));
    spyOn(componente, 'cargarDatosEmpleoAlFormulario').and.callFake(() => componente.formDatosEmpleo.enable());
    componente.obtenerDatosDocumentosEscolaridad();
    expect(componente.formDatosEmpleo.disabled).toBeTrue();
    expect(componente.formDocumentosEspecialidad.disabled).toBeTrue();
  });
});

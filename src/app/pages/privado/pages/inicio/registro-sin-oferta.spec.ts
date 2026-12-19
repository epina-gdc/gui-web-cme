import {fakeAsync, tick} from '@angular/core/testing';
import {FormBuilder} from '@angular/forms';
import {signal} from '@angular/core';
import {of} from 'rxjs';
import {InicioComponent} from './inicio.component';
import {DatosGeneralesResponse} from '@models/datosGenerales';
import {ConvocatoriaService} from '@services/convocatoria.service';
import {AlertService} from '@services/alert.service';

describe('Registro de enfermería sin oferta ni zona de interés', () => {
  let component: InicioComponent;
  let convocatoria: jasmine.SpyObj<ConvocatoriaService>;
  let alertas: jasmine.SpyObj<AlertService>;

  beforeEach(() => {
    component = Object.create(InicioComponent.prototype) as InicioComponent;
    component.fb = new FormBuilder();
    component.formRegistro = component.fb.group({dato: ['capturado']});
    component.steps = [{label: 'Información personal', active: false},
      {label: 'Documentos de escolaridad', active: false}];
    component.indice = signal(0);
    component.zonasInteres = signal([]);
    component.blnFotoGuardada = true;
    component.datosGenerales = {datosContacto: {idDatoContacto: 71},
      datosResidenciaActual: {}} as DatosGeneralesResponse;
    component.estadoOfertaService = jasmine.createSpyObj('EstadoOfertaService', ['actualizarTab']);
    convocatoria = jasmine.createSpyObj('ConvocatoriaService', ['guardarDatosGenerales', 'terminarRegistro']);
    alertas = jasmine.createSpyObj('AlertService', ['alerta', 'error', 'exito']);
    component['_ConvocatoriaService'] = convocatoria;
    component['_alertServices'] = alertas;
    component['_Mensajes'] = {MSG039: 'Registro finalizado'} as typeof component['_Mensajes'];
  });

  it('permite pasar a documentos con datos y fotografía guardados sin zonas', () => {
    component.cambioDeSeccion(1);
    expect(component.indice()).toBe(1);
    expect(alertas.alerta).not.toHaveBeenCalled();
  });

  it('mantiene bloqueada la navegación sin fotografía o sin contacto guardado', () => {
    component.blnFotoGuardada = false;
    component.cambioDeSeccion(1);
    expect(component.indice()).toBe(0);
    component.blnFotoGuardada = true;
    component.datosGenerales.datosContacto = undefined!;
    component.cambioDeSeccion(1);
    expect(component.indice()).toBe(0);
    expect(alertas.alerta).toHaveBeenCalledTimes(2);
  });

  it('rechaza el paso anterior de oferta incluso con verificación favorable', () => {
    component.estatusValidacionCompletada = true;
    for (const indice of [2, 3, -1, '1', 0.5]) component.cambioDeSeccion(indice);
    expect(component.indice()).toBe(0);
    expect(component.estadoOfertaService.actualizarTab).not.toHaveBeenCalled();
  });

  it('envía datos generales sin preferencias heredadas y avanza sólo a documentos', fakeAsync(() => {
    for (const metodo of ['saveContacto', 'saveDomicilio', 'saveFoto', 'saveDependientes']) {
      spyOn<any>(component, metodo).and.returnValue({});
    }
    spyOn(component, 'obtenerDatosGenerales');
    spyOn(component, 'obtenerDatosFoto');
    convocatoria.guardarDatosGenerales.and.returnValue(of({exito: true}));
    component['saveDatosGenerales']();
    expect(convocatoria.guardarDatosGenerales.calls.mostRecent().args[0].zonasInteresLaboral).toEqual([]);
    tick(500);
    expect(component.indice()).toBe(1);
    expect(alertas.alerta).not.toHaveBeenCalled();
  }));

  it('no avanza a oferta desde documentación bloqueada', () => {
    component.indice.set(1);
    component.estatusPendienteDocumentacion = true;
    component.documentosLocalStorageService = jasmine.createSpyObj('DocumentosLocalstorageService',
      ['obtenerRefGuid', 'obtenerRefGuidEspecialidad']);
    component.guardarDocumentacion();
    expect(component.indice()).toBe(1);
  });

  it('permanece en documentación al finalizar correctamente', () => {
    component.indice.set(1);
    component.especialidadesPorEliminar = [];
    component.constanciasPorEliminar = [];
    component.documentosLocalStorageService = jasmine.createSpyObj('DocumentosLocalstorageService', ['limpiar']);
    spyOn(component, 'desactivarForms');
    spyOn(component, 'recargarInfo');
    convocatoria.terminarRegistro.and.returnValue(of({exito: true}));
    component.finalizarRegistro({} as Parameters<InicioComponent['finalizarRegistro']>[0]);
    expect(component.indice()).toBe(1);
    expect(component.estatusPendienteDocumentacion).toBeTrue();
    expect(component.desactivarForms).toHaveBeenCalled();
  });
});

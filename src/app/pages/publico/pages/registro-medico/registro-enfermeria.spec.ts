import {TestBed} from '@angular/core/testing';
import {FormBuilder} from '@angular/forms';
import {Router} from '@angular/router';
import {ConfirmationService} from 'primeng/api';
import {Subject} from 'rxjs';
import {RegistroMedicoComponent} from './registro-medico.component';
import {RegistroMedico, ValidacionMatriculaResponse} from '@models/datosMedico';
import {HttpRespuesta} from '@models/http-respuesta.interface';
import {RegistroMedicoService} from '@services/registro-medico.service';
import {CatalogosGeneralesService} from '@services/catalogos-generales.service';
import {AlertService} from '@services/alert.service';
import {AuthService} from '@services/auth.service';
import {DocumentoService} from '@services/documentos.service';
import {ConvocatoriaService} from '@services/convocatoria.service';
import {AsistenciaExtraordinariaService} from '@services/asistencia-extraordinaria.service';
import {Mensajes} from '@utils/mensajes';

describe('Registro de enfermería con SIAP', () => {
  let component: RegistroMedicoComponent;
  let respuesta: Subject<HttpRespuesta<ValidacionMatriculaResponse>>;
  let registro: jasmine.SpyObj<RegistroMedicoService>;
  let alertas: jasmine.SpyObj<AlertService>;

  beforeEach(() => {
    respuesta = new Subject<HttpRespuesta<ValidacionMatriculaResponse>>();
    registro = jasmine.createSpyObj('RegistroMedicoService', ['getDatosByMatricula']);
    registro.getDatosByMatricula.and.returnValue(respuesta);
    alertas = jasmine.createSpyObj('AlertService', ['error', 'alerta']);
    TestBed.configureTestingModule({providers: [FormBuilder, ConfirmationService,
      {provide: RegistroMedicoService, useValue: registro},
      {provide: AlertService, useValue: alertas},
      {provide: Router, useValue: {}}, {provide: Mensajes, useValue: {}},
      ...[CatalogosGeneralesService, AuthService, DocumentoService, ConvocatoriaService,
        AsistenciaExtraordinariaService].map(provide => ({provide, useValue: {}}))
    ]});
    component = TestBed.runInInjectionContext(() => new RegistroMedicoComponent());
    component.form = component.inicializarForm();
    component['inicializarCambiosFormulario']();
    component.registroActivo.set(true);
    component.medico = new RegistroMedico();
    component.medico.blnInterno = true;
    component.medico.cveMatricula = '00123456';
    component.medico.perfil = {idPerfil: 91, nomPerfil: 'Enfermería', indPerfilInterno: 1} as RegistroMedico['perfil'];
    component.form.controls['matricula'].setValue('00123456');
  });

  function responder(): void {
    respuesta.next({exito: true, mensaje: 'Válida', respuesta: {requiereFolio: false, siapData: {
      matricula: '00123456', nombre: 'ANA', primerApellido: 'LOPEZ', segundoApellido: 'SOTO',
      curp: 'LOSA900101MDFPTR01', rfc: 'LOSA900101AB1', tipoContratacion: '02',
      estatus: '1', cveCategoria: '21210080', cveMarcaOcupacion: '00'
    }}});
  }

  it('llena la identidad desde SIAP sin objeto de Área Médica', () => {
    component['validarMatricula']();
    responder();
    expect(component.usuarioValidado).toBeTrue();
    expect(component.form.controls['nombre'].value).toBe('ANA');
    expect(component.form.controls['curp'].value).toBe('LOSA900101MDFPTR01');
    expect(component.form.controls['rfc'].disabled).toBeTrue();
  });

  it('invalida la validación cuando cambia la matrícula', () => {
    component['validarMatricula']();
    responder();
    component.form.controls['matricula'].setValue('00999999');
    expect(component.usuarioValidado).toBeFalse();
  });

  it('ignora la respuesta de una matrícula que ya fue modificada', () => {
    component['validarMatricula']();
    component.form.controls['matricula'].setValue('00999999');
    responder();
    expect(component.usuarioValidado).toBeFalse();
    expect(component.form.controls['nombre'].value).toBe('');
  });

  it('no conserva autorización tras un error HTTP', () => {
    component.usuarioValidado = true;
    component['validarMatricula']();
    respuesta.error({status: 503, error: {mensaje: 'SIAP no disponible'}});
    expect(component.usuarioValidado).toBeFalse();
    expect(alertas.error).toHaveBeenCalledWith('SIAP no disponible');
  });
});

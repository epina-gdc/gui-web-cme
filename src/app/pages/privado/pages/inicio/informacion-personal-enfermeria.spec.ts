import {FormBuilder} from '@angular/forms';
import {InicioComponent} from './inicio.component';
import {DatosGeneralesResponse} from '@models/datosGenerales';
import {SesionUser} from '@models/sesion-user.interface';

describe('Información personal de enfermería', () => {
  let component: InicioComponent;

  beforeEach(() => {
    // Probar carga y validaciones sin ejecutar el constructor que consulta servicios.
    component = Object.create(InicioComponent.prototype) as InicioComponent;
    component.fb = new FormBuilder();
    component.userData = {indPerfilInterno: 1} as SesionUser;
    component.formRegistro = component.asignarFormularioRegistro();
  });

  it('exige NSS de once dígitos desde la sesión antes de consultar el expediente', () => {
    const nss = component.formRegistro.controls['nss'];
    expect(nss.hasError('required')).toBeTrue();
    nss.setValue('1234567890');
    expect(nss.invalid).toBeTrue();
    nss.setValue('1234567890A');
    expect(nss.invalid).toBeTrue();
    nss.setValue('01234567890');
    expect(nss.valid).toBeTrue();
    expect(component.perfilInterno).toBeTrue();
  });

  it('conserva la clasificación del expediente por encima del respaldo de sesión', () => {
    component.datosGenerales = {indPerfilInterno: 0} as DatosGeneralesResponse;
    expect(component.perfilInterno).toBeFalse();
    expect(component.perfilExterno).toBeTrue();
  });

  it('inicializa RFC y sexo vacíos con sus validaciones requeridas', () => {
    expect(component.formRegistro.controls['rfc'].value).toBe('');
    expect(component.formRegistro.controls['rfc'].hasError('required')).toBeTrue();
    expect(component.formRegistro.controls['sexo'].value).toBe('');
    expect(component.formRegistro.controls['sexo'].hasError('required')).toBeTrue();
  });

  it('conserva teléfonos obligatorios de diez caracteres y datos de domicilio', () => {
    for (const nombre of ['telefonoCasa', 'telefonoCelular']) {
      const control = component.formRegistro.controls[nombre];
      expect(control.hasError('required')).toBeTrue();
      control.setValue('123456789');
      expect(control.invalid).toBeTrue();
      control.setValue('1234567890');
      expect(control.valid).toBeTrue();
    }
    for (const nombre of ['estadoCivil', 'fechaNacimiento', 'paisNacimiento',
      'estadoNacimiento', 'codigoPostal', 'estado', 'municipio', 'colonia', 'calle', 'numeroExterior']) {
      expect(component.formRegistro.controls[nombre].hasError('required')).toBeTrue();
    }
    expect(component.formRegistro.controls['correo'].disabled).toBeTrue();
    expect(component.formRegistro.controls['hijos'].disabled).toBeTrue();
    expect(component.formRegistro.controls['otros'].disabled).toBeTrue();
  });

  it('recupera fecha y sexo guardados para ambos perfiles internos sin consultar Área Médica', () => {
    for (const perfil of ['Personal de enfermería especialista', 'Personal de enfermería de jefe de piso']) {
      component.userData = {indPerfilInterno: 1, perfil} as SesionUser;
      component.datosGenerales = {
        indPerfilInterno: 1,
        datosPersonales: {refRfc: 'LOSA900101AB1', refNss: '01234567890',
          sexo: {idSexo: 2, desSexo: 'Femenino'}, fecNacimiento: '01/01/1990'}
      } as DatosGeneralesResponse;
      component.formRegistro.controls['fechaNacimiento'].setValue(new Date(1991, 0, 1));
      component['setDatosGenerales']();
      expect(component.formRegistro.controls['fechaNacimiento'].value.getFullYear()).toBe(1990);
      expect(component.formRegistro.controls['sexo'].value.value).toBe(2);
      expect(component.formRegistro.controls['nss'].value).toBe('01234567890');
    }
  });
});

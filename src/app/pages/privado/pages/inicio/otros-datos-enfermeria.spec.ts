import {FormBuilder} from '@angular/forms';
import {InicioComponent} from './inicio.component';
import {RespuestaDatosEmpleo} from '@models/respuesta-consulta-documentos.interface';

describe('Otros datos de enfermería sin cursos ni sustituto08', () => {
  let component: InicioComponent;

  beforeEach(() => {
    component = Object.create(InicioComponent.prototype) as InicioComponent;
    component.fb = new FormBuilder();
    component.formDatosEmpleo = component.asignarFormularioDatosEmpleo();
    component.estatusPendienteDocumentacion = false;
    component.suscribirObservablesDatosEmpleo();
  });

  for (const perfil of [14, 15]) {
    it('muestra y recupera Otros datos para el perfil de enfermeria ' + perfil, () => {
      component.userData = {idPerfil: perfil, indPerfilInterno: 1} as typeof component.userData;
      expect(component.mostrarOtrosDatos).toBeTrue();
      component.cargarDatosEmpleoAlFormulario({indOtroEmpleo: 1, tipoInstitucion: {idTipoInstitucion: 1},
        nomEspecificacionInstitucion: 'Hospital', refJornadaInicio: '08:00:00', refJornadaFin: '16:00:00',
        diaSemanaInicio: {idDiaSemana: 1}, diaSemanaFin: {idDiaSemana: 5}} as RespuestaDatosEmpleo);
      expect(component.formDatosEmpleo.valid).toBeTrue();
      const datos = component.transformarFormularioADatosEmpleo();
      expect(datos.indOtroEmpleo).toBe(1);
      expect(datos.tipoInstitucion?.idTipoInstitucion).toBe(1);
      expect(datos.nomEspecificacionInstitucion).toBe('Hospital');
      expect(datos.refJornadaInicio).toBe('08:00'); expect(datos.refJornadaFin).toBe('16:00');
      expect(Number(datos.diaSemanaInicio.idDiaSemana)).toBe(1);
      expect(Number(datos.diaSemanaFin.idDiaSemana)).toBe(5);
      expect(datos.indMedicoSustituto).toBeUndefined();
      component.formDatosEmpleo.get('nombreInstitucion')?.setValue('a'.repeat(201));
      expect(component.formDatosEmpleo.invalid).toBeTrue();
    });
  }

  it('omite sustituto y OOAD sin retirar los demás controles', () => {
    expect(component.formDatosEmpleo.get('sustituto')).toBeNull();
    expect(component.formDatosEmpleo.get('ooad')).toBeNull();
    for (const nombre of ['otroEmpleo', 'tipoInstitucion', 'nombreInstitucion',
      'horarioInicio', 'horarioFin', 'diaInicio', 'diaFin']) {
      expect(component.formDatosEmpleo.get(nombre)).not.toBeNull();
    }
  });

  it('mantiene institución, horario y jornada obligatorios con Otro empleo Sí', () => {
    const form = component.formDatosEmpleo;
    form.get('otroEmpleo')?.setValue('1');
    for (const nombre of ['tipoInstitucion', 'horarioInicio', 'horarioFin', 'diaInicio', 'diaFin']) {
      expect(form.get(nombre)?.enabled).toBeTrue();
      expect(form.get(nombre)?.hasError('required')).toBeTrue();
    }
    form.get('tipoInstitucion')?.setValue(1);
    expect(form.get('nombreInstitucion')?.hasError('required')).toBeTrue();
    form.patchValue({nombreInstitucion: 'Hospital', horarioInicio: new Date(), horarioFin: new Date(), diaInicio: '1', diaFin: '5'});
    expect(form.valid).toBeTrue();
  });

  it('deja de exigir los campos dependientes al seleccionar Otro empleo No', () => {
    const form = component.formDatosEmpleo;
    form.get('otroEmpleo')?.setValue('1');
    form.get('tipoInstitucion')?.setValue(1);
    form.get('otroEmpleo')?.setValue('0');
    for (const nombre of ['tipoInstitucion', 'nombreInstitucion', 'horarioInicio', 'horarioFin', 'diaInicio', 'diaFin']) {
      expect(form.get(nombre)?.disabled).toBeTrue();
    }
    expect(form.valid).toBeTrue();
  });

  it('conserva la longitud máxima inicial del nombre de institución', () => {
    const nombre = component.formDatosEmpleo.get('nombreInstitucion');
    nombre?.enable();
    nombre?.setValue('a'.repeat(201));
    expect(nombre?.hasError('maxlength')).toBeTrue();
  });

  it('recupera Otros datos sin activar requisitos de un sustituto histórico', () => {
    component.cargarDatosEmpleoAlFormulario({indOtroEmpleo: 0, indMedicoSustituto: 1,
      cveOoad: '38', tipoInstitucion: null} as RespuestaDatosEmpleo);
    expect(component.formDatosEmpleo.get('otroEmpleo')?.value).toBe('0');
    expect(component.formDatosEmpleo.valid).toBeTrue();
    const datos = component.transformarFormularioADatosEmpleo();
    expect(datos.indOtroEmpleo).toBe(0);
    expect(datos.indMedicoSustituto).toBeUndefined();
    expect(datos.cveOoad).toBeUndefined();
    expect(datos.desOoad).toBeUndefined();
  });

  it('envía institución y días sin cursos ni bajas provenientes de caché anterior', () => {
    spyOn<any>(component, 'esPerfilExterno').and.returnValue(true);
    spyOn(component, 'generarDocumentosObligatorios').and.returnValue([]);
    spyOn(component, 'generarDocumentosEspecialidad').and.returnValue([]);
    component.formDocumentosEspecialidad = component.fb.group({grupoAcademico: [71]});
    component.especialidadesPorEliminar = [];
    component.constanciasPorEliminar = [501];
    component.documentosLocalStorageService = jasmine.createSpyObj('DocumentosLocalstorageService', ['obtenerRefConstanciaCompleta']);
    component.formDatosEmpleo.patchValue({otroEmpleo: '1', tipoInstitucion: 1,
      nombreInstitucion: 'Hospital', diaInicio: '1', diaFin: '5'});
    const solicitud = component.generarSolicitudGuardarDocumentacion();
    expect(solicitud.documentosConstancias).toBeUndefined();
    expect(solicitud.documentosConstanciasEliminar).toBeUndefined();
    expect(component.documentosLocalStorageService.obtenerRefConstanciaCompleta).not.toHaveBeenCalled();
    expect(solicitud.datosEmpleo?.nomEspecificacionInstitucion).toBe('Hospital');
    expect(solicitud.datosEmpleo?.diaSemanaInicio.idDiaSemana).toBe('1');
    expect(solicitud.datosEmpleo?.diaSemanaFin.idDiaSemana).toBe('5');
  });
  for (const perfil of [14, 15]) {
    for (const otroEmpleo of ['0', '1']) {
      it('incluye Otros datos en el JSON de escolaridad para perfil ' + perfil + ' y respuesta ' + otroEmpleo, () => {
        component.userData = {idUsuario: 12, idPerfil: perfil, indPerfilInterno: 1} as typeof component.userData;
        spyOn(component, 'generarDocumentosObligatorios').and.returnValue([]);
        spyOn(component, 'generarDocumentosEspecialidad').and.returnValue([]);
        component.formDocumentosEspecialidad = component.fb.group({grupoAcademico: [1]});
        component.especialidadesPorEliminar = [];
        component.formDatosEmpleo.patchValue({otroEmpleo, tipoInstitucion: 1,
          nombreInstitucion: 'Hospital de prueba', horarioInicio: new Date(2026, 11, 18, 8),
          horarioFin: new Date(2026, 11, 18, 16), diaInicio: '1', diaFin: '5'});

        const solicitud = JSON.parse(JSON.stringify(component.generarSolicitudGuardarDocumentacion()));
        expect(solicitud.datosPersonales.idUsuario).toBe(12);
        expect(solicitud.idGrupoAcademico).toBe(1);
        expect(solicitud.datosEmpleo).toBeDefined();
        expect(solicitud.datosEmpleo.indOtroEmpleo).toBe(Number(otroEmpleo));
        expect(solicitud.datosEmpleo.indMedicoSustituto).toBeUndefined();
        expect(solicitud.datosEmpleo.cveOoad).toBeUndefined();
        if (otroEmpleo === '1') {
          expect(solicitud.datosEmpleo.nomEspecificacionInstitucion).toBe('Hospital de prueba');
          expect(solicitud.datosEmpleo.refJornadaInicio).toBe('08:00');
          expect(solicitud.datosEmpleo.refJornadaFin).toBe('16:00');
          expect(solicitud.datosEmpleo.diaSemanaInicio.idDiaSemana).toBe('1');
          expect(solicitud.datosEmpleo.diaSemanaFin.idDiaSemana).toBe('5');
        }
      });
    }
  }

});

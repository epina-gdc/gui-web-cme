import {DOCUMENTOS_PERSONALES_ENFERMERIA} from '@utils/constants';
import {TestBed} from '@angular/core/testing';
import {FormBuilder} from '@angular/forms';
import {signal} from '@angular/core';
import {provideNoopAnimations} from '@angular/platform-browser/animations';
import {of, Subject} from 'rxjs';
import {DynamicDialogConfig, DynamicDialogRef} from 'primeng/dynamicdialog';
import {InicioComponent} from './inicio.component';
import {ModalValidacionMedicoComponent} from '../../shared/modal-validacion-medico/modal-validacion-medico.component';
import {DatosGeneralesResponse} from '@models/datosGenerales';
import {DatosEmpleo} from '@models/solicitud-guardar-documentacion.interface';
import {DocumentacionAcademicaVistaPrevia, VistaPreviaRegistro} from '@models/vista-previa-registro.interface';
import {DocumentoService} from '@services/documentos.service';
import {UserService} from '@services/user.service';

function registro(grupo: 'Postécnico' | 'Posgrado' = 'Postécnico', cargados?: number): InicioComponent {
  const componente = Object.create(InicioComponent.prototype) as InicioComponent;
  componente.fb = new FormBuilder();
  componente.formDocumentosEspecialidad = componente.fb.group({grupoAcademico: [71]});
  componente.gruposAcademicos = [{label: grupo, value: 71}];
  const cantidad = grupo === 'Postécnico' ? 4 : 6;
  componente.requisitosAcademicos = Array.from({length: cantidad}, (_, i) => ({
    idTipoDocumentoEspecialidad: 101 + i, descripcion: 'Requisito ' + (i + 1), orden: i + 1, obligatorio: 1}));
  componente.registrosDocumentosEspecialidad = signal([{especialidad: 'MEDICINA FAMILIAR', documentos:
    componente.requisitosAcademicos.slice(0, cargados ?? cantidad).map(tipo => ({idDocumento: tipo.idTipoDocumentoEspecialidad,
      tipoDocumento: tipo.descripcion, especialidadMedica: 'MEDICINA FAMILIAR', cveEspecialidad: '04',
      indInstitucionEgreso: 0, guid: 'pdf-' + tipo.orden}))}]);
  return componente;
}
const generales = {datosPersonales: {idUsuario: 91, cveMatricula: '00112233', refFolio: 'NO_MOSTRAR_FOLIO'},
  datosContacto: {}, datosResidenciaActual: {colonia: {}, delegacion: {}, estado: {}, pais: {}}, indPerfilInterno: 1} as unknown as DatosGeneralesResponse;
const empleo = {indOtroEmpleo: 0, diaSemanaInicio: {idDiaSemana: null}, diaSemanaFin: {idDiaSemana: null}} as DatosEmpleo;

describe('Contrato de vista previa académica de enfermería', () => {
  it('agrupa cuatro Postécnico y seis Posgrado con una especialidad e IDs del catálogo', () => {
    for (const grupo of ['Postécnico', 'Posgrado'] as const) {
      const vista = registro(grupo).generarVistaPreviaAcademica();
      expect(vista.grupoAcademico).toEqual({idGrupoAcademico: 71, descripcion: grupo});
      expect(vista.especialidad).toEqual({cveEspecialidad: '04', desEspecialidad: 'MEDICINA FAMILIAR'});
      expect(vista.documentos.length).toBe(grupo === 'Postécnico' ? 4 : 6);
      expect(vista.documentos.every(documento => !!documento.refGuid)).toBeTrue();
    }
  });
  it('muestra faltantes sin inventar PDF y no altera orden original del catálogo', () => {
    const componente = registro('Postécnico', 1);
    componente.requisitosAcademicos.reverse();
    const vista = componente.generarVistaPreviaAcademica();
    expect(vista.documentos.map(doc => doc.refGuid)).toEqual(['pdf-1', null, null, null]);
    expect(componente.requisitosAcademicos[0].idTipoDocumentoEspecialidad).toBe(104);
  });
  it('conserva institución de egreso cuando corresponde al documento', () => {
    const componente = registro();
    const documento = componente.registrosDocumentosEspecialidad()[0].documentos[0];
    documento.indInstitucionEgreso = 1;
    documento.desInstitucionEgreso = 'Institución de prueba';
    expect(componente.generarVistaPreviaAcademica().documentos[0].desInstitucionEgreso).toBe('Institución de prueba');
  });
  it('no toma arbitrariamente una especialidad entre varias ni infiere un grupo ausente', () => {
    const componente = registro();
    componente.registrosDocumentosEspecialidad.update(nodos => [...nodos, {...nodos[0], especialidad: 'OTRA'}]);
    componente.formDocumentosEspecialidad.get('grupoAcademico')?.setValue(999);
    const vista = componente.generarVistaPreviaAcademica();
    expect(vista.grupoAcademico).toBeNull(); expect(vista.especialidad).toBeNull();
    expect(vista.documentos.every(doc => doc.refGuid === null)).toBeTrue();
  });
  it('abrir/cancelar no finaliza; sólo confirmar llama al flujo existente', () => {
    const componente = registro(); componente.datosGenerales = generales;
    spyOn(componente, 'generarDocumentosObligatorios').and.returnValue([]);
    spyOn(componente, 'transformarFormularioADatosEmpleo').and.returnValue(empleo);
    const solicitud = {} as ReturnType<InicioComponent['generarSolicitudGuardarDocumentacion']>;
    spyOn(componente, 'generarSolicitudGuardarDocumentacion').and.returnValue(solicitud);
    const finalizar = spyOn(componente, 'finalizarRegistro');
    const cierre = new Subject<{finalizar?: boolean} | undefined>();
    const dialogo = jasmine.createSpyObj('DialogService', ['open']);
    dialogo.open.and.returnValue({onClose: cierre}); componente.dialogService = dialogo;
    componente.mostrarModalValidacion();
    const data = dialogo.open.calls.mostRecent().args[1].data as VistaPreviaRegistro;
    expect(data.documentacionAcademica.documentos.length).toBe(4);
    expect(finalizar).not.toHaveBeenCalled(); cierre.next(undefined);
    expect(finalizar).not.toHaveBeenCalled(); cierre.next({finalizar: true});
    expect(finalizar).toHaveBeenCalledOnceWith(solicitud);
  });
});

describe('Plantilla real del modal de vista previa', () => {
  function montar(academica: DocumentacionAcademicaVistaPrevia, perfil = 1, documentosObligatorios: VistaPreviaRegistro['documentosObligatorios'] = []) {
    const cerrar = jasmine.createSpyObj<DynamicDialogRef>('DynamicDialogRef', ['close']);
    TestBed.configureTestingModule({imports: [ModalValidacionMedicoComponent], providers: [provideNoopAnimations(),
      {provide: DynamicDialogConfig, useValue: {data: {datosGenerales: {...generales, indPerfilInterno: perfil},
        datosEmpleo: empleo, documentosObligatorios, documentacionAcademica: academica} as VistaPreviaRegistro}},
      {provide: DynamicDialogRef, useValue: cerrar}, {provide: DocumentoService, useValue: {}},
      {provide: UserService, useValue: {userData$: of(null)}}]});
    const fixture = TestBed.createComponent(ModalValidacionMedicoComponent); fixture.detectChanges();
    const informacionPersonal = fixture.nativeElement.textContent as string;
    const tabs = fixture.nativeElement.querySelectorAll('[role="tab"]') as NodeListOf<HTMLElement>;
    tabs[1].click(); fixture.detectChanges(); return {fixture, cerrar, informacionPersonal};
  }
  for (const grupo of ['Postécnico', 'Posgrado'] as const) {
    it('renderiza ' + grupo + ', matrícula y una especialidad con cada PDF correspondiente', () => {
      const {fixture, informacionPersonal} = montar(registro(grupo).generarVistaPreviaAcademica());
      const contenido = fixture.nativeElement.textContent as string;
      expect(informacionPersonal).toContain('00112233'); expect(contenido).toContain(grupo);
      expect(contenido.match(/MEDICINA FAMILIAR/g)?.length).toBe(1);
      expect(contenido.match(/Archivo.pdf/g)?.length).toBe(grupo === 'Postécnico' ? 4 : 6);
      expect(informacionPersonal + contenido).not.toContain('NO_MOSTRAR_FOLIO'); expect(contenido).not.toContain('Subespecialidad');
    });
  }
  it('representa faltantes y conserva el GUID al abrir un PDF', () => {
    const {fixture} = montar(registro('Postécnico', 1).generarVistaPreviaAcademica());
    const mostrar = spyOn(fixture.componentInstance, 'mostrarDocumento');
    const enlaces = Array.from(fixture.nativeElement.querySelectorAll('.link')) as HTMLElement[];
    enlaces.find(enlace => enlace.textContent?.trim() === 'Archivo.pdf')!.click();
    expect(mostrar).toHaveBeenCalledOnceWith('pdf-1'); expect(fixture.nativeElement.textContent).toContain('Sin documento');
  });
  it('conserva Otros datos y omite cursos/sustituto/zona en el DOM activo', () => {
    const {fixture} = montar(registro().generarVistaPreviaAcademica(), 1);
    const contenido = fixture.nativeElement.textContent as string;
    expect(contenido).toContain('¿Tienes otro empleo?'); expect(contenido).not.toContain('¿Eres sustituto');
    expect(contenido).not.toContain('Constancias de cursos'); expect(contenido).not.toContain('Zona de interés laboral');
  });
  it('cancelar y confirmar mantienen el contrato sin llamar microservicios', () => {
    const {fixture, cerrar} = montar(registro().generarVistaPreviaAcademica());
    fixture.componentInstance.cancelar(); expect(cerrar.close).toHaveBeenCalledWith();
    fixture.componentInstance.finalizar(); expect(cerrar.close).toHaveBeenCalledWith({finalizar: true});
  });
  it('no sustituye una matrícula ausente por el folio heredado', () => {
    const {fixture} = montar(registro().generarVistaPreviaAcademica());
    fixture.componentInstance.datosGenerales = {...generales,
      datosPersonales: {...generales.datosPersonales, cveMatricula: ''}};
    expect(fixture.componentInstance.matricula).toBe('-');
  });

  it('presenta Tarjetón antes de INE sin intercambiar los GUID guardados ni su caché histórica', () => {
    const documentos = DOCUMENTOS_PERSONALES_ENFERMERIA.map((descripcion, i) => ({
      tipoDocumentoObligatorio: {idDocumentoObligatorio: [1, 4, 5][i], desDocumentoObligatorio: descripcion},
      documento: {refGuid: ['PDF-INE', 'PDF-TARJETON', 'PDF-BT09'][i]}
    }));
    const {fixture} = montar(registro().generarVistaPreviaAcademica(), 1, documentos);
    const contenido = fixture.nativeElement.textContent as string;
    expect(contenido.indexOf('Comprobante de pago (Tarjetón)')).toBeLessThan(contenido.indexOf('Identificación oficial'));
    expect(fixture.componentInstance.guid_obligatorio_1).toBe('PDF-INE');
    expect(fixture.componentInstance.guid_obligatorio_2).toBe('PDF-TARJETON');
    expect(fixture.componentInstance.guid_obligatorio_3).toBe('PDF-BT09');
    const mostrar = spyOn(fixture.componentInstance, 'mostrarDocumento');
    (fixture.nativeElement.querySelector('.link') as HTMLElement).click();
    expect(mostrar).toHaveBeenCalledOnceWith('PDF-TARJETON');
  });

});

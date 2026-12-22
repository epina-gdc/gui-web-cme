import {TestBed} from '@angular/core/testing';
import {of} from 'rxjs';
import {DynamicDialogConfig, DynamicDialogRef} from 'primeng/dynamicdialog';
import {InicioComponent} from './inicio.component';
import {DocumentoPersonal} from '@models/catalogos-enfermeria.interface';
import {DatosGeneralesResponse} from '@models/datosGenerales';
import {RespuestaDocumentosObligatorios} from '@models/respuesta-consulta-documentos.interface';
import {DOCUMENTOS_PERSONALES_ENFERMERIA} from '@utils/constants';
import {DocumentosLocalstorageService} from '@services/documentos-localstorage.service';
import {DocumentoService} from '@services/documentos.service';
import {UserService} from '@services/user.service';
import {AlertService} from '@services/alert.service';
import {ModalValidacionMedicoComponent} from '../../shared/modal-validacion-medico/modal-validacion-medico.component';

describe('Documentos personales de enfermería', () => {
  let component: InicioComponent;
  let almacenamiento: DocumentosLocalstorageService;
  let catalogo: DocumentoPersonal[];
  let alertas: jasmine.SpyObj<AlertService>;

  beforeEach(() => {
    component = Object.create(InicioComponent.prototype) as InicioComponent;
    almacenamiento = new DocumentosLocalstorageService(); almacenamiento.limpiar();
    component.documentosLocalStorageService = almacenamiento;
    catalogo = DOCUMENTOS_PERSONALES_ENFERMERIA.map((nombre, indice) =>
      ({idDocumentoObligatorio: [71, 82, 93][indice], desDocumentoObligatorio: nombre}));
    component.documentosPersonales = catalogo;
    alertas = jasmine.createSpyObj('AlertService', ['error']); component['_alertServices'] = alertas;
  });
  afterEach(() => almacenamiento.limpiar());

  function resolverCatalogo(tipos: DocumentoPersonal[]) {
    const vacio = {exito: true, respuesta: []};
    Object.defineProperty(component, 'activatedRoute', {value: {data: of({respuesta:
      [vacio, vacio, vacio, vacio, vacio, vacio, [], vacio, {exito: true, respuesta: tipos}]})}});
    spyOn<any>(component, 'actualizarCatalogoTiposDocumentosPorPerfil');
    component.obtenerCatalogos();
  }

  it('ordena tipos del catálogo sin asumir IDs 1,2,3', () => {
    resolverCatalogo([...catalogo].reverse());
    expect(component.documentosPersonales.map(tipo => tipo.idDocumentoObligatorio)).toEqual([71, 82, 93]);
  });
  it('bloquea carga si falta un tipo sin inventar equivalencias', () => {
    resolverCatalogo(catalogo.slice(0, 2));
    expect(component.documentosPersonales).toEqual([]);
    expect(component.banderaCargarDocumentacion).toBeTrue();
    expect(alertas.error).toHaveBeenCalled();
  });
  it('genera tipos reales y conserva IDs de filas cargadas para corregirlas', () => {
    for (let posicion = 1; posicion <= 3; posicion++) almacenamiento.guardarRefGuidObligatorio(posicion, `guid-${posicion}`);
    component.idDocumentoTitulo = 501;
    const documentos = component.generarDocumentosObligatorios();
    expect(documentos.map(d => d.tipoDocumentoObligatorio.idDocumentoObligatorio)).toEqual([71, 82, 93]);
    expect(documentos[1].tipoDocumentoObligatorio.desDocumentoObligatorio).toBe('Comprobante de pago (Tarjetón)');
    expect(documentos[1].idDocumentoObligatorio).toBe(501);
    expect(documentos[0].idDocumentoObligatorio).toBeUndefined();
    expect(documentos.map(d => d.documento.refGuid)).toEqual(['guid-1', 'guid-2', 'guid-3']);
  });
  it('recupera los archivos por tipo real e ignora tipos médicos antiguos', () => {
    const descargar = spyOn(component, 'obtenerDocumento');
    const documentos = [...catalogo, {idDocumentoObligatorio: 2, desDocumentoObligatorio: 'Título médico'}]
      .map((tipo, indice) => ({idDocumentoObligatorio: 501 + indice, tipoDocumentoObligatorio: tipo,
        documento: {refGuid: `guid-${indice}`, refNombre: 'personal', refExtension: 'pdf'}})) as RespuestaDocumentosObligatorios[];
    component.procesarDatosObligatoriosObtenidos(documentos);
    expect(descargar.calls.allArgs()).toEqual([['guid-0', 'obligatorio', 1],
      ['guid-1', 'obligatorio', 2], ['guid-2', 'obligatorio', 3]]);
    expect(component.idDocumentoTitulo).toBe(502);
  });
  it('mantiene eliminación local sin afectar los otros archivos', () => {
    almacenamiento.guardarRefGuidObligatorio(1, 'identificacion');
    almacenamiento.guardarRefGuidObligatorio(2, 'tarjeton');
    component.eliminarArchivoObligatorio(2);
    expect(almacenamiento.obtenerRefGuid(2)).toBeNull();
    expect(almacenamiento.obtenerRefGuid(1)).toBe('identificacion');
  });
  it('carga el PDF con usuario/módulo y conserva GUID en su posición local', () => {
    const servicio = jasmine.createSpyObj<DocumentoService>('DocumentoService', ['guardarDocumento']);
    servicio.guardarDocumento.and.returnValue(of({guid: 'guid-tarjeton'}));
    component['documentoService'] = servicio;
    component.datosGenerales = {datosPersonales: {idUsuario: 91}} as DatosGeneralesResponse;
    component.procesarArchivoObligatorio([new File(['%PDF-1.4'], 'tarjeton.pdf', {type: 'application/pdf'})], 2);
    const formulario = servicio.guardarDocumento.calls.mostRecent().args[0];
    expect(formulario.get('idUsuario')).toBe('91'); expect(formulario.get('idModulo')).toBe('1');
    expect(almacenamiento.obtenerRefGuid(2)).toBe('guid-tarjeton');
  });
  it('vista previa reconoce los tipos con IDs de otro ambiente', () => {
    for (let posicion = 1; posicion <= 3; posicion++) almacenamiento.guardarRefGuidObligatorio(posicion, `guid-${posicion}`);
    TestBed.configureTestingModule({providers: [
      {provide: DocumentoService, useValue: {}}, {provide: UserService, useValue: {userData$: of(null)}}]});
    const modal = TestBed.runInInjectionContext(() => new ModalValidacionMedicoComponent(
      {data: {documentosObligatorios: component.generarDocumentosObligatorios()}} as DynamicDialogConfig,
      {} as DynamicDialogRef));
    expect([modal.guid_obligatorio_1, modal.guid_obligatorio_2, modal.guid_obligatorio_3])
      .toEqual(['guid-1', 'guid-2', 'guid-3']);
  });
  it('conserva INE y Tarjetón existentes en su posición histórica al cambiar nombres y orden visual', () => {
    component.documentosPersonales = DOCUMENTOS_PERSONALES_ENFERMERIA.map((descripcion, i) =>
      ({idDocumentoObligatorio: [1, 4, 5][i], desDocumentoObligatorio: descripcion}));
    localStorage.setItem(almacenamiento.DOC_STORAGE_KEY, JSON.stringify({
      obligatorios: {'1': 'INE-PREVIA', '2': 'TARJETON-PREVIO', '3': 'BT09-PREVIO'}, especialidades: [], constancias: {}
    }));
    const solicitud = component.generarDocumentosObligatorios();
    expect(solicitud.find(d => d.tipoDocumentoObligatorio.idDocumentoObligatorio === 4)?.documento.refGuid).toBe('TARJETON-PREVIO');
    expect(solicitud.find(d => d.tipoDocumentoObligatorio.idDocumentoObligatorio === 1)?.documento.refGuid).toBe('INE-PREVIA');
    expect(solicitud.find(d => d.tipoDocumentoObligatorio.idDocumentoObligatorio === 5)?.documento.refGuid).toBe('BT09-PREVIO');
  });

});

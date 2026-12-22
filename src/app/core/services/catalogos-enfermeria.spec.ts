import {ActivatedRouteSnapshot, RouterStateSnapshot} from '@angular/router';
import {Observable, of} from 'rxjs';
import {verficacionDocsResolver} from '../resolvers/verificacion-docs.resolver';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CatalogosGeneralesService } from './catalogos-generales.service';
import { AlertService } from './alert.service';
import { environment } from '@env/environment';

describe('Contrato HTTP de catálogos de enfermería', () => {
  let service: CatalogosGeneralesService;
  let http: HttpTestingController;
  const base = `${environment.api.apiCatalogos}/enfermeria`;
  beforeEach(() => {
    TestBed.configureTestingModule({providers: [provideHttpClient(), provideHttpClientTesting(),
      {provide: AlertService, useValue: {}}]});
    service = TestBed.inject(CatalogosGeneralesService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('consulta documentos personales sin asumir IDs del ambiente', () => {
    service.getDocumentosPersonales().subscribe(r => expect(r.respuesta[0].idDocumentoObligatorio).toBe(82));
    http.expectOne(`${environment.api.apiCatalogos}/v1/catalogos/documentoobligatorio`).flush({exito: true,
      respuesta: [{idDocumentoObligatorio: 82, desDocumentoObligatorio: 'Comprobante de pago (Tarjetón)'}]});
  });

  it('consulta los grupos conservando los IDs devueltos por backend', () => {
    service.getGruposAcademicos().subscribe(r => expect(r.respuesta[0].idGrupoAcademico).toBe(71));
    const req = http.expectOne(`${base}/grupos-academicos`);
    expect(req.request.method).toBe('GET');
    req.flush({exito: true, respuesta: [{idGrupoAcademico: 71, descripcion: 'Postécnico'}]});
  });
  it('solicita documentos del grupo elegido y conserva obligatoriedad/orden', () => {
    service.getDocumentosAcademicos(72).subscribe(r => {
      expect(r.respuesta[0].obligatorio).toBe(1);
      expect(r.respuesta[0].orden).toBe(1);
    });
    http.expectOne(`${base}/grupos-academicos/72/documentos`).flush({exito: true,
      respuesta: [{idTipoDocumentoEspecialidad: 93, descripcion: 'Título', orden: 1, obligatorio: 1}]});
  });
  it('preserva ceros iniciales de claves laborales y AR', () => {
    service.getEspecialidadesPermitidas({idPerfil: 91, contratacion: '02', estatus: '1', categoria: '21210080', marca: '00'})
      .subscribe(r => expect(r.respuesta[0].claveAr).toBe('04'));
    const req = http.expectOne(r => r.url === `${base}/especialidades-permitidas`);
    expect(req.request.params.get('contratacion')).toBe('02');
    expect(req.request.params.get('marca')).toBe('00');
    expect(req.request.params.get('categoria')).toBe('21210080');
    req.flush({exito: true, respuesta: [{claveAr: '04'}]});
  });
  it('consulta descripciones filtradas preservando contratación y marca', () => {
    service.getEspecialidadesFiltradas({idPerfil: 91, contratacion: '02', estatus: '1', categoria: '21210080', marca: '00'})
      .subscribe(r => expect(r.respuesta[0].cveEspecialidad).toBe('04'));
    const req = http.expectOne(r => r.url === `${base}/especialidades-filtradas`);
    expect(req.request.params.get('contratacion')).toBe('02');
    expect(req.request.params.get('marca')).toBe('00');
    req.flush({exito: true, respuesta: [{cveEspecialidad: '04', desEspecialidad: 'MEDICINA FAMILIAR'}]});
  });
  it('consulta la unión configurada de enfermería para la bandeja sin llamar al catálogo general', () => {
    service.getEspecialidadesEnfermeria().subscribe(r => expect(r.respuesta.map(e => e.cveEspecialidad)).toEqual(['04', '57']));
    const req = http.expectOne(`${base}/especialidades`);
    expect(req.request.method).toBe('GET');
    req.flush({exito: true, respuesta: [{cveEspecialidad: '04', desEspecialidad: 'MEDICINA FAMILIAR'},
      {cveEspecialidad: '57', desEspecialidad: 'SALUD PÚBLICA'}]});
    http.expectNone(`${environment.api.apiCatalogos}/v1/catalogos/especialidades`);
  });
  it('el resolver entrega sólo las opciones de enfermería conservando el contrato de la bandeja', () => {
    spyOn(service, 'getEspecialidadesEnfermeria').and.returnValue(of({exito: true, respuesta: [
      {cveEspecialidad: '04', desEspecialidad: 'MEDICINA FAMILIAR'}]} as any));
    spyOn(service, 'getLstEstatusVerificacion').and.returnValue(of({exito: true, respuesta: []} as any));
    const general = spyOn(service, 'getLstEspecialidades');
    const resultado = TestBed.runInInjectionContext(() => verficacionDocsResolver({} as ActivatedRouteSnapshot,
      {} as RouterStateSnapshot)) as Observable<any>;
    resultado.subscribe(r => expect(r[0].map((e: any) => e.cveEspecialidad)).toEqual(['04']));
    expect(general).not.toHaveBeenCalled();
  });
  it('un error del catálogo acotado no ofrece especialidades generales como respaldo', () => {
    spyOn(service, 'getEspecialidadesEnfermeria').and.returnValue(of({exito: false, mensaje: 'No disponible'} as any));
    spyOn(service, 'getLstEstatusVerificacion').and.returnValue(of({exito: true, respuesta: []} as any));
    const general = spyOn(service, 'getLstEspecialidades');
    const resultado = TestBed.runInInjectionContext(() => verficacionDocsResolver({} as ActivatedRouteSnapshot,
      {} as RouterStateSnapshot)) as Observable<any>;
    resultado.subscribe({next: () => fail('No debe sustituir el catálogo'), error: e => expect(e.message).toBe('No disponible')});
    expect(general).not.toHaveBeenCalled();
  });
});

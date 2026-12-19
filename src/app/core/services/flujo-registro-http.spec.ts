import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {ConvocatoriaService} from './convocatoria.service';
import {AlertService} from './alert.service';
import {DatosGeneralesRequest} from '@models/datosGenerales';
import {SolicitudGuardarDocumentacion} from '@models/solicitud-guardar-documentacion.interface';

describe('Errores HTTP del guardado del registro', () => {
  let servicio: ConvocatoriaService;
  let http: HttpTestingController;
  let alertas: jasmine.SpyObj<AlertService>;
  beforeEach(() => {
    alertas = jasmine.createSpyObj('AlertService', ['error']);
    TestBed.configureTestingModule({providers: [provideHttpClient(), provideHttpClientTesting(),
      {provide: AlertService, useValue: alertas}]});
    servicio = TestBed.inject(ConvocatoriaService); http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  for (const tipo of ['generales', 'guardar', 'finalizar'] as const) {
    it('conserva el rechazo del servidor en ' + tipo + ' sin alerta duplicada del servicio', () => {
      const solicitud = {} as SolicitudGuardarDocumentacion;
      const llamada = tipo === 'generales' ? servicio.guardarDatosGenerales({} as DatosGeneralesRequest)
        : tipo === 'guardar' ? servicio.guardarDatosDocumentosEscolares(solicitud) : servicio.terminarRegistro(solicitud);
      const respuesta = {exito: false, mensaje: 'El registro está cerrado para modificaciones.'};
      llamada.subscribe({next: () => fail('No debe convertirse un rechazo en éxito'), error: err => expect(err).toEqual(respuesta)});
      const peticion = http.expectOne(req => req.method === 'POST');
      peticion.flush(respuesta, {status: 500, statusText: 'Internal Server Error'});
      expect(alertas.error).not.toHaveBeenCalled();
    });
  }
  it('devuelve un error comprensible si falla la comunicación sin respuesta de negocio', () => {
    servicio.guardarDatosDocumentosEscolares({} as SolicitudGuardarDocumentacion).subscribe({
      next: () => fail('No es éxito'), error: err => {expect(err.exito).toBeFalse(); expect(err.mensaje).toContain('No fue posible');}});
    http.expectOne(req => req.method === 'POST').error(new ProgressEvent('error'));
  });
});

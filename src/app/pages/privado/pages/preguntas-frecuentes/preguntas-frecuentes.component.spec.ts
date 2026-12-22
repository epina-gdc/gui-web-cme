import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {provideNoopAnimations} from '@angular/platform-browser/animations';
import {AlertService} from '@services/alert.service';
import {PreguntasFrecuentesComponent} from './preguntas-frecuentes.component';

describe('Preguntas frecuentes del registro de enfermería', () => {
  let http: HttpTestingController;
  let alertas: jasmine.SpyObj<AlertService>;

  beforeEach(() => {
    alertas = jasmine.createSpyObj('AlertService', ['error']);
    TestBed.configureTestingModule({
      imports: [PreguntasFrecuentesComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideNoopAnimations(),
        {provide: AlertService, useValue: alertas}]
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('recupera sólo preguntas y conserva el centro de ayuda y una opción lateral', () => {
    const fixture = TestBed.createComponent(PreguntasFrecuentesComponent);
    fixture.detectChanges();
    const peticiones = http.match(() => true);
    expect(peticiones.length).toBe(1);
    expect(peticiones[0].request.method).toBe('GET');
    expect(peticiones[0].request.url).toContain('/catalogos/preguntas-frecuentes');
    peticiones[0].flush({exito: true, respuesta: [{idPreguntaFaq: 1, refNumOrden: 1,
      desPregunta: '¿Cómo participo?', desRespuesta: 'Completa tu registro.'}]});
    fixture.detectChanges();
    const texto = fixture.nativeElement.textContent;
    expect(texto).toContain('Centro de ayuda');
    expect(texto).toContain('¿Cómo participo?');
    expect(texto).toContain('Completa tu registro.');
    expect(fixture.nativeElement.querySelectorAll('li').length).toBe(1);
    for (const oculto of ['Ver oportunidades', 'Mis favoritos', 'Tablero oferta laboral', 'La disponibilidad de plazas']) {
      expect(texto).not.toContain(oculto);
    }
    expect(alertas.error).not.toHaveBeenCalled();
    expect(fixture.componentInstance.cargando()).toBeFalse();
  });

  it('muestra un catálogo vacío sin hacer otras consultas', () => {
    const fixture = TestBed.createComponent(PreguntasFrecuentesComponent); fixture.detectChanges();
    http.expectOne(r => r.url.endsWith('/preguntas-frecuentes')).flush({exito: true, respuesta: []});
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No hay preguntas frecuentes disponibles.');
    expect(alertas.error).not.toHaveBeenCalled();
  });

  it('maneja errores de consulta sin activar oferta ni favoritos', () => {
    const fixture = TestBed.createComponent(PreguntasFrecuentesComponent); fixture.detectChanges();
    http.expectOne(r => r.url.endsWith('/preguntas-frecuentes')).flush({}, {status: 500, statusText: 'Error de prueba'});
    expect(fixture.componentInstance.cargando()).toBeFalse();
    expect(alertas.error).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.preguntas_frecuentes()).toEqual([]);
  });

  it('cancela la consulta al salir de la sección', () => {
    const fixture = TestBed.createComponent(PreguntasFrecuentesComponent); fixture.detectChanges();
    const consulta = http.expectOne(r => r.url.endsWith('/preguntas-frecuentes'));
    fixture.destroy();
    expect(consulta.cancelled).toBeTrue();
  });
});

import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {firstValueFrom, Observable} from 'rxjs';
import {CargaCalificacionesService} from './carga-calificaciones.service';
import {PropuestaSindicalService} from './propuesta-sindical.service';
import {environment} from '@env/environment.development';

describe('Módulos excluidos del despliegue de enfermería', () => {
  let http: HttpTestingController;
  let calificaciones: CargaCalificacionesService;
  let sindical: PropuestaSindicalService;

  beforeEach(() => {
    TestBed.configureTestingModule({providers: [provideHttpClient(), provideHttpClientTesting()]});
    http = TestBed.inject(HttpTestingController);
    calificaciones = TestBed.inject(CargaCalificacionesService);
    sindical = TestBed.inject(PropuestaSindicalService);
  });

  afterEach(() => http.verify());

  const casos = [
    ['consultar calificaciones', () => calificaciones.consultaCargaCalificaciones(1)],
    ['registrar calificaciones', () => calificaciones.registrarCargaCalificaciones(1)],
    ['validar calificaciones', () => calificaciones.obtenerValidacionCalificaciones(1)],
    ['cargar sustitutos', () => calificaciones.cargarSustitutos(1)],
    ['consultar sustitutos', () => calificaciones.consultarCargaSustitutos(1)],
    ['consultar propuesta', () => sindical.consultaPropuesta('99000001')],
    ['generar propuesta', () => sindical.nuevaPropuesta(1, 1)],
    ['cancelar propuesta', () => sindical.cancelarPropuesta(1)],
    ['imprimir propuesta', () => sindical.generarPdfPropuesta(1)],
    ['actualizar fotografía sindical', () => sindical.actualizarFotogradia(1, 'guid-prueba')],
    ['listar propuestas', () => sindical.consultarPropuestas({})],
    ['exportar propuestas', () => sindical.exportarExcel({})],
  ] as Array<[string, () => Observable<unknown>]>;

  for (const [nombre, ejecutar] of casos) {
    it(`rechaza ${nombre} sin realizar ninguna petición HTTP`, async () => {
      await expectAsync(firstValueFrom(ejecutar())).toBeRejectedWithError(/no está disponible en enfermería/);
      http.expectNone(() => true);
    });
  }

  it('no requiere destinos HTTP de los dos micros excluidos', () => {
    expect('apiCalificaciones' in environment.api).toBeFalse();
    expect('apiSindical' in environment.api).toBeFalse();
  });
});

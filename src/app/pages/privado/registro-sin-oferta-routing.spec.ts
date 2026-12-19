import {TestBed} from '@angular/core/testing';
import {provideRouter, Router, Routes} from '@angular/router';
import {PrivadoRoutingModule} from './privado-routing.module';
import {NAV} from '@utils/url-global';

describe('Rutas de registro sin oferta laboral', () => {
  let rutas: Routes;

  beforeEach(() => {
    TestBed.configureTestingModule({imports: [PrivadoRoutingModule], providers: [provideRouter([])]});
    rutas = TestBed.inject(Router).config.flatMap(ruta => ruta.children ?? []);
  });

  it('resuelve el registro sin consultar oferta laboral', () => {
    const registro = rutas.find(ruta => ruta.path === NAV.home);
    expect(registro?.resolve?.['respuesta']).toBeDefined();
    expect(registro?.resolve?.['respuesta_oferta']).toBeUndefined();
  });

  it('no registra la URL directa de oferta del aspirante', () => {
    expect(rutas.find(ruta => ruta.path === NAV.ofertaLaboral)).toBeUndefined();
  });

  it('conserva la ruta de asignación', () => {
    expect(rutas.find(ruta => ruta.path === NAV.asignacion)?.component).toBeDefined();
  });
});

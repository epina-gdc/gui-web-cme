import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {firstValueFrom} from 'rxjs';
import {RegistroMedicoService} from './registro-medico.service';
import {RegistroMedicoComponent} from '@pages/publico/pages/registro-medico/registro-medico.component';

describe('RENAPO omitido en enfermería', () => {
  beforeEach(() => TestBed.configureTestingModule({providers: [provideHttpClient(), provideHttpClientTesting()]}));
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('conserva la fachada CURP sin llamadas HTTP a la validación externa', async () => {
    const servicio = TestBed.inject(RegistroMedicoService);
    await expectAsync(firstValueFrom(servicio.getDatosByCurp({curp: 'PRUEBA'})))
      .toBeRejectedWithError(/no está disponible en enfermería/);
    TestBed.inject(HttpTestingController).expectNone(() => true);
  });

  it('el botón histórico CURP no consulta RENAPO ni evalúa reingreso', () => {
    const componente = Object.create(RegistroMedicoComponent.prototype) as RegistroMedicoComponent;
    const alerta = jasmine.createSpyObj('AlertService', ['alerta']);
    componente['_alertServices'] = alerta;
    const reingreso = spyOn<any>(componente, 'evaluarReingreso');
    componente.usuarioValidado = true;
    componente.btnValidarCurp();
    expect(componente.usuarioValidado).toBeFalse();
    expect(reingreso).not.toHaveBeenCalled();
    expect(alerta.alerta).toHaveBeenCalledWith('El registro de enfermería requiere validación por matrícula.');
    TestBed.inject(HttpTestingController).expectNone(() => true);
  });
});

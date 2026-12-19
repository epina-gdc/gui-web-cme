import {TestBed} from '@angular/core/testing';
import {ActivatedRouteSnapshot, provideRouter, Router, RouterStateSnapshot, UrlTree} from '@angular/router';
import {firstValueFrom, Observable, of} from 'rxjs';
import {AuthService} from '@services/auth.service';
import {medicoGuard} from './medico.guard';

describe('Acceso al registro por perfil configurado', () => {
  let autenticacion: {checkAuthStatus: jasmine.Spy; usuarioSesion: any};
  beforeEach(() => {
    autenticacion = {checkAuthStatus: jasmine.createSpy().and.returnValue(of(true)), usuarioSesion: null};
    TestBed.configureTestingModule({providers: [provideRouter([]), {provide: AuthService, useValue: autenticacion}]});
  });
  async function resultado(): Promise<boolean | UrlTree> {
    return firstValueFrom(TestBed.runInInjectionContext(() => medicoGuard({} as ActivatedRouteSnapshot,
      {} as RouterStateSnapshot)) as Observable<boolean | UrlTree>);
  }
  for (const perfil of [14, 15]) {
    it('permite al aspirante de enfermería ' + perfil + ' sin depender de la lista médica histórica', async () => {
      autenticacion.usuarioSesion = {idPerfil: perfil, indMedico: 1, modulos: [], url: ''};
      expect(await resultado()).toBeTrue();
    });
  }
  it('conserva acceso del administrador', async () => {
    autenticacion.usuarioSesion = {idPerfil: 1, indMedico: 0};
    expect(await resultado()).toBeTrue();
  });
  it('conserva la redirección del verificador a su bandeja', async () => {
    autenticacion.usuarioSesion = {idPerfil: 4, indMedico: 0};
    expect(TestBed.inject(Router).serializeUrl(await resultado() as UrlTree)).toBe('/privado/verificacion-documentos');
  });
  it('rechaza un perfil desconocido sin indicador de aspirante', async () => {
    autenticacion.usuarioSesion = {idPerfil: 1000, indMedico: 0};
    expect(TestBed.inject(Router).serializeUrl(await resultado() as UrlTree)).toBe('/privado/config-erronea');
  });
  it('no concede acceso con sesión no autenticada', async () => {
    autenticacion.checkAuthStatus.and.returnValue(of(false));
    expect(await resultado()).toBeFalse();
  });
  it('mantiene el destino configurado de un operativo fuera del registro', async () => {
    autenticacion.usuarioSesion = {idPerfil: 8, indMedico: 0, url: 'asignacion-plazas'};
    expect(TestBed.inject(Router).serializeUrl(await resultado() as UrlTree)).toBe('/privado/asignacion-plazas');
  });
});

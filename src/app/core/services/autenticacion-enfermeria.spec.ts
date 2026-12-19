import {TestBed, fakeAsync, tick} from '@angular/core/testing';
import {FormBuilder} from '@angular/forms';
import {provideHttpClient, HttpHandler, HttpRequest, HttpResponse, HttpHeaders} from '@angular/common/http';
import {provideHttpClientTesting} from '@angular/common/http/testing';
import {ActivatedRoute, Router} from '@angular/router';
import {Subject, of} from 'rxjs';
import {UserIdleService} from 'angular-user-idle';
import {ConfirmationService} from 'primeng/api';
import {AuthService} from './auth.service';
import {UserService} from './user.service';
import {AlertService} from './alert.service';
import {SvgAnimationService} from './svg-animation.service';
import {RecuperacionCredencialesService} from './recuperacion-credenciales.service';
import {JwtInterceptorService} from '../interceptors/autentication.interceptor';
import {CME_TOKEN} from '@utils/constants';
import {TIEMPO_MAXIMO_SESION} from '@utils/tokens';
import {RecuperarCuentaComponent} from '@pages/publico/pages/recuperar-cuenta/recuperar-cuenta.component';
import {CambioContraseniaComponent} from '@pages/publico/pages/cambio-contrasenia/cambio-contrasenia.component';

describe('Sesión de enfermería', () => {
  let timeout: Subject<number>;
  let router: {url: string; navigate: jasmine.Spy};

  function token(exp: number): string {
    return btoa(JSON.stringify({alg: 'HS256', typ: 'JWT'})) + '.' + btoa(JSON.stringify({
      exp, idUsuario: 81, idPerfil: 91, cveMatricula: '99381830', refFolio: 'ANTERIOR', modulos: []
    })) + '.firma';
  }

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    timeout = new Subject<number>();
    router = {url: '/publico/crear-cuenta', navigate: jasmine.createSpy('navigate').and.resolveTo(true)};
    TestBed.configureTestingModule({providers: [provideHttpClient(), provideHttpClientTesting(), UserService,
      {provide: Router, useValue: router}, {provide: SvgAnimationService, useValue: {destroy: () => {}}},
      {provide: TIEMPO_MAXIMO_SESION, useValue: {tiempoMaximoInactividad: 600, mostrarAlertaCuandoFalten: 60}},
      {provide: UserIdleService, useValue: {startWatching: () => {}, stopWatching: () => {}, resetTimer: () => {},
        onTimerStart: () => new Subject<number>(), onTimeout: () => timeout}}
    ]});
  });

  afterEach(() => {localStorage.clear(); sessionStorage.clear();});

  it('restaura matrícula y descarta folio de un token de sesión anterior', () => {
    const auth = TestBed.inject(AuthService);
    const usuario = auth.obtenerUsuarioDePayload(token(Math.floor(Date.now() / 1000) + 3600));
    expect(usuario.cveMatricula).toBe('99381830');
    expect(usuario.refFolio).toBe('');
  });

  it('no restaura una sesión vencida', () => {
    localStorage.setItem(CME_TOKEN, token(Math.floor(Date.now() / 1000) - 60));
    const auth = TestBed.inject(AuthService);
    expect(auth.usuarioSesion).toBeNull();
    expect(localStorage.getItem(CME_TOKEN)).toBeNull();
    expect(router.navigate).toHaveBeenCalled();
  });

  it('no restaura un token malformado', () => {
    localStorage.setItem(CME_TOKEN, 'no-es-jwt');
    expect(TestBed.inject(AuthService).usuarioSesion).toBeNull();
    expect(localStorage.getItem(CME_TOKEN)).toBeNull();
  });

  it('cierra sesión limpiando usuario, almacenamiento y temporizador', () => {
    const auth = TestBed.inject(AuthService);
    auth.settearSession(token(Math.floor(Date.now() / 1000) + 3600));
    sessionStorage.setItem('registroMedico', 'datos anteriores');
    auth.cerrarSesion();
    expect(auth.usuarioSesion).toBeNull();
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('no acumula cierres de sesión al iniciar dos veces el temporizador', () => {
    const auth = TestBed.inject(AuthService);
    const jwt = token(Math.floor(Date.now() / 1000) + 3600);
    auth.settearSession(jwt);
    auth.settearSession(jwt);
    timeout.next(1);
    expect(router.navigate).toHaveBeenCalledTimes(1);
  });

  it('el interceptor conserva el token explícito de recuperación', () => {
    localStorage.setItem(CME_TOKEN, 'sesion-vencida-o-invalida');
    const auth = jasmine.createSpyObj<AuthService>('AuthService', ['cerrarSesion']);
    const interceptor = new JwtInterceptorService(auth, {} as AlertService);
    const request = new HttpRequest('POST', '/auth/cambio-contrasena', {}, {
      headers: new HttpHeaders().set('Authorization', 'Bearer recuperacion')
    });
    const handler = {handle: (req: HttpRequest<unknown>) => {
      expect(req.headers.get('Authorization')).toBe('Bearer recuperacion');
      return of(new HttpResponse({status: 200}));
    }} as HttpHandler;
    interceptor.intercept(request, handler).subscribe();
    expect(auth.cerrarSesion).not.toHaveBeenCalled();
  });
});

describe('Recuperación y cambio de contraseña', () => {
  let service: jasmine.SpyObj<RecuperacionCredencialesService>;
  let alertas: jasmine.SpyObj<AlertService>;
  let router: jasmine.SpyObj<Router>;
  let route: {snapshot: {queryParams: {token?: string}}};

  beforeEach(() => {
    service = jasmine.createSpyObj('RecuperacionCredencialesService', ['solicitarCambioPass', 'cambiarPass']);
    alertas = jasmine.createSpyObj('AlertService', ['exito', 'error', 'alerta']);
    router = jasmine.createSpyObj('Router', ['navigate']);
    route = {snapshot: {queryParams: {token: 'recuperacion'}}};
    TestBed.configureTestingModule({providers: [FormBuilder,
      {provide: RecuperacionCredencialesService, useValue: service},
      {provide: AlertService, useValue: alertas}, {provide: Router, useValue: router},
      {provide: ActivatedRoute, useValue: route}
    ]});
  });

  function recuperar(): RecuperarCuentaComponent {
    const component = TestBed.runInInjectionContext(() => new RecuperarCuentaComponent({} as ConfirmationService));
    component.formRecuperarCuenta.setValue({curp: 'LOSA900101MDFPTR01', correoPersonal: 'enfermeria@example.test'});
    return component;
  }

  it('no muestra éxito ni navega si el backend rechaza la recuperación', () => {
    service.solicitarCambioPass.and.returnValue(of({exito: false, mensaje: 'Correo no enviado'}));
    recuperar().recuperarContrasenia();
    expect(alertas.error).toHaveBeenCalledWith('Correo no enviado');
    expect(alertas.exito).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('navega a la ruta real de login al solicitar recuperación correctamente', fakeAsync(() => {
    service.solicitarCambioPass.and.returnValue(of({exito: true, mensaje: 'Solicitud enviada'}));
    recuperar().recuperarContrasenia();
    expect(router.navigate).toHaveBeenCalledWith(['/publico/inicio-sesion']);
    tick(700);
    expect(alertas.exito).toHaveBeenCalled();
  }));

  it('no envía cambio de contraseña sin token', () => {
    route.snapshot.queryParams = {};
    const component = TestBed.runInInjectionContext(() => new CambioContraseniaComponent());
    component.registroForm.setValue({nuevaContrasena: 'Prueba123!', confirmarContrasena: 'Prueba123!'});
    component.cambiarPassword();
    expect(component.solicitarNuevoCodigo).toBeTrue();
    expect(service.cambiarPass).not.toHaveBeenCalled();
  });

  it('muestra opción de nuevo enlace para token utilizado', () => {
    service.cambiarPass.and.returnValue(of({exito: false, mensaje: 'Token utilizado'}));
    const component = TestBed.runInInjectionContext(() => new CambioContraseniaComponent());
    component.registroForm.setValue({nuevaContrasena: 'Prueba123!', confirmarContrasena: 'Prueba123!'});
    component.cambiarPassword();
    expect(component.solicitarNuevoCodigo).toBeTrue();
    expect(router.navigate).not.toHaveBeenCalled();
  });
});

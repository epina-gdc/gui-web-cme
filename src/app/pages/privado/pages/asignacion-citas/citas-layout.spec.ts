import { By } from '@angular/platform-browser';
import { Select } from 'primeng/select';
import { AlertComponent } from '@components/alert/alert.component';
import { TestBed } from '@angular/core/testing';
import { FormBuilder } from '@angular/forms';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { Router } from '@angular/router';
import { ConfirmationService } from 'primeng/api';
import { of, Subject, throwError } from 'rxjs';
import { CargaCitaComponent } from './carga-cita/carga-cita.component';
import { EnvioCitaLayoutComponent } from './envio-cita-layout/envio-cita-layout.component';
import { CitaLayoutService } from '@services/cita-layout.service';
import { CatalogosGeneralesService } from '@services/catalogos-generales.service';
import { RegistroMedicoService } from '@services/registro-medico.service';
import { AlertService } from '@services/alert.service';
import { AuthService } from '@services/auth.service';
import { DocumentoService } from '@services/documentos.service';
import { ConvocatoriaService } from '@services/convocatoria.service';
import { AsistenciaExtraordinariaService } from '@services/asistencia-extraordinaria.service';
import { Mensajes } from '@utils/mensajes';
import { ResumenCargaCita } from '@models/cita-layout.interface';

describe('Carga y envío de citas desde layout', () => {
  let servicio: jasmine.SpyObj<CitaLayoutService>;
  let alertas: jasmine.SpyObj<AlertService>;
  const resumen = (): ResumenCargaCita => ({ totalAspirantes: 0, totalProgramados: 0, aspirantesSinCita: [], ultimaCarga: null, cargaVigente: null, historial: [], citas: [], errores: [], puedeCargar: true, motivoBloqueo: null, enviadas: 0, pendientes: 0, fallidas: 0, inciertas: 0, enProceso: 0 });
  beforeEach(() => {
    servicio = jasmine.createSpyObj('CitaLayoutService', ['consultar', 'cargar', 'enviar']);
    servicio.consultar.and.returnValue(of({ exito: true, mensaje: '', respuesta: resumen() }));
    alertas = jasmine.createSpyObj('AlertService', ['error', 'exito', 'alerta']);
    spyOn(CargaCitaComponent.prototype, 'ngOnInit').and.stub();
    spyOn(EnvioCitaLayoutComponent.prototype, 'ngOnInit').and.stub();
    TestBed.configureTestingModule({ imports: [CargaCitaComponent, EnvioCitaLayoutComponent, AlertComponent], providers: [
      provideNoopAnimations(), FormBuilder,
      { provide: CitaLayoutService, useValue: servicio }, { provide: AlertService, useValue: alertas },
      ...[Router, CatalogosGeneralesService, RegistroMedicoService, AuthService, DocumentoService, ConvocatoriaService, AsistenciaExtraordinariaService, Mensajes].map(provide => ({ provide, useValue: {} })),
    ] });
  });
  it('renderiza diseño de carga con textos de citas y omite totales de plazas', () => {
    const f = TestBed.createComponent(CargaCitaComponent); f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Carga de layout de citas');
    expect(f.nativeElement.textContent).not.toContain('Plazas ofertadas');
    expect(f.nativeElement.textContent).not.toContain('Historial de cargas');
    expect(f.nativeElement.textContent).not.toContain('Aspirantes con cita programada');
  });
  it('bloquea adjuntar hasta obtener validación positiva del servidor', () => {
    const c = TestBed.createComponent(CargaCitaComponent).componentInstance;
    c.form.controls.convocatoria.setValue(1); expect(c.puedeAdjuntarArchivo()).toBeFalse();
    c.resumen.set(resumen()); expect(c.puedeAdjuntarArchivo()).toBeTrue();
    c.resumen.set({ ...resumen(), puedeCargar: false }); expect(c.puedeAdjuntarArchivo()).toBeFalse();
  });
  it('descarta respuesta tardía de otra convocatoria', () => {
    const respuesta = new Subject<any>(); servicio.consultar.and.returnValue(respuesta);
    const c = TestBed.createComponent(CargaCitaComponent).componentInstance;
    c.form.controls.convocatoria.setValue(1); c.consultar(1); c.form.controls.convocatoria.setValue(2);
    respuesta.next({ exito: true, respuesta: resumen() }); expect(c.resumen()).toBeNull();
  });
  it('falla cerrada si no logra consultar la carga', () => {
    servicio.consultar.and.returnValue(throwError(() => new Error('red')));
    const c = TestBed.createComponent(CargaCitaComponent).componentInstance;
    c.form.controls.convocatoria.setValue(1); c.consultar();
    expect(c.puedeAdjuntarArchivo()).toBeFalse(); expect(alertas.error).toHaveBeenCalled();
  });
  it('no carga antes de confirmar el modal y cancelar no escribe', () => {
    const f = TestBed.createComponent(CargaCitaComponent); const c = f.componentInstance;
    c.form.controls.convocatoria.setValue(1); c.resumen.set(resumen());
    const confirmar = spyOn(f.debugElement.injector.get(ConfirmationService), 'confirm');
    c.prepararArchivo(new File(['xlsx'], 'citas.xlsx'));
    expect(confirmar).toHaveBeenCalled(); expect(servicio.cargar).not.toHaveBeenCalled();
    confirmar.calls.mostRecent().args[0].reject!(); expect(c.archivoSeleccionado()).toBeNull();
  });
  it('muestra errores por fila/columna sin ocultar el aviso de rechazo total', () => {
    const f = TestBed.createComponent(CargaCitaComponent);
    f.componentInstance.resumen.set({ ...resumen(), errores: [{ hoja: 'Citas', fila: 8, columna: 'AR', codigo: 'ERROR', mensaje: 'Especialidad no coincide' }] });
    f.detectChanges(); expect(f.nativeElement.textContent).toContain('Especialidad no coincide'); expect(f.nativeElement.textContent).toContain('Se rechazó todo el archivo');
  });
  it('el mismo botón solicita recuperación sin bloquear otras pendientes por una incierta', () => {
    const c = TestBed.createComponent(EnvioCitaLayoutComponent).componentInstance;
    c.resumen.set({ ...resumen(), pendientes: 2 }); expect(c.puedeEnviar()).toBeFalse();
    const conCarga = { ...resumen(), cargaVigente: { idControlCargaCita: 1 } as any, pendientes: 2, totalAspirantes: 2, totalProgramados: 2 };
    c.resumen.set(conCarga); expect(c.puedeEnviar()).toBeTrue();
    c.resumen.set({ ...conCarga, inciertas: 1 }); expect(c.puedeEnviar()).toBeTrue();
    c.resumen.set({ ...conCarga, pendientes: 0, enProceso: 1 }); expect(c.puedeEnviar()).toBeTrue();
    c.resumen.set({ ...conCarga, pendientes: 0, inciertas: 2 }); expect(c.puedeEnviar()).toBeFalse();
  });
  it('no ofrece reenviar cuando todas están aceptadas', () => {
    const c = TestBed.createComponent(EnvioCitaLayoutComponent).componentInstance;
    c.resumen.set({ ...resumen(), cargaVigente: {} as any, enviadas: 2 }); expect(c.puedeEnviar()).toBeFalse();
  });
  it('actualiza porcentaje con respuestas sucesivas del proceso asíncrono', () => {
    const f = TestBed.createComponent(EnvioCitaLayoutComponent); const c = f.componentInstance;
    const base = { ...resumen(), citas: [{}, {}, {}, {}] as any, totalAspirantes: 4, totalProgramados: 4, pendientes: 4 };
    c.resumen.set(base); f.detectChanges(); expect(c.porcentajeAvance()).toBe(0);
    c.resumen.set({ ...base, enviadas: 1, pendientes: 0, enProceso: 3 }); f.detectChanges();
    expect(c.porcentajeAvance()).toBe(25); expect(f.nativeElement.textContent).toContain('25 %');
    c.resumen.set({ ...base, enviadas: 4, pendientes: 0 }); f.detectChanges();
    expect(c.porcentajeAvance()).toBe(100); expect(c.envioCompleto()).toBeTrue();
    expect(f.nativeElement.textContent).toContain('Completado');
  });
  it('100 por ciento procesado con errores no presenta éxito completo', () => {
    const c = TestBed.createComponent(EnvioCitaLayoutComponent).componentInstance;
    c.resumen.set({ ...resumen(), citas: [{}, {}] as any, totalAspirantes: 2, totalProgramados: 2, enviadas: 1, inciertas: 1 });
    expect(c.porcentajeAvance()).toBe(100); expect(c.envioCompleto()).toBeFalse();
  });
  it('recupera tarjetas, barra y fechas del envío anterior con etiquetas de aspirantes', () => {
    const f = TestBed.createComponent(EnvioCitaLayoutComponent);
    f.componentInstance.resumen.set({ ...resumen(), ultimoEnvio: { stpFechaInicio: '2027-01-02T10:30:00', stpFechaFin: null } });
    f.detectChanges(); const t = f.nativeElement.textContent;
    expect(t).toContain('Total de aspirantes'); expect(t).toContain('Última fecha de envío');
    expect(t).toContain('02-01-2027'); expect(t).not.toContain('Médicos');
    expect(f.nativeElement.querySelectorAll('.card-med').length).toBe(1);
    expect(f.nativeElement.querySelector('p-progressbar')).toBeTruthy();
  });

  it('usa sólo elegibles para tarjeta y porcentaje aunque el layout tenga más filas', () => {
    const f = TestBed.createComponent(EnvioCitaLayoutComponent); const c = f.componentInstance;
    c.resumen.set({ ...resumen(), citas: [{}, {}, {}, {}] as any, totalAspirantes: 2, totalProgramados: 2, enviadas: 1, pendientes: 1 });
    f.detectChanges(); expect(c.porcentajeAvance()).toBe(50);
    expect(f.nativeElement.querySelector('.card-num').textContent.trim()).toBe('2');
    c.resumen.set({ ...c.resumen()!, enviadas: 2, pendientes: 0 });
    expect(c.porcentajeAvance()).toBe(100); expect(c.envioCompleto()).toBeTrue();
  });
  it('sin elegibles muestra cero y deshabilita envío aunque existan filas cargadas', () => {
    const c = TestBed.createComponent(EnvioCitaLayoutComponent).componentInstance;
    c.resumen.set({ ...resumen(), cargaVigente: {} as any, citas: [{}, {}] as any });
    expect(c.porcentajeAvance()).toBe(0); expect(c.envioCompleto()).toBeFalse(); expect(c.puedeEnviar()).toBeFalse();
  });

  it('avisa sin layout al seleccionar convocatoria y mantiene el envío bloqueado', () => {
    const c = TestBed.createComponent(EnvioCitaLayoutComponent).componentInstance;
    c.form.controls.convocatoria.setValue(1); c.consultar(true);
    expect(alertas.alerta).toHaveBeenCalledWith('Aún no se ha cargado un layout de citas válido para la convocatoria seleccionada. Realiza la carga en la pestaña Carga de citas.');
    expect(c.puedeEnviar()).toBeFalse();
  });
  it('no avisa si existe layout aunque no tenga elegibles', () => {
    servicio.consultar.and.returnValue(of({ exito: true, mensaje: '', respuesta: { ...resumen(), cargaVigente: {} as any } }));
    const c = TestBed.createComponent(EnvioCitaLayoutComponent).componentInstance;
    c.form.controls.convocatoria.setValue(1); c.consultar(true);
    expect(alertas.alerta).not.toHaveBeenCalled(); expect(c.puedeEnviar()).toBeFalse();
  });
  it('no repite el aviso en las consultas de actualización', () => {
    const c = TestBed.createComponent(EnvioCitaLayoutComponent).componentInstance;
    c.form.controls.convocatoria.setValue(1); c.consultar();
    expect(alertas.alerta).not.toHaveBeenCalled();
  });
  it('descarta avisos de respuestas tardías de otra convocatoria', () => {
    const respuesta = new Subject<any>(); servicio.consultar.and.returnValue(respuesta);
    const c = TestBed.createComponent(EnvioCitaLayoutComponent).componentInstance;
    c.form.controls.convocatoria.setValue(1); c.consultar(true);
    c.form.controls.convocatoria.setValue(2); respuesta.next({ exito: true, respuesta: resumen() });
    expect(alertas.alerta).not.toHaveBeenCalled(); expect(c.resumen()).toBeNull();
  });
  it('un error de consulta no equivale a falta de layout', () => {
    servicio.consultar.and.returnValue(throwError(() => new Error('red')));
    const c = TestBed.createComponent(EnvioCitaLayoutComponent).componentInstance;
    c.form.controls.convocatoria.setValue(1); c.consultar(true);
    expect(alertas.error).toHaveBeenCalled(); expect(alertas.alerta).not.toHaveBeenCalled();
  });

  it('muestra la alerta real al cambiar el selector de convocatoria', () => {
    const alertService = new AlertService();
    TestBed.overrideProvider(AlertService, { useValue: alertService });
    TestBed.overrideProvider(Router, { useValue: { events: new Subject() } });
    const aviso = TestBed.createComponent(AlertComponent); aviso.detectChanges();
    const f = TestBed.createComponent(EnvioCitaLayoutComponent); f.detectChanges();
    f.componentInstance.form.controls.convocatoria.setValue(1);
    f.debugElement.query(By.directive(Select)).componentInstance.onChange.emit({ value: 1 });
    aviso.detectChanges();
    expect(servicio.consultar).toHaveBeenCalledWith(1);
    expect(aviso.nativeElement.textContent).toContain('Aún no se ha cargado un layout de citas válido');
    f.destroy(); aviso.destroy();
  });

  it('cuenta todos los favorables pero calcula avance sobre las citas programadas y bloquea faltantes', () => {
    const f = TestBed.createComponent(EnvioCitaLayoutComponent); const c = f.componentInstance;
    c.resumen.set({ ...resumen(), totalAspirantes: 20, totalProgramados: 10,
      cargaVigente: {} as any, enviadas: 5, pendientes: 5,
      aspirantesSinCita: [{idParticipacion: 99, matricula: '12345678', nombre: 'Prueba pendiente'}] });
    f.detectChanges();
    expect(c.porcentajeAvance()).toBe(50); expect(c.puedeEnviar()).toBeFalse();
    expect(f.nativeElement.querySelector('.card-num').textContent.trim()).toBe('20');
    expect(f.nativeElement.textContent).toContain('12345678');
    expect(f.nativeElement.textContent).toContain('Aspirantes sin cita programada');
    expect(f.nativeElement.querySelector('button.btn-descargar-errores .cme-download')).toBeTruthy();
    expect(f.nativeElement.textContent).toContain('Completa la programación antes de enviar.');
    c.resumen.set({ ...c.resumen()!, aspirantesSinCita: [] }); expect(c.puedeEnviar()).toBeTrue();
  });

  it('oculta aceptados del historial sin alterar los contadores ni perder otros estados', () => {
    const f = TestBed.createComponent(EnvioCitaLayoutComponent); const c = f.componentInstance;
    const intentos = ['ACEPTADO', 'FALLIDO', 'PENDIENTE', 'EN PROCESO', 'INCIERTO'].map((estado, n) => ({
      idIntento: n + 1, idCita: n + 1, numero: 1, destinatario: `prueba${n}@example.com`, estado,
      inicio: null, fin: null, resultado: estado,
    }));
    c.resumen.set({ ...resumen(), intentos, enviadas: 1 }); f.detectChanges();
    expect(c.intentosVisibles().map(i => i.estado)).toEqual(['FALLIDO', 'PENDIENTE', 'EN PROCESO', 'INCIERTO']);
    expect(f.nativeElement.textContent).not.toContain('prueba0@example.com');
    expect(f.nativeElement.textContent).not.toContain('Historial de intentos');
    expect(f.nativeElement.textContent).not.toContain('prueba1@example.com');
    expect(c.resumen()!.intentos!.length).toBe(5); expect(c.resumen()!.enviadas).toBe(1);
    c.resumen.set({ ...c.resumen()!, intentos: [intentos[0]] }); f.detectChanges();
    expect(c.intentosVisibles()).toEqual([]);
    expect(f.nativeElement.textContent).not.toContain('Historial de intentos');
  });

  it('al cambiar convocatoria bloqueada muestra alerta de recarga y oculta la leyenda', () => {
    servicio.consultar.and.returnValue(of({ exito: true, mensaje: '', respuesta: { ...resumen(), puedeCargar: false, motivoBloqueo: 'Motivo anterior del servidor' } }));
    const f = TestBed.createComponent(CargaCitaComponent); f.detectChanges();
    f.componentInstance.form.controls.convocatoria.setValue(1);
    f.debugElement.query(By.directive(Select)).componentInstance.onChange.emit({ value: 1 }); f.detectChanges();
    expect(alertas.alerta).toHaveBeenCalledWith('La convocatoria tiene citas enviadas. No se permite recargar layout');
    expect(f.componentInstance.puedeAdjuntarArchivo()).toBeFalse();
    expect(f.nativeElement.textContent).not.toContain('Motivo anterior del servidor');
  });
  it('no alerta de recarga si se permite cargar ni durante consultas de actualización', () => {
    const c = TestBed.createComponent(CargaCitaComponent).componentInstance;
    c.form.controls.convocatoria.setValue(1); c.consultar(1, true);
    expect(alertas.alerta).not.toHaveBeenCalled();
    servicio.consultar.and.returnValue(of({ exito: true, mensaje: '', respuesta: { ...resumen(), puedeCargar: false } }));
    c.consultar(); expect(alertas.alerta).not.toHaveBeenCalled();
  });
  it('ignora alerta de recarga de una convocatoria que dejó de estar seleccionada', () => {
    const respuesta = new Subject<any>(); servicio.consultar.and.returnValue(respuesta);
    const c = TestBed.createComponent(CargaCitaComponent).componentInstance;
    c.form.controls.convocatoria.setValue(1); c.consultar(1, true); c.form.controls.convocatoria.setValue(2);
    respuesta.next({ exito: true, respuesta: { ...resumen(), puedeCargar: false } });
    expect(alertas.alerta).not.toHaveBeenCalled();
  });

});

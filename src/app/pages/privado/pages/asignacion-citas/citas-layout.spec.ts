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
  const resumen = (): ResumenCargaCita => ({ totalAspirantes: 0, ultimaCarga: null, cargaVigente: null, historial: [], citas: [], errores: [], puedeCargar: true, motivoBloqueo: null, enviadas: 0, pendientes: 0, fallidas: 0, inciertas: 0, enProceso: 0 });
  beforeEach(() => {
    servicio = jasmine.createSpyObj('CitaLayoutService', ['consultar', 'cargar', 'enviar']);
    servicio.consultar.and.returnValue(of({ exito: true, mensaje: '', respuesta: resumen() }));
    alertas = jasmine.createSpyObj('AlertService', ['error', 'exito']);
    spyOn(CargaCitaComponent.prototype, 'ngOnInit').and.stub();
    spyOn(EnvioCitaLayoutComponent.prototype, 'ngOnInit').and.stub();
    TestBed.configureTestingModule({ imports: [CargaCitaComponent, EnvioCitaLayoutComponent], providers: [
      provideNoopAnimations(), FormBuilder,
      { provide: CitaLayoutService, useValue: servicio }, { provide: AlertService, useValue: alertas },
      ...[Router, CatalogosGeneralesService, RegistroMedicoService, AuthService, DocumentoService, ConvocatoriaService, AsistenciaExtraordinariaService, Mensajes].map(provide => ({ provide, useValue: {} })),
    ] });
  });
  it('renderiza diseño de carga con textos de citas y omite totales de plazas', () => {
    const f = TestBed.createComponent(CargaCitaComponent); f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Carga de layout de citas');
    expect(f.nativeElement.textContent).not.toContain('Plazas ofertadas');
    expect(f.nativeElement.textContent).toContain('Historial de cargas');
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
    const conCarga = { ...resumen(), cargaVigente: { idControlCargaCita: 1 } as any, pendientes: 2, totalAspirantes: 2 };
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
    const base = { ...resumen(), citas: [{}, {}, {}, {}] as any, totalAspirantes: 4, pendientes: 4 };
    c.resumen.set(base); f.detectChanges(); expect(c.porcentajeAvance()).toBe(0);
    c.resumen.set({ ...base, enviadas: 1, pendientes: 0, enProceso: 3 }); f.detectChanges();
    expect(c.porcentajeAvance()).toBe(25); expect(f.nativeElement.textContent).toContain('25 %');
    c.resumen.set({ ...base, enviadas: 4, pendientes: 0 }); f.detectChanges();
    expect(c.porcentajeAvance()).toBe(100); expect(c.envioCompleto()).toBeTrue();
    expect(f.nativeElement.textContent).toContain('Completado');
  });
  it('100 por ciento procesado con errores no presenta éxito completo', () => {
    const c = TestBed.createComponent(EnvioCitaLayoutComponent).componentInstance;
    c.resumen.set({ ...resumen(), citas: [{}, {}] as any, totalAspirantes: 2, enviadas: 1, inciertas: 1 });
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
    c.resumen.set({ ...resumen(), citas: [{}, {}, {}, {}] as any, totalAspirantes: 2, enviadas: 1, pendientes: 1 });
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

});

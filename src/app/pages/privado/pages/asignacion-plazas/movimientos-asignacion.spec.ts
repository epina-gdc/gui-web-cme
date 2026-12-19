import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { InfoAspiranteComponent } from './components/info-aspirante/info-aspirante.component';
import { DesasignacionPlazaComponent } from '../desasignacion-plaza/desasignacion-plaza.component';
import { AsignacionPlazaService } from '@services/asignacion-plaza.service';
import { CatalogosGeneralesService } from '@services/catalogos-generales.service';
import { DocumentoService } from '@services/documentos.service';
import { VerificacionDocsService } from '@services/verificacion-docs.service';
import { EstadoOfertaService } from '@services/estado-oferta.service';
import { AlertService } from '@services/alert.service';

describe('Movimientos de asignación: confirmar y cancelar', () => {
  let servicio: jasmine.SpyObj<AsignacionPlazaService>;
  beforeEach(() => {
    servicio = jasmine.createSpyObj('AsignacionPlazaService', ['asignarPlaza', 'desasignarPlaza']);
    TestBed.configureTestingModule({ imports: [InfoAspiranteComponent, DesasignacionPlazaComponent], providers: [
      { provide: AsignacionPlazaService, useValue: servicio },
      { provide: EstadoOfertaService, useValue: { notificarRefreshPlazas: () => {} } },
      { provide: AlertService, useValue: { exito: () => {}, error: () => {} } },
      ...[CatalogosGeneralesService, DocumentoService, VerificacionDocsService].map(provide => ({ provide, useValue: {} })),
    ] });
  });
  it('cancelar rechazo cierra el diálogo sin enviar una solicitud', () => {
    const c = TestBed.createComponent(InfoAspiranteComponent).componentInstance;
    const cerrar = spyOn(c.confirmacionService, 'close'); c.cancelarConfirmacion();
    expect(cerrar).toHaveBeenCalled(); expect(servicio.asignarPlaza).not.toHaveBeenCalled();
  });
  it('no confirma rechazo sin motivo', () => {
    const c = TestBed.createComponent(InfoAspiranteComponent).componentInstance;
    c.confirmarRechazo(); expect(servicio.asignarPlaza).not.toHaveBeenCalled();
  });
  it('un doble clic en rechazo sólo envía una solicitud con su motivo', () => {
    const pendiente = new Subject<any>(); servicio.asignarPlaza.and.returnValue(pendiente);
    const c = TestBed.createComponent(InfoAspiranteComponent).componentInstance;
    c.idUsuario = 11; c.asignacion = { datosGenerales: { idUsuario: 11, idParticipacion: 406, idOrigenParticipacion: 1 } } as any;
    c.motivoSeleccionado = '1'; c.confirmarRechazo(); c.confirmarRechazo();
    expect(servicio.asignarPlaza).toHaveBeenCalledTimes(1);
    expect(servicio.asignarPlaza.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ idUsuario: 11, idTipoAsignacionPlaza: 5, idMotivoRechazo: 1 }));
    pendiente.next({ exito: true }); pendiente.complete(); expect(c.isSaving).toBeFalse();
  });
  it('cancelar el modal de cancelación no desasigna', () => {
    const c = TestBed.createComponent(DesasignacionPlazaComponent).componentInstance;
    c.ngOnInit(); c.modalVisible = true; c.cancelarModal();
    expect(c.modalVisible).toBeFalse(); expect(servicio.desasignarPlaza).not.toHaveBeenCalled();
  });
  it('no desasigna si no se eligió motivo', () => {
    const c = TestBed.createComponent(DesasignacionPlazaComponent).componentInstance;
    c.ngOnInit(); c.busqueda = { asignacionMedico: { id: 90 } } as any; c.confirmarDesasignacion();
    expect(servicio.desasignarPlaza).not.toHaveBeenCalled();
  });
  it('un doble clic en cancelación sólo envía una desasignación', () => {
    const pendiente = new Subject<any>(); servicio.desasignarPlaza.and.returnValue(pendiente);
    const c = TestBed.createComponent(DesasignacionPlazaComponent).componentInstance;
    c.ngOnInit(); c.busqueda = { asignacionMedico: { id: 90 } } as any;
    c.modalForm.patchValue({ idMotivoDesasignacion: 1 }, { emitEvent: false });
    c.confirmarDesasignacion(); c.confirmarDesasignacion(); expect(servicio.desasignarPlaza).toHaveBeenCalledTimes(1);
    pendiente.next({ exito: true }); pendiente.complete(); expect(c.isSaving).toBeFalse();
  });
});

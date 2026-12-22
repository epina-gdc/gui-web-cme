import { AspirantesSinCitaComponent } from '../aspirantes-sin-cita/aspirantes-sin-cita.component';
import { CommonModule, formatDate } from '@angular/common';
import { ProgressBarModule } from 'primeng/progressbar';
import { AvatarModule } from 'primeng/avatar';
import { ButtonModule } from 'primeng/button';
import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Select } from 'primeng/select';
import { Card } from 'primeng/card';
import { TableModule } from 'primeng/table';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { Subject, timer } from 'rxjs';
import { exhaustMap, filter, finalize, takeUntil, catchError } from 'rxjs/operators';
import { EMPTY } from 'rxjs';
import { GeneralComponent } from '@components/general.component';
import { Convocatoria } from '@models/convocatoria.interface';
import { ResumenCargaCita } from '@models/cita-layout.interface';
import { TipoDropdown } from '@models/tipo-dropdown.interface';
import { CitaLayoutService } from '@services/cita-layout.service';

@Component({
  selector: 'app-envio-cita-layout', standalone: true,
  imports: [AspirantesSinCitaComponent, CommonModule, ReactiveFormsModule, Select, Card, ConfirmDialog, TableModule, ProgressBarModule, AvatarModule, ButtonModule],
  providers: [ConfirmationService], templateUrl: './envio-cita-layout.component.html',
  styleUrl: './envio-cita-layout.component.scss',
})
export class EnvioCitaLayoutComponent extends GeneralComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly servicio = inject(CitaLayoutService);
  private readonly confirmacion = inject(ConfirmationService);
  private readonly destroy$ = new Subject<void>();
  form = this.fb.group({ convocatoria: [null as number | null] });
  options: TipoDropdown[] = [];
  resumen = signal<ResumenCargaCita | null>(null);
  intentosVisibles = computed(() => (this.resumen()?.intentos ?? []).filter(intento =>
    ['FALLIDO', 'PENDIENTE', 'EN PROCESO', 'INCIERTO'].includes(intento.estado.trim().toUpperCase())));

  enviando = signal(false);
  consultando = signal(false);

  porcentajeAvance(): number {
    const r = this.resumen();
    const total = r?.totalProgramados ?? 0;
    if (!r || !total) return 0;
    const procesadas = r.enviadas + r.fallidas + r.inciertas;
    // Evitar mostrar100 por redondeo mientras aún hay citas pendientes.
    return procesadas >= total ? 100 : Math.min(99, Math.floor(procesadas * 100 / total));
  }
  envioCompleto(): boolean {
    const r = this.resumen();
    return !!r && r.totalProgramados > 0 && r.enviadas === r.totalProgramados && r.aspirantesSinCita.length === 0 && !r.enProceso && !r.inciertas && !r.fallidas;
  }
  fechaEnvio(tipo: 'inicio' | 'fin', formato: string): string {
    const control = this.resumen()?.ultimoEnvio;
    const fecha = tipo === 'inicio' ? control?.stpFechaInicio : control?.stpFechaFin;
    return fecha ? formatDate(fecha, formato, 'en-US') : '-';
  }

  ngOnInit(): void {
    this._CatalogoGenService.getConvocatorias().pipe(takeUntil(this.destroy$)).subscribe({
      next: r => this.options = ((r.respuesta ?? []) as Convocatoria[]).map(c => ({ value: c.idConvocatoria, label: c.desConvocatoria })),
      error: () => this._alertServices.error('No fue posible consultar convocatorias.'),
    });
    this.form.controls.convocatoria.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(() => { this.resumen.set(null); });
    timer(5000, 5000).pipe(
      // Consultar también tras un error de red para recuperar el avance del proceso asíncrono.
      filter(() => !!this.form.controls.convocatoria.value && !this.enviando() && !this.consultando()),
      exhaustMap(() => {
        const id = this.form.controls.convocatoria.value!;
        return this.servicio.consultar(id).pipe(filter(() => this.form.controls.convocatoria.value === id), catchError(() => EMPTY));
      }), takeUntil(this.destroy$),
    ).subscribe(r => { if (r.exito) this.resumen.set(r.respuesta); });
  }
  consultar(mostrarAlertaSinLayout = false): void {
    const id = this.form.controls.convocatoria.value; if (!id) return;
    this.consultando.set(true);
    this.servicio.consultar(id).pipe(takeUntil(this.destroy$), finalize(() => { if (this.form.controls.convocatoria.value === id) this.consultando.set(false); })).subscribe({
      next: r => {
        if (this.form.controls.convocatoria.value !== id || !r.exito) return;
        this.resumen.set(r.respuesta);
        if (mostrarAlertaSinLayout && !r.respuesta.cargaVigente) {
          this._alertServices.alerta('Aún no se ha cargado un layout de citas válido para la convocatoria seleccionada. Realiza la carga en la pestaña Carga de citas.');
        }
      },
      error: () => { if (this.form.controls.convocatoria.value === id) { this.resumen.set(null); this._alertServices.error('No fue posible consultar las citas.'); } },
    });
  }
  puedeEnviar(): boolean {
    const r = this.resumen();
    // El mismo botón solicita recuperación; el backend excluye cada cita incierta o aún ocupada.
    return !!r?.cargaVigente && r.aspirantesSinCita?.length === 0 && r.totalProgramados > 0 && !this.enviando() && !this.consultando() && (r.pendientes + r.fallidas + r.enProceso) > 0;
  }
  confirmarEnvio(): void {
    if (!this.puedeEnviar()) return;
    const id = this.form.controls.convocatoria.value!;
    this.confirmacion.confirm({ message: '¿Desea enviar las citas pendientes o fallidas? Sólo se enviarán a participantes con registro finalizado y valoración favorable. Las ya aceptadas no se reenvían.',
      header: ' ', acceptLabel: 'Sí, confirmar', rejectLabel: 'Cancelar',
      acceptButtonStyleClass: 'btn-modal-confirmar', rejectButtonStyleClass: 'btn-modal-cancelar',
      accept: () => { if (this.form.controls.convocatoria.value === id && this.puedeEnviar()) this.enviar(id); },
    });
  }
  private enviar(id: number): void {
    this.enviando.set(true); this.form.controls.convocatoria.disable({ emitEvent: false });
    this.servicio.enviar(id).pipe(takeUntil(this.destroy$), finalize(() => {
      this.enviando.set(false); this.form.controls.convocatoria.enable({ emitEvent: false }); this.consultar();
    })).subscribe({
      next: r => { if (r.exito) this._alertServices.exito(r.mensaje); else this._alertServices.error(r.mensaje); },
      error: e => this._alertServices.error(e?.error?.mensaje || 'No se confirmó el inicio. Consulta el estado antes de reintentar.'),
    });
  }
  ngOnDestroy(): void { this.destroy$.next(); this.destroy$.complete(); }
}

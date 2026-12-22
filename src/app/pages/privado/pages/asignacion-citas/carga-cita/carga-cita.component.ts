import { AspirantesSinCitaComponent } from '../aspirantes-sin-cita/aspirantes-sin-cita.component';
import { CommonModule } from '@angular/common';
import { Component, ElementRef, inject, OnDestroy, OnInit, signal, ViewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Card } from 'primeng/card';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { Select } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { Subject } from 'rxjs';
import { finalize, takeUntil } from 'rxjs/operators';
import { GeneralComponent } from '@components/general.component';
import { Convocatoria } from '@models/convocatoria.interface';
import { ErrorCargaCita, ResumenCargaCita } from '@models/cita-layout.interface';
import { TipoDropdown } from '@models/tipo-dropdown.interface';
import { CitaLayoutService } from '@services/cita-layout.service';

@Component({
  selector: 'app-carga-cita',
  standalone: true,
  imports: [AspirantesSinCitaComponent, Card, CommonModule, ConfirmDialog, ReactiveFormsModule, Select, TableModule],
  templateUrl: './carga-cita.component.html',
  styleUrl: './carga-cita.component.scss',
  providers: [ConfirmationService],
})
export class CargaCitaComponent extends GeneralComponent implements OnInit, OnDestroy {
  @ViewChild('fileInput') fileInput?: ElementRef<HTMLInputElement>;
  private readonly fb = inject(FormBuilder);
  private readonly servicio = inject(CitaLayoutService);
  private readonly confirmacion = inject(ConfirmationService);
  private readonly destroy$ = new Subject<void>();
  form = this.fb.group({ convocatoria: [null as number | null, Validators.required] });
  options: TipoDropdown[] = [];
  resumen = signal<ResumenCargaCita | null>(null);
  archivoSeleccionado = signal<File | null>(null);
  cargando = signal(false);
  consultando = signal(false);
  arrastrando = signal(false);
  readonly listaImportante = [
    'Un error rechaza todo el archivo. Consulta la hoja, fila, columna y motivo en el detalle.',
    'La recarga sustituye la programación completa de la convocatoria y conserva el historial.',
    'No se permite recargar si hay citas enviadas, reservadas, en proceso, inciertas, asistencias o asignaciones.',
    'El turno corresponde a LUGAR_DRAFT. HORARIO debe indicar inicio y fin.',
  ];

  ngOnInit(): void {
    this._CatalogoGenService.getConvocatorias().pipe(takeUntil(this.destroy$)).subscribe({
      next: r => this.options = ((r?.respuesta ?? []) as Convocatoria[]).map(c => ({ value: c.idConvocatoria, label: c.desConvocatoria })),
      error: () => this._alertServices.error('No fue posible cargar las convocatorias.'),
    });
    this.form.controls.convocatoria.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(id => {
      this.resumen.set(null); this.archivoSeleccionado.set(null);
      // La consulta con aviso se dispara desde onChange del selector.
    });
  }

  consultar(id = this.form.controls.convocatoria.value, mostrarAlertaBloqueo = false): void {
    if (!id) return;
    this.consultando.set(true);
    this.servicio.consultar(id).pipe(takeUntil(this.destroy$), finalize(() => {
      if (this.actual(id)) this.consultando.set(false);
    })).subscribe({
      next: r => {
        if (!this.actual(id) || !r.exito) return;
        this.resumen.set(r.respuesta);
        if (mostrarAlertaBloqueo && r.respuesta.puedeCargar === false) {
          this._alertServices.alerta('La convocatoria tiene citas enviadas. No se permite recargar layout');
        }
      },
      error: () => { if (this.actual(id)) { this.resumen.set(null); this._alertServices.error('No fue posible consultar la carga. Vuelve a intentarlo.'); } },
    });
  }

  puedeAdjuntarArchivo(): boolean {
    return !!this.form.controls.convocatoria.value && !this.cargando() && !this.consultando() && this.resumen()?.puedeCargar === true;
  }

  abrirSelectorArchivo(): void { if (this.puedeAdjuntarArchivo()) this.fileInput?.nativeElement.click(); }
  onSeleccionarArchivo(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.prepararArchivo(input.files?.[0] ?? null); input.value = '';
  }
  onDragOver(event: DragEvent): void { event.preventDefault(); if (this.puedeAdjuntarArchivo()) this.arrastrando.set(true); }
  onDragLeave(event: DragEvent): void { event.preventDefault(); this.arrastrando.set(false); }
  onDrop(event: DragEvent): void { event.preventDefault(); this.arrastrando.set(false); this.prepararArchivo(event.dataTransfer?.files?.[0] ?? null); }

  prepararArchivo(archivo: File | null): void {
    if (!archivo || !this.puedeAdjuntarArchivo()) return;
    if (!/\.xlsx?$/i.test(archivo.name) || !archivo.size || archivo.size > 10 * 1024 * 1024 || archivo.name.length > 255) {
      this._alertServices.error('Selecciona un archivo XLS/XLSX no vacío de hasta 10 MB.'); return;
    }
    this.archivoSeleccionado.set(archivo);
    const id = this.form.controls.convocatoria.value!;
    this.confirmacion.confirm({
      message: '¿Está seguro de cargar las citas? Si existe una programación vigente será sustituida al aceptar el archivo completo.',
      header: ' ', acceptLabel: 'Sí, confirmar', rejectLabel: 'Cancelar',
      acceptButtonStyleClass: 'btn-modal-confirmar', rejectButtonStyleClass: 'btn-modal-cancelar',
      accept: () => { if (this.actual(id) && this.puedeAdjuntarArchivo()) this.cargar(id, archivo); },
      reject: () => this.archivoSeleccionado.set(null),
    });
  }

  private cargar(id: number, archivo: File): void {
    this.cargando.set(true); this.form.controls.convocatoria.disable({ emitEvent: false });
    this.servicio.cargar(id, archivo).pipe(takeUntil(this.destroy$), finalize(() => {
      this.cargando.set(false); this.form.controls.convocatoria.enable({ emitEvent: false });
    })).subscribe({
      next: r => {
        if (!this.actual(id)) return;
        this.resumen.set(r.respuesta); this.archivoSeleccionado.set(null);
        if (r.exito) this._alertServices.exito(r.mensaje); else this._alertServices.error(r.mensaje);
      },
      error: e => { this._alertServices.error(e?.error?.mensaje || 'No se pudo confirmar la carga. Consulta el estado antes de volver a cargar.'); this.consultar(id); },
    });
  }

  descargarErroresCarga(): void {
    const errores = this.resumen()?.errores ?? [];
    if (!errores.length) return;
    const limpiar = (v: unknown) => String(v ?? '-').replace(/[\t\r\n]/g, ' ');
    const texto = ['Hoja\tFila\tColumna\tCódigo\tMensaje', ...errores.map((e: ErrorCargaCita) =>
      [e.hoja, e.fila, e.columna, e.codigo, e.mensaje].map(limpiar).join('\t'))].join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff', texto], { type: 'text/plain;charset=utf-8' }));
    const enlace = document.createElement('a'); enlace.href = url; enlace.download = 'ERRORES_CARGA_CITAS.txt';
    enlace.click(); URL.revokeObjectURL(url);
  }
  private actual(id: number): boolean { return this.form.controls.convocatoria.value === id; }
  ngOnDestroy(): void { this.destroy$.next(); this.destroy$.complete(); }
}

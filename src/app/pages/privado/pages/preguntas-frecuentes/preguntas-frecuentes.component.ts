import {Component, inject, OnDestroy, OnInit, signal} from '@angular/core';
import {Card} from 'primeng/card';
import {Subject, finalize, takeUntil} from 'rxjs';
import {CatalogosGeneralesService} from '@services/catalogos-generales.service';
import {AlertService} from '@services/alert.service';
import {PreguntasFrecuentes} from '@models/preguntas-frecuentes.interface';

@Component({
  selector: 'app-preguntas-frecuentes',
  standalone: true,
  imports: [Card],
  templateUrl: './preguntas-frecuentes.component.html',
  // Se conserva el diseño del centro de ayuda anterior.
  styleUrls: ['../oferta-laboral/oferta-laboral.component.scss', './preguntas-frecuentes.component.scss']
})
export class PreguntasFrecuentesComponent implements OnInit, OnDestroy {
  private readonly catalogosService = inject(CatalogosGeneralesService);
  private readonly alertas = inject(AlertService);
  private readonly destroy$ = new Subject<void>();
  preguntas_frecuentes = signal<PreguntasFrecuentes[]>([]);
  cargando = signal(true);

  ngOnInit(): void {
    this.catalogosService.getLstPreguntas().pipe(
      takeUntil(this.destroy$),
      finalize(() => this.cargando.set(false))
    ).subscribe({
      next: respuesta => {
        if (!respuesta.exito) {
          this.alertas.error('No fue posible consultar las preguntas frecuentes.');
          return;
        }
        this.preguntas_frecuentes.set(respuesta.respuesta ?? []);
      },
      error: () => this.alertas.error('No fue posible consultar las preguntas frecuentes.')
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}

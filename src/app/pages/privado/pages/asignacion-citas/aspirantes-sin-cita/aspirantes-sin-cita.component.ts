import { Component, Input } from '@angular/core';
import { Card } from 'primeng/card';
import { TableModule } from 'primeng/table';
import { ResumenCargaCita } from '@models/cita-layout.interface';

@Component({
  selector: 'app-aspirantes-sin-cita', standalone: true,
  imports: [Card, TableModule],
  templateUrl: './aspirantes-sin-cita.component.html',
  styleUrl: './aspirantes-sin-cita.component.scss',
})
export class AspirantesSinCitaComponent {
  @Input() aspirantes: ResumenCargaCita['aspirantesSinCita'] = [];

  descargar(): void {
    const texto = ['Matrícula\tNombre', ...this.aspirantes.map(a => `${a.matricula}\t${a.nombre}`)].join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff', texto], { type: 'text/plain;charset=utf-8' }));
    const enlace = document.createElement('a'); enlace.href = url; enlace.download = 'aspirantes-sin-cita.txt';
    enlace.click(); URL.revokeObjectURL(url);
  }
}

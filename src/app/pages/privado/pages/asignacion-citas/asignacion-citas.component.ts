import { Component } from '@angular/core';
import { TabsModule } from 'primeng/tabs';
import { CargaCitaComponent } from './carga-cita/carga-cita.component';
import { EnvioCitaLayoutComponent } from './envio-cita-layout/envio-cita-layout.component';

@Component({
  selector: 'app-asignacion-citas', standalone: true,
  imports: [TabsModule, CargaCitaComponent, EnvioCitaLayoutComponent],
  templateUrl: './asignacion-citas.component.html',
})
export class AsignacionCitasComponent { tab = 0; }

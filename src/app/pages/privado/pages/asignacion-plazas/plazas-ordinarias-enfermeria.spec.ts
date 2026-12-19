import { TestBed } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { TabsModule } from 'primeng/tabs';
import { InputText } from 'primeng/inputtext';
import { Button } from 'primeng/button';
import { of, Subject } from 'rxjs';
import { AsignacionPlazasComponent } from './asignacion-plazas.component';
import { AsignacionPlazaService } from '@services/asignacion-plaza.service';
import { EstadoOfertaService } from '@services/estado-oferta.service';
import { CatalogosGeneralesService } from '@services/catalogos-generales.service';
import { AlertService } from '@services/alert.service';

describe('Asignación de enfermería: sólo plazas ordinarias', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [AsignacionPlazasComponent], providers: [
      provideNoopAnimations(),
      { provide: AsignacionPlazaService, useValue: {} },
      { provide: EstadoOfertaService, useValue: { refreshPlazas$: new Subject<void>() } },
      { provide: CatalogosGeneralesService, useValue: { getConvocatoriaActiva: () => of({ exito: false }) } },
      { provide: AlertService, useValue: {} },
    ] }).overrideComponent(AsignacionPlazasComponent, { set: {
      imports: [CommonModule, ReactiveFormsModule, TabsModule, InputText, Button], schemas: [NO_ERRORS_SCHEMA],
    } });
  });
  it('conserva la pestaña ordinaria y no renderiza Coplamar ni sustitución', () => {
    const f = TestBed.createComponent(AsignacionPlazasComponent);
    f.componentInstance.exist = true;
    f.componentInstance.busqueda = { datosGenerales: {}, asignacionMedico: null } as any;
    f.detectChanges();
    const html = f.nativeElement as HTMLElement;
    expect(html.textContent).toContain('Plazas ordinarias');
    expect(html.textContent).not.toContain('COPLAMAR');
    expect(html.textContent).not.toContain('Asignación de sustitución');
    expect(html.querySelectorAll('p-tab').length).toBe(1);
    expect(html.querySelector('app-plaza-ordinaria')).not.toBeNull();
    expect(html.querySelector('app-coplamar')).toBeNull();
    expect(html.querySelector('app-asignacion-sustitucion')).toBeNull();
  });
  it('los valores de pestañas anteriores no instancian componentes omitidos', () => {
    const f = TestBed.createComponent(AsignacionPlazasComponent);
    f.componentInstance.exist = true;
    f.componentInstance.busqueda = { datosGenerales: {}, asignacionMedico: null } as any;
    for (const tab of [1, 2]) {
      f.componentInstance.tab = tab; f.detectChanges();
      expect(f.nativeElement.querySelector('app-coplamar')).toBeNull();
      expect(f.nativeElement.querySelector('app-asignacion-sustitucion')).toBeNull();
    }
  });
});

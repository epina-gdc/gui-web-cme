import {TestBed} from '@angular/core/testing';
import {FormBuilder} from '@angular/forms';
import {provideNoopAnimations} from '@angular/platform-browser/animations';
import {ActivatedRoute, Router} from '@angular/router';
import {TableroInformacionAsistenciaComponent} from './tablero-informacion-asistencia.component';
import {TableroInformacionService} from '@services/tablero-informacion.service';
import {CatalogosGeneralesService} from '@services/catalogos-generales.service';
import {RegistroMedicoService} from '@services/registro-medico.service';
import {AlertService} from '@services/alert.service';
import {AuthService} from '@services/auth.service';
import {DocumentoService} from '@services/documentos.service';
import {ConvocatoriaService} from '@services/convocatoria.service';
import {AsistenciaExtraordinariaService} from '@services/asistencia-extraordinaria.service';
import {Mensajes} from '@utils/mensajes';

describe('Tablero de asistencia por perfiles de enfermeria', () => {
  beforeEach(() => {
    spyOn(TableroInformacionAsistenciaComponent.prototype, 'ngOnInit').and.stub();
    TestBed.configureTestingModule({imports: [TableroInformacionAsistenciaComponent], providers: [
      provideNoopAnimations(), FormBuilder,
      ...[ActivatedRoute, Router, TableroInformacionService, CatalogosGeneralesService, RegistroMedicoService,
        AlertService, AuthService, DocumentoService, ConvocatoriaService, AsistenciaExtraordinariaService,
        Mensajes].map(provide => ({provide, useValue: {}}))
    ]});
  });
  it('renderiza nombres y conteos de perfiles sin IDs fijos ni segmentos medicos', () => {
    const fixture = TestBed.createComponent(TableroInformacionAsistenciaComponent);
    const componente = fixture.componentInstance;
    componente.filtroForm = componente.inicializarForm();
    componente.asistencia.set({asistenciaIntExt: [{descripcion: 'Total citados', total: '5',
      conteoInterno: '0', conteoExterno: '0', perfiles: [
        {idPerfil: 941, descripcion: 'Personal de enfermeria especialista', total: '3'},
        {idPerfil: 952, descripcion: 'Personal de enfermeria de jefe de piso', total: '2'}]}],
      diaTurnoAsistenciaCita: [], asistenciaCitaPorHora: [],
      diaTurnoAsistenciaExtraordinaria: [], asistenciaExtraordinariaPorHora: []});
    fixture.detectChanges();
    const texto = fixture.nativeElement.textContent as string;
    expect(texto).toContain('Personal de enfermeria especialista: 3');
    expect(texto).toContain('Personal de enfermeria de jefe de piso: 2');
    expect(texto).not.toContain('Internos:'); expect(texto).not.toContain('Externos:');
  });
  it('tolera respuesta vacia sin reconstruir segmentos medicos', () => {
    const fixture = TestBed.createComponent(TableroInformacionAsistenciaComponent);
    fixture.componentInstance.filtroForm = fixture.componentInstance.inicializarForm();
    expect(() => fixture.detectChanges()).not.toThrow();
    expect(fixture.nativeElement.textContent).not.toContain('Internos:');
  });
});

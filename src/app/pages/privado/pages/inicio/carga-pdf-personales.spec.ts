import {TestBed} from '@angular/core/testing';
import {PrimeNG} from 'primeng/config';
import {FileUpload} from 'primeng/fileupload';
import {UploadDocumentComponent} from '@components/upload-document/upload-document.component';
import {AlertService} from '@services/alert.service';

describe('Carga PDF personal: reglas heredadas', () => {
  let component: UploadDocumentComponent;
  let alertas: jasmine.SpyObj<AlertService>;
  beforeEach(() => {
    alertas = jasmine.createSpyObj('AlertService', ['error']);
    TestBed.configureTestingModule({providers: [{provide: AlertService, useValue: alertas}]});
    component = TestBed.runInInjectionContext(() => new UploadDocumentComponent({} as PrimeNG));
    component.fileUpload = {files: [], clear: jasmine.createSpy('clear')} as unknown as FileUpload;
  });

  it('conserva el límite de cinco MiB y exige extensión y MIME PDF', () => {
    expect(component.maxFileSize).toBe(5242880);
    expect(component.esArchivoValido(new File(['pdf'], 'archivo.PDF', {type: 'application/pdf'}))).toBeTrue();
    expect(component.esArchivoValido(new File(['pdf'], 'archivo.jpg', {type: 'application/pdf'}))).toBeFalse();
    expect(component.esArchivoValido(new File(['pdf'], 'archivo.pdf', {type: 'image/jpeg'}))).toBeFalse();
  });
  it('no emite carga cuando PrimeNG rechaza el tamaño', () => {
    const emitir = spyOn(component.fileSelected, 'emit');
    component.onSelectedFiles({files: [], currentFiles: []});
    expect(emitir).not.toHaveBeenCalled(); expect(alertas.error).toHaveBeenCalled();
  });
  it('conserva el rechazo de nombres mayores de cien caracteres', () => {
    const emitir = spyOn(component.fileSelected, 'emit');
    const archivo = new File(['pdf'], 'a'.repeat(101) + '.pdf', {type: 'application/pdf'});
    component.onSelectedFiles({files: [archivo], currentFiles: [archivo]});
    expect(emitir).not.toHaveBeenCalled(); expect(alertas.error).toHaveBeenCalled();
  });
  it('conserva el evento de eliminación y la limpieza del control', () => {
    const eliminar = spyOn(component.fileRemoved, 'emit');
    component.onRemoveFile(null, 0);
    expect(component.fileUpload.clear).toHaveBeenCalled(); expect(eliminar).toHaveBeenCalledWith([]);
  });
});

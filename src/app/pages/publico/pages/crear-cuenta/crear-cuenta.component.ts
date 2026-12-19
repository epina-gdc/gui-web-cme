import {Component, inject, OnInit, signal} from '@angular/core';
import {FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators} from "@angular/forms"; // Import FormsModule
import {Card} from 'primeng/card';
import {Button} from 'primeng/button';
import {Select} from 'primeng/select';
import {RadioButton, RadioButtonModule} from 'primeng/radiobutton';
import {GeneralComponent} from '@components/general.component';
import {CommonModule} from '@angular/common';
import {RegistroMedico} from '@models/datosMedico';
import {
  CatDocumentoVerificacion,
  CatDocVerifResponse,
  CatPerfil,
  CatSubperfil
} from '@models/catalogoGeneral';
import {BtnRegresarComponent} from '@components/btn-regresar/btn-regresar.component';
import {ConvocatoriaActiva} from '@models/convocatoria.interface';
import {HttpRespuesta} from '@models/http-respuesta.interface';
import {
  construirEncabezadoConvocatoriaActiva,
  filtrarSubperfilesPorPerfil,
  MENSAJE_REGISTRO_CERRADO,
  perfilesConvocatoriaToCatalogo,
  subperfilesConvocatoriaToCatalogo
} from '@utils/convocatoria-activa';

@Component({
  selector: 'app-crear-cuenta',
  imports: [
    Card,
    Button,
    Select,
    ReactiveFormsModule,
    CommonModule,
    RadioButtonModule,
    FormsModule,
    RadioButton,
    BtnRegresarComponent,
  ],
  standalone: true,
  templateUrl: './crear-cuenta.component.html',
  styleUrl: './crear-cuenta.component.scss'
})
export class CrearCuentaComponent extends GeneralComponent implements OnInit {

  fb = inject(FormBuilder)
  form!: FormGroup;
  blnSeleccionado = false;
  tituloConvocatoria = signal('');
  subtituloConvocatoria = signal('');
  registroActivo = signal(false);

  ruta: string = '';
  lstPerfil: Array<CatPerfil> = [];
  lstModalidad: Array<CatSubperfil> = [];
  lstDocumentos: Array<CatDocumentoVerificacion> = [];
  registroMedico!: RegistroMedico;
  blnResidente!: boolean;
  private lstSubperfilesConvocatoria: Array<CatSubperfil> = [];

  private readonly DOCUMENTO_PASAPORTE: string = 'PASAPORTE';

  ngOnInit() {
    this.ruta = this._nav.publico + this._nav.inicioSesion;
    this.registroMedico = new RegistroMedico();
    this.blnResidente = true;
    this.blnSeleccionado = false;
    this.form = this.inicializarForm();
    this.inicializarCambiosFormulario();
    this.bloquearRegistro();
    this.obtenerConvocatoriaActiva();
  }

  getCatalogoDocumento(): void {
    this.lstDocumentos = new Array<CatDocumentoVerificacion>();
    this._CatalogoGenService.getLstDocumentosVerificacion().subscribe((response: CatDocVerifResponse) => {
      if (!response.exito) return;
      this.lstDocumentos = response.respuesta;
    });
  }

  inicializarForm(): FormGroup {
    return this.fb.group({
      perfil: ['', [Validators.required]],
      modalidad: ['', ''],
      documento: ['', ''],
    });
  }

  inicializarCambiosFormulario(): void {
    this.form.controls['perfil'].valueChanges.subscribe(() => {
      this.cambiaPerfil();
    });
  }

  public btnAceptar(): void {
    if (!this.registroActivo()) {
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const documentoVerificacion: string = this.form.controls['documento'].value;

    if (!this.registroMedico.blnInterno) {
      this.registroMedico.desDocumentoVerificacion = documentoVerificacion;

      const documentoEncontrado = this.lstDocumentos.find(
        x => x.desDocumentoVerificacion === documentoVerificacion
      );

      if (documentoEncontrado) {
        this.registroMedico.documentoVerif = documentoEncontrado;
      }

      this.registroMedico.blnPasaporte = documentoVerificacion === this.DOCUMENTO_PASAPORTE;
      // El caso CURP es implícito: si no es PASAPORTE, blnPasaporte debe ser false,
    }

    //console.log("registroMedico es ", this.registroMedico);
    this.saveSession("registroMedico", this.registroMedico);
    void this._router.navigate(['publico/' + this._nav.registroMedico]);
  }


  public cambiaPerfil(): void {
    this.clearCampos();

    this.perfilSeleccionado();
    if (!this.registroMedico.perfil1) {
      this.blnResidente = true;
      this.lstModalidad = [];
      return;
    }

    if (this.registroMedico.blnInterno) {
      this.camposResidente();
    } else {
      this.camposExterno();
    }
    //console.log(this.form);
    //console.log(this.form.valid);
  }

  perfilSeleccionado() {
    this.registroMedico.perfil1 = this.form.controls['perfil'].value;
    const perfil = this.lstPerfil.find((x: { idPerfil: number; }) => x.idPerfil == this.registroMedico.perfil1);

    if (perfil) {
      this.registroMedico.perfil = perfil;
      this.registroMedico.blnInterno = this.esPerfilInterno(perfil);
    }
  }

  private camposResidente() {
    this.clearCampos();
    this.blnResidente = true;
    this.lstModalidad = [];
  }

  private camposExterno() {
    
    this.blnResidente = false;
    this.actualizarModalidadesPorPerfil(this.registroMedico.perfil1);
    if (this.lstModalidad.length > 0) {
      this.form.controls['modalidad'].setValidators([Validators.required]);
      this.form.controls['modalidad'].updateValueAndValidity();
    }
   
    this.getCatalogoDocumento();
 
  
    this.form.controls['documento'].setValidators([Validators.required]);
  
    this.form.controls['documento'].updateValueAndValidity();
  }

  private clearCampos() {
    this.form.controls['modalidad'].setValue(null);
    this.form.controls['modalidad'].setValidators([]);
    this.form.controls['documento'].setValidators([]);
    this.form.controls['modalidad'].updateValueAndValidity();
    this.form.controls['documento'].updateValueAndValidity();
  }

  cambiaModalidad() {
    this.registroMedico.modalidad = this.form.controls['modalidad'].value;
    //console.log("hay cambios en el select ", this.registroMedico);
  }

  get mostrarModalidad(): boolean {
    return !this.blnResidente && this.lstModalidad.length > 0;
  }

  private obtenerConvocatoriaActiva(): void {
    this._CatalogoGenService.getConvocatoriaActiva()
      .subscribe({
        next: (response: HttpRespuesta<ConvocatoriaActiva | undefined>) => {
          if (!response.exito || !response.respuesta) {
            this.establecerConvocatoriaDefault();
            if (response.mensaje) {
              this._alertServices.informacion(response.mensaje);
            }
            return;
          }
          this.establecerConvocatoriaActiva(response.respuesta);
        },
        error: (error) => {
          console.log('Error al consultar convocatoria activa', error);
          this.establecerConvocatoriaDefault();
          this._alertServices.error(error?.error?.mensaje ?? 'No fue posible consultar la convocatoria activa.');
        }
      });
  }

  private establecerConvocatoriaActiva(convocatoria: ConvocatoriaActiva): void {
    const encabezado = construirEncabezadoConvocatoriaActiva(convocatoria);
    this.tituloConvocatoria.set(encabezado.titulo);
    this.subtituloConvocatoria.set(encabezado.subtitulo);
    this.registroActivo.set(encabezado.registroActivo);

    if (!encabezado.registroActivo) {
      this.bloquearRegistro();
      this._alertServices.informacion(MENSAJE_REGISTRO_CERRADO);
      return;
    }

    this.habilitarRegistro();
    this.lstPerfil = perfilesConvocatoriaToCatalogo(convocatoria.perfiles ?? [])
      .filter(perfil => this.esPerfilInterno(perfil));
    this.lstSubperfilesConvocatoria = subperfilesConvocatoriaToCatalogo(convocatoria.subperfiles ?? []);
    this.lstModalidad = [];

    if (this.lstPerfil.length === 1) {
      this.form.controls['perfil'].setValue(this.lstPerfil[0].idPerfil);
      return;
    }

    this.form.controls['perfil'].setValue(null, {emitEvent: false});
  }

  private establecerConvocatoriaDefault(): void {
    const encabezado = construirEncabezadoConvocatoriaActiva();
    this.tituloConvocatoria.set(encabezado.titulo);
    this.subtituloConvocatoria.set(encabezado.subtitulo);
    this.registroActivo.set(false);
    this.bloquearRegistro();
    this.lstPerfil = [];
    this.lstSubperfilesConvocatoria = [];
    this.lstModalidad = [];
    this.form.controls['perfil'].setValue(null, {emitEvent: false});
  }

  private bloquearRegistro(): void {
    this.form.disable({emitEvent: false});
  }

  private habilitarRegistro(): void {
    this.form.enable({emitEvent: false});
  }

  private actualizarModalidadesPorPerfil(idPerfil: number): void {
    this.lstModalidad = filtrarSubperfilesPorPerfil(this.lstSubperfilesConvocatoria, idPerfil);
  }

  private esPerfilInterno(perfil: CatPerfil): boolean {
    // Validación anterior basada en IDs.
    // Se conserva para posible rollback; fue reemplazada por IND_PERFIL_INTERNO.
    //
    // if (perfil.indPerfilInterno !== null && perfil.indPerfilInterno !== undefined) {
    //   return Number(perfil.indPerfilInterno) === 1;
    // }
    //
    // return ![3, 6].includes(perfil.idPerfil);

    return Number(perfil.indPerfilInterno) === 1;
  }
}

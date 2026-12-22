import {ResponseGeneral} from '@models/responseGeneral';
import {Component, inject, OnDestroy, OnInit, signal} from '@angular/core';
import {Card} from 'primeng/card';
import {GeneralComponent} from '@components/general.component';
import {AbstractControl, FormBuilder, FormGroup, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators} from "@angular/forms";
import {Select} from 'primeng/select';
import {Button} from 'primeng/button';
import {InputTextModule} from 'primeng/inputtext';
import {HttpErrorResponse} from '@angular/common/http';
import {CommonModule} from '@angular/common';
import {CatPais, CatPaisResponse, CatSubperfil} from '@models/catalogoGeneral';
import {
  AreaMedicaData,
  EvaluarReingresoRequest,
  RegistroCurpRequest,
  RegistroInternoRequest,
  RegistroMedico,
  RegistroPasaporteRequest,
  ValidacionMatriculaResponse
} from '@models/datosMedico';
import {BtnRegresarComponent} from '@components/btn-regresar/btn-regresar.component';
import {passwordValidator} from '@validators/password-validator';
import {PATRON_CURP, PATRON_MATRICULA, PATRON_NOMBRE, PATRON_PASAPORTE, PATRON_RFC} from '@utils/regex';
import {AlphanumericDirective} from '@directives/only-alphanumeric.directive';
import {ConfirmationService, PrimeTemplate} from 'primeng/api';
import {ConfirmDialog} from 'primeng/confirmdialog';
import {ConvocatoriaActiva} from '@models/convocatoria.interface';
import {HttpRespuesta} from '@models/http-respuesta.interface';
import {
  construirEncabezadoConvocatoriaActiva,
  filtrarSubperfilesPorPerfil,
  MENSAJE_REGISTRO_CERRADO,
  subperfilesConvocatoriaToCatalogo
} from '@utils/convocatoria-activa';

@Component({
  selector: 'app-registro-medico',
  imports: [
    Card,
    Button,
    Select,
    InputTextModule,
    ReactiveFormsModule,
    CommonModule,
    BtnRegresarComponent,
    AlphanumericDirective,
    PrimeTemplate,
    ConfirmDialog,
  ],
  standalone: true,
  templateUrl: './registro-medico.component.html',
  styleUrl: './registro-medico.component.scss',
  providers: [ConfirmationService]
})
export class RegistroMedicoComponent extends GeneralComponent implements OnInit, OnDestroy {

  fb = inject(FormBuilder)
  private readonly confirmationService = inject(ConfirmationService);
  form!: FormGroup;
  usuarioValidado = false;
  private versionValidacionMatricula = 0;
  tituloConvocatoria = signal('');
  subtituloConvocatoria = signal('');
  registroActivo = signal(false);

  strTitulo!: string;
  medico!: RegistroMedico;
  lstModalidad: Array<CatSubperfil> = [];
  lstPais: Array<CatPais> = [];

  ruta: string = '';

  inMatricula: boolean = false;
  inNombre: boolean = false;
  inCurp: boolean = false;
  inRfc: boolean = false;
  inAp: boolean = false;
  inAm: boolean = false;
  inCorreo: boolean = false;
  inPasaporte: boolean = false;
  inPais: boolean = false;
  inCorreo2: boolean = false;
  inPass: boolean = false;
  inPass2: boolean = false;
  idModalidad!: number;
  AREA_MEDICA_DATA: AreaMedicaData = new AreaMedicaData;
  private lstSubperfilesConvocatoria: Array<CatSubperfil> = [];
  evaluandoReingreso = false;
  registroBloqueadoPorReingreso = false;

  ngOnInit(): void {
    this.ruta = this._nav.publico + this._nav.crearCuenta;
    this.blnPassIguales = false;
    this.blnCorreosIguales = false;
    this.form = this.inicializarForm();
    this.inicializarCambiosFormulario();
    this.msjForm();
    this.blnBtnValidar = true;
    this.inicializarRegistroMedico();
    this.bloquearRegistro();
    this.obtenerConvocatoriaActiva();
  }

  /* Gestión Catalogos */

  getCatalogoPais(): void {
    this.lstPais = new Array<CatPais>();
    this._CatalogoGenService.getLstPais().subscribe((response: CatPaisResponse) => {
      if (response.exito) {
        this.lstPais = response.respuesta;
      }
    });
  }

  private inicializarRegistroMedico(): void {
    const registroMedico = this.getSession('registroMedico');

    if (!registroMedico) {
      this.medico = new RegistroMedico();
      return;
    }

    this.medico = registroMedico;
    //console.log("meduico: ",this.medico);
    this.medico.documentoVerif = registroMedico.documentoVerif;
    this.medico.refCurp = '';
    this.idModalidad = this.medico.modalidad;
    this.form.controls['modalidad'].setValue(this.medico.modalidad);

    if (this.medico.blnInterno) {
      this.isResidente();
      return;
    }

    // E03: no abrir modalidades externas desde una sesión histórica.
    this.removeSession('registroMedico');
    void this._router.navigate(['publico/' + this._nav.crearCuenta]);
    return;
    // this.isExterno();
    /* if (this.medico.blnPasaporte) {
      this.isPasaporte();
      return;
    }
    this.isCurp(); */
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
    this.lstSubperfilesConvocatoria = subperfilesConvocatoriaToCatalogo(convocatoria.subperfiles ?? []);
    this.actualizarModalidadesPorPerfil(this.medico?.perfil?.idPerfil);
  }

  private establecerConvocatoriaDefault(): void {
    const encabezado = construirEncabezadoConvocatoriaActiva();
    this.tituloConvocatoria.set(encabezado.titulo);
    this.subtituloConvocatoria.set(encabezado.subtitulo);
    this.registroActivo.set(false);
    this.lstSubperfilesConvocatoria = [];
    this.lstModalidad = [];
    this.configurarControlModalidad();
    this.bloquearRegistro();
  }

  private bloquearRegistro(): void {
    this.form.disable({emitEvent: false});
  }

  private habilitarRegistro(): void {
    this.form.enable({emitEvent: false});
  }

  private actualizarModalidadesPorPerfil(idPerfil?: number | null): void {
    this.lstModalidad = filtrarSubperfilesPorPerfil(this.lstSubperfilesConvocatoria, idPerfil);
    this.configurarControlModalidad();
  }

  private configurarControlModalidad(): void {
    const control = this.form.controls['modalidad'];

    if (!this.mostrarModalidad) {
      control.setValue(null, {emitEvent: false});
      control.setValidators([]);
      control.enable({emitEvent: false});
      control.updateValueAndValidity();
      return;
    }

    const modalidadActual = this.medico?.modalidad ?? control.value;
    const existeModalidad = this.lstModalidad.some(
      modalidad => modalidad.idSubperfil === Number(modalidadActual)
    );

    if (existeModalidad) {
      const idModalidad = Number(modalidadActual);
      control.setValue(idModalidad, {emitEvent: false});
      this.medico.modalidad = idModalidad;
      control.disable({emitEvent: false});
    } else {
      control.setValue(null, {emitEvent: false});
      control.enable({emitEvent: false});
    }

    control.setValidators([Validators.required]);
    control.updateValueAndValidity();
  }

  /* Formularios */

  inicializarForm(): FormGroup {
    return this.fb.group({
      modalidad: ['', ''],
      matricula: ['', ''],
      pasaporte: ['', ''],
      pais: ['', ''],
      nombre: ['', [Validators.required, Validators.pattern(PATRON_NOMBRE)]],
      apellidoP: ['', [this.apellidoRequeridoValidator('apellidoM'), Validators.pattern(PATRON_NOMBRE)]],
      apellidoM: ['', [this.apellidoRequeridoValidator('apellidoP'), Validators.pattern(PATRON_NOMBRE)]],
      curp: ['', Validators.compose([
        Validators.required,
        Validators.minLength(18),
        Validators.maxLength(18),
        Validators.pattern(PATRON_CURP),
      ])],
      rfc: ['', Validators.compose([
        // Validators.required,
        Validators.minLength(13),
        Validators.maxLength(13),
        Validators.pattern(PATRON_RFC)
      ])],
      correo: ['', Validators.compose([
        Validators.required,
        Validators.minLength(1),
        Validators.maxLength(100), Validators.email,
        //Validators.pattern(PATRON_EMAIL)

      ])],
      correoc: ['', Validators.compose([
        Validators.required,
        Validators.minLength(1),
        Validators.maxLength(100),
        Validators.email,
        //Validators.pattern(PATRON_EMAIL)
      ])],
      pass: ['', Validators.compose([
        Validators.required,
        Validators.minLength(8),
        Validators.maxLength(12),
        passwordValidator()
      ])],
      passc: ['', Validators.compose([
        Validators.required,
        Validators.minLength(8),
        Validators.maxLength(12),
        passwordValidator()
      ])],
    });
  }

  private inicializarCambiosFormulario(): void {
    this.form.controls['matricula'].valueChanges.subscribe(() => {
      this.usuarioValidado = false;
      this.versionValidacionMatricula++;
    });

    this.form.controls['apellidoP'].valueChanges.subscribe(() => {
      this.form.controls['apellidoM'].updateValueAndValidity({emitEvent: false});
    });

    this.form.controls['apellidoM'].valueChanges.subscribe(() => {
      this.form.controls['apellidoP'].updateValueAndValidity({emitEvent: false});
    });
  }

  private apellidoRequeridoValidator(controlComplementario: string): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const form = control.parent;
      if (!form) {
        return null;
      }

      const valorActual = this.tieneValor(control.value);
      const valorComplementario = this.tieneValor(form.get(controlComplementario)?.value);

      return valorActual || valorComplementario ? null : {required: true};
    };
  }

  private tieneValor(value: unknown): boolean {
    return typeof value === 'string' ? value.trim().length > 0 : value !== null && value !== undefined;
  }

  ngOnDestroy() {
    this.removeSession('registroMedico');
  }

  private activarCampos(blnInterno: boolean) {
    this.inNombre = true;
    this.inRfc = true;
    this.inAp = true;
    this.inAm = true;
    this.inCorreo = true;
    this.inCorreo2 = true;
    this.inPass = true;
    this.inPass2 = true;
    switch (blnInterno) {
      case true:

        this.dinamicoCurp();

        break;
      case false://
        this.dinamicoCurp();

        if (this.medico.blnPasaporte) {
          this.inPasaporte = true;
          this.inPais = true;

          break;
        }

        break;

      default:
        break;
    }
  }

  private clearCampos() {
    this.form.controls['matricula'].setValidators([]);
    this.form.controls['modalidad'].setValidators([]);
    this.form.controls['pasaporte'].setValidators([]);
    this.form.controls['pais'].setValidators([]);
    this.form.controls['modalidad'].updateValueAndValidity();
    this.form.controls['pasaporte'].updateValueAndValidity();
    this.form.controls['pais'].updateValueAndValidity();
    this.form.controls['matricula'].updateValueAndValidity();
    this.inNombre = false;
    this.inCurp = false;
    this.inRfc = false;
    this.inAp = false;
    this.inAm = false;
    this.inPais = false;
    this.inPasaporte = false;
  }

  private isPasaporte() {
    this.usuarioValidado = true;
    this.getCatalogoPais();
    this.clearCampos();

    this.form.controls['pasaporte'].setValidators([Validators.required, Validators.minLength(6),
    Validators.maxLength(9), Validators.pattern(PATRON_PASAPORTE)]);
    this.form.controls['pais'].setValidators([Validators.required]);
    this.configurarControlModalidad();
    this.form.controls['pasaporte'].updateValueAndValidity();
    this.form.controls['pais'].updateValueAndValidity();
    this.dinamicoCurp();
  }

  private isCurp() {
    this.form.controls['curp'].setValidators([Validators.required, Validators.minLength(18),
    Validators.maxLength(18),
    Validators.pattern(PATRON_CURP)]);
    this.form.controls['curp'].updateValueAndValidity();

    this.form.controls['rfc'].setValidators([Validators.required,
    Validators.minLength(13),
    Validators.maxLength(13),
    Validators.pattern(PATRON_RFC)]);
    this.form.controls['rfc'].updateValueAndValidity();

    this.inCurp = true;

  }

  private isNotCurp() {
    this.form.controls['curp'].setValidators([]);
    this.form.controls['curp'].updateValueAndValidity();
    this.inCurp = false;
  }

  private isResidente() {
    this.strTitulo = this.medico.perfil.nomPerfil;
    this.clearCampos();
    this.form.controls['rfc'].setValidators([Validators.required,
    Validators.minLength(13),
    Validators.maxLength(13),
    Validators.pattern(PATRON_RFC)]);
    this.form.controls['rfc'].updateValueAndValidity();

    this.form.controls['matricula'].setValidators([Validators.required,
    Validators.minLength(6),
    Validators.maxLength(10),
    Validators.pattern(PATRON_MATRICULA)]);
    this.form.controls['matricula'].updateValueAndValidity();
  }

  private isExterno() {
    this.strTitulo = 'Médico externo';
    this.clearCampos();
    this.actualizarModalidadesPorPerfil(this.medico.perfil?.idPerfil);
  }

  msjValidation: any = {};

  msjForm(): void {
    this.msjValidation = {
      'modalidad': [
        { type: 'required', msj: this._Mensajes.MSJ_CAMPO_REQUERIDO },],
      'matricula': [
        { type: 'required', msj: this._Mensajes.MSJ_CAMPO_REQUERIDO },
        { type: 'pattern', msj: this._Mensajes.MSJ_FORMATO_MATRICULA },
        { type: 'minlength', msj: this._Mensajes.MSJ_LONG_MATRICULA },
      ],
      'pasaporte': [
        { type: 'required', msj: this._Mensajes.MSJ_CAMPO_REQUERIDO },
        { type: 'pattern', msj: this._Mensajes.MSJ_FORMATO_NO_VALIDO },
        { type: 'minlength', msj: this._Mensajes.MSJ_LONG_PASAPORTE },
      ],
      'pais': [
        { type: 'required', msj: this._Mensajes.MSJ_CAMPO_REQUERIDO },],
      'nombre': [
        { type: 'required', msj: this._Mensajes.MSJ_CAMPO_REQUERIDO },
        { type: 'pattern', msj: this._Mensajes.MSJ_FORMATO_NO_VALIDO },
      ],
      'apellidoP': [
        { type: 'required', msj: this._Mensajes.MSJ_CAMPO_REQUERIDO },
        { type: 'pattern', msj: this._Mensajes.MSJ_FORMATO_NO_VALIDO },],
      'apellidoM': [
        { type: 'required', msj: this._Mensajes.MSJ_CAMPO_REQUERIDO },
        { type: 'pattern', msj: this._Mensajes.MSJ_FORMATO_NO_VALIDO },],
      'curp': [
        { type: 'required', msj: this._Mensajes.MSJ_CAMPO_REQUERIDO },
        { type: 'minlength', msj: this._Mensajes.MSJ_LONG_CURP },
        { type: 'pattern', msj: this._Mensajes.MSJ_FORMATO_NO_VALIDO },
      ],

      'rfc': [
        { type: 'required', msj: this._Mensajes.MSJ_CAMPO_REQUERIDO },
        { type: 'minlength', msj: this._Mensajes.MSJ_LONG_RFC },
        { type: 'pattern', msj: this._Mensajes.MSJ_FORMATO_NO_VALIDO },
      ],
      'correo': [
        { type: 'required', msj: this._Mensajes.MSJ_CAMPO_REQUERIDO },
        { type: 'pattern', msj: this._Mensajes.MSJ_FORMATO_NO_VALIDO },
        { type: 'email', msj: this._Mensajes.MSJ_FORMATO_NO_VALIDO },

      ],
      'correoc': [
        { type: 'required', msj: this._Mensajes.MSJ_CAMPO_REQUERIDO },
        { type: 'pattern', msj: this._Mensajes.MSJ_FORMATO_NO_VALIDO },
        { type: 'email', msj: this._Mensajes.MSJ_FORMATO_NO_VALIDO },

      ],
      'pass': [
        { type: 'required', msj: this._Mensajes.MSJ_CAMPO_REQUERIDO },
        //{ type: 'pattern', msj: this._Mensajes.MSJ_FORMATO_NO_VALIDO },
        { type: 'caracter', msj: this._Mensajes.MSJ_PASS_CARACTER_ESPECIAL },
        { type: 'numero', msj: this._Mensajes.MSJ_PASS_NUMERO },
        { type: 'minLength', msj: this._Mensajes.MSJ_PASS_MIN_CARACTER },
        { type: 'maxLength', msj: this._Mensajes.MSJ_PASS_MAX_CARACTER },
        { type: 'mayuscula', msj: this._Mensajes.MSJ_PASS_MAYUSCULA },
        { type: 'minuscula', msj: this._Mensajes.MSJ_PASS_MINUSCULA },
      ],
      'passc': [
        { type: 'required', msj: this._Mensajes.MSJ_CAMPO_REQUERIDO },
        //{ type: 'pattern', msj: this._Mensajes.MSJ_FORMATO_NO_VALIDO },
        { type: 'caracter', msj: this._Mensajes.MSJ_PASS_CARACTER_ESPECIAL },
        { type: 'numero', msj: this._Mensajes.MSJ_PASS_NUMERO },
        { type: 'minLength', msj: this._Mensajes.MSJ_PASS_MIN_CARACTER },
        { type: 'maxLength', msj: this._Mensajes.MSJ_PASS_MAX_CARACTER },
        { type: 'mayuscula', msj: this._Mensajes.MSJ_PASS_MAYUSCULA },
        { type: 'minuscula', msj: this._Mensajes.MSJ_PASS_MINUSCULA },
      ],


    }


  }

  get f() {
    return this.form.controls;
  }

  get mostrarModalidad(): boolean {
    return !this.medico?.blnInterno && this.lstModalidad.length > 0;
  }

  blnBtnValidar!: boolean;

  public desbloquearValidar() {
    this.blnBtnValidar = true;
    this.medico.refCurp = this.form.controls['curp'].value
    if (this.medico.refCurp.length == 18) {
      this.blnBtnValidar = false;
    }
  }

  public btnValidarCurp() {
        // Enfermería: implementación histórica omitida, conservada sin transporte ni operación.
//     if (!this.registroActivo()) {
//       return;
//     }
//
//     this.medico.refCurp = this.form.controls['curp'].value;
//     this.evaluarReingreso(() => this.validarCURP());
//
//
        this.validarCURP();
    }

  datosCURP!: any;

  private validarCURP() {
        // Enfermería: implementación histórica omitida, conservada sin transporte ni operación.
//     if (!this.registroActivo()) {
//       return;
//     }
//
//     this.inCurp = true;
//
//     let datos = {
//       curp: this.medico.refCurp,
//       idPerfil: this.medico.perfil.idPerfil
//     }
//
//     this._RegistroMedicoService.getDatosByCurp(datos).subscribe({
//       next: (response: any) => {
//         if (!response.exito) {
//           this.usuarioValidado = false;
//           // this.limpiarMatricula();
//           this._alertServices.error(response.mensaje);
//           this.form.get('nombre')?.enable();
//           this.form.get('apellidoP')?.enable();
//           this.form.get('apellidoM')?.enable();
//         } else {
//           this.usuarioValidado = true;
//           this.datosCURP = response.respuesta;
//           this.form.controls['nombre'].setValue(response.respuesta.renapoData.nombres ? response.respuesta.renapoData.nombres : response.respuesta.siapData.nombre);
//           this.form.controls['apellidoP'].setValue(response.respuesta.renapoData.primerApellido ? response.respuesta.renapoData.primerApellido : response.respuesta.siapData.primerApellido);
//           this.form.controls['apellidoM'].setValue(response.respuesta.renapoData.segundoApellido ? response.respuesta.renapoData.segundoApellido : response.respuesta.siapData.segundoApellido);
//           this.form.controls['curp'].setValue(response.respuesta.renapoData.curp ?? '');
//           this.form.controls['rfc'].setValue(response.respuesta.siapData?.rfc ?? '');
//           //this.form.controls['modalidad'].setValue(this.idModalidad);
//           this.form.get('nombre')?.disable();
//           this.form.get('apellidoP')?.disable();
//           this.form.get('apellidoM')?.disable();
//           this.activarCampos(this.medico.blnInterno);
//           this.dinamicoCurp();
//           this.asignarDatos();
//         }
//       },
//       error: (err: HttpErrorResponse) => {
//         const statusCode = err.status;
//         let messageToDisplay: string;
//
//         if (statusCode === 0) {
//           // Es un error de red (como un 504 timeout o desconexión).
//           messageToDisplay = 'Error de conexión. El servidor no respondió a tiempo. Intente de nuevo más tarde.';
//
//           // Opcional: Puedes ver en la consola si hay detalles en err.error
//           console.error('Error de red detectado. Cuerpo de error:', err.error);
//
//         } else if (statusCode >= 400 && statusCode < 600) {
//           // Es un error HTTP estándar (4xx, 5xx), pero con cuerpo de respuesta.
//           // Intenta extraer un mensaje del cuerpo, si lo hay.
//           messageToDisplay = err.error?.message || `Error del servidor (Código ${statusCode}).`;
//         } else {
//           // Cualquier otro caso.
//           messageToDisplay = 'Ocurrió un error desconocido.';
//         }
//
//         this._alertServices.error(messageToDisplay);
//       }
//
//     });
//
//
//     this.activarCampos(this.medico.blnInterno);
//
//
        this.usuarioValidado = false;
    this._alertServices.alerta("El registro de enfermería requiere validación por matrícula.");
    }

  btnAnterior() {
    this._router.navigate(['publico/' + this._nav.crearCuenta]);
  }


  public btnCrearCuenta() {
    if (!this.registroActivo() || !this.usuarioValidado) {
      return;
    }

    this.asignarDatos();

    if (!this.form.valid) {

      this._alertServices.alerta(this._Mensajes.MSG013);
      this.activarCampos(this.medico.blnInterno);
      return;
    }

    if (!this.blnCorreosIguales) {
      this._alertServices.alerta(this._Mensajes.MSG0077);
      return;
    }

    if (!this.blnPassIguales) {
      this._alertServices.alerta(this._Mensajes.MSG007);
      return;
    }

    this.evaluarReingreso(() => this.registrarSegunFlujo());
  }

  private registrarSegunFlujo(): void {
    if (!this.registroActivo() || !this.usuarioValidado) {
      return;
    }

    if (this.medico.blnInterno) {
      this.postResidente();
      return;
    }

    if (this.medico.blnPasaporte) {
      this.postPasaporte();
      return;
    }

    this.postCurp();
  }

  private evaluarReingreso(siguiente: () => void): void {
    if (!this.registroActivo() || this.evaluandoReingreso || this.registroBloqueadoPorReingreso) {
      return;
    }

    this.evaluandoReingreso = true;
    this._RegistroMedicoService.evaluarReingreso(this.construirSolicitudReingreso()).subscribe({
      next: (respuesta) => {
        if (!respuesta.exito) {
          this.evaluandoReingreso = false;
          this._alertServices.error(respuesta.mensaje || 'No fue posible evaluar el reingreso.');
          return;
        }

        const evaluacion = respuesta.respuesta;
        if (evaluacion?.requiereConfirmacionReingreso) {
          const idParticipacionAnterior = Number(evaluacion.idParticipacionAnterior);
          if (!Number.isFinite(idParticipacionAnterior) || idParticipacionAnterior <= 0) {
            this.evaluandoReingreso = false;
            this._alertServices.error('No fue posible identificar la participación previa para confirmar el reingreso.');
            return;
          }

          this.mostrarConfirmacionReingreso(respuesta.mensaje, idParticipacionAnterior);
          return;
        }

        this.evaluandoReingreso = false;
        siguiente();
      },
      error: (error: HttpErrorResponse) => {
        this.evaluandoReingreso = false;
        this._alertServices.error(
          error.error?.mensaje ?? error.error?.message ?? 'No fue posible evaluar el reingreso.'
        );
      }
    });
  }

  private construirSolicitudReingreso(): EvaluarReingresoRequest {
    const obtenerValor = (campo: string): string => {
      const valor = this.form.controls[campo]?.value;
      return typeof valor === 'string' ? valor.trim() : '';
    };

    const solicitud: EvaluarReingresoRequest = {};
    const matricula = obtenerValor('matricula');
    const curp = obtenerValor('curp');
    const rfc = obtenerValor('rfc');
    const correo = obtenerValor('correo');

    if (matricula) solicitud.cveMatricula = matricula;
    if (curp) solicitud.refCurp = curp;
    if (rfc) solicitud.refRfc = rfc;
    if (correo) solicitud.refEmail = correo;

    return solicitud;
  }

  private mostrarConfirmacionReingreso(mensaje: string, idParticipacionAnterior: number): void {
    this.confirmationService.confirm({
      header: 'Participación previa',
      message: mensaje,
      icon: 'pi pi-info-circle',
      acceptLabel: 'Aceptar',
      rejectLabel: 'Cancelar',
      accept: () => this.confirmarReingreso(idParticipacionAnterior),
      reject: () => {
        this.evaluandoReingreso = false;
        this.registroBloqueadoPorReingreso = true;
      }
    });
  }

  private confirmarReingreso(idParticipacionAnterior: number): void {
    this._RegistroMedicoService.confirmarReingreso(idParticipacionAnterior).subscribe({
      next: (respuesta) => {
        this.evaluandoReingreso = false;
        if (!respuesta.exito) {
          this._alertServices.error(respuesta.mensaje || 'No fue posible confirmar el reingreso.');
          return;
        }

        this.paginaAnterior(respuesta.mensaje || this._Mensajes.MSG012);
      },
      error: (error: HttpErrorResponse) => {
        this.evaluandoReingreso = false;
        this._alertServices.error(
          error.error?.mensaje ?? error.error?.message ?? 'No fue posible confirmar el reingreso.'
        );
      }
    });
  }


  postResidente() {
    let residente = new RegistroInternoRequest();
    residente.cveMatricula = this.medico.cveMatricula;
    residente.idPerfil = this.medico.perfil.idPerfil;
    residente.nomApellidoMaterno = this.medico.nomApellidoMaterno;
    residente.nomApellidoPaterno = this.medico.nomApellidoPaterno;
    residente.nomNombre = this.medico.nomNombre;
    residente.refCurp = this.medico.refCurp;
    residente.refRfc = this.medico.refRfc;
    residente.refEmail = this.medico.refEmail;
    residente.refContrasenaHash = this.medico.refContrasenaHash;
    residente.requiereFolio = false;

    // E03: residente.areaMedicaData = this.AREA_MEDICA_DATA; sin Área Médica en enfermería.

    this._RegistroMedicoService.registrarResidente(residente).subscribe({
      next: (data: ResponseGeneral) => {

        if (data.exito) {
          return this.paginaAnterior();
        } else {
          if (data.mensaje.includes('existe una cuenta')) {
            return this.paginaInicio(data.mensaje);
          }
          return this._alertServices.error(data.mensaje);
        }
      },
      error: (err: HttpErrorResponse) => {
        this._alertServices.error(err.message);

      }
    });
  }

  postPasaporte() {
    let pasaporte = new RegistroPasaporteRequest();
    pasaporte.refEmail = this.medico.refEmail;
    pasaporte.refContrasenaHash = this.medico.refContrasenaHash;
    pasaporte.idPerfil = this.medico.perfil.idPerfil;
    pasaporte.idSubperfil = this.medico.modalidad;
    pasaporte.idDocumentoVerificacion = this.medico.documentoVerif.idDocumentoVerificacion;
    pasaporte.nomNombre = this.medico.nomNombre;
    pasaporte.nomApellidoMaterno = this.medico.nomApellidoMaterno;
    pasaporte.nomApellidoPaterno = this.medico.nomApellidoPaterno;
    pasaporte.pasaporte = this.medico.pasaporte;
    pasaporte.idPaisEmision = this.medico.pais;
    pasaporte.refCurp = this.medico.refCurp;
    pasaporte.refRfc = this.medico.refRfc;


    this._RegistroMedicoService.registrarPasaporte(pasaporte).subscribe({
      next: (data: ResponseGeneral) => {

        if (data.exito) {
          return this.paginaAnterior();
        } else {
          if (data.mensaje.includes('existe una cuenta')) {
            return this.paginaInicio(data.mensaje);
          }
          return this._alertServices.error(data.mensaje);
        }

      },
      error: (err: HttpErrorResponse) => {
        this._alertServices.error(err.message);

      }
    });
  }

  postCurp() {

    let curp = new RegistroCurpRequest();

    curp.refEmail = this.medico.refEmail;
    curp.refContrasenaHash = this.medico.refContrasenaHash;
    curp.idPerfil = this.medico.perfil.idPerfil;
    curp.idSubperfil = this.medico.modalidad;
    curp.idDocumentoVerificacion = this.medico.documentoVerif.idDocumentoVerificacion;
    curp.nomNombre = this.medico.nomNombre;
    curp.nomApellidoMaterno = this.medico.nomApellidoMaterno;
    curp.nomApellidoPaterno = this.medico.nomApellidoPaterno;
    curp.requiereFolio = true;
    curp.refCurp = this.medico.refCurp;
    curp.refRfc = this.medico.refRfc;
    curp.areaMedicaData = new AreaMedicaData();
    curp.areaMedicaData.CURP = curp.refCurp;
    curp.areaMedicaData.MATRICULA = this.datosCURP.siapData?.matricula ?? '';
    curp.areaMedicaData.NOMBRE = curp.nomNombre;
    curp.areaMedicaData.APELLIDO_PATERNO = curp.nomApellidoPaterno;
    curp.areaMedicaData.APELLIDO_MATERNO = curp.nomApellidoMaterno;
    this._RegistroMedicoService.registrarCurp(curp).subscribe({
      next: (data: ResponseGeneral) => {

        if (data.exito) {
          return this.paginaAnterior();
        } else {
          if (data.mensaje.includes('existe una cuenta')) {
            return this.paginaInicio(data.mensaje);
          }
          return this._alertServices.error(data.mensaje);
        }

      },
      error: (err: HttpErrorResponse) => {
        this._alertServices.error(err.message);

      }
    });
  }


  private paginaAnterior(mensaje: string = this._Mensajes.MSG012) {
    void this._router.navigate(['publico/inicio-sesion']);
    setTimeout(() => {
      this._alertServices.exito(mensaje);
    }, 500);
  }

  blnCorreosIguales!: boolean;
  blnPassIguales!: boolean;

  public compararCorreos() {
    this.medico.refEmail = this.form.controls['correo'].value;
    this.medico.correo2 = this.form.controls['correoc'].value;

    if (this.medico.refEmail.length === 0 || this.medico.correo2.length === 0) {
      this.blnCorreosIguales = false;
      return;
    }

    const sonIguales: boolean = this.comparaCampos(this.medico.refEmail, this.medico.correo2);
    this.blnCorreosIguales = sonIguales;

    if (!sonIguales) {
      this._alertServices.alerta(this._Mensajes.MSG0077);
    }
  }

  public compararPassword() {
    this.medico.refContrasenaHash = this.form.controls['pass'].value;
    this.medico.password2 = this.form.controls['passc'].value;
    if (this.medico.refContrasenaHash.length > 0 && this.medico.password2.length > 0) {
      this.blnPassIguales = false;
      if (this.comparaCampos(this.medico.refContrasenaHash, this.medico.password2)) {
        this.blnPassIguales = true;
        return;
      }
      return this._alertServices.alerta(this._Mensajes.MSG007);
    }
  }

  cambiaModalidad() {
    this.medico.modalidad = this.form.controls['modalidad'].value;
  }

  cambiaPais() {
    this.medico.pais = this.form.controls['pais'].value;
  }


  public dinamicoCurp() {
    this.medico.refCurp = this.form.controls['curp'].value
    if (this.medico.refCurp.length > 0) {
      return this.isCurp();
    }
    return this.isNotCurp();
  }


  public btnValidarMatricula() {
    if (!this.registroActivo()) {
      return;
    }

    this.medico.cveMatricula = this.form.controls['matricula'].value;
    if (this.medico.cveMatricula.length >= 6) {
      this.evaluarReingreso(() => this.validarMatricula());
      return;
    } else {
      return this._alertServices.alerta(this._Mensajes.MSG010a);
    }
  }

  private limpiarMatricula() {
    this.form.controls['matricula'].setValue('');
    this.medico.cveMatricula = this.form.controls['matricula'].value
    this.form.reset();
  }

  public limpiarMatriculaChange() {

    let tmp = this.form.controls['matricula'].value;
    this.limpiarMatricula();
    this.form.controls['matricula'].setValue(tmp);

  }


  public limpiarCurpChange() {
    let tmpModalidad = this.form.controls['modalidad'].value;
    let tmp = this.form.controls['curp'].value;
    this.form.reset();
    this.form.controls['curp'].setValue(tmp);
    this.form.controls['modalidad'].setValue(tmpModalidad);

  }

  private validarMatricula() {
    if (!this.registroActivo()) {
      return;
    }

    let datos = {
      matricula: this.medico.cveMatricula,
      idPerfil: this.medico.perfil.idPerfil

    }

    const version = ++this.versionValidacionMatricula;
    this.usuarioValidado = false;
    this._RegistroMedicoService.getDatosByMatricula(datos).subscribe({
      next: (response: HttpRespuesta<ValidacionMatriculaResponse>) => {
        if (version !== this.versionValidacionMatricula) return;
        if (!response.exito || !response.respuesta?.siapData) {
          this.usuarioValidado = false;
          this.limpiarMatricula();
          this._alertServices.error(response.mensaje);
          this.form.get('nombre')?.enable();
          this.form.get('apellidoP')?.enable();
          this.form.get('apellidoM')?.enable();
          this.form.get('curp')?.enable();
          this.form.get('rfc')?.enable();
        } else {
          const siap = response.respuesta.siapData;
          this.form.controls['nombre'].setValue(siap.nombre);
          this.form.controls['apellidoP'].setValue(siap.primerApellido);
          this.form.controls['apellidoM'].setValue(siap.segundoApellido ?? '');
          this.form.controls['curp'].setValue(siap.curp);
          this.form.controls['rfc'].setValue(siap.rfc);
          this.usuarioValidado = true;
          // E03: this.AREA_MEDICA_DATA = response.respuesta.areaMedicaData;
          // E03: this.form.controls['nombre'].setValue(response.respuesta.areaMedicaData.NOMBRE ? response.respuesta.areaMedicaData.NOMBRE : response.respuesta.siapData.nombre);
          // E03: this.form.controls['apellidoP'].setValue(response.respuesta.areaMedicaData.APELLIDO_PATERNO ? response.respuesta.areaMedicaData.APELLIDO_PATERNO : response.respuesta.siapData.primerApellido);
          // E03: this.form.controls['apellidoM'].setValue(response.respuesta.areaMedicaData.APELLIDO_MATERNO ? response.respuesta.areaMedicaData.APELLIDO_MATERNO : response.respuesta.siapData.segundoApellido);
          // E03: this.form.controls['curp'].setValue(response.respuesta.areaMedicaData.CURP ?? '');

          this.form.get('nombre')?.disable();
          this.form.get('apellidoP')?.disable();
          this.form.get('apellidoM')?.disable();
          this.form.get('curp')?.disable();
          this.form.get('rfc')?.disable();
          this.activarCampos(this.medico.blnInterno);
          this.dinamicoCurp();
          this.asignarDatos();
        }
      },
      error: (err: HttpErrorResponse) => {
        if (version !== this.versionValidacionMatricula) return;
        this.usuarioValidado = false;
        const statusCode = err.status;
        let messageToDisplay: string;

        if (statusCode === 0) {
          // Es un error de red (como un 504 timeout o desconexión).
          messageToDisplay = 'Error de conexión. El servidor no respondió a tiempo. Intente de nuevo más tarde.';

          // Opcional: Puedes ver en la consola si hay detalles en err.error
          console.error('Error de red detectado. Cuerpo de error:', err.error);

        } else if (statusCode >= 400 && statusCode < 600) {
          // Es un error HTTP estándar (4xx, 5xx), pero con cuerpo de respuesta.
          // Intenta extraer un mensaje del cuerpo, si lo hay.
          messageToDisplay = err.error?.mensaje || (err.error?.message || `Error del servidor (Código ${statusCode}).`);
        } else {
          // Cualquier otro caso.
          messageToDisplay = 'Ocurrió un error desconocido.';
        }

        this._alertServices.error(messageToDisplay);
      }
    });

  }

  private asignarDatos() {
    this.medico.nomNombre = this.form.controls['nombre'].value;
    this.medico.nomApellidoPaterno = this.form.controls['apellidoP'].value;
    this.medico.nomApellidoMaterno = this.form.controls['apellidoM'].value;
    this.medico.refCurp = this.form.controls['curp'].value;
    this.medico.refRfc = this.form.controls['rfc'].value;
    if (this.medico.blnPasaporte) {
      this.medico.pasaporte = this.form.controls['pasaporte'].value;
      this.medico.pais = this.form.controls['pais'].value;
    }
    this.dinamicoCurp();
  }

  get habilitarBtnMatricula() {
    const matricula = this.form.controls['matricula'];
    if (!matricula.value) return true;

    return matricula.value.length > 10;
    /* return matricula.value.length !== 10; */
  }

  private paginaInicio(mensaje: string) {
    void this._router.navigate(['publico/inicio-sesion']);
    setTimeout(() => {
      this._alertServices.error(mensaje);
    }, 500);
  }

}

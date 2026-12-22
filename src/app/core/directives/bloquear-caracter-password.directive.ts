import {Directive, HostListener} from '@angular/core';
import {PATRON_CARACTERES_ASCII} from '@utils/regex';

@Directive({
  selector: '[appBloquearCaracterPassword]'
})
export class BloquearCaracterPasswordDirective {


  constructor() {
  }

  @HostListener('keypress', ['$event'])
  onKeyPress(event: KeyboardEvent) {
    if (!PATRON_CARACTERES_ASCII.test(event.key)) {
      event.preventDefault();
    }
  }

  @HostListener('paste', ['$event'])
  onPaste(event: ClipboardEvent) {
    const pastedText = event.clipboardData?.getData('text') || '';
    // El patrón valida un carácter; comprobar el texto completo rechazaba cualquier contraseña pegada.
    // if (!PATRON_CARACTERES_ASCII.test(pastedText) || pastedText == '') {
    if (pastedText === '' || Array.from(pastedText).some(caracter => !PATRON_CARACTERES_ASCII.test(caracter))) {
      event.preventDefault();
    }
  }

}

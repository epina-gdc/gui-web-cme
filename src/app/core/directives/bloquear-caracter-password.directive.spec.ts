import {FormControl, Validators} from '@angular/forms';
import {BloquearCaracterPasswordDirective} from './bloquear-caracter-password.directive';
import {passwordValidator} from '@validators/password-validator';

describe('Pegado de contraseña en inicio de sesión', () => {
  let directiva: BloquearCaracterPasswordDirective;

  beforeEach(() => {
    directiva = new BloquearCaracterPasswordDirective();
  });

  function pegar(texto: string): ClipboardEvent {
    const datos = new DataTransfer();
    datos.setData('text', texto);
    const evento = new ClipboardEvent('paste', {clipboardData: datos, cancelable: true});
    directiva.onPaste(evento);
    return evento;
  }

  it('permite pegar una contraseña completa válida con símbolos', () => {
    const texto = 'Prueba.2027';
    expect(pegar(texto).defaultPrevented).toBeFalse();
    expect(new FormControl(texto, [Validators.required, passwordValidator()]).valid).toBeTrue();
  });

  it('conserva la aceptación de ñ y Ñ al pegar', () => {
    expect(pegar('PrueñaÑ.27').defaultPrevented).toBeFalse();
  });

  it('rechaza caracteres no permitidos en cualquier posición sin modificar el texto', () => {
    for (const texto of [' Prueba.27', 'Prueba .27', 'Prueba.27 ', 'Prueba.27\n', 'Pruebá.27']) {
      const evento = pegar(texto);
      expect(evento.defaultPrevented).withContext(JSON.stringify(texto)).toBeTrue();
      expect(evento.clipboardData?.getData('text')).toBe(texto);
    }
  });

  it('no convierte texto vacío en una contraseña válida', () => {
    expect(pegar('').defaultPrevented).toBeTrue();
    expect(new FormControl('', [Validators.required, passwordValidator()]).invalid).toBeTrue();
  });

  it('permite pegar sin omitir las validaciones actuales de complejidad y longitud', () => {
    for (const texto of ['12345678', 'Prueba.202712345']) {
      expect(pegar(texto).defaultPrevented).toBeFalse();
      expect(new FormControl(texto, [Validators.required, passwordValidator()]).invalid).toBeTrue();
    }
  });

  it('conserva el filtro de caracteres escritos con teclado', () => {
    const valido = new KeyboardEvent('keypress', {key: '*', cancelable: true});
    const invalido = new KeyboardEvent('keypress', {key: ' ', cancelable: true});
    directiva.onKeyPress(valido);
    directiva.onKeyPress(invalido);
    expect(valido.defaultPrevented).toBeFalse();
    expect(invalido.defaultPrevented).toBeTrue();
  });
});

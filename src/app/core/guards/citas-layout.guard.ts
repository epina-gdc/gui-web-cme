import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs/operators';
import { AuthService } from '@services/auth.service';

export const citasLayoutGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.checkAuthStatus().pipe(map(activa => {
    const modulos = auth.usuarioSesion?.modulos ?? [];
    const permitida = (ruta: string) => ruta?.replace(/^\//, '') === 'asignacion-mesa';
    const acceso = modulos.some(m => permitida(m.ruta) || (m.submodulos ?? []).some(s => permitida(s.ruta)));
    return activa && acceso ? true : router.createUrlTree(['/privado/inicio-modulos']);
  }));
};

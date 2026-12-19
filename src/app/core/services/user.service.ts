import {Injectable} from '@angular/core';
import {SesionUser} from '@models/sesion-user.interface';
import {BehaviorSubject} from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class UserService {
  usuarioSesion!: SesionUser ;

  constructor() { }

  private readonly userDataSubject = new BehaviorSubject<any>(null);
  userData$ = this.userDataSubject.asObservable();

  setUser (data: SesionUser) {
    // E02: filtrar tambien sesiones anteriores; rutas retiradas siguen comentadas.
    // const omitidas = new Set(['/propuesta-sindical','/asignacion-mesa','/carga-calificaciones','/carga-medicos-sustitutos']);
    const omitidas = new Set(['/propuesta-sindical','/carga-calificaciones','/carga-medicos-sustitutos']);
    const permitida = (ruta: string) => !omitidas.has('/' + (ruta ?? '').replace(/^\//, ''));
    this.userDataSubject.next({...data, modulos: (data.modulos ?? [])
      .filter(m => permitida(m.ruta))
      .map(m => ({...m, submodulos: (m.submodulos ?? []).filter(s => permitida(s.ruta))}))});
  }

  clearUser() {
    this.userDataSubject.next(null);
  }

}

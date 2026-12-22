import {Injectable} from '@angular/core';
// import {inject, Injectable} from '@angular/core';
// import {HttpClient} from '@angular/common/http';
import {Observable, throwError} from 'rxjs';
// import {environment} from '@env/environment.development';
import {HttpRespuesta} from '@models/http-respuesta.interface';
import {CargaSustitutosResponse} from '@models/carga-sustitutos.interface';

// Enfermería: implementación HTTP histórica conservada, sin destinos en el despliegue.
// @Injectable({
//   providedIn: 'root'
// })
// export class CargaCalificacionesService {
//   private URLConvcatoria: string = environment.api.apiCalificaciones;
//
//   http: HttpClient = inject(HttpClient);
//
//   consultaCargaCalificaciones(id: number): Observable<any> {
//     return this.http.get(`${this.URLConvcatoria}/consultar-carga/${id}`);
//   }
//
//   registrarCargaCalificaciones(id: number): Observable<any> {
//     return this.http.get(`${this.URLConvcatoria}/registrar-carga/${id}`);
//   }
//
//   obtenerValidacionCalificaciones(id: number): Observable<any> {
//     return this.http.get(`${this.URLConvcatoria}/consultar-mesas-activas/${id}`);
//   }
//
//   cargarSustitutos(idConvocatoria: number): Observable<HttpRespuesta<CargaSustitutosResponse>> {
//     return this.http.post<HttpRespuesta<CargaSustitutosResponse>>(
//       `${this.URLConvcatoria}/cargar-sustitutos/${idConvocatoria}`,
//       {}
//     );
//   }
//
//   consultarCargaSustitutos(idConvocatoria: number): Observable<HttpRespuesta<CargaSustitutosResponse | null>> {
//     return this.http.get<HttpRespuesta<CargaSustitutosResponse | null>>(
//       `${this.URLConvcatoria}/consulta-carga-sustitutos/${idConvocatoria}`
//     );
//   }
// }

@Injectable({providedIn: 'root'})
export class CargaCalificacionesService {

  consultaCargaCalificaciones(id: number): Observable<any>{
    return throwError(() => new Error('La carga de calificaciones y sustitutos no está disponible en enfermería.'));
  }

  registrarCargaCalificaciones(id: number): Observable<any>{
    return throwError(() => new Error('La carga de calificaciones y sustitutos no está disponible en enfermería.'));
  }

  obtenerValidacionCalificaciones(id: number): Observable<any>{
    return throwError(() => new Error('La carga de calificaciones y sustitutos no está disponible en enfermería.'));
  }

  cargarSustitutos(idConvocatoria: number): Observable<HttpRespuesta<CargaSustitutosResponse>>{
    return throwError(() => new Error('La carga de calificaciones y sustitutos no está disponible en enfermería.'));
  }

  consultarCargaSustitutos(idConvocatoria: number): Observable<HttpRespuesta<CargaSustitutosResponse | null>>{
    return throwError(() => new Error('La carga de calificaciones y sustitutos no está disponible en enfermería.'));
  }
}

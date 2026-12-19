import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '@env/environment.development';
import { HttpRespuesta } from '@models/http-respuesta.interface';
import { ResumenCargaCita } from '@models/cita-layout.interface';

@Injectable({ providedIn: 'root' })
export class CitaLayoutService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.api.apiAsignacionMesa}/v1/api/citas-layout`;

  consultar(idConvocatoria: number) {
    return this.http.get<HttpRespuesta<ResumenCargaCita>>(this.url, {
      params: new HttpParams().set('idConvocatoria', String(idConvocatoria)),
    });
  }

  cargar(idConvocatoria: number, archivo: File) {
    const form = new FormData();
    form.append('idConvocatoria', String(idConvocatoria));
    form.append('archivo', archivo, archivo.name);
    return this.http.post<HttpRespuesta<ResumenCargaCita>>(`${this.url}/cargarArchivo`, form);
  }

  enviar(idConvocatoria: number) {
    return this.http.post<HttpRespuesta<number>>(`${this.url}/enviar`, { idConvocatoria });
  }
}

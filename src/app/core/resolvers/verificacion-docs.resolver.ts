import {inject} from "@angular/core";
import {ResolveFn} from "@angular/router";
import {CatalogosGeneralesService} from "@services/catalogos-generales.service";
import {forkJoin, map} from "rxjs";

export const verficacionDocsResolver: ResolveFn<any> = (route, state) => {
  const catalogosService = inject(CatalogosGeneralesService);
  // E04.10: const especialidades = catalogosService.getLstEspecialidades(); catálogo general conservado.
  const especialidades = catalogosService.getEspecialidadesEnfermeria().pipe(map(respuesta => {
    if (!respuesta.exito) throw new Error(respuesta.mensaje || 'No fue posible consultar especialidades de enfermería.');
    return respuesta.respuesta ?? [];
  }));
  const estatusVerificacion = catalogosService.getLstEstatusVerificacion();


  return forkJoin([especialidades,estatusVerificacion]);
}

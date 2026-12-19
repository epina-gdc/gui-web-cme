import {ResolveFn} from '@angular/router';
import {CatalogosGeneralesService} from '@services/catalogos-generales.service';
import {inject} from '@angular/core';
import {forkJoin, of} from 'rxjs';

export const inicioResolver: ResolveFn<any> = (route, state) => {
  const catalogosService = inject(CatalogosGeneralesService);
  const sexos = catalogosService.getLstSexos();
  const estadosCiviles = catalogosService.getLstEstadosCiviles();
  const paises = catalogosService.getLstPais();
  const lugaresNacimiento = catalogosService.getLstLugarNacimiento();
  // E04.04: tipos médicos globales conservados, sustituidos por consulta por grupo.
  // const tiposDocumentos = catalogosService.getLstTiposDocumentos();
  const tiposDocumentos = of({exito: true, respuesta: []});
  const ooad = catalogosService.getLstOOADS();
  // const especialidades = catalogosService.getLstEspecialidades(); // E04.04: no ofrecer catálogo completo.
  const especialidades = of([]);
  const dias = catalogosService.getLstDiasSemana();
  const documentosPersonales = catalogosService.getDocumentosPersonales();
  const gruposAcademicos = catalogosService.getGruposAcademicos();

  return forkJoin([sexos, estadosCiviles, paises, lugaresNacimiento, tiposDocumentos, ooad, especialidades, dias, documentosPersonales, gruposAcademicos]);
};

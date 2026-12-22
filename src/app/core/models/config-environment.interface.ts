export interface ConfigEnvironment {
  production: boolean;
  api: {
    login: string;
    apiCatalogos: string;
    apiRegistro: string;
    apiConvocatoria: string;
    apiDocumentos: string;
    apiAsignacionMesa: string;
// Enfermería: destino fuera del despliegue.     apiCalificaciones: string;
    apiAsistencia: string;
    apiAsignacionPlaza: string;
// Enfermería: destino fuera del despliegue.     apiSindical: string;
    apiAdmonPlazas: string;
    apiAsignacionReporte: string;
  }
}

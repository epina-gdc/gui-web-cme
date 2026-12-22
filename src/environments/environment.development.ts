import { ConfigEnvironment } from '@models/config-environment.interface';

// Puertos del lanzador Iniciar-microservicios.bat. Solo desarrollo.
export const environment: ConfigEnvironment = {
  production: false,
  api: {
    login: 'http://localhost:18102/mscme-autenticacion/api/',
    apiCatalogos: 'http://localhost:18104/mscme-catalogos/api',
    apiRegistro: 'http://localhost:18103/mscme-registro/api',
    apiConvocatoria: 'http://localhost:18105/mscme-convocatoria/api',
    apiDocumentos: 'http://localhost:18106/mscme-documentos/api',
    apiAsignacionMesa: 'http://localhost:18109/mscme-asignacion',
// Enfermería: destino fuera del despliegue.     apiCalificaciones: 'http://localhost:18112/mscme-calificaciones/api',
    apiAsistencia: 'http://localhost:18110/mscme-asistencia/api',
    apiAsignacionPlaza: 'http://localhost:18109/mscme-asignacion',
// Enfermería: destino fuera del despliegue.     apiSindical: 'http://localhost:18113/mscme-sindical/',
    apiAdmonPlazas: 'http://localhost:18111/mscme-admon-plazas',
    apiAsignacionReporte: 'http://localhost:18109/mscme-asignacion',
  }
};

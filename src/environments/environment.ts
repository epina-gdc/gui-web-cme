import {ConfigEnvironment} from '@models/config-environment.interface';

const base: string = '/';

export const environment: ConfigEnvironment = {
  production: false,
  api: {
    login: base + 'mscme-autenticacion/api/',
    apiCatalogos: base +'mscme-catalogos/api',
    apiRegistro:  base + 'mscme-registro/api',
    apiConvocatoria:   base +'mscme-convocatoria/api',
    apiDocumentos:  base +'mscme-documentos/api',
    apiAsignacionMesa:   base + 'mscme-asignacion',
    // Enfermería: destino fuera del despliegue.     apiCalificaciones:  base +  'mscme-calificaciones/api',
    apiAsistencia:  base +  'mscme-asistencia/api',
    apiAsignacionPlaza:   base + 'mscme-asignacion',
    // Enfermería: destino fuera del despliegue. apiSindical:   base + 'mscme-sindical/',
	apiAdmonPlazas: base + 'mscme-admon-plazas',
    apiAsignacionReporte: base + 'mscme-asignacion'
  }

}

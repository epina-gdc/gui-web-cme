import {ConfigEnvironment} from '@models/config-environment.interface';

const base: string = '/';

export const environment: ConfigEnvironment = {
  production: false,
  api: {
    login: base + 'mscme-enf-autenticacion/api/',
    apiCatalogos: base +'mscme-enf-catalogos/api',
    apiRegistro:  base + 'mscme-enf-registro/api',
    apiConvocatoria:   base +'mscme-enf-convocatoria/api',
    apiDocumentos:  base +'mscme-enf-documentos/api',
    apiAsignacionMesa:   base + 'mscme-enf-asignacion',
    // Enfermería: destino fuera del despliegue.     apiCalificaciones:  base +  'mscme-calificaciones/api',
    apiAsistencia:  base +  'mscme-enf-asistencia/api',
    apiAsignacionPlaza:   base + 'mscme-enf-asignacion',
    // Enfermería: destino fuera del despliegue. apiSindical:   base + 'mscme-sindical/',
	apiAdmonPlazas: base + 'mscme-enf-admon-plazas',
    apiAsignacionReporte: base + 'mscme-enf-asignacion'
  }

}

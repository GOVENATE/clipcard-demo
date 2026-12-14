// El tutorial del negocio vive en el layout (para seguir abierto al cambiar de pantalla); la pantalla de inicio solo pide abrirlo.
export const CLIENT_TOUR_EVENT = 'clip:client-tour'
export const openClientTour = () => window.dispatchEvent(new Event(CLIENT_TOUR_EVENT))

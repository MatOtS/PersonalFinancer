// What the form shows when the report could not be sent. `status` is the HTTP
// status of the response, or `null` when there was no response (network
// failure). A 422 is not handled here: it carries one error per field, which
// the form already shows under each field.
export const failureMessage = (status: number | null): string => {
  switch (status) {
    case 401:
      return "Tu sesión ha terminado. Vuelve a iniciar sesión";
    case 403:
      return "No tienes permiso para esta acción";
    case 502:
    case null:
      return "No se pudo enviar el reporte. Inténtalo de nuevo más tarde";
    case 503:
      return "El servicio de reportes no está configurado";
    default:
      return "Ha ocurrido un error, revisa la consola";
  }
};

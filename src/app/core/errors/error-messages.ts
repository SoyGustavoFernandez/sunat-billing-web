// Spanish texts for the stable error codes of the API, the codes starting with Portal are local
const BY_CODE: Readonly<Record<string, string>> = {
  'Portal.ApiUrl.Invalid':
    'La URL de la API no es válida. Usa https (http solo para localhost), sin usuario, consulta ni fragmento.',
  'Portal.PlatformKey.Malformed':
    'La clave de plataforma tiene espacios o caracteres no admitidos.',
  'Portal.Response.Invalid':
    'La respuesta no es la esperada. Revisa que la URL apunte a la API de facturación.',
  'Auth.PlatformKey.Invalid': 'La clave de plataforma no es válida.',
  'Auth.Required': 'La API pide otra credencial para esa ruta. Revisa la URL de la API.',
  'Auth.ApiKey.NoneToRotate': 'No queda ninguna API key que rotar.',
  'Auth.ApiKey.AlreadyRotated': 'La API key ya fue rotada por otra solicitud.',
  'Admin.Route.NotFound': 'La ruta de administración no existe. Revisa la versión de la API.',
  'Admin.Route.MethodNotAllowed': 'La API no admite esa operación en la ruta solicitada.',
  'Admin.Sandbox.NotAvailable':
    'El emisor de pruebas solo funciona cuando la API apunta a SUNAT Beta.',
  'Request.Invalid': 'La API no pudo leer la solicitud.',
  'Request.Validation': 'Revisa los campos marcados.',
  'Request.TooLarge': 'El contenido enviado es demasiado grande.',
  'Tenant.NotFound': 'La empresa no existe.',
  'Tenant.Inactive': 'La empresa está inactiva.',
  'Tenant.Certificate.Invalid': 'El certificado no es un PFX válido.',
  'Tenant.Certificate.WrongPassword': 'La contraseña no abre el certificado.',
  'Tenant.Certificate.Expired': 'El certificado está fuera de su periodo de validez.',
  'Tenant.Certificate.RucMismatch': 'El certificado no declara el RUC de la empresa.',
  'Document.NotFound': 'El comprobante no existe.',
  'Document.Cdr.NotAvailable': 'El comprobante todavía no tiene CDR.',
  'Document.Pdf.Format.Invalid': 'El formato de PDF no es válido.',
  'Document.Retry.InvalidStatus': 'Solo puedes reintentar un comprobante en estado de error.',
  'Document.Retry.DeadlineExceeded': 'Venció el plazo de envío a SUNAT.',
  'Document.Affected.NotAccepted': 'El comprobante afectado ya no está aceptado.',
  'Concurrency.Conflict': 'Otro proceso cambió el registro. Vuelve a cargarlo.',
  'Webhook.NotFound': 'El webhook no existe en esa empresa.',
  'Webhook.Url.NotAllowed': 'El destino del webhook debe ser una dirección pública con https.',
  'Webhook.Url.Duplicated': 'Esa URL ya está registrada.',
  'Webhook.Limit.Exceeded': 'La empresa ya tiene 5 webhooks activos.',
};

/** User facing message of a failed call. */
export function describeError(
  status: number,
  code: string | null,
  retryAfterSeconds: number | null,
): string {
  if (status === 429) {
    const wait = retryAfterSeconds === null ? 'unos segundos' : `${String(retryAfterSeconds)} s`;
    return `Demasiadas solicitudes. Espera ${wait} antes de volver a intentarlo.`;
  }

  const known = code === null ? undefined : BY_CODE[code];
  if (known !== undefined) {
    return known;
  }

  if (status === 0) {
    return 'No pude conectar con la API. Revisa la URL, que esté en marcha y que permita este origen (CORS).';
  }

  if (status === 401) {
    return 'La API rechazó la autenticación.';
  }

  if (status === 403) {
    return 'No tienes permiso para realizar esta operación.';
  }

  if (status === 404) {
    return 'No encontré el recurso solicitado en la API.';
  }

  if (status === 502 || status === 503 || status === 504) {
    return 'La API no está disponible en este momento.';
  }

  return status >= 500 ? 'La API tuvo un error interno.' : 'La API no pudo completar la solicitud.';
}

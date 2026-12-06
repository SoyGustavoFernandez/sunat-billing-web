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
  'Webhook.Events.Invalid': 'Elige al menos un evento válido.',
  'Tenant.Ruc.Invalid': 'El RUC no es válido.',
  'Tenant.Ruc.Duplicated': 'Ese RUC ya está registrado.',
  'Tenant.LegalName.Invalid': 'La razón social debe tener entre 3 y 200 caracteres.',
  'Tenant.TradeName.Invalid': 'El nombre comercial debe tener entre 3 y 200 caracteres.',
  'Tenant.Address.Required': 'Falta la dirección fiscal.',
  'Tenant.Address.Ubigeo.Invalid': 'El ubigeo debe tener 6 dígitos.',
  'Tenant.Address.Department.Invalid': 'Revisa el departamento (máximo 30 caracteres).',
  'Tenant.Address.Province.Invalid': 'Revisa la provincia (máximo 30 caracteres).',
  'Tenant.Address.District.Invalid': 'Revisa el distrito (máximo 30 caracteres).',
  'Tenant.Address.Urbanization.Invalid': 'Revisa la urbanización (máximo 25 caracteres).',
  'Tenant.Address.AddressLine.Invalid': 'La dirección debe tener entre 3 y 200 caracteres.',
  'Tenant.Address.EstablishmentCode.Invalid': 'El código de establecimiento tiene 4 dígitos.',
  'Tenant.Sol.Required': 'Faltan las credenciales SOL.',
  'Tenant.Sol.User.Invalid': 'Revisa el usuario SOL (máximo 20 caracteres).',
  'Tenant.Sol.Password.Invalid': 'Revisa la clave SOL (máximo 100 caracteres).',
  'Tenant.ConsultationUrl.Invalid': 'La URL de consulta no es válida (https, máximo 200).',
  'Admin.Search.TooLong': 'La búsqueda admite como máximo 100 caracteres.',
  'Admin.Documents.DocumentType.Invalid': 'El tipo de comprobante no es válido.',
  'Admin.Documents.Status.Invalid': 'El estado no es válido.',
  'Admin.Documents.Series.Invalid': 'La serie admite como máximo 4 caracteres.',
  'Admin.Documents.Number.Invalid': 'El número debe ser mayor que cero.',
  'Admin.Documents.CustomerDoc.Invalid':
    'El documento del cliente admite como máximo 15 caracteres.',
  'Admin.Documents.DateRange.Invalid': 'La fecha final no puede ser anterior a la inicial.',
  'Admin.Voids.Status.Invalid': 'El estado no es válido.',
  'Admin.Voids.Kind.Invalid': 'El tipo de lote no es válido.',
  'Admin.Webhooks.Status.Invalid': 'El estado de entrega no es válido.',
  'Document.ExternalId.Invalid': 'El identificador externo no es válido.',
  'Document.ExternalId.Conflict':
    'Ya existe un comprobante con ese identificador externo y otros datos.',
  'Document.DocumentType.Invalid': 'El tipo de comprobante no es válido.',
  'Document.Series.Invalid': 'La serie no es válida para ese tipo de comprobante.',
  'Document.Series.Exhausted': 'La serie llegó a su último número, usa otra.',
  'Document.Number.Invalid': 'El número no es válido.',
  'Document.Number.Duplicated': 'Esa serie y número ya están usados.',
  'Document.IssueDate.Invalid': 'La fecha de emisión es futura o venció el plazo de SUNAT.',
  'Document.Customer.Required': 'La factura necesita los datos del cliente.',
  'Document.Customer.DocumentType.Invalid': 'El tipo de documento del cliente no es válido.',
  'Document.Customer.DocumentNumber.Invalid': 'El número de documento del cliente no es válido.',
  'Document.Customer.Name.Invalid': 'El nombre del cliente debe tener entre 3 y 200 caracteres.',
  'Document.Lines.Empty': 'Agrega al menos una línea.',
  'Document.Line.Description.Invalid': 'Revisa la descripción de la línea.',
  'Document.Line.Quantity.NotPositive': 'La cantidad debe ser mayor que cero.',
  'Document.Line.UnitPrice.NotPositive': 'El precio debe ser mayor que cero.',
  'Document.Line.Amount.NotPositive': 'El importe de la línea debe ser al menos un céntimo.',
  'Document.Total.TooLarge': 'El total es demasiado grande.',
  'Document.ReasonCode.Invalid': 'El motivo no es válido.',
  'Document.Reason.Invalid': 'Describe el motivo (máximo 255 caracteres).',
  'Document.Affected.Required': 'Indica el comprobante afectado.',
  'Document.Affected.NotFound': 'El comprobante afectado no existe en esa empresa.',
  'Document.Affected.AmountExceeded': 'La nota supera el importe del comprobante afectado.',
  'Document.PricesIncludeIgv.Required': 'Indica si los precios incluyen IGV.',
};

/** Message of a field code, the code itself when the portal does not know it. */
export function describeCode(code: string): string {
  return BY_CODE[code] ?? `Valor no admitido (${code}).`;
}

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

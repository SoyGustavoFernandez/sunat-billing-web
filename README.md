# sunat-billing-web

Kompila Facturación: portal web de administración y monitoreo de la API de facturación electrónica SUNAT (`sunat-billing-api`). Es una aplicación Angular independiente: solo habla con la API por HTTP.

## Estado

El portal ya tiene todas sus pantallas. Cada una muestra estados de carga, vacío y error, respeta el `Retry-After` de un 429 y se adapta desde unos 375 px hasta escritorio.

| Ruta              | Qué hace                                                                                                                                                                             |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/dashboard`      | Indicadores, últimos comprobantes y alertas (certificados, comprobantes en error con reintento). Se actualiza a mano o cada 30 o 60 s, y se detiene al salir o con la pestaña oculta |
| `/tenants`        | Empresas con búsqueda y paginación. `/tenants/new` las registra y muestra la API Key una sola vez                                                                                    |
| `/tenants/:id`    | Certificado, credenciales SOL, URL de consulta, rotación de API Key y accesos a sus comprobantes, webhooks y bajas                                                                   |
| `/documents`      | Filtros combinables reflejados en la URL (sin documento ni búsqueda del cliente) y paginación                                                                                        |
| `/documents/:id`  | Detalle, historial de envíos, visor PDF (A4, ticket 80 y 58 mm), descargas, reintento, notas y bajas relacionadas                                                                    |
| `/voids`          | Lotes de baja (RA) y resúmenes (RC) con sus comprobantes                                                                                                                             |
| `/webhooks`       | Endpoints (alta con secreto de un solo uso, baja con confirmación) y entregas con su payload                                                                                         |
| `/service-health` | Estado de `/health`, `/health/live` y datos de `admin/system`                                                                                                                        |
| `/sandbox`        | Emite boletas, facturas y notas de crédito de prueba. Solo con la API en entorno BETA y con el emisor habilitado                                                                     |

Los secretos que devuelve la API (API Key de empresa y rotada, secreto de webhook) solo viven en memoria mientras se muestran: no pasan por `localStorage`, `sessionStorage` ni la URL. El portal avisa antes de salir sin haberlos copiado.

## Requisitos

- Node 24 (ver `.nvmrc`; `engines` pide `^24.15.0`) y npm 11 o superior
- La API en marcha (por defecto en `http://localhost:5080`) para usar el portal
- Docker, si quieres ejecutarlo en un contenedor

Si tu Node por defecto es otro, no hace falta que lo cambies: antepón el de la versión 24 al `PATH` de esa terminal.

```bash
# Git Bash con nvm para Windows
export PATH="$(cygpath -u "$LOCALAPPDATA/nvm/v24.23.0"):$PATH"
```

Los hooks de Git lo hacen solos si encuentran una versión 24 instalada con nvm.

## Puesta en marcha

```bash
npm ci
npm start
```

Abre `http://localhost:4200`. El servidor de desarrollo reenvía `/api` y `/health` a `http://localhost:5080` (`proxy.conf.json`), así que puedes dejar vacía la URL de la API en la pantalla de acceso.

## Scripts

| Script                                    | Qué hace                                                                   |
| ----------------------------------------- | -------------------------------------------------------------------------- |
| `npm start`                               | Servidor de desarrollo en el puerto 4200 con proxy hacia la API            |
| `npm run build`                           | Compilación de producción en `dist/sunat-billing-web/browser`              |
| `npm test -- --watch=false`               | Pruebas unitarias con Vitest, una sola pasada                              |
| `npm run test:governance`                 | Autoprueba del detector de secretos y de las reglas de commit              |
| `npm run lint`                            | ESLint (`lint:code`) y reglas de diseño (`lint:design`)                    |
| `npm run format` / `npm run format:check` | Prettier, aplicar o comprobar                                              |
| `npm run test:e2e-lib`                    | Pruebas de las utilidades de la infraestructura E2E                        |
| `npm run e2e:up` / `e2e:seed`             | Levanta la pila E2E aislada y la siembra (ver [Pruebas E2E](#pruebas-e2e)) |
| `npm run e2e` / `npm run e2e:down`        | Ejecuta la suite de Playwright / destruye la pila y sus temporales         |
| `npm run e2e:all`                         | `up`, `seed`, `e2e` y `down` (siempre limpia al terminar)                  |

## Acceso y seguridad

La pantalla de acceso pide la **clave de plataforma** de la API. En desarrollo (`localhost`) también deja elegir la URL base; un portal publicado usa siempre la API de su propio servidor.

- La clave da acceso a todas las empresas. Se guarda **solo en `sessionStorage`** (se pierde al cerrar la pestaña): nunca en el código, en `localStorage`, en una URL ni en los logs.
- Antes de entrar se comprueba contra `GET /api/v1/admin/system`.
- La cabecera `X-Platform-Key` se añade únicamente a `/api/v1/admin/*` y a `POST /api/v1/tenants` de la API configurada, y esas peticiones no siguen redirecciones.
- Cerrar sesión, o que la API rechace la clave (`Auth.PlatformKey.Invalid`), borra la sesión y recarga la aplicación para que no quede ningún dato en memoria.
- Ante un 429, el portal muestra la espera de `Retry-After` y no vuelve a llamar hasta que pase. La API bloquea la IP tras 20 fallos de autenticación en un minuto.
- La URL base debe ser `https`; `http` solo se admite para `localhost`, `127.0.0.1` y `[::1]`.

### URL de la API: mismo origen u otro origen

| Opción                     | Qué escribir                        | Qué necesitas                                                                                                                               |
| -------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Mismo origen (recomendada) | Nada                                | El proxy de `npm start` o del contenedor                                                                                                    |
| Otro origen                | Por ejemplo `http://localhost:5080` | Que la API permita el origen del portal en `Cors:AllowedOrigins` y, en el contenedor, que el origen de la API esté en `CSP_CONNECT_ORIGINS` |

## Docker

La imagen compila con Node 24 y sirve los archivos con nginx sin privilegios en el puerto 8080 del contenedor.

### Modo independiente

La API se publica en tu máquina y el portal la alcanza por `host.docker.internal`:

```bash
docker compose up -d --build
```

Abre `http://127.0.0.1:8081`. Esta dirección funciona con Docker Desktop. En Linux sin Docker Desktop, nginx no resuelve `host.docker.internal`: usa el modo de red de la API.

### Modo conectado a la red de la API

Une el portal a la red del compose de la API, que debe estar en marcha. La red se llama `<proyecto>_default`; por defecto, `sunat-billing_default`:

```bash
docker compose -f docker-compose.yml -f docker-compose.api-network.yml up -d --build
```

### Variables

Copia `.env.example` a `.env` si quieres cambiarlas. No contienen secretos.

| Variable               | Por defecto                        | Uso                                                                  |
| ---------------------- | ---------------------------------- | -------------------------------------------------------------------- |
| `WEB_PORT`             | `8081`                             | Puerto local, publicado solo en `127.0.0.1`                          |
| `API_UPSTREAM`         | `http://host.docker.internal:5080` | Destino del proxy en modo independiente; vacía lo desactiva          |
| `API_NETWORK`          | `sunat-billing_default`            | Red del compose de la API                                            |
| `API_NETWORK_UPSTREAM` | `http://api:8080`                  | Destino del proxy dentro de esa red                                  |
| `CSP_CONNECT_ORIGINS`  | `http://localhost:5080`            | Otros orígenes que el navegador puede llamar, separados por espacios |

Con `docker run`, la imagen trae `API_UPSTREAM` vacía (sin proxy). `API_UPSTREAM` es un origen, `http(s)://host[:puerto]`: la barra final se quita sola y, si trae ruta, consulta o credenciales, el contenedor no arranca.

### Qué hace el contenedor

- `/healthz` informa la salud del propio contenedor, sin depender de la API.
- `/api/*`, `/health` y `/health/*` se reenvían a la API. El contenedor arranca aunque la API no exista y responde 502 mientras no la alcance.
- El proxy responde 400 a una ruta con segmentos `.` o `..`, barras dobles o caracteres codificados `%2e`, `%2f` y `%5c`: así la API no puede leer una ruta distinta de la que vio nginx.
- Cualquier otra ruta devuelve la aplicación. `index.html` no se guarda en caché y los archivos con hash se guardan un año.
- Cabeceras de seguridad con una CSP sin `unsafe-inline` ni `unsafe-eval`: los estilos de Angular usan un nonce distinto en cada petición. La CSP permite URLs `blob:` en `iframe` para el visor de PDF.

### Antes de publicarlo fuera de tu máquina

- Pon delante un terminador TLS y añade allí HSTS: la clave viaja en una cabecera.
- Con el proxy, la API ve la IP del contenedor. En el compose de la API, define `FORWARDED_KNOWN_NETWORK` con la red del portal en formato CIDR (llega a la API como `ForwardedHeaders__KnownNetworks__0`, que es lo que configuras si la ejecutas de otra forma); si no, los 20 fallos de autenticación de una persona bloquean a todas. El proxy sobrescribe `X-Forwarded-For` con la IP que ve, así que un balanceador delante necesita su propia configuración.

## Pruebas E2E

Las pruebas E2E usan Playwright (Chromium sin interfaz) contra la **aplicación viva**: el portal en nginx, la API real, SQL Server y el servicio público de SUNAT Beta. No hay mocks. Los datos sintéticos de la siembra (empresas con RUC válido, certificados autofirmados, boletas, facturas, notas, una baja y webhooks) se emiten de verdad por la API.

### Requisitos

- Docker con `docker compose` v2.24 o superior (el override usa `!reset` y `!override`)
- Node 24 y `npm ci`, seguido de `npx playwright install chromium` la primera vez
- PowerShell: `powershell.exe` en Windows o `pwsh` en Linux y macOS, para `scripts/new-test-certificate.ps1` de la API
- El repositorio de la API junto a este (`../sunat-billing-api`), o su ruta en la variable `SUNAT_API_REPO`. Solo se lee: no se modifica ni se usa su `.env`
- Salida a `https://e-beta.sunat.gob.pe`. Si SUNAT Beta no responde, los comprobantes quedan en cola o con error y las pruebas que dependen de su respuesta fallan

### Cómo ejecutarlas

```bash
npm run e2e:up      # construye las imágenes desde el código actual y espera GET /health
npm run e2e:seed    # registra empresas y emite comprobantes por la API
npm run e2e         # suite completa contra nginx y una prueba de humo contra ng serve con proxy
npm run e2e:down    # elimina la pila, sus imágenes y los temporales
```

`npm run e2e:all` encadena los cuatro pasos y limpia aunque algo falle. Para una sola prueba, pasa argumentos a Playwright después de `--`: `npm run e2e -- documents -g Filter_ByType`.

### Qué se levanta

El proyecto de Compose se llama `sunat-e2e` y combina el `docker-compose.yml` de la API con `e2e/docker-compose.e2e.yml`, de modo que no toca nada de lo que ya corre en tu máquina:

| Servicio | Contenedor       | Publicado en                    |
| -------- | ---------------- | ------------------------------- |
| API      | `sunat-e2e-api`  | `127.0.0.1:5081`                |
| Portal   | `sunat-e2e-web`  | `127.0.0.1:8082`                |
| Receptor | `sunat-e2e-hook` | `127.0.0.1:8091`                |
| SQL      | `sunat-e2e-sql`  | sin puerto, solo la red interna |
| Bajas    | `sunat-e2e-dbup` | termina tras migrar             |

Red `sunat-e2e_default`, volumen `sunat-e2e_sunat_sql_data` e imágenes `sunat-e2e-api:e2e`, `sunat-e2e-dbup:e2e` y `sunat-e2e-web:e2e`. Los puertos se cambian con `E2E_API_PORT`, `E2E_WEB_PORT`, `E2E_HOOK_PORT` y `E2E_DEV_PORT` (4201, para `ng serve`).

### Secretos y temporales

- Cada `e2e:up` genera claves aleatorias (clave de plataforma, JWT, clave maestra, contraseña de SQL, contraseña de los PFX). Viajan por variables de entorno del proceso y se guardan solo en `<directorio temporal del sistema>/sunat-e2e-state`, fuera de los repositorios, con permisos restringidos. `e2e:down` borra ese directorio.
- Los certificados PFX se crean ahí con la clave aleatoria y se borran en cuanto la API los guarda; solo queda el de la empresa que registra la prueba de la interfaz, hasta `e2e:down`.
- Las credenciales SOL públicas de SUNAT Beta se leen de `E2E_SOL_USER` y `E2E_SOL_PASSWORD` o, si no existen, del README de la API (sección «Primer uso»). No están en este repositorio.
- Los informes, trazas y capturas van a `e2e/.artifacts/`, ignorada por Git. Abre el informe con `npx playwright show-report e2e/.artifacts/report`.
- Los artefactos de fallo (trazas y capturas) pueden contener la API Key efímera que la prueba tecleó o que el portal mostró una sola vez. Es una clave del stack efímero, que desaparece con `e2e:down`, y aun así no compartas esos artefactos fuera de tu equipo. En CI se conservan 3 días.
- `e2e:down` solo actúa sobre el proyecto `sunat-e2e`: comprueba que cada contenedor, volumen y red lleva ese nombre antes de borrarlos, y elimina únicamente las tres imágenes de arriba.

### Qué cubre

Acceso (clave correcta, clave rechazada, otro origen por CORS, cierre de sesión), inicio con indicadores reales, empresas (listado, alta desde el formulario con un `.pfx` temporal, API Key mostrada una sola vez, rotación con confirmación), explorador de comprobantes con filtros, detalle con historial de envíos, visor PDF en A4, ticket 80 mm y ticket 58 mm, descarga de XML y CDR, bajas, webhooks con entregas y payload, estado del sistema y emisor de pruebas. Cada prueba falla ante cualquier `console.error`, error de página o respuesta HTTP de 400 o más que no haya declarado como esperada.

Limitaciones del ambiente Beta:

- SUNAT Beta acepta cualquier credencial SOL, así que no hay forma natural de dejar un comprobante en `Error` ni de pedir un reintento. La siembra deja un comprobante `Rechazado` (código 2936, unidad de medida fuera de catálogo, una respuesta de SUNAT Beta de la que dependen las pruebas y que la propia siembra verifica; si SUNAT cambia o no responde, la siembra falla con un mensaje que lo distingue de un fallo del portal) y las pruebas del panel de errores comparan con los contadores de la API.
- El Chromium sin interfaz de Playwright no trae visor de PDF. Por eso las pruebas fuerzan `navigator.pdfViewerEnabled`: con `true` comprueban la respuesta de la API (200, `application/pdf` y firma `%PDF-`) y que el `iframe` apunta a un `blob:` con ese mismo PDF; con `false` comprueban que aparece el aviso de descarga y no el marco. No se verifica el dibujo del PDF dentro del visor del navegador.
- El portal exige `https` para los webhooks, pero la API en `Development` con `Webhooks__AllowInsecureTargets=true` acepta `http`. Por eso los webhooks de la siembra se crean por la API y la interfaz solo se prueba con la URL rechazada.

### En CI

`.github/workflows/e2e.yml` es manual (`workflow_dispatch`). Necesita acceso al repositorio privado de la API: pasa su nombre en `api_repository` y define el secreto `API_REPO_TOKEN`, un token con permiso de lectura sobre él. No forma parte de la CI normal para no exigir ese repositorio.

## Estructura

```text
src/
  app/
    core/       auth, errors, notifications, api (clientes y modelos), config, platform, layout
    shared/     componentes reutilizables
    features/   login y una carpeta por pantalla
  styles/       tokens y estilos base
  testing/      utilidades de las pruebas
docker/         plantillas de nginx y validación de arranque
scripts/        detector de secretos, reglas de commit y de diseño
e2e/            pila aislada, siembra y pruebas E2E con Playwright
```

La pantalla de salud usa la ruta `/service-health`, porque `/health` se reenvía a la API.

El contrato que consumen los clientes está en `docs/04-api-admin.md` del repositorio de la API. Si la API cambia, actualiza `src/app/core/api/models`.

## Diseño

Colores sólidos, sin degradados, con tokens en `src/styles/_tokens.scss`. Letra Inter en los textos y Space Grotesk en los títulos, servidas por el portal (`public/fonts`), y pie de página de Kompila (`app-kompila-footer`), como en los demás productos. Clases base disponibles:

| Uso               | Clases                                                                                                                 |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Botones           | `.btn` con `--primary`, `--danger` y `--sm`                                                                            |
| Formularios       | `.field`, `.field__label`, `.field__hint`, `.field__error`, `.input`, `.select`, `.textarea`                           |
| Tablas densas     | `.table-wrap`, `.table`, `.num`, `.table__empty`                                                                       |
| Estados           | `.badge` con `--success`, `--danger`, `--critical`, `--warning`, `--info`, `--neutral`                                 |
| Tarjetas y avisos | `.card`, `.card__title`, `.stat__value`, `.stat__label`, `.alert` con `--critical`, `--warning`, `--success`, `--info` |
| Maquetación       | `.page-header`, `.stack`, `.cluster`, `.grid`, `.visually-hidden`, `.text-muted`                                       |

Contraste (WCAG AA):

- El índigo de acento `#4A3FB0` es el color del producto: marca, botones, enlaces y foco. Admite texto blanco (8:1).
- El verde de éxito (`--color-success-*`) es solo para estados, como “Aceptado”. No uses el acento para indicar un estado.
- El rojo crítico `#FF0000` lleva texto negro (5,25:1); el blanco se queda en 4:1. Para texto rojo sobre fondos claros usa `--color-critical-text`.
- El ámbar lleva texto oscuro.

`npm run lint:design` verifica estos pares y falla si aparece un degradado.

## Gobierno del repositorio

- `pre-commit`: detector de secretos propio (`scripts/detect-secrets.mjs`) y `lint-staged`. El detector solo informa archivo, línea y regla, y rechaza los archivos `.env` y `*.env` (salvo los de ejemplo).
- `commit-msg`: Conventional Commits **en inglés y en una sola línea**, sin cuerpo ni `Co-Authored-By`: `tipo(alcance): descripción`.
  - Tipos: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `chore`, `build`, `ci`
  - Alcances: `init`, `core`, `shared`, `layout`, `dashboard`, `tenants`, `documents`, `voids`, `webhooks`, `health`, `sandbox`, `e2e`, `docker`, `ci`, `deps`
- El control del idioma es aproximado: rechaza caracteres no ASCII y palabras habituales en español.
- CI (`.github/workflows/ci.yml`): secretos y mensajes de cada commit, lint, formato, pruebas, compilación, auditoría y construcción de la imagen.

En las pruebas usa valores ficticios con la forma `fake-...-not-real`; el detector no admite otros. En archivos de configuración, referencia las variables como `$NOMBRE`, `${NOMBRE}` o `${NOMBRE:?mensaje}`.

Para no bloquear código de interfaz, el detector deja pasar:

- Frases de dos o más palabras formadas solo por letras (`'Clave revocada.'`) y textos de tres o más palabras. **No detecta una contraseña real con forma de frase**: revísalo antes de confirmar.
- Los valores `password`, `new-password` y `current-password`.
- Los enlaces de plantilla `[propiedad]="expresion()"` en `.html` y `.ts`.
- Los pares `'nombre', 'valor'` que no sean los primeros argumentos de una llamada, por ejemplo dentro de un arreglo.

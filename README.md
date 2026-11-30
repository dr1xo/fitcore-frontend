# FitCore Frontend

Aplicación web del prototipo FitCore para gestionar un gimnasio: usuarios, alumnos, profesores, clases, horarios, inscripciones, cuotas y pagos.

Cada perfil ve sus propias pantallas:

- **Administración**: dashboard con estadísticas, altas, bajas y modificaciones de todas las entidades, y reportes en PDF.
- **Profesor**: sus clases asignadas.
- **Alumno**: clases disponibles para inscribirse, sus reservas, sus cuotas y sus datos.

Los datos salen de la API REST de [fitcore-backend](https://github.com/SantiagoLares/fitcore-backend).

## Links

| Qué                    | Dónde                                                                                                               |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Sitio publicado        | [fabulous-salmiakki-1dfc91.netlify.app](https://fabulous-salmiakki-1dfc91.netlify.app)                              |
| API publicada (Render) | `https://fitcore-backend-sif7.onrender.com/api/v1`                                                                  |
| Repositorio del back   | [SantiagoLares/fitcore-backend](https://github.com/SantiagoLares/fitcore-backend)                                   |
| Contrato de la API     | [docs/contrato-api.md](https://github.com/SantiagoLares/fitcore-backend/blob/develop/docs/contrato-api.md) del back |

> La API está en el plan gratuito de Render: si estuvo un rato sin uso, el primer pedido puede tardar hasta un minuto en responder.

## Tecnologías

- [React 19](https://react.dev) y [TypeScript](https://www.typescriptlang.org).
- [Vite](https://vite.dev) para el servidor de desarrollo y la construcción.
- [React Router](https://reactrouter.com) para las rutas y las pantallas por perfil.
- [jsPDF](https://github.com/parallax/jsPDF) y jspdf-autotable para los reportes en PDF.
- [Vitest](https://vitest.dev) y [Testing Library](https://testing-library.com) para los tests.
- ESLint y Prettier para revisar el código y darle formato.
- [Netlify](https://www.netlify.com) para el deploy.

## Requisitos

- **Node.js 22** (Vite necesita 20.19 o superior, o 22.12 o superior; Netlify construye con Node 22).
- npm (viene con Node).
- Git.
- El **back corriendo en local** (ver su README) para poder iniciar sesión y ver datos.

Comprobar las versiones instaladas:

```powershell
node --version
npm --version
git --version
```

## Cómo levantarlo en local

### 1. Levantar el back

Seguir el README de [fitcore-backend](https://github.com/SantiagoLares/fitcore-backend). Tiene que quedar corriendo en `http://localhost:3000`, con `CORS_ORIGIN=http://localhost:5173` en su `.env` (es el valor de su `sample.env`).

### 2. Clonar el repositorio

En otra carpeta y otra terminal, para obtener la versión de integración:

```powershell
git clone --branch dev https://github.com/dr1xo/fitcore-frontend.git
cd fitcore-frontend
```

### 3. Instalar las dependencias

```powershell
npm ci
```

### 4. Configurar las variables de entorno

Crear `.env` a partir de `sample.env`, sin sobrescribir uno existente:

```powershell
if (-not (Test-Path .env)) {
    Copy-Item sample.env .env
}
```

`sample.env` ya apunta al back local (`http://localhost:3000/api/v1`), así que para desarrollar no hace falta cambiar nada. Más detalle en [Variables de entorno](#variables-de-entorno).

### 5. Iniciar el front

```powershell
npm run dev
```

La terminal tiene que quedar abierta. Vite muestra la dirección:

```text
➜  Local:   http://localhost:5173/
```

### 6. Comprobar que funciona

1. Abrir `http://localhost:5173` en el navegador: aparece la pantalla de **Iniciar sesión**.
2. Iniciar sesión con alguno de los [usuarios de prueba](#usuarios-de-prueba), por ejemplo `admin@fitcore.com` / `secreto123`.
3. Adentro de la aplicación, en el pie de la página tiene que decir **Servidor conectado**. Si dice _Sin conexión con el servidor_, o si el login responde con un error de conexión, ver [Comprobar que el front y el back se conectan](#comprobar-que-el-front-y-el-back-se-conectan).

## Scripts

| Comando                | Para qué sirve                                                       |
| ---------------------- | -------------------------------------------------------------------- |
| `npm run dev`          | Levanta el servidor de desarrollo en `http://localhost:5173`         |
| `npm run build`        | Revisa los tipos con TypeScript y construye el sitio en `dist`       |
| `npm run preview`      | Sirve la versión construida (`dist`) para probarla antes de publicar |
| `npm run test`         | Corre todos los tests una vez                                        |
| `npm run test:watch`   | Corre los tests y los repite al guardar cambios                      |
| `npm run lint`         | Revisa el código con ESLint                                          |
| `npm run lint:fix`     | Corrige automáticamente lo que ESLint puede arreglar                 |
| `npm run format`       | Aplica el formato de Prettier a todos los archivos                   |
| `npm run format:check` | Comprueba el formato sin modificar archivos                          |

## Tests

```powershell
npm run test
```

Los tests están al lado de cada archivo (`LoginPage.tsx` → `LoginPage.test.tsx`) y no necesitan el back: los pedidos a la API se simulan. La configuración común está en `src/test/setup.ts`.

## Estructura del proyecto

| Carpeta o archivo         | Contenido                                                                           |
| ------------------------- | ----------------------------------------------------------------------------------- |
| `src/main.tsx`            | Punto de entrada: monta la aplicación                                               |
| `src/AppRoutes.tsx`       | Todas las rutas y qué perfil puede entrar a cada una                                |
| `src/config/routes.ts`    | Secciones del menú lateral por perfil                                               |
| `src/pages`               | Una pantalla por archivo (listados, detalles, formularios de alta)                  |
| `src/components`          | Componentes de la aplicación: guards de sesión, botones de exportar a PDF           |
| `src/components/ui`       | Componentes reutilizables (ver [Componentes compartidos](#componentes-compartidos)) |
| `src/components/layout`   | Encabezado, menú lateral, pie y estado de la conexión con el back                   |
| `src/services`            | Pedidos a la API, uno por entidad (`api.ts` tiene la base común)                    |
| `src/context`             | Sesión del usuario (token y datos), guardada en el navegador                        |
| `src/hooks`               | `useForm`, `useSession` y `useProfile`                                              |
| `src/models`, `src/types` | Tipos de las entidades y de las respuestas de la API                                |
| `src/utils`               | Formato de fechas y montos, búsqueda y validadores                                  |
| `src/test`                | Configuración y utilidades de los tests                                             |
| `netlify.toml`            | Configuración del deploy en Netlify                                                 |
| `sample.env`              | Ejemplo de variables de entorno                                                     |

## Usuarios de prueba

El sistema cuenta con los siguientes usuarios de prueba para iniciar sesión con los distintos perfiles:

| Perfil         | Email                          | Contraseña   |
| -------------- | ------------------------------ | ------------ |
| Administración | `admin@fitcore.com`            | `secreto123` |
| Profesor       | `federico.martinez@gmail.com`  | `secreto123` |
| Profesor       | `carolina.rodriguez@gmail.com` | `secreto123` |
| Alumno         | `lucia.gomez88@gmail.com`      | `secreto123` |

Son credenciales de demostración del prototipo.

Para probar cada perfil, iniciar sesión con las credenciales correspondientes y verificar el rol en la sección de perfil. Cerrar sesión antes de ingresar con otro usuario.

## Componentes compartidos

Los componentes reutilizables están en `src/components/ui` y se importan desde un único lugar:

```tsx
import { Button, DataTable, FormField, SearchInput } from '../components/ui'
```

Sirven de base para los listados y formularios de todas las entidades. Los colores salen de las variables CSS de `src/index.css`, así que cambian junto con el resto de la aplicación.

| Componente    | Para qué sirve                                                           |
| ------------- | ------------------------------------------------------------------------ |
| `DataTable`   | Tabla con paginado y selector de cantidad de registros por página        |
| `SearchInput` | Buscador de texto                                                        |
| `FormField`   | Campo de texto con etiqueta y mensaje de error                           |
| `SelectField` | Lista desplegable con etiqueta y mensaje de error                        |
| `Button`      | Botón con variantes (`primary`, `secondary`, `danger`) y estado de carga |
| `FormMessage` | Mensaje de carga, éxito o error de un formulario                         |
| `Alert`       | Mensaje suelto de error, éxito o información                             |
| `Spinner`     | Indicador de carga                                                       |
| `Pagination`  | Botones Anterior / Siguiente (lo usa `DataTable`)                        |

### Tabla paginada: `DataTable`

La tabla recibe la lista completa y se encarga sola del paginado y del selector de registros por página (5, 10, 20 o 50).

| Prop              | Tipo                           | Obligatoria | Descripción                                                     |
| ----------------- | ------------------------------ | ----------- | --------------------------------------------------------------- |
| `columns`         | `Column<T>[]`                  | Sí          | Columnas: `key`, `header` y, opcionalmente, `render`            |
| `data`            | `T[]`                          | Sí          | Registros a mostrar                                             |
| `getRowKey`       | `(row: T) => string \| number` | Sí          | Devuelve un identificador único por fila (por ejemplo, el `id`) |
| `loading`         | `boolean`                      | No          | Muestra el indicador de carga en lugar de las filas             |
| `error`           | `string`                       | No          | Muestra un mensaje de error en lugar de la tabla                |
| `emptyMessage`    | `string`                       | No          | Texto cuando no hay registros                                   |
| `pageSizeOptions` | `number[]`                     | No          | Opciones del selector. Por defecto `[5, 10, 20, 50]`            |
| `initialPageSize` | `number`                       | No          | Registros por página al abrir. Por defecto, la primera opción   |

Cada columna muestra `row[key]`. Si necesita algo distinto (un botón, una fecha formateada), se usa `render`.

### Ejemplo: listado con buscador

```tsx
import { useMemo, useState } from 'react'
import { Button, DataTable, SearchInput, type Column } from '../components/ui'
import { filterBySearch } from '../utils/search'

interface Profesor {
  id: number
  nombre: string
  email: string
}

const columns: Column<Profesor>[] = [
  { key: 'nombre', header: 'Nombre' },
  { key: 'email', header: 'Email' },
  {
    key: 'acciones',
    header: 'Acciones',
    render: (profesor) => (
      <Button variant="secondary" onClick={() => editar(profesor.id)}>
        Editar
      </Button>
    ),
  },
]

export function ProfesoresPage() {
  const [profesores] = useState<Profesor[]>([]) // los datos vienen de la API
  const [search, setSearch] = useState('')

  const filtrados = useMemo(
    () => filterBySearch(profesores, search, ['nombre', 'email']),
    [profesores, search],
  )

  return (
    <>
      <SearchInput value={search} onChange={setSearch} />
      <DataTable
        columns={columns}
        data={filtrados}
        getRowKey={(profesor) => profesor.id}
      />
    </>
  )
}
```

`filterBySearch` ignora mayúsculas y acentos. Si los datos todavía se están pidiendo, se pasa `loading`; si la petición falla, `error="No se pudieron cargar los profesores"`.

### Formularios: `useForm`

El hook `useForm` maneja los valores, las validaciones, el estado de envío y los mensajes. Los valores del formulario siempre son texto (`string`) y se declaran con `type`, no con `interface`.

```tsx
import { Button, FormField, FormMessage } from '../components/ui'
import { useForm } from '../hooks/useForm'
import { email, minLength, required } from '../utils/validators'

export function ProfesorForm() {
  const form = useForm({
    initialValues: { nombre: '', email: '' },
    rules: {
      nombre: [required(), minLength(3)],
      email: [required(), email()],
    },
    onSubmit: async (values) => {
      await crearProfesor(values) // si lanza un error, se muestra el mensaje
    },
    successMessage: 'Profesor guardado correctamente',
  })

  return (
    <form className="form" onSubmit={form.handleSubmit} noValidate>
      <FormField label="Nombre" required {...form.getFieldProps('nombre')} />
      <FormField
        label="Email"
        type="email"
        required
        {...form.getFieldProps('email')}
      />
      <FormMessage status={form.status} message={form.message} />
      <div className="form-actions">
        <Button type="submit" loading={form.submitting}>
          Guardar
        </Button>
      </div>
    </form>
  )
}
```

- Los errores aparecen al salir de un campo y al enviar. Si hay errores, `onSubmit` no se ejecuta.
- `form.status` puede ser `idle`, `submitting`, `success` o `error`.
- `form.reset()` limpia el formulario. Para cargar datos al editar, `form.reset(valoresDeLaEntidad)`.
- `<form noValidate>` evita que el navegador muestre sus propios mensajes de validación.
- Para listas desplegables se usa `SelectField` con `options={[{ value, label }]}`.

### Validadores

Están en `src/utils/validators.ts`. Todos aceptan un mensaje propio como último parámetro.

| Validador                 | Valida que...                    |
| ------------------------- | -------------------------------- |
| `required()`              | el campo no esté vacío           |
| `minLength(n)`            | tenga al menos `n` caracteres    |
| `maxLength(n)`            | tenga como máximo `n` caracteres |
| `email()`                 | tenga formato de email           |
| `positiveNumber()`        | sea un número mayor a 0          |
| `pattern(regex, mensaje)` | cumpla una expresión regular     |

Salvo `required`, ignoran los campos vacíos: para un campo obligatorio se combinan, por ejemplo `[required(), email()]`. Para una regla nueva alcanza con una función `(valor) => mensaje | undefined`.

### Mensajes

```tsx
<Alert type="error">No se pudo cargar la lista</Alert>
<Alert type="success">Cambios guardados</Alert>
<Button loading>Guardando</Button>
<Spinner label="Cargando clases..." />
```

## Variables de entorno

| Variable       | Para qué sirve                              | Ejemplo                              |
| -------------- | ------------------------------------------- | ------------------------------------ |
| `VITE_API_URL` | URL base de la API del back (con `/api/v1`) | `https://mi-api.onrender.com/api/v1` |

El archivo de ejemplo es `sample.env`:

```dotenv
VITE_API_URL=http://localhost:3000/api/v1
```

- En desarrollo, copiá `sample.env` como `.env` (ver [Cómo levantarlo en local](#4-configurar-las-variables-de-entorno)). Si no hay `.env`, el front usa igual `http://localhost:3000/api/v1`.
- Para probar el front local contra la API publicada, poné en `.env` la URL de Render: `VITE_API_URL=https://fitcore-backend-sif7.onrender.com/api/v1`.
- El archivo `.env` no se sube al repositorio. `sample.env` sí, porque no tiene datos secretos.
- Vite incorpora la variable al **construir** el proyecto. Si se cambia en Netlify, hay que volver a desplegar para que tenga efecto.
- La URL se usa desde `src/services/api.ts`, que ofrece `apiGet` y `apiRequest` para hablar con el back.

## Deploy

El front está publicado en **[fabulous-salmiakki-1dfc91.netlify.app](https://fabulous-salmiakki-1dfc91.netlify.app)** y usa la API de Render (`https://fitcore-backend-sif7.onrender.com/api/v1`).

Netlify tiene deploy automático: cada cambio que llega a la rama `main` genera una nueva versión del sitio.

La configuración está en `netlify.toml`: comando de construcción (`npm run build`), carpeta publicada (`dist`) y una redirección para que las rutas de la aplicación (por ejemplo `/clases`) funcionen al recargar la página.

### Configurar el sitio en Netlify

1. En Netlify: **Add new site → Import an existing project**, elegir GitHub y este repositorio.
2. Rama de producción: `main`.
3. En **Environment variables**, agregar `VITE_API_URL` con la URL del back desplegado, terminada en `/api/v1` y sin barra final.
4. Desplegar. Netlify asigna una URL del estilo `https://nombre-del-sitio.netlify.app`.

### CORS

El back solo acepta pedidos del origen configurado en su variable `CORS_ORIGIN`. En el servicio donde está desplegado el back, `CORS_ORIGIN` tiene que ser **exactamente** la URL del front:

- con `https://`
- sin barra final (`https://nombre-del-sitio.netlify.app`, no `https://nombre-del-sitio.netlify.app/`)
- sin ruta

Después de cambiarla, reiniciar el back.

### Comprobar que el front y el back se conectan

Después de iniciar sesión, en el pie de la página aparece el estado de la conexión con el servidor:

| Mensaje                        | Significado                                          |
| ------------------------------ | ---------------------------------------------------- |
| `Servidor conectado`           | El front llegó a la API (`/api/v1/health`) sin error |
| `Sin conexión con el servidor` | Hay un problema de URL, de CORS o el back está caído |

Si aparece `Sin conexión con el servidor`, revisar en este orden:

1. Que `VITE_API_URL` esté bien escrita y se haya vuelto a desplegar el front después de cambiarla.
2. Que abrir `<VITE_API_URL>/health` en el navegador muestre `{"status":"ok", ...}`.
3. Que `CORS_ORIGIN` del back sea exactamente la URL del front.
4. En el navegador, abrir las herramientas de desarrollo (F12) y mirar la pestaña **Console**: un error `blocked by CORS policy` confirma que el problema es el paso 3.

## Flujo de trabajo

Cada integrante trabaja en su rama `alumno/nombre` y abre un pull request hacia `dev`.

`dev` reúne los cambios del equipo. `main` se usa para las versiones validadas: lo que llega a `main` se publica en Netlify.

## Equipo

- Agustín Cepeda.
- Santiago Lares.
- Rodrigo Copreni.
- Juan Ramírez.
- Agustín Pascuali.

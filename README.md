# Sistema de Objetos Perdidos UBB

Aplicación web para registrar, aprobar y administrar objetos perdidos encontrados en la Universidad del Bío-Bío.

El proyecto separa el frontend y el backend, utiliza PostgreSQL mediante Prisma y cuenta con autenticación basada en JWT.

## Funcionalidades

- Registro e inicio de sesión con verificación de correo.
- Recuperación y restablecimiento de contraseñas.
- Registro de objetos perdidos con categoría, descripción, punto de entrega y fotografías.
- Gestión de objetos pendientes y aprobados.
- Gestión de objetos entregados y registros de retiro.
- Administración de usuarios y asignación de roles.
- Configuración del plazo límite para conservar objetos.
- Bitácora de operaciones y limpieza automática de objetos vencidos.

## Roles

- `USUARIO_UBB`: registra objetos y consulta sus registros.
- `ADMIN_PUNTO`: administra objetos pendientes y aprobados de su punto de entrega.
- `ADMIN_SISTEMA`: administra usuarios, roles y la configuración global del sistema.

## Tecnologías

### Frontend

- React 19
- React Router 7.18
- Vite
- JavaScript
- CSS

### Backend

- Node.js
- Express 5
- Prisma 6
- PostgreSQL
- Zod
- JWT
- bcryptjs
- Multer
- Nodemailer

## Requisitos

- Node.js 20.19 o superior, o Node.js 22.12 o superior.
- npm.
- PostgreSQL.
- Una cuenta de Gmail con contraseña de aplicación, si se utilizarán correos de verificación y recuperación.

## Estructura

```text
ProyectoISW/
├── backend/
│   ├── prisma/
│   │   ├── migrations/
│   │   ├── schema.prisma
│   │   ├── seed.js
│   │   └── promote-user.js
│   ├── src/
│   │   ├── controllers/
│   │   ├── routes/
│   │   ├── schemas/
│   │   ├── services/
│   │   ├── middlewares/
│   │   └── utils/
│   └── index.js
└── frontend/
    └── src/
        ├── api/
        ├── components/
        ├── hooks/
        └── assets/
```

## Instalación

### 1. Clonar el repositorio

```bash
git clone <URL_DEL_REPOSITORIO>
cd ProyectoISW
```

### 2. Instalar dependencias

```bash
npm install --prefix backend
npm install --prefix frontend
```

### 3. Crear la base de datos

En PostgreSQL, crea una base de datos. Por ejemplo:

```sql
CREATE DATABASE "proyectoISW";
```

### 4. Configurar el backend

Copia el archivo de ejemplo:

```bash
cd backend
cp .env.example .env
```

En PowerShell también puedes usar:

```powershell
cd backend
Copy-Item .env.example .env
```

Completa `.env`:

```env
DATABASE_URL="postgresql://postgres:TU_CONTRASENA@localhost:5432/proyectoISW?schema=public"
PORT=3000
FRONTEND_URL=http://localhost:5173
EMAIL_USER=tu-correo@gmail.com
EMAIL_PASS=tu-clave-de-aplicacion
JWT_SECRET=una-clave-larga-y-aleatoria
JWT_EXPIRES_IN=7d
```

Notas:

- Cambia `TU_CONTRASENA` y los datos de PostgreSQL según tu configuración.
- `JWT_SECRET` debe ser una clave secreta larga y aleatoria.
- `EMAIL_USER` y `EMAIL_PASS` se usan para enviar correos con Gmail.
- `FRONTEND_URL` debe indicar la URL desde la que se ejecuta el frontend.

### 5. Configurar el frontend

Para usar el backend local desde Vite, copia el ejemplo:

```bash
cd ../frontend
cp .env.example .env
```

Desde PowerShell:

```powershell
cd ../frontend
Copy-Item .env.example .env
```

Define la URL del backend:

```env
VITE_API_URL=http://localhost:3000/api
```

Si no se define `VITE_API_URL`, el frontend intenta conectarse automáticamente a `http://localhost:3000/api`.

## Crear y migrar la base de datos

Desde la carpeta `backend`:

```bash
npm run db:migrate
npx prisma generate
```

## Ejecutar en desarrollo

Ejecuta el backend en una terminal:

```bash
cd backend
npm run dev
```

Ejecuta el frontend en otra terminal:

```bash
cd frontend
npm run dev
```

Accede a:

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:3000`
- Health check: `http://localhost:3000/api/health`

## Producción local

Construye el frontend:

```bash
cd frontend
npm run build
```

Después inicia el backend:

```bash
cd ../backend
npm start
```

El backend sirve el contenido generado en `frontend/dist` y la aplicación estará disponible en `http://localhost:3000`.

## Comandos útiles

Desde `backend`:

```bash
npm run dev          # Ejecuta el backend con recarga automática
npm start            # Ejecuta el backend
npm run db:migrate   # Aplica migraciones a la base de datos
npm run db:seed      # Ejecuta el seed de datos
npm run promote:user -- correo@dominio.cl ADMIN_SISTEMA
```

Desde `frontend`:

```bash
npm run dev      # Servidor de desarrollo
npm run build    # Genera la versión de producción
npm run preview  # Previsualiza la versión compilada
npm run lint     # Ejecuta ESLint
```

El comando `promote:user` admite los roles `USUARIO_UBB`, `ADMIN_PUNTO` y `ADMIN_SISTEMA`.

> El seed elimina datos existentes antes de cargar datos de prueba. Úsalo únicamente en una base de datos de desarrollo.

## API principal

| Recurso | Ruta base |
|---|---|
| Autenticación | `/api/autenticacion` |
| Objetos | `/api/objects` |
| Configuración de hora | `/api/configuracion-hora` |
| Estado del servidor | `/api/health` |

Las rutas protegidas requieren el encabezado:

```http
Authorization: Bearer <token>
```

## Licencia

Este proyecto fue desarrollado con fines académicos para el curso Proyecto de Ingeniería de Software.
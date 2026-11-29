# Frontend del Sistema de Objetos Perdidos UBB

Frontend desarrollado con React, React Router y Vite para registrar, revisar y administrar objetos perdidos.

## Requisitos

- Node.js 20.19 o superior, o Node.js 22.12 o superior.
- npm.
- Backend disponible en `http://localhost:3000` o una URL configurada mediante `VITE_API_URL`.

## Instalación

Desde la raíz del repositorio:

```bash
npm install --prefix frontend
```

Luego configura la URL del backend:

```bash
cd frontend
cp .env.example .env
```

En PowerShell:

```powershell
cd frontend
Copy-Item .env.example .env
```

El archivo `.env` puede contener:

```env
VITE_API_URL=http://localhost:3000/api
```

Si `VITE_API_URL` no está definida, el frontend intenta utilizar el backend disponible en el puerto `3000`.

## Comandos

Desde la carpeta `frontend`:

```bash
npm run dev      # Servidor de desarrollo
npm run build    # Genera la versión de producción en dist/
npm run preview  # Previsualiza la version compilada
npm run lint     # Ejecuta ESLint
```

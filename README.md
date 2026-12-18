# UNSA • Sistema de Aforos, Personal y Refrigerio (DA)

Sistema web para el examen de admisión: calcula el aforo por aula (**Filas × Columnas**), permite
seleccionar pabellones con **conteo regresivo** de postulantes, dimensiona el **personal** y genera el
**padrón de refrigerios** por técnico encargado (Word / PDF). Incluye **inicio de sesión** con roles.

| Capa | Tecnología |
|---|---|
| Base de datos | PostgreSQL 16 |
| Backend (API) | NestJS 10 + Prisma 5 + JWT en cookie httpOnly |
| Frontend | Next.js 14 (App Router) + TypeScript + Tailwind CSS 3 |

```
unsa-aforo/
├─ docker-compose.yml     PostgreSQL para desarrollo
├─ backend/               API NestJS (puerto 4000)
│  ├─ prisma/             schema.prisma y seed.ts (datos de ejemplo)
│  └─ src/                auth, usuarios, infraestructura, procesos, personas, calculo
└─ frontend/              Next.js (puerto 3000)
```

## 1. Requisitos

- **Node.js 20 o superior** (probado con Node 22) y npm.
- **Docker Desktop** (recomendado) **o** PostgreSQL 14+ instalado.

## 2. Puesta en marcha (paso a paso)

### 2.1 Base de datos

Con Docker (desde la carpeta `unsa-aforo`):

```bash
docker compose up -d
```

Sin Docker: crea el usuario y la base en tu PostgreSQL y ajusta `DATABASE_URL` en el paso 2.2.

```sql
CREATE USER unsa WITH PASSWORD 'unsa_dev_pass' CREATEDB;
CREATE DATABASE unsa_aforo OWNER unsa;
```

### 2.2 Backend

```bash
cd backend
cp .env.example .env          # en Windows (CMD): copy .env.example .env
```

Edita `.env` y cambia **`JWT_SECRET`** por un valor largo y aleatorio
(por ejemplo, el resultado de `openssl rand -base64 48`). Luego:

```bash
npm install
npx prisma migrate dev --name init    # crea las tablas
npm run seed                          # usuario admin + pabellones y personas de ejemplo
npm run start:dev                     # API en http://localhost:4000
```

### 2.3 Frontend (otra terminal)

```bash
cd frontend
npm install
npm run dev                           # http://localhost:3000
```

### 2.4 Ingresar

Abre **http://localhost:3000** e inicia sesión con el usuario que crea el seed:

- Correo: `admin@unsa.edu.pe`
- Contraseña: `Admin123*`

> **Cambia esa contraseña** (o define `ADMIN_EMAIL` / `ADMIN_PASSWORD` en `backend/.env` antes de
> ejecutar `npm run seed`). Los pabellones y nombres del seed son **datos de ejemplo**.

## 3. Cómo se usa

1. **Dashboard**: aforo total, cobertura de postulantes, personal y estado por área.
2. **Pabellones, Pisos y Aulas**: edita Filas × Columnas, marca aulas no disponibles, agrega pisos, aulas y pabellones.
3. **Selección y Conteo**: ingresa el total de postulantes y marca aulas individuales o pabellones completos; ves cuánto falta o sobra. *Autoseleccionar* elige aulas en orden hasta cubrir la meta.
4. **Cálculo de Personal**: controladores, técnicos (ajustables con +/−), guarderos, administrativos e Imagen/UNSA TV.
5. **Administrar procesos**: crea, renombra, cambia postulantes y elimina procesos; cada uno conserva sus datos.
6. **Registro de Personal**: habilitado al cubrir el aforo; carga candidatos para el proceso y sortea los requeridos con una animación visible.
7. **Técnicos y Controladores**: revisa y edita los grupos por área y pabellón; se usan los ganadores sorteados para ese proceso.
8. **Lista de Refrigerio**: descarga Word (.doc) o imprime / guarda PDF.

El botón **+** junto a «Convocatoria vigente» permite crear procesos rápidamente. El apartado **Administrar procesos**
permite corregir su nombre o postulantes y eliminar procesos; eliminar uno borra también sus aulas seleccionadas,
candidatos y resultados de sorteo. El banco de personal y sus ganadores son independientes por proceso.

### Reglas de cálculo (`backend/src/calculo/calculo.ts`)

- Aforo de un aula = **filas × columnas** (solo aulas disponibles). Biomédicas **no** se usa para el examen.
- **1 controlador** por aula abierta.
- **1 técnico cada 5 aulas** (mínimo 1 por pabellón seleccionado), ajustable. **Guarderos = técnicos**.
- Refrigerios = 1 por técnico + 1 por controlador.
- Total personal = controladores + técnicos + guarderos + administrativos + Imagen/TV.

Si cambian las reglas, se modifican en ese único archivo (tiene pruebas en `calculo.spec.ts`).

## 4. Roles

| Rol | Permisos |
|---|---|
| `ADMIN` | Todos los permisos, incluida la gestión de usuarios; no se puede restringir |
| `PLANIFICADOR` | Todos los permisos por defecto; configurables por módulo |
| `CONSULTA` | Solo lectura por defecto; configurable por módulo |

En **Usuarios y permisos**, ADMIN puede asignar a cada rol los permisos de **ver, crear, editar y borrar**
para cada módulo. La configuración se comparte entre las cuentas del mismo rol y se aplica también en la API.
Además, cada usuario solo accede a las interfaces habilitadas en su cuenta. Para crear, editar o borrar un
módulo también debe estar habilitado el permiso de ver.

Crear un usuario (solo ADMIN; inicia sesión en la web y usa la API desde el navegador, o con `curl` y la cookie):

```bash
curl -c cookies.txt -H "Content-Type: application/json" -d '{"email":"admin@unsa.edu.pe","password":"Admin123*"}' http://localhost:4000/auth/login
curl -b cookies.txt -H "Content-Type: application/json" \
  -d '{"nombre":"Nombre Apellido","email":"persona@unsa.edu.pe","password":"UnaClaveLarga123","rol":"PLANIFICADOR"}' \
  http://localhost:4000/usuarios
```

## 5. API (resumen)

`POST /auth/login` · `POST /auth/logout` · `GET /auth/me` · `GET|POST /usuarios` · `PATCH|DELETE /usuarios/:id`
`GET /usuarios/permisos` · `PUT /usuarios/permisos/:rol` (solo ADMIN)
`GET|POST /pabellones` · `POST /pabellones/:id/pisos` · `POST /pisos/:id/aulas` · `PATCH /aulas/:id`
`GET|POST /procesos` · `GET /procesos/activo` · `PATCH|DELETE /procesos/:id` · `POST /procesos/:id/activar` · `GET /procesos/:id/resumen`
`PUT /procesos/:id/pabellones/:pabId/seleccion` · `PUT /procesos/:id/aulas/:aulaId/seleccion` · `POST /procesos/:id/seleccion/todos|auto` · `POST /procesos/:id/pabellones/:pabId/tecnicos`
`GET|PUT /procesos/:id/asignaciones` · `PUT /procesos/:id/personal/sorteo` · `GET|POST /personas?procesoId=:id`

El navegador llama a `/api/...` y Next.js lo reenvía a la API (`frontend/next.config.js`), por lo que la cookie
de sesión queda en el mismo origen.

## 6. Pruebas

```bash
cd backend && npm test      # reglas de cálculo + login, cookies y permisos por rol
cd frontend && npm run lint # verificación de tipos (tsc)
```

## 7. Producción

1. `backend/.env`: `JWT_SECRET` largo y único, `COOKIE_SECURE=true` (HTTPS), `FRONTEND_URL` con el dominio real.
2. Backend: `npm run build && npx prisma migrate deploy && npm run start:prod`.
3. Frontend: define `API_URL` (URL interna de la API) **antes** de `npm run build`; luego `npm start`.
4. Sirve todo detrás de HTTPS (Nginx o similar) y cambia la contraseña del admin.
5. Pendientes recomendados: límite de intentos de login (rate limiting), respaldos de PostgreSQL y logs de auditoría.

### Vercel + Render + Neon

El repositorio incluye `render.yaml` para desplegar la API NestJS en Render. Para probar el proyecto con los planes gratuitos:

1. Crea una base PostgreSQL en Neon y copia su cadena de conexión directa (`DATABASE_URL`). No la guardes en el repositorio.
2. Importa el repositorio en Vercel y configura `frontend` como **Root Directory**. Vercel detectará Next.js.
3. En Render, crea un **Blueprint** desde el mismo repositorio y completa las variables que solicita: `DATABASE_URL` (Neon), `FRONTEND_URL` (dominio Vercel), `ADMIN_EMAIL` y `ADMIN_PASSWORD` (contraseña nueva y segura). Render genera `JWT_SECRET`.
4. Cuando Render termine, copia la URL pública del backend. Agrégala como `API_URL` en las variables de entorno de Vercel y vuelve a desplegar el frontend.
5. Si el dominio de Vercel cambia, actualiza `FRONTEND_URL` en Render. El comando de inicio aplica migraciones y ejecuta el seed, que crea la cuenta inicial y datos de ejemplo si aún no existen.

No uses las credenciales de desarrollo ni la contraseña de ejemplo del seed en el despliegue. Los servicios gratuitos pueden suspenderse por inactividad y tienen límites de uso; para producción con datos reales, configura respaldos y evalúa planes con disponibilidad garantizada.

## 8. Personalización

- **Escudo oficial:** reemplaza el SVG de `frontend/components/Escudo.tsx` por tu imagen (`public/escudo-unsa.png`).
- **Personal:** registra una lista de candidatos por proceso y sortea la cantidad requerida antes de asignar.
- **Disponibilidad de aulas:** `Aula.disponible` es general (igual que en el prototipo original); la selección de pabellones sí es por proceso.

## 9. Problemas frecuentes

- `P1001: Can't reach database server`: la base no está encendida o `DATABASE_URL` no coincide (`docker compose ps`).
- Quedas en bucle de login: borra las cookies de `localhost` y vuelve a entrar.
- Cambiaste el esquema de Prisma: `npx prisma migrate dev`. Para empezar de cero en desarrollo: `npx prisma migrate reset`.

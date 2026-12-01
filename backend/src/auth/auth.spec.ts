import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../app.module';
import { PrismaService } from '../prisma/prisma.service';

process.env.JWT_SECRET = 'secreto-de-prueba';

describe('autenticación y permisos (con base de datos simulada)', () => {
  let app: INestApplication;
  const usuarios = [
    { id: 1, nombre: 'Admin', email: 'admin@unsa.edu.pe', passwordHash: bcrypt.hashSync('Clave-Segura-1', 4), rol: 'ADMIN', interfaces: ['DASHBOARD', 'PROCESOS'], activo: true },
    { id: 2, nombre: 'Lector', email: 'lector@unsa.edu.pe', passwordHash: bcrypt.hashSync('Clave-Segura-2', 4), rol: 'CONSULTA', interfaces: ['DASHBOARD', 'PROCESOS'], activo: true },
    { id: 3, nombre: 'Baja', email: 'baja@unsa.edu.pe', passwordHash: bcrypt.hashSync('Clave-Segura-3', 4), rol: 'PLANIFICADOR', interfaces: ['DASHBOARD'], activo: false },
    { id: 4, nombre: 'Planificador', email: 'planificador@unsa.edu.pe', passwordHash: bcrypt.hashSync('Clave-Segura-4', 4), rol: 'PLANIFICADOR', interfaces: ['PROCESOS'], activo: true },
  ];
  const interfaces = ['DASHBOARD', 'PROCESOS', 'INFRAESTRUCTURA', 'SELECCION', 'PERSONAL', 'PERSONAS', 'ASIGNACION', 'REFRIGERIO'];
  const permisosRol = ['ADMIN', 'PLANIFICADOR', 'CONSULTA'].flatMap((rol) => interfaces.map((interfaz) => ({
    rol,
    interfaz,
    ver: true,
    crear: rol !== 'CONSULTA',
    editar: rol !== 'CONSULTA',
    borrar: rol !== 'CONSULTA',
  })));
  const fake = {
    $connect: async () => undefined,
    $disconnect: async () => undefined,
    $transaction: async (operaciones: Promise<unknown>[]) => Promise.all(operaciones),
    rolPermiso: {
      findMany: async ({ where }: { where?: { rol?: string } } = {}) => permisosRol.filter((permiso) => !where?.rol || permiso.rol === where.rol),
      upsert: async ({ where, create, update }: { where: { rol_interfaz: { rol: string; interfaz: string } }; create: Record<string, unknown>; update: Record<string, unknown> }) => {
        const existente = permisosRol.find((permiso) => permiso.rol === where.rol_interfaz.rol && permiso.interfaz === where.rol_interfaz.interfaz);
        if (existente) Object.assign(existente, update);
        else permisosRol.push(create as typeof permisosRol[number]);
      },
    },
    usuario: {
      findUnique: async ({ where }: { where: { id?: number; email?: string } }) => usuarios.find((u) => u.id === where.id || u.email === where.email) ?? null,
      findMany: async () => usuarios.map(({ passwordHash, ...u }) => u),
      create: async ({ data }: { data: { nombre: string; email: string; passwordHash: string; rol: string; interfaces: string[] } }) => {
        const usuario = { id: usuarios.length + 1, ...data, activo: true, creadoEn: new Date(), ultimoAcceso: null };
        usuarios.push(usuario);
        const { passwordHash, ...publico } = usuario;
        return publico;
      },
      update: async ({ where, data }: { where: { id: number }; data: Record<string, unknown> }) => {
        const usuario = usuarios.find((u) => u.id === where.id);
        if (!usuario) throw new Error('Usuario no encontrado');
        Object.assign(usuario, data);
        const { passwordHash, ...publico } = usuario;
        return publico;
      },
      delete: async ({ where }: { where: { id: number } }) => {
        const index = usuarios.findIndex((u) => u.id === where.id);
        if (index < 0) throw new Error('Usuario no encontrado');
        return usuarios.splice(index, 1)[0];
      },
      count: async ({ where }: { where: { rol: string; activo: boolean } }) => usuarios.filter((u) => u.rol === where.rol && u.activo === where.activo).length,
    },
    proceso: { findMany: async () => [{ id: 1, nombre: 'Proceso de prueba' }], count: async () => 1, create: async () => ({ id: 2 }) },
  };

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(PrismaService).useValue(fake).compile();
    app = mod.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });
  afterAll(() => app.close());

  const login = async (email: string, password: string) => request(app.getHttpServer()).post('/auth/login').send({ email, password });

  it('rechaza rutas protegidas sin sesión', async () => {
    await request(app.getHttpServer()).get('/procesos').expect(401);
  });

  it('login correcto entrega cookie httpOnly y permite leer', async () => {
    const res = await login('admin@unsa.edu.pe', 'Clave-Segura-1').then((r) => r);
    expect(res.status).toBe(200);
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toContain('token=');
    expect(cookie).toContain('HttpOnly');
    await request(app.getHttpServer()).get('/procesos').set('Cookie', cookie).expect(200);
    await request(app.getHttpServer()).get('/auth/me').set('Cookie', cookie).expect(200).expect((r) => {
      expect(r.body.email).toBe('admin@unsa.edu.pe');
      expect(r.body.permisos.PROCESOS).toMatchObject({ ver: true, crear: true, editar: true, borrar: true });
    });
  });

  it('contraseña incorrecta, correo inexistente y usuario desactivado → 401', async () => {
    expect((await login('admin@unsa.edu.pe', 'otra')).status).toBe(401);
    expect((await login('nadie@unsa.edu.pe', 'x')).status).toBe(401);
    expect((await login('baja@unsa.edu.pe', 'Clave-Segura-3')).status).toBe(401);
  });

  it('el rol CONSULTA puede leer pero no modificar', async () => {
    const cookie = String((await login('lector@unsa.edu.pe', 'Clave-Segura-2')).headers['set-cookie']);
    await request(app.getHttpServer()).get('/procesos').set('Cookie', cookie).expect(200);
    await request(app.getHttpServer()).post('/procesos').set('Cookie', cookie).send({ nombre: 'Nuevo proceso' }).expect(403);
    await request(app.getHttpServer()).patch('/procesos/1').set('Cookie', cookie).send({}).expect(403);
    await request(app.getHttpServer()).delete('/procesos/1').set('Cookie', cookie).expect(403);
  });

  it('el permiso se aplica por acción y módulo en la API', async () => {
    const cookie = String((await login('lector@unsa.edu.pe', 'Clave-Segura-2')).headers['set-cookie']);
    const proceso = permisosRol.find((permiso) => permiso.rol === 'CONSULTA' && permiso.interfaz === 'PROCESOS')!;
    proceso.ver = false;
    await request(app.getHttpServer()).get('/procesos').set('Cookie', cookie).expect(403);
    proceso.ver = true;
  });

  it('un administrador configura permisos por rol y el servidor distingue crear de editar', async () => {
    const admin = String((await login('admin@unsa.edu.pe', 'Clave-Segura-1')).headers['set-cookie']);
    const permisos = permisosRol.filter((permiso) => permiso.rol === 'PLANIFICADOR').map(({ rol, ...permiso }) => permiso);
    permisos.find((permiso) => permiso.interfaz === 'PROCESOS')!.crear = false;
    const invalidos = permisos.map((permiso) => ({ ...permiso }));
    invalidos.find((permiso) => permiso.interfaz === 'PROCESOS')!.ver = false;
    invalidos.find((permiso) => permiso.interfaz === 'PROCESOS')!.crear = true;

    await request(app.getHttpServer())
      .put('/usuarios/permisos/PLANIFICADOR')
      .set('Cookie', admin)
      .send({ permisos: invalidos })
      .expect(400);

    await request(app.getHttpServer())
      .put('/usuarios/permisos/PLANIFICADOR')
      .set('Cookie', admin)
      .send({ permisos })
      .expect(200);

    const planificador = String((await login('planificador@unsa.edu.pe', 'Clave-Segura-4')).headers['set-cookie']);
    await request(app.getHttpServer()).get('/procesos').set('Cookie', planificador).expect(200);
    await request(app.getHttpServer()).post('/procesos').set('Cookie', planificador).send({ nombre: 'Nuevo proceso' }).expect(403);
  });

  it('solo ADMIN gestiona usuarios', async () => {
    const lector = String((await login('lector@unsa.edu.pe', 'Clave-Segura-2')).headers['set-cookie']);
    await request(app.getHttpServer()).get('/usuarios').set('Cookie', lector).expect(403);
  });

  it('ADMIN crea usuarios con rol e interfaces asignadas sin exponer la contraseña', async () => {
    const admin = String((await login('admin@unsa.edu.pe', 'Clave-Segura-1')).headers['set-cookie']);
    const creado = await request(app.getHttpServer())
      .post('/usuarios')
      .set('Cookie', admin)
      .send({
        nombre: 'Operador',
        email: 'operador@unsa.edu.pe',
        password: 'Clave-Segura-4',
        rol: 'CONSULTA',
        interfaces: ['DASHBOARD'],
      })
      .expect(201);
    expect(creado.body).toMatchObject({ nombre: 'Operador', rol: 'CONSULTA', interfaces: ['DASHBOARD'] });
    expect(creado.body.passwordHash).toBeUndefined();
    const lector = await login('operador@unsa.edu.pe', 'Clave-Segura-4');
    expect(lector.body).toMatchObject({ email: 'operador@unsa.edu.pe', interfaces: ['DASHBOARD'] });
    await request(app.getHttpServer())
      .patch(`/usuarios/${creado.body.id}`)
      .set('Cookie', admin)
      .send({ nombre: 'Operador actualizado', email: 'nuevo-operador@unsa.edu.pe', interfaces: ['DASHBOARD', 'PERSONAL'] })
      .expect(200)
      .expect((r) => expect(r.body).toMatchObject({ nombre: 'Operador actualizado', email: 'nuevo-operador@unsa.edu.pe', interfaces: ['DASHBOARD', 'PERSONAL'] }));
    await request(app.getHttpServer()).delete(`/usuarios/${creado.body.id}`).set('Cookie', admin).expect(200);
    await request(app.getHttpServer()).get('/usuarios').set('Cookie', admin).expect(200).expect((r) => expect(r.body.some((u: { id: number }) => u.id === creado.body.id)).toBe(false));
  });

  it('valida el formato del correo', async () => {
    expect((await login('no-es-correo', 'x')).status).toBe(400);
  });
});

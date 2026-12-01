import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Interfaz, Rol } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';

// Hash falso para igualar el tiempo de respuesta cuando el correo no existe
const DUMMY_HASH = '$2a$12$C6UzMDM.H6dfI/f/IKcEeO5H7yQ9u0eYj8x1o1nU3Zf3bYd1qv3tK';

@Injectable()
export class AuthService {
  constructor(private prisma: PrismaService, private jwt: JwtService) {}

  async login(email: string, password: string) {
    const user = await this.prisma.usuario.findUnique({ where: { email: email.trim().toLowerCase() } });
    const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !user.activo || !ok) throw new UnauthorizedException('Correo o contraseña incorrectos');
    await this.prisma.usuario.update({ where: { id: user.id }, data: { ultimoAcceso: new Date() } });
    const token = await this.jwt.signAsync({ sub: user.id });
    const rolPermisos = await this.prisma.rolPermiso.findMany({ where: { rol: user.rol } });
    return {
      token,
      user: {
        id: user.id,
        nombre: user.nombre,
        email: user.email,
        rol: user.rol,
        interfaces: user.rol === Rol.ADMIN ? Object.values(Interfaz) : user.interfaces,
        permisos: Object.fromEntries(rolPermisos.map(({ interfaz, ver, crear, editar, borrar }) => [
          interfaz,
          { ver, crear, editar, borrar },
        ])),
      },
    };
  }
}

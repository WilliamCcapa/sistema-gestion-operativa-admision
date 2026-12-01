import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Interfaz, Rol } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { IS_PUBLIC } from './decorators';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private reflector: Reflector, private jwt: JwtService, private prisma: PrismaService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()]);
    if (isPublic) return true;

    const req = ctx.switchToHttp().getRequest();
    const bearer = typeof req.headers.authorization === 'string' && req.headers.authorization.startsWith('Bearer ')
      ? req.headers.authorization.slice(7)
      : undefined;
    const token: string | undefined = req.cookies?.token ?? bearer;
    if (!token) throw new UnauthorizedException('Sesión no iniciada');

    let payload: { sub: number };
    try {
      payload = await this.jwt.verifyAsync(token);
    } catch {
      throw new UnauthorizedException('Sesión inválida o vencida');
    }

    // Se consulta la BD para respetar cambios de rol o usuarios desactivados
    const u = await this.prisma.usuario.findUnique({ where: { id: payload.sub } });
    if (!u || !u.activo) throw new UnauthorizedException('Usuario no autorizado');
    const rolPermisos = await this.prisma.rolPermiso.findMany({ where: { rol: u.rol } });
    const permisos = Object.fromEntries(rolPermisos.map(({ interfaz, ver, crear, editar, borrar }) => [
      interfaz,
      { ver, crear, editar, borrar },
    ]));
    req.user = {
      id: u.id,
      email: u.email,
      nombre: u.nombre,
      rol: u.rol,
      interfaces: u.rol === Rol.ADMIN ? Object.values(Interfaz) : u.interfaces,
      permisos,
    };
    return true;
  }
}

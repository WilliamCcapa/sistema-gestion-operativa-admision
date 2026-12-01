import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Rol } from '@prisma/client';
import { PERMISOS, RequisitoPermiso, ROLES } from './decorators';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<Rol[]>(ROLES, [ctx.getHandler(), ctx.getClass()]);
    const user = ctx.switchToHttp().getRequest().user;
    if (roles?.length && (!user || !roles.includes(user.rol))) {
      throw new ForbiddenException('No tienes permiso para esta acción');
    }

    const requisito = this.reflector.getAllAndOverride<RequisitoPermiso>(PERMISOS, [ctx.getHandler(), ctx.getClass()]);
    if (!requisito) return true;
    if (!user) throw new ForbiddenException('No tienes permiso para esta acción');
    if (user.rol === Rol.ADMIN) return true;

    const tiene = ({ interfaz, accion }: { interfaz: string; accion: string }) =>
      user.interfaces.includes(interfaz) && user.permisos?.[interfaz]?.[accion] === true;
    if (requisito.todos?.some((comprobacion) => !tiene(comprobacion))) {
      throw new ForbiddenException('No tienes permiso para esta acción');
    }
    if (requisito.alguno?.length && !requisito.alguno.some(tiene)) {
      throw new ForbiddenException('No tienes permiso para esta acción');
    }
    return true;
  }
}

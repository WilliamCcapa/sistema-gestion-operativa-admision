import { BadRequestException, Body, Controller, ConflictException, Delete, Get, NotFoundException, Param, ParseIntPipe, Patch, Post, Put, Req } from '@nestjs/common';
import { Interfaz, Rol } from '@prisma/client';
import { ArrayMinSize, ArrayUnique, IsArray, IsBoolean, IsEmail, IsEnum, IsOptional, IsString, MinLength, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { Roles } from '../auth/decorators';

class CrearUsuarioDto {
  @IsString() @MinLength(2) nombre: string;
  @IsEmail() email: string;
  @IsString() @MinLength(8) password: string;
  @IsEnum(Rol) rol: Rol;
  @IsArray() @ArrayMinSize(1) @ArrayUnique() @IsEnum(Interfaz, { each: true }) interfaces: Interfaz[];
}
class ActualizarUsuarioDto {
  @IsOptional() @IsString() @MinLength(2) nombre?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsEnum(Rol) rol?: Rol;
  @IsOptional() @IsBoolean() activo?: boolean;
  @IsOptional() @IsString() @MinLength(8) password?: string;
  @IsOptional() @IsArray() @ArrayMinSize(1) @ArrayUnique() @IsEnum(Interfaz, { each: true }) interfaces?: Interfaz[];
}
class PermisoInterfazDto {
  @IsEnum(Interfaz) interfaz: Interfaz;
  @IsBoolean() ver: boolean;
  @IsBoolean() crear: boolean;
  @IsBoolean() editar: boolean;
  @IsBoolean() borrar: boolean;
}
class ActualizarPermisosRolDto {
  @IsArray() @ArrayMinSize(1) @ArrayUnique((permiso: PermisoInterfazDto) => permiso.interfaz)
  @ValidateNested({ each: true }) @Type(() => PermisoInterfazDto)
  permisos: PermisoInterfazDto[];
}

const SELECT = { id: true, nombre: true, email: true, rol: true, interfaces: true, activo: true, ultimoAcceso: true, creadoEn: true };

@Roles(Rol.ADMIN)
@Controller('usuarios')
export class UsuariosController {
  constructor(private prisma: PrismaService) {}

  @Get('permisos')
  listarPermisos() {
    return this.prisma.rolPermiso.findMany({ orderBy: [{ rol: 'asc' }, { interfaz: 'asc' }] });
  }

  @Put('permisos/:rol')
  async actualizarPermisos(@Param('rol') rol: string, @Body() dto: ActualizarPermisosRolDto) {
    if (!Object.values(Rol).includes(rol as Rol)) throw new BadRequestException('Rol inválido');
    if (rol === Rol.ADMIN) throw new ConflictException('El rol administrador conserva todos los permisos');

    const interfaces = Object.values(Interfaz);
    if (dto.permisos.length !== interfaces.length || interfaces.some((interfaz) =>
      !dto.permisos.some((permiso) => permiso.interfaz === interfaz))) {
      throw new BadRequestException('Debes configurar cada módulo exactamente una vez');
    }
    if (dto.permisos.some(({ ver, crear, editar, borrar }) =>
      !ver && (crear || editar || borrar))) {
      throw new BadRequestException('Para crear, editar o borrar también se requiere permiso para ver');
    }

    await this.prisma.$transaction(dto.permisos.map(({ interfaz, ...acciones }) =>
      this.prisma.rolPermiso.upsert({
        where: { rol_interfaz: { rol: rol as Rol, interfaz } },
        create: { rol: rol as Rol, interfaz, ...acciones },
        update: acciones,
      }),
    ));
    return this.listarPermisos();
  }

  @Get()
  listar() {
    return this.prisma.usuario.findMany({ select: SELECT, orderBy: { id: 'asc' } });
  }

  @Post()
  async crear(@Body() dto: CrearUsuarioDto) {
    const email = dto.email.trim().toLowerCase();
    if (await this.prisma.usuario.findUnique({ where: { email } })) throw new ConflictException('Ya existe un usuario con ese correo');
    return this.prisma.usuario.create({
      data: { nombre: dto.nombre.trim(), email, rol: dto.rol, interfaces: dto.interfaces, passwordHash: await bcrypt.hash(dto.password, 12) },
      select: SELECT,
    });
  }

  @Patch(':id')
  async actualizar(@Param('id', ParseIntPipe) id: number, @Body() dto: ActualizarUsuarioDto, @Req() req: { user: { id: number } }) {
    const usuario = await this.prisma.usuario.findUnique({ where: { id } });
    if (!usuario) throw new NotFoundException('Usuario no encontrado');
    const seDeshabilitaComoAdmin = usuario.rol === Rol.ADMIN && usuario.activo && (dto.rol !== undefined && dto.rol !== Rol.ADMIN || dto.activo === false);
    if (seDeshabilitaComoAdmin) {
      const administradoresActivos = await this.prisma.usuario.count({ where: { rol: Rol.ADMIN, activo: true } });
      if (administradoresActivos <= 1) throw new ConflictException('No puedes desactivar o cambiar el rol del último administrador activo');
    }
    if (req.user.id === id && (dto.rol !== undefined && dto.rol !== Rol.ADMIN || dto.activo === false)) {
      throw new ConflictException('No puedes quitarte el rol de administrador ni desactivar tu propio usuario');
    }
    const { password, email, ...rest } = dto;
    const normalizedEmail = email?.trim().toLowerCase();
    if (normalizedEmail && normalizedEmail !== usuario.email && await this.prisma.usuario.findUnique({ where: { email: normalizedEmail } })) {
      throw new ConflictException('Ya existe un usuario con ese correo');
    }
    return this.prisma.usuario.update({
      where: { id },
      data: {
        ...rest,
        ...(normalizedEmail ? { email: normalizedEmail } : {}),
        ...(password ? { passwordHash: await bcrypt.hash(password, 12) } : {}),
      },
      select: SELECT,
    });
  }

  @Delete(':id')
  async eliminar(@Param('id', ParseIntPipe) id: number, @Req() req: { user: { id: number } }) {
    if (req.user.id === id) throw new ConflictException('No puedes eliminar tu propio usuario');
    const usuario = await this.prisma.usuario.findUnique({ where: { id } });
    if (!usuario) throw new NotFoundException('Usuario no encontrado');
    if (usuario.rol === Rol.ADMIN && usuario.activo) {
      const administradoresActivos = await this.prisma.usuario.count({ where: { rol: Rol.ADMIN, activo: true } });
      if (administradoresActivos <= 1) throw new ConflictException('No puedes eliminar al último administrador activo');
    }
    await this.prisma.usuario.delete({ where: { id } });
    return { ok: true };
  }
}

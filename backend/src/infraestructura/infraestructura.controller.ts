import { BadRequestException, Body, ConflictException, Controller, Delete, Get, HttpCode, NotFoundException, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { Area, Interfaz, Prisma } from '@prisma/client';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { Permiso } from '../auth/decorators';

class CrearPabellonDto {
  @IsEnum(Area) area: Area;
  @IsString() @MinLength(3) nombre: string;
  @IsInt() @Min(1) @Max(6) pisos: number;
  @IsInt() @Min(1) @Max(12) aulasPorPiso: number;
  @IsInt() @Min(1) @Max(15) filas: number;
  @IsInt() @Min(1) @Max(15) columnas: number;
  @IsOptional() @IsString() puerta?: string;
}
class ActualizarAulaDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(30) codigo?: string;
  @IsOptional() @IsInt() @Min(1) @Max(15) filas?: number;
  @IsOptional() @IsInt() @Min(1) @Max(15) columnas?: number;
  @IsOptional() @IsBoolean() disponible?: boolean;
}

const nn = (n: number) => String(n).padStart(2, '0');
const PUERTA: Record<Area, string> = {
  INGENIERIAS: 'Puerta 1 (Av. Independencia)',
  SOCIALES: 'Puerta Principal (Av. Venezuela)',
  BIOMEDICAS: 'Av. Alcides Carrión (Excluida por DA)',
};

// P2003 = violación de llave foránea: el registro todavía está referenciado por otra tabla
const esFK = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2003';

@Controller()
export class InfraestructuraController {
  constructor(private prisma: PrismaService) {}

  @Get('pabellones')
  @Permiso(Interfaz.INFRAESTRUCTURA, 'ver')
  listar() {
    return this.prisma.pabellon.findMany({
      orderBy: { id: 'asc' },
      include: { pisos: { orderBy: { numero: 'asc' }, include: { aulas: { orderBy: { id: 'asc' } } } } },
    });
  }

  @Permiso(Interfaz.INFRAESTRUCTURA, 'crear')
  @Post('pabellones')
  async crear(@Body() dto: CrearPabellonDto) {
    if (dto.area === 'BIOMEDICAS') throw new BadRequestException('Biomédicas no se usa para el examen');
    const prefijo = dto.area === 'INGENIERIAS' ? 'ING' : 'SOC';
    let n = (await this.prisma.pabellon.count({ where: { area: dto.area } })) + 1;
    while (await this.prisma.pabellon.findUnique({ where: { codigo: `${prefijo}-${nn(n)}` } })) n++;
    return this.prisma.pabellon.create({
      data: {
        codigo: `${prefijo}-${nn(n)}`,
        nombre: dto.nombre.trim(),
        area: dto.area,
        puerta: dto.puerta?.trim() || PUERTA[dto.area],
        pisos: {
          create: Array.from({ length: dto.pisos }, (_, p) => ({
            numero: p + 1,
            nombre: `Piso ${p + 1}`,
            aulas: { create: Array.from({ length: dto.aulasPorPiso }, (_, a) => ({ codigo: `Aula ${p + 1}${nn(a + 1)}`, filas: dto.filas, columnas: dto.columnas })) },
          })),
        },
      },
      include: { pisos: { include: { aulas: true } } },
    });
  }

  @Permiso(Interfaz.INFRAESTRUCTURA, 'borrar')
  @Delete('pabellones/:id')
  @HttpCode(204)
  async eliminarPabellon(@Param('id', ParseIntPipe) id: number) {
    if (!(await this.prisma.pabellon.findUnique({ where: { id } }))) throw new NotFoundException('Pabellón no encontrado');
    try {
      await this.prisma.$transaction([
        this.prisma.aula.deleteMany({ where: { piso: { pabellonId: id } } }),
        this.prisma.piso.deleteMany({ where: { pabellonId: id } }),
        this.prisma.pabellon.delete({ where: { id } }),
      ]);
    } catch (e) {
      if (esFK(e)) throw new ConflictException('No se puede eliminar: el pabellón tiene selecciones o asignaciones en algún proceso.');
      throw e;
    }
  }

  @Permiso(Interfaz.INFRAESTRUCTURA, 'crear')
  @Post('pabellones/:id/pisos')
  async agregarPiso(@Param('id', ParseIntPipe) id: number) {
    const pab = await this.prisma.pabellon.findUnique({ where: { id }, include: { pisos: true } });
    if (!pab) throw new NotFoundException('Pabellón no encontrado');
    if (pab.area === 'BIOMEDICAS') throw new BadRequestException('Biomédicas no se usa para el examen');
    const numero = pab.pisos.reduce((m, p) => Math.max(m, p.numero), 0) + 1;
    return this.prisma.piso.create({
      data: {
        pabellonId: id,
        numero,
        nombre: `Piso ${numero}`,
        aulas: { create: [1, 2].map((a) => ({ codigo: `Aula ${numero}${nn(a)}`, filas: 6, columnas: 5 })) },
      },
      include: { aulas: true },
    });
  }

  @Permiso(Interfaz.INFRAESTRUCTURA, 'crear')
  @Post('pisos/:id/aulas')
  async agregarAula(@Param('id', ParseIntPipe) id: number) {
    const piso = await this.prisma.piso.findUnique({ where: { id }, include: { aulas: true } });
    if (!piso) throw new NotFoundException('Piso no encontrado');
    let n = piso.aulas.length + 1;
    while (piso.aulas.some((a) => a.codigo === `Aula ${piso.numero}${nn(n)}`)) n++;
    return this.prisma.aula.create({ data: { pisoId: id, codigo: `Aula ${piso.numero}${nn(n)}`, filas: 6, columnas: 5 } });
  }

  @Permiso(Interfaz.INFRAESTRUCTURA, 'editar')
  @Patch('aulas/:id')
  async actualizarAula(@Param('id', ParseIntPipe) id: number, @Body() dto: ActualizarAulaDto) {
    const aula = await this.prisma.aula.findUnique({ where: { id } });
    if (!aula) throw new NotFoundException('Aula no encontrada');
    const data: ActualizarAulaDto = { ...dto };
    if (dto.codigo !== undefined) {
      const codigo = dto.codigo.trim();
      if (!codigo) throw new BadRequestException('El nombre del aula no puede estar vacío');
      const hermanas = await this.prisma.aula.findMany({ where: { pisoId: aula.pisoId } });
      if (hermanas.some((h) => h.id !== id && h.codigo.toLowerCase() === codigo.toLowerCase())) {
        throw new ConflictException(`Ya existe un aula llamada "${codigo}" en este piso`);
      }
      data.codigo = codigo;
    }
    try {
      return await this.prisma.aula.update({ where: { id }, data });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw new ConflictException('Ya existe un aula con ese nombre');
      throw e;
    }
  }

  @Permiso(Interfaz.INFRAESTRUCTURA, 'borrar')
  @Delete('aulas/:id')
  @HttpCode(204)
  async eliminarAula(@Param('id', ParseIntPipe) id: number) {
    if (!(await this.prisma.aula.findUnique({ where: { id } }))) throw new NotFoundException('Aula no encontrada');
    try {
      await this.prisma.aula.delete({ where: { id } });
    } catch (e) {
      if (esFK(e)) throw new ConflictException('No se puede eliminar: el aula está referenciada por otros registros.');
      throw e;
    }
  }

  @Permiso(Interfaz.INFRAESTRUCTURA, 'borrar')
  @Delete('pisos/:id')
  @HttpCode(204)
  async eliminarPiso(@Param('id', ParseIntPipe) id: number) {
    if (!(await this.prisma.piso.findUnique({ where: { id } }))) throw new NotFoundException('Piso no encontrado');
    try {
      await this.prisma.$transaction([
        this.prisma.aula.deleteMany({ where: { pisoId: id } }),
        this.prisma.piso.delete({ where: { id } }),
      ]);
    } catch (e) {
      if (esFK(e)) throw new ConflictException('No se puede eliminar: el piso o sus aulas están referenciados por otros registros.');
      throw e;
    }
  }
}
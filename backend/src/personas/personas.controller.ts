import {
  BadRequestException, Body, ConflictException, Controller, Delete, Get,
  NotFoundException, Param, ParseIntPipe, Patch, Post, Query, Req,
} from '@nestjs/common';
import { Interfaz, Prisma, TipoPersona } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsEnum, IsInt, IsOptional, IsString,
  Matches, Max, MaxLength, Min, MinLength, ValidateNested,
} from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { Permiso, Permisos } from '../auth/decorators';
import { ProcesosService } from '../procesos/procesos.service';

/* ---------- helpers ---------- */
const limpiar = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value;
const vacioANull = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? (value.trim() === '' ? null : value.trim()) : value;
const correoNorm = ({ value }: { value: unknown }) => {
  const v = vacioANull({ value });
  return typeof v === 'string' ? v.toLowerCase() : v;
};  

/* ---------- DTOs ---------- */
class CrearPersonaDto {
  @Type(() => Number) @IsOptional() @IsInt() @Min(1) procesoId?: number;
  @Transform(limpiar) @IsString() @MinLength(2) nombres: string;
  @Transform(limpiar) @IsString() @MinLength(2) apellidos: string;
  @Transform(limpiar) @Matches(/^\d{8}$/, { message: 'DNI debe tener 8 dígitos' }) dni: string;
  @IsEnum(TipoPersona) tipo: TipoPersona;
  @Transform(correoNorm) @IsOptional() @Matches(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, { message: 'Correo no válido' }) correo?: string | null;
  @Transform(vacioANull) @IsOptional() @Matches(/^9\d{8}$/, { message: 'Celular: 9 dígitos y empieza con 9' }) celular?: string | null;
}

class EditarPersonaDto {
  @Transform(limpiar) @IsOptional() @IsString() @MinLength(2) nombres?: string;
  @Transform(limpiar) @IsOptional() @IsString() @MinLength(2) apellidos?: string;
  @Transform(limpiar) @IsOptional() @Matches(/^\d{8}$/, { message: 'DNI debe tener 8 dígitos' }) dni?: string;
  @IsOptional() @IsEnum(TipoPersona) tipo?: TipoPersona;
  @Transform(correoNorm) @IsOptional() @Matches(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, { message: 'Correo no válido' }) correo?: string | null;
  @Transform(vacioANull) @IsOptional() @Matches(/^9\d{8}$/, { message: 'Celular: 9 dígitos y empieza con 9' }) celular?: string | null;
}

class MasivoDto {
  @Type(() => Number) @IsOptional() @IsInt() @Min(1) procesoId?: number;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(2000)
  @ValidateNested({ each: true }) @Type(() => CrearPersonaDto)
  personas: CrearPersonaDto[];
}

class FiltroDto {
  @IsOptional() @IsEnum(TipoPersona) tipo?: TipoPersona;
  @Type(() => Number) @IsOptional() @IsInt() @Min(1) page?: number;
  @Type(() => Number) @IsOptional() @IsInt() @Min(1) @Max(100) pageSize?: number;
  @IsOptional() @IsString() @MaxLength(100) search?: string;
}

@Controller('personas')
export class PersonasController {
  constructor(private prisma: PrismaService, private procesos: ProcesosService) {}

  private async exigirAforoCompleto(procesoId: number) {
    const resumen = await this.procesos.resumen(procesoId);
    if (resumen.faltantes > 0) {
      throw new BadRequestException('Completa la selección de aulas antes de registrar personal para este proceso');
    }
  }

  @Get()
  @Permiso(Interfaz.PERSONAS, 'ver')
  async listar(@Query('procesoId', ParseIntPipe) procesoId: number, @Query() q: FiltroDto) {
    const termino = q.search?.trim();
    const where: Prisma.PersonaWhereInput = {
      procesoId,
      activo: true,
      ...(q.tipo ? { tipo: q.tipo } : {}),
      ...(termino ? {
        OR: [
          { apellidos: { contains: termino, mode: 'insensitive' } },
          { nombres: { contains: termino, mode: 'insensitive' } },
          { dni: { contains: termino } },
        ],
      } : {}),
    };
    const orderBy: Prisma.PersonaOrderByWithRelationInput[] = [
      { apellidos: 'asc' },
      { nombres: 'asc' },
      { id: 'asc' },
    ];

    if (q.page === undefined && q.pageSize === undefined && q.search === undefined) {
      return this.prisma.persona.findMany({ where, orderBy });
    }

    const pageSize = q.pageSize ?? 25;
    const total = await this.prisma.persona.count({ where });
    const totalPages = Math.ceil(total / pageSize);
    const page = totalPages === 0 ? 1 : Math.min(q.page ?? 1, totalPages);
    const data = await this.prisma.persona.findMany({
      where,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    return { data, total, page, pageSize, totalPages };
  }

  @Permiso(Interfaz.PERSONAS, 'crear')
  @Post()
  async crear(@Body() dto: CrearPersonaDto, @Req() req: { user: { rol: string; interfaces: Interfaz[]; permisos?: Record<string, { editar?: boolean }> } }) {
    const procesoId = dto.procesoId;
    if (!procesoId) throw new BadRequestException('El proceso es obligatorio');
    await this.exigirAforoCompleto(procesoId);
    if (req.user.rol !== 'ADMIN' &&
      (!req.user.interfaces.includes(Interfaz.PERSONAS) || req.user.permisos?.[Interfaz.PERSONAS]?.editar !== true)) {
      try {
        return await this.prisma.persona.create({
          data: {
            procesoId, nombres: dto.nombres, apellidos: dto.apellidos, dni: dto.dni, tipo: dto.tipo,
            correo: dto.correo ?? null, celular: dto.celular ?? null,
          },
        });
      } catch (e) {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
          throw new ConflictException('La persona ya existe y se requiere permiso para editarla');
        }
        throw e;
      }
    }
    return this.prisma.persona.upsert({
      where: { procesoId_dni_tipo: { procesoId, dni: dto.dni, tipo: dto.tipo } },
      update: {
        nombres: dto.nombres, apellidos: dto.apellidos,
        correo: dto.correo ?? null, celular: dto.celular ?? null, activo: true,
      },
      create: {
        procesoId, nombres: dto.nombres, apellidos: dto.apellidos, dni: dto.dni, tipo: dto.tipo,
        correo: dto.correo ?? null, celular: dto.celular ?? null,
      },
    });
  }

  // Declarado antes de las rutas con :id por claridad (no choca: es POST y la otra es PATCH/DELETE)
  @Permisos(
    { interfaz: Interfaz.PERSONAS, accion: 'crear' },
    { interfaz: Interfaz.PERSONAS, accion: 'editar' },
  )
  @Post('masivo')
  async masivo(@Body() dto: MasivoDto) {
    const procesoId = dto.procesoId;
    if (!procesoId) throw new BadRequestException('El proceso es obligatorio');
    await this.exigirAforoCompleto(procesoId);
    // Quitar duplicados dentro del mismo archivo (gana la última aparición)
    const unicos = new Map<string, CrearPersonaDto>();
    for (const p of dto.personas) unicos.set(`${p.dni}|${p.tipo}`, p);
    const lista = [...unicos.values()];
    if (!lista.length) throw new BadRequestException('No hay personas para guardar');

    const existentes = await this.prisma.persona.findMany({
      where: { procesoId, dni: { in: lista.map((p) => p.dni) } },
      select: { dni: true, tipo: true },
    });
    const claves = new Set(existentes.map((e) => `${e.dni}|${e.tipo}`));
    const actualizados = lista.filter((p) => claves.has(`${p.dni}|${p.tipo}`)).length;

    await this.prisma.$transaction(
      lista.map((p) =>
        this.prisma.persona.upsert({
          where: { procesoId_dni_tipo: { procesoId, dni: p.dni, tipo: p.tipo } },
          update: {
            nombres: p.nombres, apellidos: p.apellidos,
            correo: p.correo ?? null, celular: p.celular ?? null, activo: true,
          },
          create: {
            procesoId, nombres: p.nombres, apellidos: p.apellidos, dni: p.dni, tipo: p.tipo,
            correo: p.correo ?? null, celular: p.celular ?? null,
          },
        }),
      ),
    );

    return { nuevos: lista.length - actualizados, actualizados };
  }

  @Permiso(Interfaz.PERSONAS, 'editar')
  @Patch(':id')
  async editar(@Param('id', ParseIntPipe) id: number, @Query('procesoId', ParseIntPipe) procesoId: number, @Body() dto: EditarPersonaDto) {
    await this.exigirAforoCompleto(procesoId);
    try {
      const actual = await this.prisma.persona.findFirst({ where: { id, procesoId }, select: { tipo: true } });
      if (!actual) throw new NotFoundException('Persona no encontrada');
      return await this.prisma.persona.update({
        where: { id, procesoId },
        data: {
          ...dto,
          ...(dto.tipo && dto.tipo !== actual.tipo ? { seleccionado: false, ordenSorteo: null } : {}),
        },
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError) {
        if (e.code === 'P2025') throw new NotFoundException('Persona no encontrada');
        if (e.code === 'P2002') throw new ConflictException('Ya existe una persona con ese DNI en este tipo');
      }
      throw e;
    }
  }

  @Permiso(Interfaz.PERSONAS, 'borrar')
  @Delete(':id')
  async quitar(@Param('id', ParseIntPipe) id: number, @Query('procesoId', ParseIntPipe) procesoId: number) {
    await this.exigirAforoCompleto(procesoId);
    // Baja lógica: conserva el historial de asignaciones que referencien a la persona
    try {
      return await this.prisma.persona.update({
        where: { id, procesoId },
        data: { activo: false, seleccionado: false, ordenSorteo: null },
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025')
        throw new NotFoundException('Persona no encontrada');
      throw e;
    }
  }
}
import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Put } from '@nestjs/common';
import { Area, Interfaz, TipoPersona } from '@prisma/client';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsEnum, IsInt, IsOptional, IsString, Matches, MaxLength, Min, MinLength, Max, ValidateNested } from 'class-validator';
import { AlgunoPermiso, Permiso } from '../auth/decorators';
import { PostulantesService } from './postulantes.service';
import { ProcesosService } from './procesos.service';

const LECTURAS_COMPARTIDAS = [
  Interfaz.DASHBOARD, Interfaz.SELECCION, Interfaz.PERSONAL,
  Interfaz.PERSONAS, Interfaz.ASIGNACION,
].map((interfaz) => ({ interfaz, accion: 'ver' as const }));
const TODAS_LAS_LECTURAS = [
  Interfaz.DASHBOARD, Interfaz.PROCESOS, Interfaz.SELECCION, Interfaz.PERSONAL,
  Interfaz.PERSONAS, Interfaz.ASIGNACION, Interfaz.REFRIGERIO,
].map((interfaz) => ({ interfaz, accion: 'ver' as const }));

class CrearProcesoDto {
  @IsString() @MinLength(3) @MaxLength(120) nombre: string;
  @IsOptional() @IsInt() @Min(0) @Max(200000) postulantes?: number;
  @IsOptional() @IsString() fechaExamen?: string;
  @IsOptional() @IsString() @MinLength(2) @MaxLength(30) turno?: string;
}
class ActualizarProcesoDto {
  @IsOptional() @IsString() @MinLength(3) @MaxLength(120) nombre?: string;
  @IsOptional() @IsInt() @Min(0) @Max(200000) postulantes?: number;
  @IsOptional() @IsString() fechaExamen?: string;
  @IsOptional() @IsString() @MinLength(2) @MaxLength(30) turno?: string;
  @IsOptional() @IsInt() @Min(0) @Max(500) garret?: number;
  @IsOptional() @IsInt() @Min(0) @Max(500) arcos?: number;
  @IsOptional() @IsInt() @Min(0) @Max(500) orientadoresExternos?: number;
  @IsOptional() @IsInt() @Min(0) @Max(500) orientadoresInternos?: number;
  @IsOptional() @IsInt() @Min(0) @Max(500) detectorFacial?: number;
  @IsOptional() @IsInt() @Min(0) @Max(10) imagenTv?: number;
}
class SeleccionDto {
  @IsBoolean() seleccionado: boolean;
}
class TecnicosDto {
  @IsInt() @Min(-50) @Max(50) delta: number;
}
class RenombrarDto {
  @Matches(/^(TEC|CTRL)\|[A-Z]{3}-\d{2}\|\d+$/, { message: 'Clave de asignación inválida' }) clave: string;
  @IsString() @MaxLength(120) nombre: string;
}
class CoordinacionGrupoDto {
  @IsString() @MaxLength(120) clave: string;
  @Type(() => Number) @IsInt() @Min(1) pabellonId: number;
}
class CredencialPersonalDto {
  @IsString() @MinLength(2) @MaxLength(120) cargo2: string;
  @Type(() => Number) @IsInt() @Min(1) coordinacionPabellonId: number;
}
class ConteoProgramaDto {
  @IsString() @MaxLength(80) codigo: string;
  @Type(() => Number) @IsInt() @Min(0) @Max(200000) postulantes: number;
}
class ImportarProgramasDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100)
  @ValidateNested({ each: true }) @Type(() => ConteoProgramaDto)
  programas: ConteoProgramaDto[];
}
class DestinoProgramaDto {
  @IsString() @MaxLength(80) codigo: string;
  @IsArray() @ArrayMaxSize(100) @IsInt({ each: true }) @Min(1, { each: true })
  pabellonIds: number[];
}
class DistribuirProgramasDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100)
  @ValidateNested({ each: true }) @Type(() => DestinoProgramaDto)
  programas: DestinoProgramaDto[];
}
class DistribucionAulaDto {
  @IsString() @MaxLength(80) codigo: string;
  @Type(() => Number) @IsInt() @Min(1) aulaId: number;
  @Type(() => Number) @IsInt() @Min(0) @Max(200000) postulantes: number;
}
class GuardarDistribucionDto {
  @IsArray() @ArrayMaxSize(50000)
  @ValidateNested({ each: true }) @Type(() => DistribucionAulaDto)
  items: DistribucionAulaDto[];
}
class SorteoDto {
  @IsEnum(TipoPersona) tipo: TipoPersona;
  @IsArray() @IsInt({ each: true }) personaIds: number[];
}
class ActualizarProgramaDto {
  @IsString() @MinLength(2) @MaxLength(120) nombre: string;
  @IsEnum(Area) area: Area;
}

@Controller('procesos')
export class ProcesosController {
  constructor(private svc: ProcesosService, private postulantes: PostulantesService) {}

  @Permiso(Interfaz.SELECCION, 'ver')
  @Get('programas-estudio')
  listarProgramasEstudio() { return this.postulantes.catalogo(); }

  @Permiso(Interfaz.SELECCION, 'editar')
  @Patch('programas-estudio/:codigo')
  actualizarProgramaEstudio(@Param('codigo') codigo: string, @Body() dto: ActualizarProgramaDto) {
    return this.postulantes.actualizarCatalogo(codigo, dto.nombre, dto.area);
  }

  @Permiso(Interfaz.PROCESOS, 'ver')
  @Get() listar() { return this.svc.listar(); }

  // Debe ir antes de ':id'
  @AlgunoPermiso(...TODAS_LAS_LECTURAS)
  @Get('activo') activo() { return this.svc.activo(); }

  @Permiso(Interfaz.PROCESOS, 'crear')
  @Post() crear(@Body() dto: CrearProcesoDto) { return this.svc.crear(dto); }

  @Permiso(Interfaz.PROCESOS, 'ver')
  @Get(':id') obtener(@Param('id', ParseIntPipe) id: number) { return this.svc.obtener(id); }

  @Permiso(Interfaz.SELECCION, 'ver')
  @Get(':id/postulantes-programas')
  listarPostulantesProgramas(@Param('id', ParseIntPipe) id: number) { return this.postulantes.listar(id); }

  @Permiso(Interfaz.SELECCION, 'editar')
  @Put(':id/postulantes-programas')
  importarPostulantesProgramas(@Param('id', ParseIntPipe) id: number, @Body() dto: ImportarProgramasDto) {
    return this.postulantes.importar(id, dto.programas);
  }

  @Permiso(Interfaz.SELECCION, 'editar')
  @Put(':id/postulantes-programas/distribuir')
  distribuirPostulantesProgramas(@Param('id', ParseIntPipe) id: number, @Body() dto: DistribuirProgramasDto) {
    return this.postulantes.distribuir(id, dto.programas);
  }

  @Permiso(Interfaz.SELECCION, 'editar')
  @Put(':id/postulantes-programas/distribucion')
  guardarDistribucionProgramas(@Param('id', ParseIntPipe) id: number, @Body() dto: GuardarDistribucionDto) {
    return this.postulantes.guardarDistribucion(id, dto.items);
  }

  @Permiso(Interfaz.SELECCION, 'editar')
  @Delete(':id/postulantes-programas/distribucion')
  limpiarDistribucionProgramas(@Param('id', ParseIntPipe) id: number) {
    return this.postulantes.limpiarDistribucion(id);
  }

  @Permiso(Interfaz.PROCESOS, 'editar')
  @Patch(':id')
  actualizar(@Param('id', ParseIntPipe) id: number, @Body() dto: ActualizarProcesoDto) { return this.svc.actualizar(id, dto); }

  @Permiso(Interfaz.PROCESOS, 'editar')
  @Post(':id/activar') activar(@Param('id', ParseIntPipe) id: number) { return this.svc.activar(id); }

  @Permiso(Interfaz.PROCESOS, 'borrar')
  @Delete(':id') eliminar(@Param('id', ParseIntPipe) id: number) { return this.svc.eliminar(id); }

  @AlgunoPermiso(...LECTURAS_COMPARTIDAS)
  @Get(':id/resumen') resumen(@Param('id', ParseIntPipe) id: number) { return this.svc.resumen(id); }

  @Permiso(Interfaz.SELECCION, 'editar')
  @Put(':id/pabellones/:pabId/seleccion')
  seleccionar(@Param('id', ParseIntPipe) id: number, @Param('pabId', ParseIntPipe) pabId: number, @Body() dto: SeleccionDto) {
    return this.svc.seleccionar(id, pabId, dto.seleccionado);
  }

  @Permiso(Interfaz.SELECCION, 'editar')
  @Put(':id/aulas/:aulaId/seleccion')
  seleccionarAula(@Param('id', ParseIntPipe) id: number, @Param('aulaId', ParseIntPipe) aulaId: number, @Body() dto: SeleccionDto) {
    return this.svc.seleccionarAula(id, aulaId, dto.seleccionado);
  }

  @Permiso(Interfaz.SELECCION, 'editar')
  @Post(':id/seleccion/todos')
  todos(@Param('id', ParseIntPipe) id: number, @Body() dto: SeleccionDto) { return this.svc.seleccionarTodos(id, dto.seleccionado); }

  @Permiso(Interfaz.SELECCION, 'editar')
  @Post(':id/seleccion/auto')
  auto(@Param('id', ParseIntPipe) id: number) { return this.svc.autoseleccionar(id); }

  @Permiso(Interfaz.PERSONAL, 'editar')
  @Post(':id/pabellones/:pabId/tecnicos')
  tecnicos(@Param('id', ParseIntPipe) id: number, @Param('pabId', ParseIntPipe) pabId: number, @Body() dto: TecnicosDto) {
    return this.svc.ajustarTecnicos(id, pabId, dto.delta);
  }

  @AlgunoPermiso(...[
    Interfaz.ASIGNACION, Interfaz.REFRIGERIO,
  ].map((interfaz) => ({ interfaz, accion: 'ver' as const })))
  @Get(':id/asignaciones') asignaciones(@Param('id', ParseIntPipe) id: number) { return this.svc.asignaciones(id); }

  @Permiso(Interfaz.ASIGNACION, 'editar')
  @Put(':id/asignaciones')
  renombrar(@Param('id', ParseIntPipe) id: number, @Body() dto: RenombrarDto) { return this.svc.renombrar(id, dto.clave, dto.nombre); }

  @Permiso(Interfaz.ASIGNACION, 'editar')
  @Put(':id/asignaciones/coordinacion')
  actualizarCoordinacionGrupo(@Param('id', ParseIntPipe) id: number, @Body() dto: CoordinacionGrupoDto) {
    return this.svc.actualizarCoordinacionGrupo(id, dto.clave, dto.pabellonId);
  }

  @Permiso(Interfaz.ASIGNACION, 'editar')
  @Put(':id/personal/:personaId/credencial')
  actualizarCredencialPersonal(
    @Param('id', ParseIntPipe) id: number,
    @Param('personaId', ParseIntPipe) personaId: number,
    @Body() dto: CredencialPersonalDto,
  ) {
    return this.svc.actualizarCredencialPersonal(id, personaId, dto.cargo2, dto.coordinacionPabellonId);
  }

  @Permiso(Interfaz.PERSONAS, 'editar')
  @Put(':id/personal/sorteo')
  sortearPersonal(@Param('id', ParseIntPipe) id: number, @Body() dto: SorteoDto) {
    return this.svc.sortearPersonal(id, dto.tipo, dto.personaIds);
  }
}

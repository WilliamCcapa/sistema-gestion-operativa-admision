import { Module } from '@nestjs/common';
import { PostulantesService } from './postulantes.service';
import { ProcesosController } from './procesos.controller';
import { ProcesosService } from './procesos.service';

@Module({ controllers: [ProcesosController], providers: [ProcesosService, PostulantesService], exports: [ProcesosService] })
export class ProcesosModule {}

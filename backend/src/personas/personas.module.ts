import { Module } from '@nestjs/common';
import { ProcesosModule } from '../procesos/procesos.module';
import { PersonasController } from './personas.controller';

@Module({ imports: [ProcesosModule], controllers: [PersonasController] })
export class PersonasModule {}

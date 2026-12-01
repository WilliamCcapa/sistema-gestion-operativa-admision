import { Module } from '@nestjs/common';
import { InfraestructuraController } from './infraestructura.controller';

@Module({ controllers: [InfraestructuraController] })
export class InfraestructuraModule {}

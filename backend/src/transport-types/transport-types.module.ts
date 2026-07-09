import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { TransportTypesController } from './transport-types.controller';
import { TransportTypesRepository } from './transport-types.repository';
import { TransportTypesService } from './transport-types.service';

@Module({
  imports: [AuditModule],
  controllers: [TransportTypesController],
  providers: [TransportTypesRepository, TransportTypesService],
  exports: [TransportTypesService],
})
export class TransportTypesModule {}

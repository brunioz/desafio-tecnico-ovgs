import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuditEventResponseDto } from '../common/swagger/swagger.models';
import { AuditService } from './audit.service';

@ApiTags('Auditoria')
@Controller('audit-events')
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @ApiOperation({ summary: 'Lista os eventos de auditoria' })
  @ApiOkResponse({ description: 'Lista de eventos de auditoria retornada com sucesso.', type: AuditEventResponseDto, isArray: true })
  @Get()
  findAll() {
    return this.auditService.list();
  }
}

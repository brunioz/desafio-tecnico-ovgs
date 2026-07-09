import { Injectable, NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { type ActorContext } from '../common/actor/actor.utils';
import { CreateTransportTypeDto } from './dto/create-transport-type.dto';
import { UpdateTransportTypeDto } from './dto/update-transport-type.dto';
import { TransportTypesRepository } from './transport-types.repository';

@Injectable()
export class TransportTypesService {
  constructor(
    private readonly repository: TransportTypesRepository,
    private readonly auditService: AuditService,
  ) {}

  async create(dto: CreateTransportTypeDto, actor: ActorContext) {
    const transportType = await this.repository.create(dto);
    await this.auditService.log({
      entityType: 'TRANSPORT_TYPE',
      entityId: transportType.id,
      action: 'TRANSPORT_TYPE_CREATED',
      actorId: actor.actorId,
      actorName: actor.actorName,
      afterState: transportType,
    });
    return transportType;
  }

  findAll() {
    return this.repository.findAll();
  }

  async findOne(id: string) {
    const transportType = await this.repository.findById(id);
    if (!transportType) {
      throw new NotFoundException('Tipo de transporte nao encontrado.');
    }

    return transportType;
  }

  async update(id: string, dto: UpdateTransportTypeDto, actor: ActorContext) {
    const before = await this.findOne(id);
    const transportType = await this.repository.update(id, dto);
    await this.auditService.log({
      entityType: 'TRANSPORT_TYPE',
      entityId: transportType.id,
      action: 'TRANSPORT_TYPE_UPDATED',
      actorId: actor.actorId,
      actorName: actor.actorName,
      beforeState: before,
      afterState: transportType,
    });
    return transportType;
  }
}

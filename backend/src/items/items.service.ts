import { Injectable, NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { type ActorContext } from '../common/actor/actor.utils';
import { CreateItemDto } from './dto/create-item.dto';
import { ItemsRepository } from './items.repository';

@Injectable()
export class ItemsService {
  constructor(
    private readonly repository: ItemsRepository,
    private readonly auditService: AuditService,
  ) {}

  async create(dto: CreateItemDto, actor: ActorContext) {
    const item = await this.repository.create(dto);
    await this.auditService.log({
      entityType: 'ITEM',
      entityId: item.id,
      action: 'ITEM_CREATED',
      actorId: actor.actorId,
      actorName: actor.actorName,
      afterState: item,
    });
    return item;
  }

  findAll() {
    return this.repository.findAll();
  }

  async findOne(id: string) {
    const item = await this.repository.findById(id);
    if (!item) {
      throw new NotFoundException('Item nao encontrado.');
    }

    return item;
  }
}

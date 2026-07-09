import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { type ActorContext } from '../common/actor/actor.utils';
import { PrismaService } from '../prisma/prisma.service';
import { ClientsRepository } from './clients.repository';
import { CreateClientDto } from './dto/create-client.dto';
import { UpdateClientDto } from './dto/update-client.dto';

@Injectable()
export class ClientsService {
  constructor(
    private readonly clientsRepository: ClientsRepository,
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  findAll() {
    return this.clientsRepository.findAll();
  }

  async findOne(id: string) {
    const client = await this.clientsRepository.findById(id);
    if (!client) {
      throw new NotFoundException('Cliente nao encontrado.');
    }

    return client;
  }

  async create(dto: CreateClientDto, actor: ActorContext) {
    await this.ensureTransportTypesExist(dto.authorizedTransportTypeIds ?? []);
    const client = await this.clientsRepository.create({
      code: dto.code,
      name: dto.name,
      authorizedTransportTypeIds: dto.authorizedTransportTypeIds ?? [],
    });

    await this.auditService.log({
      entityType: 'CLIENT',
      entityId: client.id,
      action: 'CLIENT_CREATED',
      actorId: actor.actorId,
      actorName: actor.actorName,
      afterState: {
        id: client.id,
        code: client.code,
        name: client.name,
        authorizedTransportTypeIds: client.authorizedTransportTypes?.map((entry) => entry.transportTypeId) ?? [],
      },
    });

    return client;
  }

  async update(id: string, dto: UpdateClientDto, actor: ActorContext) {
    const before = await this.findOne(id);
    if (dto.authorizedTransportTypeIds) {
      await this.ensureTransportTypesExist(dto.authorizedTransportTypeIds);
    }

    const client = await this.clientsRepository.update(id, dto);

    await this.auditService.log({
      entityType: 'CLIENT',
      entityId: client.id,
      action: 'CLIENT_UPDATED',
      actorId: actor.actorId,
      actorName: actor.actorName,
      beforeState: {
        code: before.code,
        name: before.name,
        authorizedTransportTypeIds: before.authorizedTransportTypes?.map((entry) => entry.transportTypeId) ?? [],
      },
      afterState: {
        code: client.code,
        name: client.name,
        authorizedTransportTypeIds: client.authorizedTransportTypes?.map((entry) => entry.transportTypeId) ?? [],
      },
    });

    return client;
  }

  private async ensureTransportTypesExist(transportTypeIds: string[]) {
    if (transportTypeIds.length === 0) {
      return;
    }

    const count = await this.prisma.transportType.count({
      where: { id: { in: transportTypeIds } },
    });

    if (count !== transportTypeIds.length) {
      throw new BadRequestException('Um ou mais tipos de transporte informados nao existem.');
    }
  }
}

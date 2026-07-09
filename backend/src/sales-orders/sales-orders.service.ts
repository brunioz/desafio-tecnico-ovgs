import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { SalesOrderStatus } from '@prisma/client';
import { type ActorContext } from '../common/actor/actor.utils';
import { ORDER_STATUS_FLOW, SalesOrderStatusEnum } from '../common/enums/order-status.enum';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { ChangeTransportTypeDto } from './dto/change-transport-type.dto';
import { CreateSalesOrderDto } from './dto/create-sales-order.dto';
import { SalesOrderQueryDto } from './dto/sales-order-query.dto';
import { UpdateSalesOrderStatusDto } from './dto/update-sales-order-status.dto';
import { UpsertScheduleDto } from './dto/upsert-schedule.dto';
import { SalesOrdersRepository } from './sales-orders.repository';

@Injectable()
export class SalesOrdersService {
  constructor(
    private readonly repository: SalesOrdersRepository,
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  findAll(query: SalesOrderQueryDto) {
    return this.repository.findMany(query);
  }

  findMonitoring(query: SalesOrderQueryDto) {
    return this.repository.findMany(query);
  }

  async findOne(id: string) {
    const salesOrder = await this.repository.findById(id);
    if (!salesOrder) {
      throw new NotFoundException('Ordem de Venda nao encontrada.');
    }

    return salesOrder;
  }

  async create(dto: CreateSalesOrderDto, actor: ActorContext) {
    await this.ensureClientExists(dto.clientId);
    await this.ensureTransportAuthorized(dto.clientId, dto.transportTypeId);
    await this.ensureItemsExist(dto.items.map((item) => item.itemId));

    const salesOrder = await this.repository.create(dto, this.generateCode());

    await this.auditService.log({
      entityType: 'SALES_ORDER',
      entityId: salesOrder.id,
      action: 'SALES_ORDER_CREATED',
      actorId: actor.actorId,
      actorName: actor.actorName,
      afterState: salesOrder,
    });

    return salesOrder;
  }

  async updateStatus(id: string, dto: UpdateSalesOrderStatusDto, actor: ActorContext) {
    const currentOrder = await this.findOne(id);
    this.assertValidTransition(currentOrder.status, dto.status);

    const updatedOrder = await this.repository.updateStatus(id, dto.status as SalesOrderStatus);

    await this.auditService.log({
      entityType: 'SALES_ORDER',
      entityId: updatedOrder.id,
      action: 'STATUS_UPDATED',
      actorId: actor.actorId,
      actorName: actor.actorName,
      beforeState: { status: currentOrder.status },
      afterState: { status: updatedOrder.status },
    });

    return updatedOrder;
  }

  async upsertSchedule(id: string, dto: UpsertScheduleDto, actor: ActorContext) {
    const currentOrder = await this.findOne(id);

    if (dto.confirmed && ![SalesOrderStatusEnum.PLANEJADA, SalesOrderStatusEnum.AGENDADA].includes(currentOrder.status as SalesOrderStatusEnum)) {
      throw new BadRequestException('Confirmacao do agendamento exige OV em status PLANEJADA ou AGENDADA.');
    }

    let updatedOrder = await this.repository.upsertSchedule(id, dto);

    if (!updatedOrder) {
      throw new NotFoundException('Ordem de Venda nao encontrada.');
    }

    if (dto.confirmed && currentOrder.status === SalesOrderStatusEnum.PLANEJADA) {
      updatedOrder = await this.repository.updateStatus(id, SalesOrderStatus.AGENDADA);
    }

    await this.auditService.log({
      entityType: 'SALES_ORDER',
      entityId: updatedOrder.id,
      action: 'SCHEDULE_UPDATED',
      actorId: actor.actorId,
      actorName: actor.actorName,
      beforeState: {
        status: currentOrder.status,
        schedule: currentOrder.schedule,
      },
      afterState: {
        status: updatedOrder.status,
        schedule: updatedOrder.schedule,
      },
    });

    return updatedOrder;
  }

  async changeTransportType(id: string, dto: ChangeTransportTypeDto, actor: ActorContext) {
    const currentOrder = await this.findOne(id);
    await this.ensureTransportAuthorized(currentOrder.clientId, dto.transportTypeId);

    const updatedOrder = await this.repository.updateTransportType(id, dto.transportTypeId);

    await this.auditService.log({
      entityType: 'SALES_ORDER',
      entityId: updatedOrder.id,
      action: 'TRANSPORT_TYPE_UPDATED',
      actorId: actor.actorId,
      actorName: actor.actorName,
      beforeState: { transportTypeId: currentOrder.transportTypeId },
      afterState: { transportTypeId: updatedOrder.transportTypeId },
    });

    return updatedOrder;
  }

  private async ensureClientExists(clientId: string) {
    const client = await this.prisma.client.findUnique({ where: { id: clientId } });
    if (!client) {
      throw new BadRequestException('Cliente informado nao existe.');
    }
  }

  private async ensureTransportAuthorized(clientId: string, transportTypeId: string) {
    const authorization = await this.prisma.clientTransportType.findUnique({
      where: {
        clientId_transportTypeId: {
          clientId,
          transportTypeId,
        },
      },
    });

    if (!authorization) {
      throw new BadRequestException('O tipo de transporte informado nao esta autorizado para o cliente selecionado.');
    }
  }

  private async ensureItemsExist(itemIds: string[]) {
    const uniqueIds = [...new Set(itemIds)];
    const count = await this.prisma.item.count({
      where: { id: { in: uniqueIds } },
    });

    if (count !== uniqueIds.length) {
      throw new BadRequestException('Um ou mais itens informados nao existem.');
    }
  }

  private assertValidTransition(current: SalesOrderStatus, next: SalesOrderStatusEnum) {
    const currentIndex = ORDER_STATUS_FLOW.indexOf(current as SalesOrderStatusEnum);
    const nextIndex = ORDER_STATUS_FLOW.indexOf(next);

    if (nextIndex - currentIndex !== 1) {
      throw new BadRequestException('Tentativa de transicao invalida para a Ordem de Venda.');
    }
  }

  private generateCode() {
    const now = new Date();
    const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
    return `OV-${stamp}-${Math.floor(Math.random() * 900 + 100)}`;
  }
}

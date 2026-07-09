import { Injectable } from '@nestjs/common';
import { Prisma, SalesOrderStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSalesOrderDto } from './dto/create-sales-order.dto';
import { SalesOrderQueryDto } from './dto/sales-order-query.dto';
import { UpsertScheduleDto } from './dto/upsert-schedule.dto';

const salesOrderInclude = {
  client: true,
  transportType: true,
  items: {
    include: {
      item: true,
    },
  },
  schedule: true,
} as const;

@Injectable()
export class SalesOrdersRepository {
  constructor(private readonly prisma: PrismaService) {}

  findMany(query: SalesOrderQueryDto) {
    const where: Prisma.SalesOrderWhereInput = {
      status: query.status,
      clientId: query.clientId,
      transportTypeId: query.transportTypeId,
      schedule: query.date
        ? {
            deliveryDate: {
              gte: new Date(`${query.date}T00:00:00.000Z`),
              lt: new Date(`${query.date}T23:59:59.999Z`),
            },
          }
        : undefined,
    };

    return this.prisma.salesOrder.findMany({
      where,
      include: salesOrderInclude,
      orderBy: { createdAt: 'desc' },
    });
  }

  findById(id: string) {
    return this.prisma.salesOrder.findUnique({
      where: { id },
      include: salesOrderInclude,
    });
  }

  create(dto: CreateSalesOrderDto, code: string) {
    return this.prisma.salesOrder.create({
      data: {
        code,
        clientId: dto.clientId,
        transportTypeId: dto.transportTypeId,
        items: {
          createMany: {
            data: dto.items.map((item) => ({
              itemId: item.itemId,
              quantity: item.quantity,
            })),
          },
        },
      },
      include: salesOrderInclude,
    });
  }

  updateStatus(id: string, status: SalesOrderStatus) {
    return this.prisma.salesOrder.update({
      where: { id },
      data: { status },
      include: salesOrderInclude,
    });
  }

  updateTransportType(id: string, transportTypeId: string) {
    return this.prisma.salesOrder.update({
      where: { id },
      data: { transportTypeId },
      include: salesOrderInclude,
    });
  }

  async upsertSchedule(id: string, dto: UpsertScheduleDto) {
    await this.prisma.deliverySchedule.upsert({
      where: { salesOrderId: id },
      create: {
        salesOrderId: id,
        deliveryDate: new Date(dto.deliveryDate),
        windowStart: dto.windowStart,
        windowEnd: dto.windowEnd,
        confirmedAt: dto.confirmed ? new Date() : null,
      },
      update: {
        deliveryDate: new Date(dto.deliveryDate),
        windowStart: dto.windowStart,
        windowEnd: dto.windowEnd,
        confirmedAt: dto.confirmed ? new Date() : undefined,
      },
    });

    return this.findById(id);
  }
}

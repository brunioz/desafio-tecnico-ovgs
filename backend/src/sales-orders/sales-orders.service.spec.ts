import { BadRequestException } from '@nestjs/common';
import { SalesOrderStatus } from '@prisma/client';
import { SalesOrderStatusEnum } from '../common/enums/order-status.enum';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { SalesOrdersRepository } from './sales-orders.repository';
import { SalesOrdersService } from './sales-orders.service';

describe('SalesOrdersService', () => {
  let service: SalesOrdersService;
  let repository: {
    findMany: jest.Mock;
    findById: jest.Mock;
    create: jest.Mock;
    updateStatus: jest.Mock;
    updateTransportType: jest.Mock;
    upsertSchedule: jest.Mock;
  };
  let prisma: {
    client: { findUnique: jest.Mock };
    clientTransportType: { findUnique: jest.Mock };
    item: { count: jest.Mock };
  };
  let auditService: { log: jest.Mock; list: jest.Mock };

  beforeEach(() => {
    repository = {
      findMany: jest.fn(),
      findById: jest.fn(),
      create: jest.fn(),
      updateStatus: jest.fn(),
      updateTransportType: jest.fn(),
      upsertSchedule: jest.fn(),
    };

    prisma = {
      client: { findUnique: jest.fn() },
      clientTransportType: { findUnique: jest.fn() },
      item: { count: jest.fn() },
    };

    auditService = {
      log: jest.fn(),
      list: jest.fn(),
    };

    service = new SalesOrdersService(repository as unknown as SalesOrdersRepository, prisma as unknown as PrismaService, auditService as unknown as AuditService);
  });

  it('rejeita transicao de status fora da sequencia definida', async () => {
    repository.findById.mockResolvedValue({
      id: 'ov-1',
      status: SalesOrderStatus.CRIADA,
      schedule: null,
    } as never);

    await expect(
      service.updateStatus(
        'ov-1',
        { status: SalesOrderStatusEnum.AGENDADA },
        { actorName: 'tester' },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejeita criacao quando o transporte nao esta autorizado para o cliente', async () => {
    prisma.client.findUnique.mockResolvedValue({ id: 'client-1' } as never);
    prisma.clientTransportType.findUnique.mockResolvedValue(null as never);

    await expect(
      service.create(
        {
          clientId: '3f2c6f35-6d18-4bfe-8e2b-4d8d898e8d1a',
          transportTypeId: 'a1a6ad14-d998-40b7-9c85-0ca70f64fc72',
          items: [
            {
              itemId: '67a386ae-f79d-4f58-8c25-e420e8f3d3ab',
              quantity: 1,
            },
          ],
        },
        { actorName: 'tester' },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

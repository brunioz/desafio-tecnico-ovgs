import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { AuditService } from '../src/audit/audit.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { SalesOrdersController } from '../src/sales-orders/sales-orders.controller';
import { SalesOrdersRepository } from '../src/sales-orders/sales-orders.repository';
import { SalesOrdersService } from '../src/sales-orders/sales-orders.service';

describe('SalesOrdersController (e2e)', () => {
  let app: INestApplication;

  const repositoryMock = {
    findMany: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
    updateStatus: jest.fn(),
    updateTransportType: jest.fn(),
    upsertSchedule: jest.fn(),
  };

  const prismaMock = {
    client: { findUnique: jest.fn() },
    clientTransportType: { findUnique: jest.fn() },
    item: { count: jest.fn() },
  };

  const auditServiceMock = {
    log: jest.fn(),
    list: jest.fn(),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [SalesOrdersController],
      providers: [
        SalesOrdersService,
        { provide: SalesOrdersRepository, useValue: repositoryMock },
        { provide: PrismaService, useValue: prismaMock },
        { provide: AuditService, useValue: auditServiceMock },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('retorna 400 ao tentar pular etapa do fluxo operacional', async () => {
    repositoryMock.findById.mockResolvedValue({
      id: 'ov-1',
      status: 'CRIADA',
      schedule: null,
    });

    const response = await request(app.getHttpServer())
      .patch('/sales-orders/ov-1/status')
      .set('x-actor-name', 'tester')
      .send({ status: 'AGENDADA' });

    expect(response.status).toBe(400);
    expect(response.body.message).toContain('Tentativa de transicao invalida');
  });
});

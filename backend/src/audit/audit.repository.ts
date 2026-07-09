import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuditRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(data: Prisma.AuditEventUncheckedCreateInput) {
    return this.prisma.auditEvent.create({ data });
  }

  findAll() {
    return this.prisma.auditEvent.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }
}

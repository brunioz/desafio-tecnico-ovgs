import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditRepository } from './audit.repository';

@Injectable()
export class AuditService {
  constructor(private readonly auditRepository: AuditRepository) {}

  log(data: Prisma.AuditEventUncheckedCreateInput) {
    return this.auditRepository.create(data);
  }

  list() {
    return this.auditRepository.findAll();
  }
}

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const clientInclude = {
  authorizedTransportTypes: {
    include: {
      transportType: true,
    },
  },
} as const;

@Injectable()
export class ClientsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.client.findMany({
      include: clientInclude,
      orderBy: { createdAt: 'desc' },
    });
  }

  findById(id: string) {
    return this.prisma.client.findUnique({
      where: { id },
      include: clientInclude,
    });
  }

  create(data: { code: string; name: string; authorizedTransportTypeIds: string[] }) {
    return this.prisma.client.create({
      data: {
        code: data.code,
        name: data.name,
        authorizedTransportTypes: {
          createMany: {
            data: data.authorizedTransportTypeIds.map((transportTypeId) => ({ transportTypeId })),
          },
        },
      },
      include: clientInclude,
    });
  }

  async update(id: string, data: { code?: string; name?: string; authorizedTransportTypeIds?: string[] }) {
    return this.prisma.$transaction(async (tx) => {
      if (data.authorizedTransportTypeIds) {
        await tx.clientTransportType.deleteMany({ where: { clientId: id } });
        if (data.authorizedTransportTypeIds.length > 0) {
          await tx.clientTransportType.createMany({
            data: data.authorizedTransportTypeIds.map((transportTypeId) => ({ clientId: id, transportTypeId })),
          });
        }
      }

      return tx.client.update({
        where: { id },
        data: {
          code: data.code,
          name: data.name,
        },
        include: clientInclude,
      });
    });
  }
}

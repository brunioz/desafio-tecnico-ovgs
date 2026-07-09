import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const truck = await prisma.transportType.upsert({
    where: { name: 'Caminhao' },
    update: {},
    create: { name: 'Caminhao', description: 'Transporte rodoviario padrao.' },
  });

  const carreta = await prisma.transportType.upsert({
    where: { name: 'Carreta' },
    update: {},
    create: { name: 'Carreta', description: 'Veiculo para cargas de maior volume.' },
  });

  await prisma.item.upsert({
    where: { sku: 'SKU-001' },
    update: {},
    create: { sku: 'SKU-001', name: 'Item Padrao A', description: 'Item inicial para demonstracao.' },
  });

  await prisma.item.upsert({
    where: { sku: 'SKU-002' },
    update: {},
    create: { sku: 'SKU-002', name: 'Item Padrao B', description: 'Item inicial para demonstracao.' },
  });

  const client = await prisma.client.upsert({
    where: { code: 'CLI-001' },
    update: {},
    create: { code: 'CLI-001', name: 'Cliente Exemplo' },
  });

  await prisma.clientTransportType.upsert({
    where: {
      clientId_transportTypeId: {
        clientId: client.id,
        transportTypeId: truck.id,
      },
    },
    update: {},
    create: {
      clientId: client.id,
      transportTypeId: truck.id,
    },
  });

  await prisma.clientTransportType.upsert({
    where: {
      clientId_transportTypeId: {
        clientId: client.id,
        transportTypeId: carreta.id,
      },
    },
    update: {},
    create: {
      clientId: client.id,
      transportTypeId: carreta.id,
    },
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

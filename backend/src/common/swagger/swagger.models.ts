import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SalesOrderStatusEnum } from '../enums/order-status.enum';

export class ErrorResponseDto {
  @ApiProperty({ example: 400 })
  statusCode!: number;

  @ApiProperty({ example: 'Erro na requisicao.' })
  message!: string;

  @ApiProperty({ example: 'RequisicaoInvalida' })
  error!: string;

  @ApiProperty({ example: '2026-07-09T01:27:53.000Z' })
  timestamp!: string;
}

export class TransportTypeResponseDto {
  @ApiProperty({ example: 'b17b2aaf-80d0-4d17-839c-d9f7697cae9d' })
  id!: string;

  @ApiProperty({ example: 'Rodoviario' })
  name!: string;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Transporte terrestre para entregas urbanas.' })
  description?: string | null;

  @ApiProperty({ example: '2026-07-09T01:27:53.000Z' })
  createdAt!: string;

  @ApiProperty({ example: '2026-07-09T01:27:53.000Z' })
  updatedAt!: string;
}

export class ClientSummaryResponseDto {
  @ApiProperty({ example: 'f37ec2da-16e8-4534-a0d5-6545ea37cc5b' })
  id!: string;

  @ApiProperty({ example: 'CLI-001' })
  code!: string;

  @ApiProperty({ example: 'Cliente Exemplo' })
  name!: string;

  @ApiProperty({ example: '2026-07-09T01:27:53.000Z' })
  createdAt!: string;

  @ApiProperty({ example: '2026-07-09T01:27:53.000Z' })
  updatedAt!: string;
}

export class ClientAuthorizedTransportTypeResponseDto {
  @ApiProperty({ example: 'f37ec2da-16e8-4534-a0d5-6545ea37cc5b' })
  clientId!: string;

  @ApiProperty({ example: 'b17b2aaf-80d0-4d17-839c-d9f7697cae9d' })
  transportTypeId!: string;

  @ApiProperty({ type: () => TransportTypeResponseDto })
  transportType!: TransportTypeResponseDto;
}

export class ClientResponseDto extends ClientSummaryResponseDto {
  @ApiProperty({ type: () => [ClientAuthorizedTransportTypeResponseDto] })
  authorizedTransportTypes!: ClientAuthorizedTransportTypeResponseDto[];
}

export class ItemResponseDto {
  @ApiProperty({ example: '4634b89d-f37b-45cc-b4c0-45ed43cb1818' })
  id!: string;

  @ApiProperty({ example: 'SKU-001' })
  sku!: string;

  @ApiProperty({ example: 'Produto Exemplo' })
  name!: string;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Descricao resumida do produto.' })
  description?: string | null;

  @ApiProperty({ example: '2026-07-09T01:27:53.000Z' })
  createdAt!: string;

  @ApiProperty({ example: '2026-07-09T01:27:53.000Z' })
  updatedAt!: string;
}

export class SalesOrderItemResponseDto {
  @ApiProperty({ example: '1f7f74c0-3f53-433a-850c-fd5859fd8ce8' })
  salesOrderId!: string;

  @ApiProperty({ example: '4634b89d-f37b-45cc-b4c0-45ed43cb1818' })
  itemId!: string;

  @ApiProperty({ example: 10 })
  quantity!: number;

  @ApiProperty({ type: () => ItemResponseDto })
  item!: ItemResponseDto;
}

export class DeliveryScheduleResponseDto {
  @ApiProperty({ example: '0d892e4a-c7ad-4e15-a26f-707cd6d9083f' })
  id!: string;

  @ApiProperty({ example: '1f7f74c0-3f53-433a-850c-fd5859fd8ce8' })
  salesOrderId!: string;

  @ApiProperty({ example: '2026-07-15T00:00:00.000Z' })
  deliveryDate!: string;

  @ApiProperty({ example: '08:00' })
  windowStart!: string;

  @ApiProperty({ example: '12:00' })
  windowEnd!: string;

  @ApiPropertyOptional({ type: String, nullable: true, example: '2026-07-10T13:45:00.000Z' })
  confirmedAt?: string | null;

  @ApiProperty({ example: '2026-07-09T01:27:53.000Z' })
  createdAt!: string;

  @ApiProperty({ example: '2026-07-09T01:27:53.000Z' })
  updatedAt!: string;
}

export class SalesOrderResponseDto {
  @ApiProperty({ example: '1f7f74c0-3f53-433a-850c-fd5859fd8ce8' })
  id!: string;

  @ApiProperty({ example: 'OV-20260709012753-123' })
  code!: string;

  @ApiProperty({ example: 'f37ec2da-16e8-4534-a0d5-6545ea37cc5b' })
  clientId!: string;

  @ApiProperty({ example: 'b17b2aaf-80d0-4d17-839c-d9f7697cae9d' })
  transportTypeId!: string;

  @ApiProperty({ enum: SalesOrderStatusEnum, example: SalesOrderStatusEnum.CRIADA })
  status!: SalesOrderStatusEnum;

  @ApiProperty({ example: '2026-07-09T01:27:53.000Z' })
  createdAt!: string;

  @ApiProperty({ example: '2026-07-09T01:27:53.000Z' })
  updatedAt!: string;

  @ApiProperty({ type: () => ClientSummaryResponseDto })
  client!: ClientSummaryResponseDto;

  @ApiProperty({ type: () => TransportTypeResponseDto })
  transportType!: TransportTypeResponseDto;

  @ApiProperty({ type: () => [SalesOrderItemResponseDto] })
  items!: SalesOrderItemResponseDto[];

  @ApiPropertyOptional({ type: () => DeliveryScheduleResponseDto })
  schedule?: DeliveryScheduleResponseDto | null;
}

export class AuditEventResponseDto {
  @ApiProperty({ example: 'ef99c0ec-5976-4505-886a-b143e5fdd92f' })
  id!: string;

  @ApiProperty({ example: 'SALES_ORDER' })
  entityType!: string;

  @ApiProperty({ example: '1f7f74c0-3f53-433a-850c-fd5859fd8ce8' })
  entityId!: string;

  @ApiProperty({ example: 'STATUS_UPDATED' })
  action!: string;

  @ApiPropertyOptional({ type: String, nullable: true, example: '42' })
  actorId?: string | null;

  @ApiProperty({ example: 'usuario-frontend' })
  actorName!: string;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    example: { status: 'PLANEJADA' },
  })
  beforeState?: Record<string, unknown> | null;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    example: { status: 'AGENDADA' },
  })
  afterState?: Record<string, unknown> | null;

  @ApiProperty({ example: '2026-07-09T01:27:53.000Z' })
  createdAt!: string;
}

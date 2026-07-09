import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsEnum, IsOptional, IsUUID } from 'class-validator';
import { SalesOrderStatusEnum } from '../../common/enums/order-status.enum';

export class SalesOrderQueryDto {
  @ApiPropertyOptional({ enum: SalesOrderStatusEnum, example: SalesOrderStatusEnum.CRIADA })
  @IsOptional()
  @IsEnum(SalesOrderStatusEnum)
  status?: SalesOrderStatusEnum;

  @ApiPropertyOptional({ example: 'f37ec2da-16e8-4534-a0d5-6545ea37cc5b' })
  @IsOptional()
  @IsUUID('4')
  clientId?: string;

  @ApiPropertyOptional({ example: 'b17b2aaf-80d0-4d17-839c-d9f7697cae9d' })
  @IsOptional()
  @IsUUID('4')
  transportTypeId?: string;

  @ApiPropertyOptional({ example: '2026-07-15', description: 'Data do agendamento no formato AAAA-MM-DD.' })
  @IsOptional()
  @IsDateString()
  date?: string;
}

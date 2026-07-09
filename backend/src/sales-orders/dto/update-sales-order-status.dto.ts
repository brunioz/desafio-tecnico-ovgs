import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { SalesOrderStatusEnum } from '../../common/enums/order-status.enum';

export class UpdateSalesOrderStatusDto {
  @ApiProperty({ enum: SalesOrderStatusEnum, example: SalesOrderStatusEnum.PLANEJADA })
  @IsEnum(SalesOrderStatusEnum)
  status!: SalesOrderStatusEnum;
}

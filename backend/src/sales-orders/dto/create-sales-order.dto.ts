import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { ArrayMinSize, IsArray, IsInt, IsUUID, Min, ValidateNested } from 'class-validator';

export class CreateSalesOrderItemDto {
  @ApiProperty({ example: '4634b89d-f37b-45cc-b4c0-45ed43cb1818' })
  @IsUUID('4')
  itemId!: string;

  @ApiProperty({ example: 10, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity!: number;
}

export class CreateSalesOrderDto {
  @ApiProperty({ example: 'f37ec2da-16e8-4534-a0d5-6545ea37cc5b' })
  @IsUUID('4')
  clientId!: string;

  @ApiProperty({ example: 'b17b2aaf-80d0-4d17-839c-d9f7697cae9d' })
  @IsUUID('4')
  transportTypeId!: string;

  @ApiProperty({ type: () => [CreateSalesOrderItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateSalesOrderItemDto)
  items!: CreateSalesOrderItemDto[];
}

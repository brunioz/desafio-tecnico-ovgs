import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class ChangeTransportTypeDto {
  @ApiProperty({ example: 'b17b2aaf-80d0-4d17-839c-d9f7697cae9d' })
  @IsUUID('4')
  transportTypeId!: string;
}

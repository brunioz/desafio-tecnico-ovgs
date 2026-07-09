import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Length } from 'class-validator';

export class UpdateTransportTypeDto {
  @ApiPropertyOptional({ example: 'Rodoviario', minLength: 3, maxLength: 80 })
  @IsOptional()
  @IsString()
  @Length(3, 80)
  name?: string;

  @ApiPropertyOptional({ example: 'Transporte terrestre para entregas urbanas.', minLength: 3, maxLength: 200 })
  @IsOptional()
  @IsString()
  @Length(3, 200)
  description?: string;
}

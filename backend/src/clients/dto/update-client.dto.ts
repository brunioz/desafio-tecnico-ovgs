import { ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayUnique, IsArray, IsOptional, IsString, IsUUID, Length } from 'class-validator';

export class UpdateClientDto {
  @ApiPropertyOptional({ example: 'CLI-001', minLength: 2, maxLength: 50 })
  @IsOptional()
  @IsString()
  @Length(2, 50)
  code?: string;

  @ApiPropertyOptional({ example: 'Cliente Exemplo', minLength: 3, maxLength: 120 })
  @IsOptional()
  @IsString()
  @Length(3, 120)
  name?: string;

  @ApiPropertyOptional({
    type: [String],
    example: ['b17b2aaf-80d0-4d17-839c-d9f7697cae9d'],
    description: 'Lista completa de tipos de transporte autorizados para o cliente.',
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsUUID('4', { each: true })
  authorizedTransportTypeIds?: string[];
}

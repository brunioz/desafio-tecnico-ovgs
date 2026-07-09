import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Length } from 'class-validator';

export class CreateItemDto {
  @ApiProperty({ example: 'SKU-001', minLength: 3, maxLength: 50 })
  @IsString()
  @Length(3, 50)
  sku!: string;

  @ApiProperty({ example: 'Produto Exemplo', minLength: 3, maxLength: 120 })
  @IsString()
  @Length(3, 120)
  name!: string;

  @ApiPropertyOptional({ example: 'Descricao resumida do produto.', minLength: 3, maxLength: 200 })
  @IsOptional()
  @IsString()
  @Length(3, 200)
  description?: string;
}

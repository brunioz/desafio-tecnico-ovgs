import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsDateString, IsOptional, IsString, Length } from 'class-validator';

export class UpsertScheduleDto {
  @ApiProperty({ example: '2026-07-15T00:00:00.000Z' })
  @IsDateString()
  deliveryDate!: string;

  @ApiProperty({ example: '08:00', minLength: 2, maxLength: 20 })
  @IsString()
  @Length(2, 20)
  windowStart!: string;

  @ApiProperty({ example: '12:00', minLength: 2, maxLength: 20 })
  @IsString()
  @Length(2, 20)
  windowEnd!: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  confirmed?: boolean;
}

import { Body, Controller, Get, Param, Patch, Post, Req } from '@nestjs/common';
import { Request } from 'express';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger';
import { extractActor } from '../common/actor/actor.utils';
import { ErrorResponseDto, TransportTypeResponseDto } from '../common/swagger/swagger.models';
import { CreateTransportTypeDto } from './dto/create-transport-type.dto';
import { UpdateTransportTypeDto } from './dto/update-transport-type.dto';
import { TransportTypesService } from './transport-types.service';

@ApiTags('Tipos de Transporte')
@Controller('transport-types')
export class TransportTypesController {
  constructor(private readonly service: TransportTypesService) {}

  @ApiOperation({ summary: 'Cadastra um tipo de transporte' })
  @ApiSecurity('actor-name')
  @ApiCreatedResponse({ description: 'Tipo de transporte cadastrado com sucesso.', type: TransportTypeResponseDto })
  @ApiBadRequestResponse({ description: 'Dados invalidos para cadastro.', type: ErrorResponseDto })
  @ApiConflictResponse({ description: 'Tipo de transporte com dados unicos ja cadastrado.', type: ErrorResponseDto })
  @Post()
  create(@Body() dto: CreateTransportTypeDto, @Req() request: Request) {
    return this.service.create(dto, extractActor(request.headers as Record<string, unknown>));
  }

  @ApiOperation({ summary: 'Lista os tipos de transporte' })
  @ApiOkResponse({ description: 'Lista de tipos de transporte retornada com sucesso.', type: TransportTypeResponseDto, isArray: true })
  @Get()
  findAll() {
    return this.service.findAll();
  }

  @ApiOperation({ summary: 'Busca um tipo de transporte por id' })
  @ApiParam({ name: 'id', description: 'Identificador do tipo de transporte.' })
  @ApiOkResponse({ description: 'Tipo de transporte encontrado com sucesso.', type: TransportTypeResponseDto })
  @ApiNotFoundResponse({ description: 'Tipo de transporte nao encontrado.', type: ErrorResponseDto })
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @ApiOperation({ summary: 'Atualiza um tipo de transporte' })
  @ApiSecurity('actor-name')
  @ApiParam({ name: 'id', description: 'Identificador do tipo de transporte.' })
  @ApiOkResponse({ description: 'Tipo de transporte atualizado com sucesso.', type: TransportTypeResponseDto })
  @ApiBadRequestResponse({ description: 'Dados invalidos para atualizacao.', type: ErrorResponseDto })
  @ApiNotFoundResponse({ description: 'Tipo de transporte nao encontrado.', type: ErrorResponseDto })
  @ApiConflictResponse({ description: 'Tipo de transporte com dados unicos ja cadastrado.', type: ErrorResponseDto })
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateTransportTypeDto, @Req() request: Request) {
    return this.service.update(id, dto, extractActor(request.headers as Record<string, unknown>));
  }
}

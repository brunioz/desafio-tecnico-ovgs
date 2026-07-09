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
import { ClientResponseDto, ErrorResponseDto } from '../common/swagger/swagger.models';
import { CreateClientDto } from './dto/create-client.dto';
import { UpdateClientDto } from './dto/update-client.dto';
import { ClientsService } from './clients.service';

@ApiTags('Clientes')
@Controller('clients')
export class ClientsController {
  constructor(private readonly clientsService: ClientsService) {}

  @ApiOperation({ summary: 'Cadastra um cliente' })
  @ApiSecurity('actor-name')
  @ApiCreatedResponse({ description: 'Cliente cadastrado com sucesso.', type: ClientResponseDto })
  @ApiBadRequestResponse({ description: 'Dados invalidos para cadastro.', type: ErrorResponseDto })
  @ApiConflictResponse({ description: 'Cliente com dados unicos ja cadastrado.', type: ErrorResponseDto })
  @Post()
  create(@Body() dto: CreateClientDto, @Req() request: Request) {
    return this.clientsService.create(dto, extractActor(request.headers as Record<string, unknown>));
  }

  @ApiOperation({ summary: 'Lista os clientes' })
  @ApiOkResponse({ description: 'Lista de clientes retornada com sucesso.', type: ClientResponseDto, isArray: true })
  @Get()
  findAll() {
    return this.clientsService.findAll();
  }

  @ApiOperation({ summary: 'Busca um cliente por id' })
  @ApiParam({ name: 'id', description: 'Identificador do cliente.' })
  @ApiOkResponse({ description: 'Cliente encontrado com sucesso.', type: ClientResponseDto })
  @ApiNotFoundResponse({ description: 'Cliente nao encontrado.', type: ErrorResponseDto })
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.clientsService.findOne(id);
  }

  @ApiOperation({ summary: 'Atualiza um cliente' })
  @ApiSecurity('actor-name')
  @ApiParam({ name: 'id', description: 'Identificador do cliente.' })
  @ApiOkResponse({ description: 'Cliente atualizado com sucesso.', type: ClientResponseDto })
  @ApiBadRequestResponse({ description: 'Dados invalidos para atualizacao.', type: ErrorResponseDto })
  @ApiNotFoundResponse({ description: 'Cliente nao encontrado.', type: ErrorResponseDto })
  @ApiConflictResponse({ description: 'Cliente com dados unicos ja cadastrado.', type: ErrorResponseDto })
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateClientDto, @Req() request: Request) {
    return this.clientsService.update(id, dto, extractActor(request.headers as Record<string, unknown>));
  }
}

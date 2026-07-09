import { Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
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
import { ErrorResponseDto, ItemResponseDto } from '../common/swagger/swagger.models';
import { CreateItemDto } from './dto/create-item.dto';
import { ItemsService } from './items.service';

@ApiTags('Itens')
@Controller('items')
export class ItemsController {
  constructor(private readonly service: ItemsService) {}

  @ApiOperation({ summary: 'Cadastra um item' })
  @ApiSecurity('actor-name')
  @ApiCreatedResponse({ description: 'Item cadastrado com sucesso.', type: ItemResponseDto })
  @ApiBadRequestResponse({ description: 'Dados invalidos para cadastro.', type: ErrorResponseDto })
  @ApiConflictResponse({ description: 'Item com dados unicos ja cadastrado.', type: ErrorResponseDto })
  @Post()
  create(@Body() dto: CreateItemDto, @Req() request: Request) {
    return this.service.create(dto, extractActor(request.headers as Record<string, unknown>));
  }

  @ApiOperation({ summary: 'Lista os itens' })
  @ApiOkResponse({ description: 'Lista de itens retornada com sucesso.', type: ItemResponseDto, isArray: true })
  @Get()
  findAll() {
    return this.service.findAll();
  }

  @ApiOperation({ summary: 'Busca um item por id' })
  @ApiParam({ name: 'id', description: 'Identificador do item.' })
  @ApiOkResponse({ description: 'Item encontrado com sucesso.', type: ItemResponseDto })
  @ApiNotFoundResponse({ description: 'Item nao encontrado.', type: ErrorResponseDto })
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }
}

import { Body, Controller, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { Request } from 'express';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger';
import { extractActor } from '../common/actor/actor.utils';
import { ErrorResponseDto, SalesOrderResponseDto } from '../common/swagger/swagger.models';
import { SalesOrderStatusEnum } from '../common/enums/order-status.enum';
import { ChangeTransportTypeDto } from './dto/change-transport-type.dto';
import { CreateSalesOrderDto } from './dto/create-sales-order.dto';
import { SalesOrderQueryDto } from './dto/sales-order-query.dto';
import { UpdateSalesOrderStatusDto } from './dto/update-sales-order-status.dto';
import { UpsertScheduleDto } from './dto/upsert-schedule.dto';
import { SalesOrdersService } from './sales-orders.service';

@ApiTags('Ordens de Venda')
@Controller('sales-orders')
export class SalesOrdersController {
  constructor(private readonly service: SalesOrdersService) {}

  @ApiOperation({ summary: 'Cria uma ordem de venda' })
  @ApiSecurity('actor-name')
  @ApiCreatedResponse({ description: 'Ordem de Venda criada com sucesso.', type: SalesOrderResponseDto })
  @ApiBadRequestResponse({ description: 'Dados invalidos ou regras de negocio violadas.', type: ErrorResponseDto })
  @Post()
  create(@Body() dto: CreateSalesOrderDto, @Req() request: Request) {
    return this.service.create(dto, extractActor(request.headers as Record<string, unknown>));
  }

  @ApiOperation({ summary: 'Lista as ordens de venda' })
  @ApiQuery({ name: 'status', required: false, enum: SalesOrderStatusEnum })
  @ApiQuery({ name: 'clientId', required: false, type: String })
  @ApiQuery({ name: 'transportTypeId', required: false, type: String })
  @ApiQuery({ name: 'date', required: false, type: String, description: 'Data do agendamento no formato AAAA-MM-DD.' })
  @ApiOkResponse({ description: 'Lista de Ordens de Venda retornada com sucesso.', type: SalesOrderResponseDto, isArray: true })
  @Get()
  findAll(@Query() query: SalesOrderQueryDto) {
    return this.service.findAll(query);
  }

  @ApiOperation({ summary: 'Lista as ordens de venda para monitoramento operacional' })
  @ApiQuery({ name: 'status', required: false, enum: SalesOrderStatusEnum })
  @ApiQuery({ name: 'clientId', required: false, type: String })
  @ApiQuery({ name: 'transportTypeId', required: false, type: String })
  @ApiQuery({ name: 'date', required: false, type: String, description: 'Data do agendamento no formato AAAA-MM-DD.' })
  @ApiOkResponse({ description: 'Lista de Ordens de Venda de monitoramento retornada com sucesso.', type: SalesOrderResponseDto, isArray: true })
  @Get('monitoring')
  findMonitoring(@Query() query: SalesOrderQueryDto) {
    return this.service.findMonitoring(query);
  }

  @ApiOperation({ summary: 'Busca uma ordem de venda por id' })
  @ApiParam({ name: 'id', description: 'Identificador da Ordem de Venda.' })
  @ApiOkResponse({ description: 'Ordem de Venda encontrada com sucesso.', type: SalesOrderResponseDto })
  @ApiNotFoundResponse({ description: 'Ordem de Venda nao encontrada.', type: ErrorResponseDto })
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @ApiOperation({ summary: 'Atualiza o status de uma ordem de venda' })
  @ApiSecurity('actor-name')
  @ApiParam({ name: 'id', description: 'Identificador da Ordem de Venda.' })
  @ApiOkResponse({ description: 'Status da Ordem de Venda atualizado com sucesso.', type: SalesOrderResponseDto })
  @ApiBadRequestResponse({ description: 'Transicao de status invalida ou dados incorretos.', type: ErrorResponseDto })
  @ApiNotFoundResponse({ description: 'Ordem de Venda nao encontrada.', type: ErrorResponseDto })
  @Patch(':id/status')
  updateStatus(@Param('id') id: string, @Body() dto: UpdateSalesOrderStatusDto, @Req() request: Request) {
    return this.service.updateStatus(id, dto, extractActor(request.headers as Record<string, unknown>));
  }

  @ApiOperation({ summary: 'Cria ou atualiza o agendamento de uma ordem de venda' })
  @ApiSecurity('actor-name')
  @ApiParam({ name: 'id', description: 'Identificador da Ordem de Venda.' })
  @ApiOkResponse({ description: 'Agendamento atualizado com sucesso.', type: SalesOrderResponseDto })
  @ApiBadRequestResponse({ description: 'Dados invalidos ou confirmacao de agendamento em status indevido.', type: ErrorResponseDto })
  @ApiNotFoundResponse({ description: 'Ordem de Venda nao encontrada.', type: ErrorResponseDto })
  @Patch(':id/schedule')
  upsertSchedule(@Param('id') id: string, @Body() dto: UpsertScheduleDto, @Req() request: Request) {
    return this.service.upsertSchedule(id, dto, extractActor(request.headers as Record<string, unknown>));
  }

  @ApiOperation({ summary: 'Altera o tipo de transporte de uma ordem de venda' })
  @ApiSecurity('actor-name')
  @ApiParam({ name: 'id', description: 'Identificador da Ordem de Venda.' })
  @ApiOkResponse({ description: 'Tipo de transporte da Ordem de Venda atualizado com sucesso.', type: SalesOrderResponseDto })
  @ApiBadRequestResponse({ description: 'Tipo de transporte nao autorizado para o cliente.', type: ErrorResponseDto })
  @ApiNotFoundResponse({ description: 'Ordem de Venda nao encontrada.', type: ErrorResponseDto })
  @Patch(':id/transport-type')
  changeTransportType(@Param('id') id: string, @Body() dto: ChangeTransportTypeDto, @Req() request: Request) {
    return this.service.changeTransportType(id, dto, extractActor(request.headers as Record<string, unknown>));
  }
}

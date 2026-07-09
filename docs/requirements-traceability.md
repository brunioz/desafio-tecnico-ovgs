# Rastreabilidade dos Requisitos

## Fonte

Documento base: `Desafio Técnico Sistema de Gestão de Ordens de Venda.pdf`

## Mapeamento Requisito -> Implementacao

### Escopo funcional

- Cadastro de clientes
  - Implementado em `backend/src/clients`
  - Exposto em `GET/POST/PATCH /api/v1/clients`
  - Consumido no modulo `frontend/src/modules/MasterDataModule.tsx`

- Cadastro de tipos de transporte
  - Implementado em `backend/src/transport-types`
  - Exposto em `GET/POST/PATCH /api/v1/transport-types`
  - Consumido em `MasterDataModule` e `OrdersModule`

- Cadastro de itens
  - Implementado em `backend/src/items`
  - Exposto em `GET/POST /api/v1/items`
  - Consumido em `MasterDataModule` e `OrdersModule`

- Criacao e acompanhamento de OVs
  - Implementado em `backend/src/sales-orders`
  - Exposto em `GET/POST /api/v1/sales-orders` e `GET /api/v1/sales-orders/:id`
  - Consumido em `frontend/src/modules/OrdersModule.tsx`

- Agendamento de entregas
  - Implementado em `PATCH /api/v1/sales-orders/:id/schedule`
  - Consumido em `frontend/src/modules/SchedulingModule.tsx`

- Auditoria de alteracoes relevantes
  - Implementado em `backend/src/audit`
  - Exposto em `GET /api/v1/audit-events`

### Regras de negocio

- Cliente com transportes autorizados
  - Tabela relacional `ClientTransportType`
  - Validacao em `SalesOrdersService.ensureTransportAuthorized()`

- OV vinculada a um unico cliente e um unico transporte
  - Modelagem em `SalesOrder` com `clientId` e `transportTypeId`

- OV com ao menos um item
  - Validacao por DTO com `@ArrayMinSize(1)`
  - Persistencia em `SalesOrderItem`

- Itens previamente cadastrados
  - Validacao em `SalesOrdersService.ensureItemsExist()`

- Fluxo fixo de status
  - Definido em `backend/src/common/enums/order-status.enum.ts`
  - Validado em `SalesOrdersService.assertValidTransition()`

### Auditoria minima exigida

- Criacao de OV
  - `SALES_ORDER_CREATED`
- Alteracao de status
  - `STATUS_UPDATED`
- Alteracao de agendamento
  - `SCHEDULE_UPDATED`
- Alteracao de transporte
  - `TRANSPORT_TYPE_UPDATED`

### Requisitos tecnicos obrigatorios

- Node.js
  - Runtime dos containers `backend` e `frontend`
- TypeScript
  - Presente em todo o projeto
- NestJS
  - Back-end em `backend/`
- Banco relacional
  - PostgreSQL em `docker-compose.yml`
- ORM compativel
  - Prisma em `backend/prisma/schema.prisma`
- Docker Compose
  - Arquivo `docker-compose.yml`

### Estrutura esperada

- Controllers
  - Em todos os modulos de dominio do back-end
- Services
  - Em todos os modulos de dominio do back-end
- Repositories
  - Em todos os modulos de dominio do back-end
- DTOs
  - Em `backend/src/**/dto`
- Validacao
  - DTOs com `class-validator` + `ValidationPipe` global
- Tratamento de excecoes
  - `HttpExceptionFilter`
- Estrategia de persistencia
  - Prisma com PostgreSQL

### Testes obrigatorios

- 2 unitarios
  - `backend/src/sales-orders/sales-orders.service.spec.ts`
- 1 integracao
  - `backend/test/sales-orders.e2e-spec.ts`

## Regras explicitamente nao adicionadas

Para respeitar a instrucao de nao criar regras nao previstas no PDF:

- nao foi implementada exclusao de Ordem de Venda;
- nao foi criado fluxo de autenticacao/autorizacao completo;
- nao foram adicionados status extras alem dos definidos no documento.

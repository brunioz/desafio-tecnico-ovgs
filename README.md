# OVGS - Sistema de Gestao de Ordens de Venda

Implementacao full stack do desafio tecnico descrito no PDF `Desafio Técnico Sistema de Gestão de Ordens de Venda.pdf`, seguindo as regras de negocio, o fluxo operacional e os requisitos tecnicos obrigatorios do documento.

## Objetivo da Solucao

A aplicacao centraliza o ciclo de vida de Ordens de Venda (OVs), contemplando:

- Cadastro de clientes
- Cadastro de tipos de transporte
- Cadastro de itens
- Criacao e acompanhamento de Ordens de Venda
- Agendamento de entregas
- Auditoria de eventos relevantes
- Interface para operacao, monitoramento e cadastros basicos

## Requisitos do PDF Cobertos

### Back-end

- API REST versionada em `/api/v1`
- Node.js + TypeScript + NestJS
- Persistencia relacional com PostgreSQL
- ORM Prisma
- Controllers, Services, Repositories, DTOs, validacao e tratamento global de excecoes
- Auditoria para criacao de OV, alteracao de status, alteracao de agendamento e alteracao de transporte
- Testes automatizados com no minimo 2 unitarios e 1 de integracao
- Docker Compose para execucao local

### Front-end

- Modulo de Gestao de Ordens de Venda
- Modulo de Monitoramento Operacional com filtros
- Central de Agendamento
- Modulo de Cadastros Basicos
- Integracao com API real do back-end
- Tratamento de estados de carregamento, erro e sucesso
- Validacoes de entrada nos formularios via DTOs da API e inputs tipados na UI

## Regras de Negocio Implementadas

1. Cada cliente pode possuir uma lista de tipos de transporte autorizados.
2. Uma OV so pode ser criada ou ter seu transporte alterado se o transporte estiver autorizado para o cliente.
3. Uma OV:
   - pertence a um unico cliente;
   - possui exatamente um tipo de transporte;
   - contem ao menos um item previamente cadastrado;
   - possui status valido no fluxo operacional.
4. Fluxo de status suportado:
   - `CRIADA -> PLANEJADA -> AGENDADA -> EM_TRANSPORTE -> ENTREGUE`
5. Transicoes fora da sequencia sao rejeitadas.
6. A confirmacao do agendamento respeita o fluxo e permite promover uma OV `PLANEJADA` para `AGENDADA`.
7. Auditoria registra data/hora, acao, entidade, ator, estado anterior e estado posterior.

## Decisoes Arquiteturais

- Monorepo com `backend/` e `frontend/` para manter separacao clara entre as camadas.
- Back-end em arquitetura modular do NestJS com separacao explicita entre controller, service e repository.
- Prisma foi escolhido por simplificar modelagem relacional, seeds e serializacao de auditoria.
- O monitoramento em tempo real foi implementado no front-end por polling periodico, evitando introduzir WebSocket sem necessidade expressa no PDF.
- O ator da auditoria e recebido via headers HTTP (`x-actor-name` e opcionalmente `x-actor-id`), o que atende a rastreabilidade sem criar um modulo de autenticacao nao exigido pelo documento.
- A funcionalidade de exclusao de OV nao foi implementada porque o PDF nao a define e a orientacao principal do desafio foi nao criar regras nao previstas.

## Estrutura do Repositorio

```text
.
|-- backend
|   |-- prisma
|   |-- src
|   |   |-- audit
|   |   |-- clients
|   |   |-- items
|   |   |-- sales-orders
|   |   |-- transport-types
|   |   `-- common
|   `-- test
|-- frontend
|   `-- src
|       |-- api
|       |-- components
|       `-- modules
|-- docs
`-- docker-compose.yml
```

## Tecnologias

### Back-end

- Node.js
- TypeScript
- NestJS
- Prisma
- PostgreSQL
- Jest
- Swagger/OpenAPI

### Front-end

- React
- TypeScript
- Vite
- Fetch API
- CSS puro

## Modelagem do Dominio

### Entidades principais

- `Client`
  - `id`, `code`, `name`
- `TransportType`
  - `id`, `name`, `description`
- `ClientTransportType`
  - associacao entre cliente e transportes autorizados
- `Item`
  - `id`, `sku`, `name`, `description`
- `SalesOrder`
  - `id`, `code`, `clientId`, `transportTypeId`, `status`
- `SalesOrderItem`
  - associacao entre OV e itens com quantidade
- `DeliverySchedule`
  - `deliveryDate`, `windowStart`, `windowEnd`, `confirmedAt`
- `AuditEvent`
  - `entityType`, `entityId`, `action`, `actorId`, `actorName`, `beforeState`, `afterState`, `createdAt`

## API

A documentacao Swagger fica disponivel em:

- `http://localhost:3000/api/docs`

### Principais endpoints

- `GET /api/v1/clients`
- `POST /api/v1/clients`
- `PATCH /api/v1/clients/:id`
- `GET /api/v1/transport-types`
- `POST /api/v1/transport-types`
- `PATCH /api/v1/transport-types/:id`
- `GET /api/v1/items`
- `POST /api/v1/items`
- `GET /api/v1/sales-orders`
- `GET /api/v1/sales-orders/monitoring`
- `GET /api/v1/sales-orders/:id`
- `POST /api/v1/sales-orders`
- `PATCH /api/v1/sales-orders/:id/status`
- `PATCH /api/v1/sales-orders/:id/schedule`
- `PATCH /api/v1/sales-orders/:id/transport-type`
- `GET /api/v1/audit-events`

Detalhamento completo em `docs/api.md`.

## Como Executar

### Pre-requisitos

- Docker
- Docker Compose

### Passos

1. Na raiz do projeto, execute:

```bash
docker compose up --build
```

2. Acesse:

- Front-end: `http://localhost:5173`
- Back-end: `http://localhost:3000/api/v1`
- Swagger: `http://localhost:3000/api/docs`
- PostgreSQL: `localhost:5432`

### Banco e seed

Ao subir o ambiente:

- o container do back-end executa `prisma db push`
- aplica o seed inicial com cliente, itens e transportes basicos
- sobe a API NestJS em modo desenvolvimento

## Dados Iniciais de Seed

- Cliente: `CLI-001 - Cliente Exemplo`
- Tipos de transporte: `Caminhao`, `Carreta`
- Itens: `SKU-001`, `SKU-002`

## Testes

### Minimo obrigatorio atendido

- 2 testes unitarios em `backend/src/sales-orders/sales-orders.service.spec.ts`
- 1 teste de integracao em `backend/test/sales-orders.e2e-spec.ts`

### Execucao dos testes

Dentro de `backend/`:

```bash
npm install
npm test
npm run test:e2e
```

## Auditoria

Eventos minimos auditados:

- Criacao de Ordem de Venda
- Alteracao de status
- Alteracao de agendamento
- Alteracao de transporte

Os eventos ficam disponiveis via endpoint `GET /api/v1/audit-events`.

## Escalabilidade e Performance

- Estrutura modular facilita crescimento por contexto de negocio.
- Filtros de monitoramento sao resolvidos no banco com Prisma.
- O uso de polling no monitoramento e simples e adequado ao escopo; em uma evolucao futura pode ser substituido por eventos em tempo real.
- A auditoria usa JSON para before/after, o que favorece rastreabilidade sem proliferar tabelas de historico por entidade.

## Trade-offs Assumidos

- `prisma db push` foi adotado para reduzir barreira de execucao local sem depender de migrations pregeradas.
- Autenticacao/autorizacao completas nao foram introduzidas para nao extrapolar o escopo do PDF; a auditoria usa ator via header.
- O front-end prioriza clareza operacional e cobertura dos modulos obrigatorios, sem adicionar bibliotecas extras de UI.

## Arquivos de Apoio

- `docs/requirements-traceability.md`: rastreabilidade dos requisitos do PDF para a implementacao
- `docs/api.md`: visao resumida dos endpoints, payloads e respostas

# API OVGS

Base URL: `http://localhost:3000/api/v1`

## Headers de Auditoria

Em operacoes de escrita, a API aceita:

- `x-actor-name`: nome do usuario/ator
- `x-actor-id`: identificador do usuario/ator (opcional)

Se `x-actor-name` nao for informado, a auditoria registra `sistema`.

## Clients

### `GET /clients`
Lista clientes com transportes autorizados.

### `POST /clients`
Cria cliente.

Payload:

```json
{
  "code": "CLI-002",
  "name": "Cliente Novo",
  "authorizedTransportTypeIds": ["uuid-1", "uuid-2"]
}
```

### `PATCH /clients/:id`
Atualiza cliente e a lista de transportes autorizados.

## Transport Types

### `GET /transport-types`
Lista tipos de transporte.

### `POST /transport-types`
Cria tipo de transporte.

Payload:

```json
{
  "name": "Bi-truck",
  "description": "Modalidade adicional"
}
```

### `PATCH /transport-types/:id`
Atualiza tipo de transporte.

## Items

### `GET /items`
Lista itens.

### `POST /items`
Cria item.

Payload:

```json
{
  "sku": "SKU-003",
  "name": "Item C",
  "description": "Item adicional"
}
```

## Sales Orders

### `GET /sales-orders`
Lista OVs com cliente, transporte, itens e agendamento.

Filtros aceitos:

- `status`
- `clientId`
- `transportTypeId`
- `date`

### `GET /sales-orders/monitoring`
Mesmo retorno da listagem, usado pelo monitoramento operacional.

### `GET /sales-orders/:id`
Consulta detalhada da OV.

### `POST /sales-orders`
Cria OV.

Payload:

```json
{
  "clientId": "uuid-client",
  "transportTypeId": "uuid-transport",
  "items": [
    {
      "itemId": "uuid-item",
      "quantity": 2
    }
  ]
}
```

### `PATCH /sales-orders/:id/status`
Atualiza status da OV respeitando o fluxo sequencial.

Payload:

```json
{
  "status": "PLANEJADA"
}
```

### `PATCH /sales-orders/:id/schedule`
Cria ou atualiza agendamento.

Payload:

```json
{
  "deliveryDate": "2026-07-10",
  "windowStart": "08:00",
  "windowEnd": "12:00",
  "confirmed": true
}
```

### `PATCH /sales-orders/:id/transport-type`
Altera o tipo de transporte da OV, desde que o transporte seja autorizado para o cliente.

Payload:

```json
{
  "transportTypeId": "uuid-transport"
}
```

## Audit Events

### `GET /audit-events`
Lista eventos de auditoria em ordem decrescente de criacao.

## Erros padronizados

Formato padrao:

```json
{
  "statusCode": 400,
  "message": "Tentativa de transicao invalida para a Ordem de Venda.",
  "error": "RequisicaoInvalida",
  "timestamp": "2026-07-08T21:00:00.000Z"
}
```

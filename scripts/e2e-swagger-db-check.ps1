$ErrorActionPreference = 'Stop'

function Pass([string]$name) { "PASS - $name" }
function Fail([string]$name, [string]$msg) { "FAIL - $name :: $msg" }

$BaseUrl = 'http://localhost:3000/api/v1'
$SpecUrl = 'http://localhost:3000/api/docs-json'
$Headers = @{ 'x-actor-name' = 'e2e-check'; 'Content-Type' = 'application/json' }

$Spec = Invoke-RestMethod -Method Get -Uri $SpecUrl

function GetSchemaByRef([string]$ref) {
  if (-not $ref.StartsWith('#/components/schemas/')) { throw "Ref nao suportada: $ref" }
  $name = $ref.Substring('#/components/schemas/'.Length)
  return $Spec.components.schemas.$name
}

function ResolveSchema($schema) {
  if ($null -eq $schema) { return $null }
  if ($schema.PSObject.Properties.Name -contains '$ref') { return (GetSchemaByRef $schema.'$ref') }
  if ($schema.PSObject.Properties.Name -contains 'allOf') {
    $all = @($schema.allOf | ForEach-Object { ResolveSchema $_ })
    $props = @{}
    $required = New-Object System.Collections.Generic.HashSet[string]
    foreach ($s in $all) {
      if ($s -and $s.properties) { foreach ($p in $s.properties.PSObject.Properties) { $props[$p.Name] = $p.Value } }
      if ($s -and $s.required) { foreach ($r in $s.required) { [void]$required.Add([string]$r) } }
    }
    return [PSCustomObject]@{ type = 'object'; properties = $props; required = @($required) }
  }
  return $schema
}

function ValidateRequired($obj, $schema, [string]$ctx) {
  $schema = ResolveSchema $schema
  if ($null -eq $schema) { return }

  if ($schema.type -eq 'array') {
    if (-not ($obj -is [System.Array])) { throw "$ctx esperado array" }
    if ($schema.items -and $obj.Count -gt 0) { ValidateRequired $obj[0] $schema.items "$ctx[0]" }
    return
  }

  if ($schema.type -eq 'object' -or $schema.properties) {
    if ($null -eq $obj) { throw "$ctx esperado objeto" }
    foreach ($r in @($schema.required)) {
      if (-not ($obj.PSObject.Properties.Name -contains $r)) { throw "$ctx faltando campo obrigatorio: $r" }
    }
    if ($schema.properties) {
      $pairs = @()
      if ($schema.properties -is [hashtable]) {
        $pairs = @($schema.properties.GetEnumerator() | ForEach-Object { [PSCustomObject]@{ Key = $_.Key; Value = $_.Value } })
      } else {
        $pairs = @($schema.properties.PSObject.Properties | ForEach-Object { [PSCustomObject]@{ Key = $_.Name; Value = $_.Value } })
      }

      foreach ($p in $pairs) {
        $name = $p.Key
        if ($obj.PSObject.Properties.Name -contains $name) {
          $val = $obj.$name
          if ($null -ne $val) { ValidateRequired $val $p.Value "$ctx.$name" }
        }
      }
    }
  }
}

function SpecOp([string]$methodLower, [string]$path) {
  $pathObj = $Spec.paths.$path
  if (-not $pathObj) { throw "Swagger nao possui path: $path" }
  $op = $pathObj.$methodLower
  if (-not $op) { throw "Swagger nao possui operacao: $methodLower $path" }
  if (-not $op.summary) { throw "Swagger sem summary em $methodLower $path" }
  return $op
}

function ApiRequest([string]$method, [string]$path, $bodyObj) {
  $uri = "$BaseUrl$path"
  $body = $null
  if ($null -ne $bodyObj) { $body = $bodyObj | ConvertTo-Json -Depth 10 }
  try {
    if ($method -in @('GET', 'DELETE')) {
      $resp = Invoke-WebRequest -UseBasicParsing -Method $method -Uri $uri -Headers $Headers
    } else {
      $resp = Invoke-WebRequest -UseBasicParsing -Method $method -Uri $uri -Headers $Headers -Body $body
    }
    $raw = $resp.Content
    $data = if ($raw) { try { $raw | ConvertFrom-Json } catch { $raw } } else { $null }
    return [PSCustomObject]@{ status = [int]$resp.StatusCode; data = $data; raw = $raw }
  } catch {
    $err = $_
    $ex = $err.Exception
    if (-not $ex.Response) { throw }
    $status = [int]$ex.Response.StatusCode.value__
    $raw = $null
    if ($err.ErrorDetails -and $err.ErrorDetails.Message) {
      $raw = $err.ErrorDetails.Message
    }
    if (-not $raw) {
      $sr = New-Object IO.StreamReader($ex.Response.GetResponseStream())
      $raw = $sr.ReadToEnd()
    }
    $data = if ($raw) { try { $raw | ConvertFrom-Json } catch { $raw } } else { $null }
    return [PSCustomObject]@{ status = $status; data = $data; raw = $raw }
  }
}

function DbScalar([string]$sql) {
  $out = ($sql | docker exec -i ovgs-postgres psql -U ovgs -d ovgs -t -A)
  return ($out -join "`n").Trim()
}

function ValidateResponse([string]$name, $op, [int]$status, $data) {
  $respDef = $op.responses."$status"
  if (-not $respDef) { throw "$name Swagger sem response $status" }
  $schema = $respDef.content.'application/json'.schema
  if ($schema) { ValidateRequired $data $schema $name }
}

$results = New-Object System.Collections.Generic.List[string]

$opsToCheck = @(
  @{ m = 'get'; p = '/api/v1/clients' }, @{ m = 'post'; p = '/api/v1/clients' }, @{ m = 'get'; p = '/api/v1/clients/{id}' }, @{ m = 'patch'; p = '/api/v1/clients/{id}' },
  @{ m = 'get'; p = '/api/v1/transport-types' }, @{ m = 'post'; p = '/api/v1/transport-types' }, @{ m = 'get'; p = '/api/v1/transport-types/{id}' }, @{ m = 'patch'; p = '/api/v1/transport-types/{id}' },
  @{ m = 'get'; p = '/api/v1/items' }, @{ m = 'post'; p = '/api/v1/items' }, @{ m = 'get'; p = '/api/v1/items/{id}' },
  @{ m = 'get'; p = '/api/v1/sales-orders' }, @{ m = 'post'; p = '/api/v1/sales-orders' }, @{ m = 'get'; p = '/api/v1/sales-orders/{id}' },
  @{ m = 'patch'; p = '/api/v1/sales-orders/{id}/status' }, @{ m = 'patch'; p = '/api/v1/sales-orders/{id}/schedule' }, @{ m = 'patch'; p = '/api/v1/sales-orders/{id}/transport-type' },
  @{ m = 'get'; p = '/api/v1/sales-orders/monitoring' },
  @{ m = 'get'; p = '/api/v1/audit-events' }
)

try {
  foreach ($d in $opsToCheck) { [void](SpecOp $d.m $d.p) }
  $results.Add((Pass 'Swagger: endpoints encontrados com summary'))
} catch {
  $results.Add((Fail 'Swagger' $_.Exception.Message))
  throw
}

$stamp = Get-Date -Format 'yyyyMMddHHmmss'

try {
  $opPostTT = SpecOp 'post' '/api/v1/transport-types'
  $tt = ApiRequest 'POST' '/transport-types' @{ name = "TT-$stamp"; description = 'Teste e2e' }
  if ($tt.status -ne 201) { throw "POST /transport-types HTTP $($tt.status)" }
  ValidateResponse 'POST /transport-types' $opPostTT 201 $tt.data
  $ttId = $tt.data.id
  if ((DbScalar "select count(*) from public.""TransportType"" where id = '$ttId';") -ne '1') { throw 'TransportType nao persistiu no banco' }
  if ((DbScalar "select count(*) from public.""AuditEvent"" where ""entityId"" = '$ttId' and action = 'TRANSPORT_TYPE_CREATED';") -lt 1) { throw 'Sem auditoria TRANSPORT_TYPE_CREATED' }
  $results.Add((Pass 'POST /transport-types + DB + auditoria'))

  $opGetTT = SpecOp 'get' '/api/v1/transport-types'
  $ttList = ApiRequest 'GET' '/transport-types' $null
  if ($ttList.status -ne 200) { throw "GET /transport-types HTTP $($ttList.status)" }
  ValidateResponse 'GET /transport-types' $opGetTT 200 $ttList.data
  $results.Add((Pass 'GET /transport-types'))

  $opGetTT1 = SpecOp 'get' '/api/v1/transport-types/{id}'
  $ttById = ApiRequest 'GET' ("/transport-types/$ttId") $null
  if ($ttById.status -ne 200) { throw "GET /transport-types/{id} HTTP $($ttById.status)" }
  ValidateResponse 'GET /transport-types/{id}' $opGetTT1 200 $ttById.data
  $results.Add((Pass 'GET /transport-types/{id}'))

  $opPatchTT = SpecOp 'patch' '/api/v1/transport-types/{id}'
  $ttUpd = ApiRequest 'PATCH' ("/transport-types/$ttId") @{ description = 'Teste e2e (editado)' }
  if ($ttUpd.status -ne 200) { throw "PATCH /transport-types/{id} HTTP $($ttUpd.status)" }
  ValidateResponse 'PATCH /transport-types/{id}' $opPatchTT 200 $ttUpd.data
  if ((DbScalar "select description from public.""TransportType"" where id = '$ttId';") -notlike '*editado*') { throw 'TransportType nao atualizou no banco' }
  if ((DbScalar "select count(*) from public.""AuditEvent"" where ""entityId"" = '$ttId' and action = 'TRANSPORT_TYPE_UPDATED';") -lt 1) { throw 'Sem auditoria TRANSPORT_TYPE_UPDATED' }
  $results.Add((Pass 'PATCH /transport-types/{id} + DB + auditoria'))

  $tt2 = ApiRequest 'POST' '/transport-types' @{ name = "TT2-$stamp"; description = 'Teste e2e 2' }
  if ($tt2.status -ne 201) { throw "POST /transport-types (2) HTTP $($tt2.status)" }
  $tt2Id = $tt2.data.id
  if ((DbScalar "select count(*) from public.""TransportType"" where id = '$tt2Id';") -ne '1') { throw 'TransportType 2 nao persistiu no banco' }
  if ((DbScalar "select count(*) from public.""AuditEvent"" where ""entityId"" = '$tt2Id' and action = 'TRANSPORT_TYPE_CREATED';") -lt 1) { throw 'Sem auditoria TRANSPORT_TYPE_CREATED (2)' }
  $results.Add((Pass 'POST /transport-types (2) + DB + auditoria'))

  $opPostItem = SpecOp 'post' '/api/v1/items'
  $item = ApiRequest 'POST' '/items' @{ sku = "SKU-$stamp"; name = "Item $stamp"; description = 'Teste e2e' }
  if ($item.status -ne 201) { throw "POST /items HTTP $($item.status)" }
  ValidateResponse 'POST /items' $opPostItem 201 $item.data
  $itemId = $item.data.id
  if ((DbScalar "select count(*) from public.""Item"" where id = '$itemId';") -ne '1') { throw 'Item nao persistiu no banco' }
  if ((DbScalar "select count(*) from public.""AuditEvent"" where ""entityId"" = '$itemId' and action = 'ITEM_CREATED';") -lt 1) { throw 'Sem auditoria ITEM_CREATED' }
  $results.Add((Pass 'POST /items + DB + auditoria'))

  $opGetItems = SpecOp 'get' '/api/v1/items'
  $itemsList = ApiRequest 'GET' '/items' $null
  if ($itemsList.status -ne 200) { throw "GET /items HTTP $($itemsList.status)" }
  ValidateResponse 'GET /items' $opGetItems 200 $itemsList.data
  $results.Add((Pass 'GET /items'))

  $opGetItem1 = SpecOp 'get' '/api/v1/items/{id}'
  $itemById = ApiRequest 'GET' ("/items/$itemId") $null
  if ($itemById.status -ne 200) { throw "GET /items/{id} HTTP $($itemById.status)" }
  ValidateResponse 'GET /items/{id}' $opGetItem1 200 $itemById.data
  $results.Add((Pass 'GET /items/{id}'))

  $opPostClient = SpecOp 'post' '/api/v1/clients'
  $client = ApiRequest 'POST' '/clients' @{ code = "CLI-$stamp"; name = "Cliente $stamp"; authorizedTransportTypeIds = @($ttId) }
  if ($client.status -ne 201) { throw "POST /clients HTTP $($client.status)" }
  ValidateResponse 'POST /clients' $opPostClient 201 $client.data
  $clientId = $client.data.id
  if ((DbScalar "select count(*) from public.""Client"" where id = '$clientId';") -ne '1') { throw 'Client nao persistiu no banco' }
  if ((DbScalar "select count(*) from public.""ClientTransportType"" where ""clientId"" = '$clientId' and ""transportTypeId"" = '$ttId';") -ne '1') { throw 'ClientTransportType nao persistiu no banco' }
  if ((DbScalar "select count(*) from public.""AuditEvent"" where ""entityId"" = '$clientId' and action = 'CLIENT_CREATED';") -lt 1) { throw 'Sem auditoria CLIENT_CREATED' }
  $results.Add((Pass 'POST /clients + DB(relacao) + auditoria'))

  $opGetClients = SpecOp 'get' '/api/v1/clients'
  $clientsList = ApiRequest 'GET' '/clients' $null
  if ($clientsList.status -ne 200) { throw "GET /clients HTTP $($clientsList.status)" }
  ValidateResponse 'GET /clients' $opGetClients 200 $clientsList.data
  $results.Add((Pass 'GET /clients'))

  $opGetClient1 = SpecOp 'get' '/api/v1/clients/{id}'
  $clientById = ApiRequest 'GET' ("/clients/$clientId") $null
  if ($clientById.status -ne 200) { throw "GET /clients/{id} HTTP $($clientById.status)" }
  ValidateResponse 'GET /clients/{id}' $opGetClient1 200 $clientById.data
  $results.Add((Pass 'GET /clients/{id}'))

  $opPatchClient = SpecOp 'patch' '/api/v1/clients/{id}'
  $clientUpd = ApiRequest 'PATCH' ("/clients/$clientId") @{ name = "Cliente $stamp (editado)"; authorizedTransportTypeIds = @($ttId) }
  if ($clientUpd.status -ne 200) { throw "PATCH /clients/{id} HTTP $($clientUpd.status)" }
  ValidateResponse 'PATCH /clients/{id}' $opPatchClient 200 $clientUpd.data
  if ((DbScalar "select name from public.""Client"" where id = '$clientId';") -notlike '*editado*') { throw 'Client nao atualizou no banco' }
  if ((DbScalar "select count(*) from public.""AuditEvent"" where ""entityId"" = '$clientId' and action = 'CLIENT_UPDATED';") -lt 1) { throw 'Sem auditoria CLIENT_UPDATED' }
  $results.Add((Pass 'PATCH /clients/{id} + DB + auditoria'))

  $clientAuth2 = ApiRequest 'PATCH' ("/clients/$clientId") @{ name = "Cliente $stamp (autorizacoes)"; authorizedTransportTypeIds = @($ttId, $tt2Id) }
  if ($clientAuth2.status -ne 200) { throw "PATCH /clients/{id} (autorizacoes) HTTP $($clientAuth2.status)" }
  if ((DbScalar "select count(*) from public.""ClientTransportType"" where ""clientId"" = '$clientId' and ""transportTypeId"" = '$tt2Id';") -ne '1') { throw 'ClientTransportType (tt2) nao persistiu no banco' }
  $results.Add((Pass 'PATCH /clients/{id} (autoriza 2 transportes) + DB'))

  $opPostSO = SpecOp 'post' '/api/v1/sales-orders'
  $so = ApiRequest 'POST' '/sales-orders' @{ clientId = $clientId; transportTypeId = $ttId; items = @(@{ itemId = $itemId; quantity = 2 }) }
  if ($so.status -ne 201) { throw "POST /sales-orders HTTP $($so.status)" }
  ValidateResponse 'POST /sales-orders' $opPostSO 201 $so.data
  $soId = $so.data.id
  if ((DbScalar "select count(*) from public.""SalesOrder"" where id = '$soId';") -ne '1') { throw 'SalesOrder nao persistiu no banco' }
  if ((DbScalar "select count(*) from public.""SalesOrderItem"" where ""salesOrderId"" = '$soId' and ""itemId"" = '$itemId';") -ne '1') { throw 'SalesOrderItem nao persistiu no banco' }
  if ((DbScalar "select count(*) from public.""AuditEvent"" where ""entityId"" = '$soId' and action = 'SALES_ORDER_CREATED';") -lt 1) { throw 'Sem auditoria SALES_ORDER_CREATED' }
  $results.Add((Pass 'POST /sales-orders + DB + auditoria'))

  $opGetSO = SpecOp 'get' '/api/v1/sales-orders'
  $soList = ApiRequest 'GET' '/sales-orders' $null
  if ($soList.status -ne 200) { throw "GET /sales-orders HTTP $($soList.status)" }
  ValidateResponse 'GET /sales-orders' $opGetSO 200 $soList.data
  $results.Add((Pass 'GET /sales-orders'))

  $opGetSO1 = SpecOp 'get' '/api/v1/sales-orders/{id}'
  $soById = ApiRequest 'GET' ("/sales-orders/$soId") $null
  if ($soById.status -ne 200) { throw "GET /sales-orders/{id} HTTP $($soById.status)" }
  ValidateResponse 'GET /sales-orders/{id}' $opGetSO1 200 $soById.data
  $results.Add((Pass 'GET /sales-orders/{id}'))

  $opPatchStatus = SpecOp 'patch' '/api/v1/sales-orders/{id}/status'
  $badStatus = ApiRequest 'PATCH' ("/sales-orders/$soId/status") @{ status = 'AGENDADA' }
  if ($badStatus.status -ne 400) { throw "PATCH status invalido deveria ser 400 e veio $($badStatus.status)" }
  ValidateResponse 'PATCH /sales-orders/{id}/status (400)' $opPatchStatus 400 $badStatus.data
  $results.Add((Pass 'PATCH /sales-orders/{id}/status (invalida -> 400 + erro padrao)'))

  $okStatus = ApiRequest 'PATCH' ("/sales-orders/$soId/status") @{ status = 'PLANEJADA' }
  if ($okStatus.status -ne 200) { throw "PATCH status valido HTTP $($okStatus.status)" }
  ValidateResponse 'PATCH /sales-orders/{id}/status (200)' $opPatchStatus 200 $okStatus.data
  if ((DbScalar "select status from public.""SalesOrder"" where id = '$soId';") -ne 'PLANEJADA') { throw 'Status nao atualizou no banco' }
  $results.Add((Pass 'PATCH /sales-orders/{id}/status (CRIADA->PLANEJADA) + DB'))

  $opPatchSchedule = SpecOp 'patch' '/api/v1/sales-orders/{id}/schedule'
  $okSchedule = ApiRequest 'PATCH' ("/sales-orders/$soId/schedule") @{ deliveryDate = '2026-07-15'; windowStart = '08:00'; windowEnd = '12:00'; confirmed = $true }
  if ($okSchedule.status -ne 200) { throw "PATCH schedule HTTP $($okSchedule.status)" }
  ValidateResponse 'PATCH /sales-orders/{id}/schedule (200)' $opPatchSchedule 200 $okSchedule.data
  if ((DbScalar "select status from public.""SalesOrder"" where id = '$soId';") -ne 'AGENDADA') { throw 'Agendamento nao promoveu status no banco' }
  if ((DbScalar "select count(*) from public.""DeliverySchedule"" where ""salesOrderId"" = '$soId';") -ne '1') { throw 'DeliverySchedule nao persistiu no banco' }
  $results.Add((Pass 'PATCH /sales-orders/{id}/schedule (confirmado) + DB'))

  $opPatchTransport = SpecOp 'patch' '/api/v1/sales-orders/{id}/transport-type'
  $ttNo = ApiRequest 'POST' '/transport-types' @{ name = "TTNO-$stamp"; description = 'Nao autorizado' }
  if ($ttNo.status -ne 201) { throw "POST /transport-types (nao autorizado) HTTP $($ttNo.status)" }
  $badTtChange = ApiRequest 'PATCH' ("/sales-orders/$soId/transport-type") @{ transportTypeId = $ttNo.data.id }
  if ($badTtChange.status -ne 400) { throw "PATCH /sales-orders/{id}/transport-type (nao autorizado) deveria ser 400 e veio $($badTtChange.status)" }
  ValidateResponse 'PATCH /sales-orders/{id}/transport-type (400)' $opPatchTransport 400 $badTtChange.data
  $results.Add((Pass 'PATCH /sales-orders/{id}/transport-type (nao autorizado -> 400 + erro padrao)'))

  $okTtChange = ApiRequest 'PATCH' ("/sales-orders/$soId/transport-type") @{ transportTypeId = $tt2Id }
  if ($okTtChange.status -ne 200) { throw "PATCH /sales-orders/{id}/transport-type (autorizado) HTTP $($okTtChange.status)" }
  ValidateResponse 'PATCH /sales-orders/{id}/transport-type (200)' $opPatchTransport 200 $okTtChange.data
  if ((DbScalar "select ""transportTypeId"" from public.""SalesOrder"" where id = '$soId';") -ne $tt2Id) { throw 'SalesOrder transportTypeId nao atualizou no banco' }
  if ((DbScalar "select count(*) from public.""AuditEvent"" where ""entityId"" = '$soId' and action = 'TRANSPORT_TYPE_UPDATED';") -lt 1) { throw 'Sem auditoria TRANSPORT_TYPE_UPDATED na OV' }
  $results.Add((Pass 'PATCH /sales-orders/{id}/transport-type (autorizado) + DB + auditoria'))

  $opMon = SpecOp 'get' '/api/v1/sales-orders/monitoring'
  $mon = ApiRequest 'GET' '/sales-orders/monitoring?status=AGENDADA' $null
  if ($mon.status -ne 200) { throw "GET /monitoring HTTP $($mon.status)" }
  ValidateResponse 'GET /sales-orders/monitoring' $opMon 200 $mon.data
  $results.Add((Pass 'GET /sales-orders/monitoring'))

  $events = ApiRequest 'GET' '/audit-events' $null
  if ($events.status -ne 200) { throw "GET /audit-events HTTP $($events.status)" }
  $actions = @($events.data | Where-Object { $_.entityId -eq $soId } | Select-Object -ExpandProperty action)
  if (-not ($actions -contains 'SALES_ORDER_CREATED' -and $actions -contains 'STATUS_UPDATED' -and $actions -contains 'SCHEDULE_UPDATED')) {
    throw ('Auditoria da OV incompleta: ' + ($actions -join ','))
  }
  $results.Add((Pass 'GET /audit-events (auditoria minima OV)'))

  $results.Add((Pass 'Suite completa: Swagger + API + DB (principais fluxos)'))
} catch {
  $results.Add((Fail 'Execucao' $_.Exception.Message))
}

"=== RELATORIO ENDPOINTS (Swagger + API + Banco) ===`n" + ($results -join "`n")

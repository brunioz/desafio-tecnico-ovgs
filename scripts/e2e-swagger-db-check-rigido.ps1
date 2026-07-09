$ErrorActionPreference = 'Stop'

function Pass([string]$name) { "PASS - $name" }
function Fail([string]$name, [string]$msg) { "FAIL - $name :: $msg" }

$BaseUrl = 'http://localhost:3000/api/v1'
$SpecUrl = 'http://localhost:3000/api/docs-json'
$Headers = @{ 'x-actor-name' = 'e2e-rigido'; 'Content-Type' = 'application/json' }

$AllowedOrderStatuses = @('CRIADA', 'PLANEJADA', 'AGENDADA', 'EM_TRANSPORTE', 'ENTREGUE')

function IsGuid([string]$value) {
  $tmp = [guid]::Empty
  return [guid]::TryParse($value, [ref]$tmp)
}

function IsIsoDate([string]$value) {
  $tmp = [datetime]::MinValue
  return [datetime]::TryParse($value, [ref]$tmp)
}

function DbScalar([string]$sql) {
  $out = ($sql | docker exec -i ovgs-postgres psql -U ovgs -d ovgs -t -A)
  return ($out -join "`n").Trim()
}

function ApiRequest([string]$method, [string]$path, $bodyObj) {
  $uri = "$BaseUrl$path"
  $body = $null
  if ($null -ne $bodyObj) { $body = $bodyObj | ConvertTo-Json -Depth 15 }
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
    if ($err.ErrorDetails -and $err.ErrorDetails.Message) { $raw = $err.ErrorDetails.Message }
    if (-not $raw) {
      $sr = New-Object IO.StreamReader($ex.Response.GetResponseStream())
      $raw = $sr.ReadToEnd()
    }
    $data = if ($raw) { try { $raw | ConvertFrom-Json } catch { $raw } } else { $null }
    return [PSCustomObject]@{ status = $status; data = $data; raw = $raw }
  }
}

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

function SchemaPairs($schemaProperties) {
  if ($schemaProperties -is [hashtable]) {
    return @($schemaProperties.GetEnumerator() | ForEach-Object { [PSCustomObject]@{ Key = $_.Key; Value = $_.Value } })
  }
  return @($schemaProperties.PSObject.Properties | ForEach-Object { [PSCustomObject]@{ Key = $_.Name; Value = $_.Value } })
}

function ValidateBySchema($value, $schema, [string]$ctx) {
  $schema = ResolveSchema $schema
  if ($null -eq $schema) { return }

  if ($schema.PSObject.Properties.Name -contains 'oneOf') {
    $errors = @()
    foreach ($opt in $schema.oneOf) {
      try {
        ValidateBySchema $value $opt $ctx
        return
      } catch {
        $errors += $_.Exception.Message
      }
    }
    throw "$ctx nao atende nenhum oneOf: $($errors -join ' | ')"
  }

  if ($schema.type -eq 'array') {
    if (-not ($value -is [System.Array])) { throw "$ctx esperado array" }
    if ($schema.minItems -and $value.Count -lt [int]$schema.minItems) { throw "$ctx tamanho minimo $($schema.minItems)" }
    if ($schema.items -and $value.Count -gt 0) { ValidateBySchema $value[0] $schema.items "$ctx[0]" }
    return
  }

  if ($schema.type -eq 'object' -or $schema.properties) {
    if ($null -eq $value) { throw "$ctx esperado objeto" }
    foreach ($r in (@($schema.required) | Where-Object { $_ -and ([string]$_).Trim().Length -gt 0 })) {
      if (-not ($value.PSObject.Properties.Name -contains $r)) { throw "$ctx faltando campo obrigatorio: $r" }
    }
    if ($schema.properties) {
      foreach ($p in (SchemaPairs $schema.properties)) {
        $name = $p.Key
        if ($value.PSObject.Properties.Name -contains $name) {
          $val = $value.$name
          if ($null -ne $val) { ValidateBySchema $val $p.Value "$ctx.$name" }
        }
      }
    }
    return
  }

  if ($schema.enum) {
    if (-not ($schema.enum -contains $value)) { throw "$ctx valor fora do enum: $value" }
  }

  if ($schema.type -eq 'string') {
    if (-not ($value -is [string])) { throw "$ctx esperado string" }
    if ($schema.format -eq 'uuid' -and -not (IsGuid $value)) { throw "$ctx esperado uuid" }
    if ($schema.format -eq 'date-time' -and -not (IsIsoDate $value)) { throw "$ctx esperado date-time" }
    if ($schema.format -eq 'date' -and -not (IsIsoDate $value)) { throw "$ctx esperado date" }
    if ($schema.minLength -and $value.Length -lt [int]$schema.minLength) { throw "$ctx minLength $($schema.minLength)" }
    return
  }

  if ($schema.type -eq 'integer') {
    if (-not ($value -is [int] -or $value -is [long])) { throw "$ctx esperado integer" }
    return
  }

  if ($schema.type -eq 'number') {
    if (-not ($value -is [double] -or $value -is [decimal] -or $value -is [int] -or $value -is [long])) { throw "$ctx esperado number" }
    return
  }

  if ($schema.type -eq 'boolean') {
    if (-not ($value -is [bool])) { throw "$ctx esperado boolean" }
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

function ValidateSwaggerResponse([string]$name, $op, [int]$status, $data) {
  $respDef = $op.responses."$status"
  if (-not $respDef) { throw "$name Swagger sem response $status" }
  $schema = $respDef.content.'application/json'.schema
  if ($schema) { ValidateBySchema $data $schema $name }
}

function AssertErrorFormat([string]$name, $payload) {
  if ($null -eq $payload) { throw "$name erro sem body" }
  foreach ($k in @('statusCode', 'message', 'error', 'timestamp')) {
    if (-not ($payload.PSObject.Properties.Name -contains $k)) { throw "$name erro sem campo $k" }
  }
  if (-not ($payload.statusCode -is [int])) { throw "$name statusCode nao e inteiro" }
  if (-not ($payload.message -is [string])) { throw "$name message nao e string" }
  if (-not ($payload.error -is [string])) { throw "$name error nao e string" }
  if (-not (IsIsoDate $payload.timestamp)) { throw "$name timestamp invalido" }
}

$results = New-Object System.Collections.Generic.List[string]
$stamp = Get-Date -Format 'yyyyMMddHHmmss'
$randomId = '00000000-0000-0000-0000-000000000000'

try {
  $expectedOps = @(
    @{ m = 'get'; p = '/api/v1/clients' }, @{ m = 'post'; p = '/api/v1/clients' }, @{ m = 'get'; p = '/api/v1/clients/{id}' }, @{ m = 'patch'; p = '/api/v1/clients/{id}' },
    @{ m = 'get'; p = '/api/v1/transport-types' }, @{ m = 'post'; p = '/api/v1/transport-types' }, @{ m = 'get'; p = '/api/v1/transport-types/{id}' }, @{ m = 'patch'; p = '/api/v1/transport-types/{id}' },
    @{ m = 'get'; p = '/api/v1/items' }, @{ m = 'post'; p = '/api/v1/items' }, @{ m = 'get'; p = '/api/v1/items/{id}' },
    @{ m = 'get'; p = '/api/v1/sales-orders' }, @{ m = 'post'; p = '/api/v1/sales-orders' }, @{ m = 'get'; p = '/api/v1/sales-orders/{id}' },
    @{ m = 'patch'; p = '/api/v1/sales-orders/{id}/status' }, @{ m = 'patch'; p = '/api/v1/sales-orders/{id}/schedule' }, @{ m = 'patch'; p = '/api/v1/sales-orders/{id}/transport-type' },
    @{ m = 'get'; p = '/api/v1/sales-orders/monitoring' },
    @{ m = 'get'; p = '/api/v1/audit-events' }
  )
  foreach ($d in $expectedOps) { [void](SpecOp $d.m $d.p) }
  $results.Add((Pass 'Swagger: endpoints encontrados com summary'))

  $opPostTT = SpecOp 'post' '/api/v1/transport-types'
  $badTt = ApiRequest 'POST' '/transport-types' @{ }
  if ($badTt.status -ne 400) { throw "POST /transport-types invalido deveria ser 400 e veio $($badTt.status)" }
  ValidateSwaggerResponse 'POST /transport-types (400)' $opPostTT 400 $badTt.data
  AssertErrorFormat 'POST /transport-types (400)' $badTt.data
  $results.Add((Pass 'POST /transport-types invalido -> 400 + swagger + formato erro'))

  $tt = ApiRequest 'POST' '/transport-types' @{ name = "TT-$stamp"; description = 'Teste rigido' }
  if ($tt.status -ne 201) { throw "POST /transport-types HTTP $($tt.status)" }
  ValidateSwaggerResponse 'POST /transport-types (201)' $opPostTT 201 $tt.data
  if (-not (IsGuid $tt.data.id)) { throw 'TransportType.id nao e UUID' }
  $ttId = $tt.data.id
  if ((DbScalar "select count(*) from public.""TransportType"" where id = '$ttId';") -ne '1') { throw 'TransportType nao persistiu no banco' }
  if ((DbScalar "select count(*) from public.""AuditEvent"" where ""entityId"" = '$ttId' and action = 'TRANSPORT_TYPE_CREATED' and ""actorName"" = 'e2e-rigido';") -lt 1) { throw 'Sem auditoria TRANSPORT_TYPE_CREATED' }
  $results.Add((Pass 'TransportTypes: POST + DB + auditoria + tipos'))

  $dupTt = ApiRequest 'POST' '/transport-types' @{ name = "TT-$stamp"; description = 'Duplicado' }
  if ($dupTt.status -ne 409) { throw "POST /transport-types duplicado deveria ser 409 e veio $($dupTt.status)" }
  ValidateSwaggerResponse 'POST /transport-types (409)' $opPostTT 409 $dupTt.data
  AssertErrorFormat 'POST /transport-types (409)' $dupTt.data
  if ((DbScalar "select count(*) from public.""TransportType"" where ""name"" = 'TT-$stamp';") -ne '1') { throw 'TransportType duplicado deveria manter 1 registro no banco' }
  $results.Add((Pass 'TransportTypes: POST duplicado -> 409 + swagger + formato erro + DB'))

  $opPatchTT = SpecOp 'patch' '/api/v1/transport-types/{id}'
  $nfPatchTT = ApiRequest 'PATCH' ("/transport-types/$randomId") @{ description = 'Inexistente' }
  if ($nfPatchTT.status -ne 404) { throw "PATCH /transport-types/{id} inexistente deveria ser 404 e veio $($nfPatchTT.status)" }
  ValidateSwaggerResponse 'PATCH /transport-types/{id} (404)' $opPatchTT 404 $nfPatchTT.data
  AssertErrorFormat 'PATCH /transport-types/{id} (404)' $nfPatchTT.data
  $results.Add((Pass 'TransportTypes: PATCH {id} inexistente -> 404 + swagger + formato erro'))

  $patchedTT = ApiRequest 'PATCH' ("/transport-types/$ttId") @{ description = 'Teste rigido (editado)' }
  if ($patchedTT.status -ne 200) { throw "PATCH /transport-types/{id} HTTP $($patchedTT.status)" }
  ValidateSwaggerResponse 'PATCH /transport-types/{id} (200)' $opPatchTT 200 $patchedTT.data
  if ((DbScalar "select description from public.""TransportType"" where id = '$ttId';") -notlike '*editado*') { throw 'TransportType nao atualizou no banco' }
  if ((DbScalar "select count(*) from public.""AuditEvent"" where ""entityId"" = '$ttId' and action = 'TRANSPORT_TYPE_UPDATED' and ""actorName"" = 'e2e-rigido';") -lt 1) { throw 'Sem auditoria TRANSPORT_TYPE_UPDATED' }
  $results.Add((Pass 'TransportTypes: PATCH + DB + auditoria'))

  $tt3 = ApiRequest 'POST' '/transport-types' @{ name = "TT3-$stamp"; description = 'Para conflito update' }
  if ($tt3.status -ne 201) { throw "POST /transport-types (tt3) HTTP $($tt3.status)" }
  $tt3Id = $tt3.data.id
  $dupTtUpdate = ApiRequest 'PATCH' ("/transport-types/$tt3Id") @{ name = "TT-$stamp" }
  if ($dupTtUpdate.status -ne 409) { throw "PATCH /transport-types/{id} duplicando name deveria ser 409 e veio $($dupTtUpdate.status)" }
  ValidateSwaggerResponse 'PATCH /transport-types/{id} (409)' $opPatchTT 409 $dupTtUpdate.data
  AssertErrorFormat 'PATCH /transport-types/{id} (409)' $dupTtUpdate.data
  if ((DbScalar "select ""name"" from public.""TransportType"" where id = '$tt3Id';") -ne "TT3-$stamp") { throw 'TransportType deveria manter name original apos conflito' }
  $results.Add((Pass 'TransportTypes: PATCH duplicado -> 409 + swagger + formato erro + DB'))

  $opPostItem = SpecOp 'post' '/api/v1/items'
  $badItem = ApiRequest 'POST' '/items' @{ }
  if ($badItem.status -ne 400) { throw "POST /items invalido deveria ser 400 e veio $($badItem.status)" }
  ValidateSwaggerResponse 'POST /items (400)' $opPostItem 400 $badItem.data
  AssertErrorFormat 'POST /items (400)' $badItem.data
  $results.Add((Pass 'POST /items invalido -> 400 + swagger + formato erro'))

  $item = ApiRequest 'POST' '/items' @{ sku = "SKU-$stamp"; name = "Item $stamp"; description = 'Teste rigido' }
  if ($item.status -ne 201) { throw "POST /items HTTP $($item.status)" }
  ValidateSwaggerResponse 'POST /items (201)' $opPostItem 201 $item.data
  if (-not (IsGuid $item.data.id)) { throw 'Item.id nao e UUID' }
  $itemId = $item.data.id
  if ((DbScalar "select count(*) from public.""Item"" where id = '$itemId';") -ne '1') { throw 'Item nao persistiu no banco' }
  if ((DbScalar "select count(*) from public.""AuditEvent"" where ""entityId"" = '$itemId' and action = 'ITEM_CREATED' and ""actorName"" = 'e2e-rigido';") -lt 1) { throw 'Sem auditoria ITEM_CREATED' }
  $results.Add((Pass 'Items: POST + DB + auditoria + tipos'))

  $dupItem = ApiRequest 'POST' '/items' @{ sku = "SKU-$stamp"; name = "Item duplicado $stamp"; description = 'Duplicado' }
  if ($dupItem.status -ne 409) { throw "POST /items duplicado deveria ser 409 e veio $($dupItem.status)" }
  ValidateSwaggerResponse 'POST /items (409)' $opPostItem 409 $dupItem.data
  AssertErrorFormat 'POST /items (409)' $dupItem.data
  if ((DbScalar "select count(*) from public.""Item"" where ""sku"" = 'SKU-$stamp';") -ne '1') { throw 'Item duplicado deveria manter 1 registro no banco' }
  $results.Add((Pass 'Items: POST duplicado -> 409 + swagger + formato erro + DB'))

  $opPostClient = SpecOp 'post' '/api/v1/clients'

  $concCode = "CLI-CONC-$stamp"
  $concUri = "$BaseUrl/clients"
  $concBody1 = @{ code = $concCode; name = "Cliente Conc 1 $stamp"; authorizedTransportTypeIds = @($ttId) } | ConvertTo-Json -Depth 15
  $concBody2 = @{ code = $concCode; name = "Cliente Conc 2 $stamp"; authorizedTransportTypeIds = @($ttId) } | ConvertTo-Json -Depth 15
  $j1 = Start-Job -ScriptBlock {
    param($uri, $headers, $body)
    try {
      $resp = Invoke-WebRequest -UseBasicParsing -Method 'POST' -Uri $uri -Headers $headers -Body $body
      $raw = $resp.Content
      $data = if ($raw) { try { $raw | ConvertFrom-Json } catch { $raw } } else { $null }
      return [PSCustomObject]@{ status = [int]$resp.StatusCode; data = $data; raw = $raw }
    } catch {
      $err = $_
      $ex = $err.Exception
      if (-not $ex.Response) { throw }
      $status = [int]$ex.Response.StatusCode.value__
      $raw = $null
      if ($err.ErrorDetails -and $err.ErrorDetails.Message) { $raw = $err.ErrorDetails.Message }
      if (-not $raw) {
        $sr = New-Object IO.StreamReader($ex.Response.GetResponseStream())
        $raw = $sr.ReadToEnd()
      }
      $data = if ($raw) { try { $raw | ConvertFrom-Json } catch { $raw } } else { $null }
      return [PSCustomObject]@{ status = $status; data = $data; raw = $raw }
    }
  } -ArgumentList $concUri, $Headers, $concBody1
  $j2 = Start-Job -ScriptBlock {
    param($uri, $headers, $body)
    try {
      $resp = Invoke-WebRequest -UseBasicParsing -Method 'POST' -Uri $uri -Headers $headers -Body $body
      $raw = $resp.Content
      $data = if ($raw) { try { $raw | ConvertFrom-Json } catch { $raw } } else { $null }
      return [PSCustomObject]@{ status = [int]$resp.StatusCode; data = $data; raw = $raw }
    } catch {
      $err = $_
      $ex = $err.Exception
      if (-not $ex.Response) { throw }
      $status = [int]$ex.Response.StatusCode.value__
      $raw = $null
      if ($err.ErrorDetails -and $err.ErrorDetails.Message) { $raw = $err.ErrorDetails.Message }
      if (-not $raw) {
        $sr = New-Object IO.StreamReader($ex.Response.GetResponseStream())
        $raw = $sr.ReadToEnd()
      }
      $data = if ($raw) { try { $raw | ConvertFrom-Json } catch { $raw } } else { $null }
      return [PSCustomObject]@{ status = $status; data = $data; raw = $raw }
    }
  } -ArgumentList $concUri, $Headers, $concBody2

  Wait-Job -Job @($j1, $j2) | Out-Null
  $rConc1 = Receive-Job $j1
  $rConc2 = Receive-Job $j2
  Remove-Job -Job @($j1, $j2)

  $concStatuses = @($rConc1.status, $rConc2.status) | Sort-Object
  if (($concStatuses -join ',') -ne '201,409') { throw "Concorrencia /clients esperado 201 e 409, veio: $($rConc1.status) e $($rConc2.status)" }

  $rConc201 = if ($rConc1.status -eq 201) { $rConc1 } else { $rConc2 }
  $rConc409 = if ($rConc1.status -eq 409) { $rConc1 } else { $rConc2 }

  ValidateSwaggerResponse 'POST /clients (409 conc)' $opPostClient 409 $rConc409.data
  AssertErrorFormat 'POST /clients (409 conc)' $rConc409.data
  if (-not (IsGuid $rConc201.data.id)) { throw 'Concorrencia /clients: id retornado no 201 nao e UUID' }
  $opGetClientConc = SpecOp 'get' '/api/v1/clients/{id}'
  $clientConc = ApiRequest 'GET' ("/clients/$($rConc201.data.id)") $null
  if ($clientConc.status -ne 200) { throw "Concorrencia /clients: GET /clients/{id} HTTP $($clientConc.status)" }
  ValidateSwaggerResponse 'GET /clients/{id} (200 conc)' $opGetClientConc 200 $clientConc.data
  if ((DbScalar "select count(*) from public.""Client"" where ""code"" = '$concCode';") -ne '1') { throw 'Concorrencia /clients deveria manter 1 registro no banco' }
  if ((DbScalar "select count(*) from public.""AuditEvent"" where ""entityId"" = '$($rConc201.data.id)' and action = 'CLIENT_CREATED' and ""actorName"" = 'e2e-rigido';") -lt 1) { throw 'Concorrencia /clients sem auditoria CLIENT_CREATED' }
  $results.Add((Pass 'Clients: concorrencia (2 POST iguais) -> 201 + 409 + swagger + DB + auditoria'))

  $badClient = ApiRequest 'POST' '/clients' @{ }
  if ($badClient.status -ne 400) { throw "POST /clients invalido deveria ser 400 e veio $($badClient.status)" }
  ValidateSwaggerResponse 'POST /clients (400)' $opPostClient 400 $badClient.data
  AssertErrorFormat 'POST /clients (400)' $badClient.data
  $results.Add((Pass 'POST /clients invalido -> 400 + swagger + formato erro'))

  $client = ApiRequest 'POST' '/clients' @{ code = "CLI-$stamp"; name = "Cliente $stamp"; authorizedTransportTypeIds = @($ttId) }
  if ($client.status -ne 201) { throw "POST /clients HTTP $($client.status)" }
  ValidateSwaggerResponse 'POST /clients (201)' $opPostClient 201 $client.data
  if (-not (IsGuid $client.data.id)) { throw 'Client.id nao e UUID' }
  $clientId = $client.data.id
  if ((DbScalar "select count(*) from public.""Client"" where id = '$clientId';") -ne '1') { throw 'Client nao persistiu no banco' }
  if ((DbScalar "select count(*) from public.""ClientTransportType"" where ""clientId"" = '$clientId' and ""transportTypeId"" = '$ttId';") -ne '1') { throw 'ClientTransportType nao persistiu no banco' }
  if ((DbScalar "select count(*) from public.""AuditEvent"" where ""entityId"" = '$clientId' and action = 'CLIENT_CREATED' and ""actorName"" = 'e2e-rigido';") -lt 1) { throw 'Sem auditoria CLIENT_CREATED' }
  $results.Add((Pass 'Clients: POST + DB(relacao) + auditoria + tipos'))

  $dupClient = ApiRequest 'POST' '/clients' @{ code = "CLI-$stamp"; name = "Cliente duplicado $stamp"; authorizedTransportTypeIds = @($ttId) }
  if ($dupClient.status -ne 409) { throw "POST /clients duplicado deveria ser 409 e veio $($dupClient.status)" }
  ValidateSwaggerResponse 'POST /clients (409)' $opPostClient 409 $dupClient.data
  AssertErrorFormat 'POST /clients (409)' $dupClient.data
  if ((DbScalar "select count(*) from public.""Client"" where ""code"" = 'CLI-$stamp';") -ne '1') { throw 'Client duplicado deveria manter 1 registro no banco' }
  $results.Add((Pass 'Clients: POST duplicado -> 409 + swagger + formato erro + DB'))

  $client2 = ApiRequest 'POST' '/clients' @{ code = "CLI2-$stamp"; name = "Cliente 2 $stamp"; authorizedTransportTypeIds = @($ttId) }
  if ($client2.status -ne 201) { throw "POST /clients (cliente2) HTTP $($client2.status)" }
  $client2Id = $client2.data.id
  if ((DbScalar "select count(*) from public.""Client"" where id = '$client2Id';") -ne '1') { throw 'Client 2 nao persistiu no banco' }
  $opGetClient1 = SpecOp 'get' '/api/v1/clients/{id}'
  $nfClient = ApiRequest 'GET' ("/clients/$randomId") $null
  if ($nfClient.status -ne 404) { throw "GET /clients/{id} inexistente deveria ser 404 e veio $($nfClient.status)" }
  ValidateSwaggerResponse 'GET /clients/{id} (404)' $opGetClient1 404 $nfClient.data
  AssertErrorFormat 'GET /clients/{id} (404)' $nfClient.data
  $results.Add((Pass 'GET /clients/{id} inexistente -> 404 + swagger + formato erro'))

  $opPatchClient = SpecOp 'patch' '/api/v1/clients/{id}'
  $clientUpd = ApiRequest 'PATCH' ("/clients/$clientId") @{ name = "Cliente $stamp (editado)"; authorizedTransportTypeIds = @($ttId) }
  $nfPatchClient = ApiRequest 'PATCH' ("/clients/$randomId") @{ name = "Cliente inexistente $stamp" }
  if ($nfPatchClient.status -ne 404) { throw "PATCH /clients/{id} inexistente deveria ser 404 e veio $($nfPatchClient.status)" }
  ValidateSwaggerResponse 'PATCH /clients/{id} (404)' $opPatchClient 404 $nfPatchClient.data
  AssertErrorFormat 'PATCH /clients/{id} (404)' $nfPatchClient.data
  $results.Add((Pass 'Clients: PATCH {id} inexistente -> 404 + swagger + formato erro'))

  if ($clientUpd.status -ne 200) { throw "PATCH /clients/{id} HTTP $($clientUpd.status)" }
  ValidateSwaggerResponse 'PATCH /clients/{id} (200)' $opPatchClient 200 $clientUpd.data
  if ((DbScalar "select name from public.""Client"" where id = '$clientId';") -notlike '*editado*') { throw 'Client nao atualizou no banco' }
  if ((DbScalar "select count(*) from public.""AuditEvent"" where ""entityId"" = '$clientId' and action = 'CLIENT_UPDATED' and ""actorName"" = 'e2e-rigido';") -lt 1) { throw 'Sem auditoria CLIENT_UPDATED' }
  $results.Add((Pass 'Clients: PATCH + DB + auditoria'))

  $opPostSO = SpecOp 'post' '/api/v1/sales-orders'
  $dupClientUpdate = ApiRequest 'PATCH' ("/clients/$client2Id") @{ code = "CLI-$stamp" }
  if ($dupClientUpdate.status -ne 409) { throw "PATCH /clients/{id} duplicando code deveria ser 409 e veio $($dupClientUpdate.status)" }
  ValidateSwaggerResponse 'PATCH /clients/{id} (409)' $opPatchClient 409 $dupClientUpdate.data
  AssertErrorFormat 'PATCH /clients/{id} (409)' $dupClientUpdate.data
  if ((DbScalar "select ""code"" from public.""Client"" where id = '$client2Id';") -ne "CLI2-$stamp") { throw 'Client deveria manter code original apos conflito' }
  $results.Add((Pass 'Clients: PATCH duplicado -> 409 + swagger + formato erro + DB'))

  $badSo = ApiRequest 'POST' '/sales-orders' @{ }
  if ($badSo.status -ne 400) { throw "POST /sales-orders invalido deveria ser 400 e veio $($badSo.status)" }
  ValidateSwaggerResponse 'POST /sales-orders (400)' $opPostSO 400 $badSo.data
  AssertErrorFormat 'POST /sales-orders (400)' $badSo.data
  AssertErrorFormat 'POST /sales-orders (400)' $badSo.data
  $results.Add((Pass 'POST /sales-orders invalido -> 400 + swagger + formato erro'))

  $so = ApiRequest 'POST' '/sales-orders' @{ clientId = $clientId; transportTypeId = $ttId; items = @(@{ itemId = $itemId; quantity = 2 }) }
  if ($so.status -ne 201) { throw "POST /sales-orders HTTP $($so.status)" }
  ValidateSwaggerResponse 'POST /sales-orders (201)' $opPostSO 201 $so.data
  if (-not (IsGuid $so.data.id)) { throw 'SalesOrder.id nao e UUID' }
  if (-not ($AllowedOrderStatuses -contains $so.data.status)) { throw "SalesOrder.status inesperado: $($so.data.status)" }
  $soId = $so.data.id
  if ((DbScalar "select count(*) from public.""SalesOrder"" where id = '$soId';") -ne '1') { throw 'SalesOrder nao persistiu no banco' }
  if ((DbScalar "select count(*) from public.""SalesOrderItem"" where ""salesOrderId"" = '$soId' and ""itemId"" = '$itemId';") -ne '1') { throw 'SalesOrderItem nao persistiu no banco' }
  if ((DbScalar "select count(*) from public.""AuditEvent"" where ""entityId"" = '$soId' and action = 'SALES_ORDER_CREATED' and ""actorName"" = 'e2e-rigido';") -lt 1) { throw 'Sem auditoria SALES_ORDER_CREATED' }
  $results.Add((Pass 'SalesOrders: POST + DB + auditoria + tipos'))

  $opGetSO1 = SpecOp 'get' '/api/v1/sales-orders/{id}'
  $nfSo = ApiRequest 'GET' ("/sales-orders/$randomId") $null
  if ($nfSo.status -ne 404) { throw "GET /sales-orders/{id} inexistente deveria ser 404 e veio $($nfSo.status)" }
  ValidateSwaggerResponse 'GET /sales-orders/{id} (404)' $opGetSO1 404 $nfSo.data
  AssertErrorFormat 'GET /sales-orders/{id} (404)' $nfSo.data
  $results.Add((Pass 'GET /sales-orders/{id} inexistente -> 404 + swagger + formato erro'))

  $soById = ApiRequest 'GET' ("/sales-orders/$soId") $null
  if ($soById.status -ne 200) { throw "GET /sales-orders/{id} HTTP $($soById.status)" }
  ValidateSwaggerResponse 'GET /sales-orders/{id} (200)' $opGetSO1 200 $soById.data
  $results.Add((Pass 'SalesOrders: GET {id} + swagger'))

  $opPatchStatus = SpecOp 'patch' '/api/v1/sales-orders/{id}/status'
  $nfStatus = ApiRequest 'PATCH' ("/sales-orders/$randomId/status") @{ status = 'PLANEJADA' }
  if ($nfStatus.status -ne 404) { throw "PATCH /sales-orders/{id}/status inexistente deveria ser 404 e veio $($nfStatus.status)" }
  ValidateSwaggerResponse 'PATCH /sales-orders/{id}/status (404)' $opPatchStatus 404 $nfStatus.data
  AssertErrorFormat 'PATCH /sales-orders/{id}/status (404)' $nfStatus.data
  $results.Add((Pass 'SalesOrders: PATCH status {id} inexistente -> 404 + swagger + formato erro'))

  $badStatus = ApiRequest 'PATCH' ("/sales-orders/$soId/status") @{ status = 'AGENDADA' }
  if ($badStatus.status -ne 400) { throw "PATCH status invalido deveria ser 400 e veio $($badStatus.status)" }
  ValidateSwaggerResponse 'PATCH /sales-orders/{id}/status (400)' $opPatchStatus 400 $badStatus.data
  AssertErrorFormat 'PATCH /sales-orders/{id}/status (400)' $badStatus.data
  $results.Add((Pass 'SalesOrders: PATCH status invalido -> 400 + swagger + formato erro'))

  $okStatus = ApiRequest 'PATCH' ("/sales-orders/$soId/status") @{ status = 'PLANEJADA' }
  if ($okStatus.status -ne 200) { throw "PATCH status valido HTTP $($okStatus.status)" }
  ValidateSwaggerResponse 'PATCH /sales-orders/{id}/status (200)' $opPatchStatus 200 $okStatus.data
  if ((DbScalar "select status from public.""SalesOrder"" where id = '$soId';") -ne 'PLANEJADA') { throw 'Status nao atualizou no banco' }
  if ((DbScalar "select count(*) from public.""AuditEvent"" where ""entityId"" = '$soId' and action = 'STATUS_UPDATED' and ""actorName"" = 'e2e-rigido';") -lt 1) { throw 'Sem auditoria STATUS_UPDATED' }
  $results.Add((Pass 'SalesOrders: PATCH status valido + DB + auditoria'))

  $opPatchSchedule = SpecOp 'patch' '/api/v1/sales-orders/{id}/schedule'
  $nfSchedule = ApiRequest 'PATCH' ("/sales-orders/$randomId/schedule") @{ deliveryDate = '2026-07-15'; windowStart = '08:00'; windowEnd = '12:00'; confirmed = $true }
  if ($nfSchedule.status -ne 404) { throw "PATCH /sales-orders/{id}/schedule inexistente deveria ser 404 e veio $($nfSchedule.status)" }
  ValidateSwaggerResponse 'PATCH /sales-orders/{id}/schedule (404)' $opPatchSchedule 404 $nfSchedule.data
  AssertErrorFormat 'PATCH /sales-orders/{id}/schedule (404)' $nfSchedule.data
  $results.Add((Pass 'SalesOrders: PATCH schedule {id} inexistente -> 404 + swagger + formato erro'))

  $badSchedule = ApiRequest 'PATCH' ("/sales-orders/$soId/schedule") @{ deliveryDate = '2026-07-15' }
  if ($badSchedule.status -ne 400) { throw "PATCH schedule invalido deveria ser 400 e veio $($badSchedule.status)" }
  ValidateSwaggerResponse 'PATCH /sales-orders/{id}/schedule (400)' $opPatchSchedule 400 $badSchedule.data
  AssertErrorFormat 'PATCH /sales-orders/{id}/schedule (400)' $badSchedule.data
  $results.Add((Pass 'SalesOrders: PATCH schedule invalido -> 400 + swagger + formato erro'))

  $okSchedule = ApiRequest 'PATCH' ("/sales-orders/$soId/schedule") @{ deliveryDate = '2026-07-15'; windowStart = '08:00'; windowEnd = '12:00'; confirmed = $true }
  if ($okSchedule.status -ne 200) { throw "PATCH schedule HTTP $($okSchedule.status)" }
  ValidateSwaggerResponse 'PATCH /sales-orders/{id}/schedule (200)' $opPatchSchedule 200 $okSchedule.data
  if ((DbScalar "select status from public.""SalesOrder"" where id = '$soId';") -ne 'AGENDADA') { throw 'Schedule nao promoveu status no banco' }
  if ((DbScalar "select count(*) from public.""DeliverySchedule"" where ""salesOrderId"" = '$soId';") -ne '1') { throw 'DeliverySchedule nao persistiu no banco' }
  if ((DbScalar "select count(*) from public.""AuditEvent"" where ""entityId"" = '$soId' and action = 'SCHEDULE_UPDATED' and ""actorName"" = 'e2e-rigido';") -lt 1) { throw 'Sem auditoria SCHEDULE_UPDATED' }
  $results.Add((Pass 'SalesOrders: PATCH schedule confirmado + DB + auditoria'))

  $opPatchTransport = SpecOp 'patch' '/api/v1/sales-orders/{id}/transport-type'
  $nfTransport = ApiRequest 'PATCH' ("/sales-orders/$randomId/transport-type") @{ transportTypeId = $ttId }
  if ($nfTransport.status -ne 404) { throw "PATCH /sales-orders/{id}/transport-type inexistente deveria ser 404 e veio $($nfTransport.status)" }
  ValidateSwaggerResponse 'PATCH /sales-orders/{id}/transport-type (404)' $opPatchTransport 404 $nfTransport.data
  AssertErrorFormat 'PATCH /sales-orders/{id}/transport-type (404)' $nfTransport.data
  $results.Add((Pass 'SalesOrders: PATCH transport-type {id} inexistente -> 404 + swagger + formato erro'))

  $ttNo = ApiRequest 'POST' '/transport-types' @{ name = "TTNO-$stamp"; description = 'Nao autorizado' }
  if ($ttNo.status -ne 201) { throw "POST /transport-types (nao autorizado) HTTP $($ttNo.status)" }
  $badTtChange = ApiRequest 'PATCH' ("/sales-orders/$soId/transport-type") @{ transportTypeId = $ttNo.data.id }
  if ($badTtChange.status -ne 400) { throw "PATCH transport-type nao autorizado deveria ser 400 e veio $($badTtChange.status)" }
  ValidateSwaggerResponse 'PATCH /sales-orders/{id}/transport-type (400)' $opPatchTransport 400 $badTtChange.data
  AssertErrorFormat 'PATCH /sales-orders/{id}/transport-type (400)' $badTtChange.data
  $results.Add((Pass 'SalesOrders: PATCH transport-type nao autorizado -> 400 + swagger + formato erro'))

  $tt2 = ApiRequest 'POST' '/transport-types' @{ name = "TT2-$stamp"; description = 'Autorizavel' }
  if ($tt2.status -ne 201) { throw "POST /transport-types (2) HTTP $($tt2.status)" }
  $tt2Id = $tt2.data.id
  $clientAuth2 = ApiRequest 'PATCH' ("/clients/$clientId") @{ name = "Cliente $stamp (autoriza 2)"; authorizedTransportTypeIds = @($ttId, $tt2Id) }
  if ($clientAuth2.status -ne 200) { throw "PATCH /clients/{id} (autoriza 2) HTTP $($clientAuth2.status)" }
  if ((DbScalar "select count(*) from public.""ClientTransportType"" where ""clientId"" = '$clientId' and ""transportTypeId"" = '$tt2Id';") -ne '1') { throw 'Autorizacao do TT2 nao persistiu no banco' }

  $okTtChange = ApiRequest 'PATCH' ("/sales-orders/$soId/transport-type") @{ transportTypeId = $tt2Id }
  if ($okTtChange.status -ne 200) { throw "PATCH transport-type autorizado HTTP $($okTtChange.status)" }
  ValidateSwaggerResponse 'PATCH /sales-orders/{id}/transport-type (200)' $opPatchTransport 200 $okTtChange.data
  if ((DbScalar "select ""transportTypeId"" from public.""SalesOrder"" where id = '$soId';") -ne $tt2Id) { throw 'SalesOrder.transportTypeId nao atualizou no banco' }
  if ((DbScalar "select count(*) from public.""AuditEvent"" where ""entityId"" = '$soId' and action = 'TRANSPORT_TYPE_UPDATED' and ""actorName"" = 'e2e-rigido';") -lt 1) { throw 'Sem auditoria TRANSPORT_TYPE_UPDATED na OV' }
  $results.Add((Pass 'SalesOrders: PATCH transport-type autorizado + DB + auditoria'))

  $opMon = SpecOp 'get' '/api/v1/sales-orders/monitoring'
  $mon = ApiRequest 'GET' '/sales-orders/monitoring?status=AGENDADA' $null
  if ($mon.status -ne 200) { throw "GET /monitoring HTTP $($mon.status)" }
  ValidateSwaggerResponse 'GET /sales-orders/monitoring (200)' $opMon 200 $mon.data
  $results.Add((Pass 'SalesOrders: monitoring + swagger'))

  $opAudit = SpecOp 'get' '/api/v1/audit-events'
  $events = ApiRequest 'GET' '/audit-events' $null
  if ($events.status -ne 200) { throw "GET /audit-events HTTP $($events.status)" }
  ValidateSwaggerResponse 'GET /audit-events (200)' $opAudit 200 $events.data
  $ovActions = @($events.data | Where-Object { $_.entityId -eq $soId } | Select-Object -ExpandProperty action)
  foreach ($action in @('SALES_ORDER_CREATED', 'STATUS_UPDATED', 'SCHEDULE_UPDATED', 'TRANSPORT_TYPE_UPDATED')) {
    if (-not ($ovActions -contains $action)) { throw "Auditoria OV sem acao: $action" }
  }
  $results.Add((Pass 'Auditoria: acoes minimas OV + swagger'))

  $results.Add((Pass 'Suite rigida completa: Swagger + API + Banco + erros/404/contratos'))
} catch {
  $results.Add((Fail 'Execucao' $_.Exception.Message))
}

"=== RELATORIO ENDPOINTS RIGIDO (Swagger + API + Banco) ===`n" + ($results -join "`n")

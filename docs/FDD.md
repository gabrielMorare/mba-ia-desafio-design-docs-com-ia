### FDD: Sistema de Webhooks de Notificação de Pedidos

- **Versão:** 1.0
- **Data:** 2026-12-09 (data da redação; a reunião de origem foi numa quinta-feira sem data de calendário na transcrição, e prazos como "fim de novembro" são os citados nela)
- **Responsável:** gabrielMorare

Este documento descreve como implementar a feature no código existente. A narrativa de negócio fica no PRD, a visão de arquitetura no [RFC](RFC.md) e cada decisão pontual nos [ADRs](adrs/README.md). Tudo que a reunião não fixou aparece marcado como `Proposta (derivada de ...)` ou `Hipótese:`, com a questão em aberto do RFC que ela concretiza.

### 1. Contexto e motivação técnica

O sistema de pedidos não tem fila, mensageria nem mecanismo de eventos: a mudança de status é uma transação do Prisma em `changeStatus`, que valida a transição, ajusta o estoque, atualiza o pedido e grava o histórico ([09:04] Bruno). Três clientes B2B precisam ser notificados em menos de 10 segundos quando o status muda ([09:02] Marcos). A chamada HTTP não pode ocorrer dentro dessa transação, porque um cliente lento travaria a mudança de status de outros pedidos e um cliente fora do ar não justifica rollback ([09:04] Bruno).

A solução técnica é o padrão outbox no MySQL existente: o evento é gravado na mesma transação da mudança de status e um worker em processo separado lê a tabela e entrega por HTTPS ([09:06] Diego; [09:11] Diego). As decisões estão nos ADRs 001 a 007; este FDD detalha fluxos, tabelas, contratos, erros e pontos de integração, e concretiza os pontos que a reunião deixou abertos (RFC-OQ-02 a RFC-OQ-05).

### 2. Objetivos técnicos

- **Atomicidade:** nunca existe mudança de status sem evento na outbox nem evento sem mudança de status; a falha da inserção do evento desfaz a transação inteira ([09:40] Bruno; [09:41] Diego).
- **Latência:** o pior caso de espera até o worker ler o evento é de 2 segundos (polling), dentro da meta de menos de 10 segundos até o cliente ([09:10] Larissa; [09:02] Marcos).
- **Isolamento:** reiniciar ou derrubar a API não interrompe o envio, e um cliente lento não atrasa a API; o timeout de cada chamada é de 10 segundos ([09:11] Diego; [09:42] Diego).
- **Entrega:** at-least-once, com `X-Event-Id` único por evento para deduplicação no cliente ([09:24] Diego; [09:25] Diego).
- **Retry limitado:** 1 envio inicial e 5 retentativas nos intervalos de 1m/5m/30m/2h/12h; esgotadas, o evento vai para a dead letter ([09:17] Diego; [09:18] Diego).
- **Autenticidade:** todo envio assinado com HMAC-SHA256, com secret por endpoint e rotação com período de convivência de 24 h ([09:22] Sofia).
- **Tamanho:** payload de no máximo 64 KB; acima disso o evento não é enviado ([09:24] Larissa).
- **Reuso:** nenhuma dependência nova de infraestrutura; AppError, Pino, middleware de erro, `requireRole`, schemas Zod e UUIDs do projeto ([09:30] Larissa; [09:51] Larissa).

### 3. Escopo e exclusões

**Incluído**

- Cadastro, edição, remoção e listagem de webhooks por cliente, com lista de status assinados ([09:31] Marcos; [09:33] Bruno).
- Gravação do evento na outbox dentro do `changeStatus`, com filtro por status na inserção ([09:34] Bruno).
- Worker separado com polling, assinatura, timeout, retry com backoff e dead letter ([09:09] Diego; [09:18] Diego).
- Histórico de entregas por webhook ([09:34] Marcos).
- Replay manual da dead letter, restrito ao papel ADMIN e com log de auditoria ([09:36] Sofia; [09:36] Larissa).
- Rotação de secret com período de convivência de 24 h ([09:21] Sofia).

**Excluído**

- Os itens fora de escopo estão em `docs/PRD.md` (PRD-OOS-01 a PRD-OOS-08); os três principais são o aviso por e-mail, o dashboard visual e o rate limiting de envio (PRD-OOS-01 a PRD-OOS-03).
- Evento de criação de pedido: a reunião só tratou a mudança de status; o `create` de `src/modules/orders/order.service.ts` não publica evento.

### 4. Fluxos detalhados e diagramas

#### FDD-FLX-01 Publicação do evento na outbox dentro da transação

Fonte: [09:06] Diego; [09:40] Bruno; [09:41] Bruno; [09:41] Diego; [09:52] Larissa

O `changeStatus` de `src/modules/orders/order.service.ts` continua validando a transição e atualizando estoque, pedido e histórico. Logo depois de gravar o histórico, e ainda dentro do mesmo `prisma.$transaction`, chama `publishWebhookEvent(tx, order, fromStatus, toStatus)`, função que recebe o cliente transacional corrente e não exige injetar um repositório no `OrderService` ([09:41] Bruno; [09:41] Diego).

A função faz, nesta ordem:

1. Busca os webhooks ativos do cliente do pedido e mantém só os que assinam o novo status ([09:34] Bruno).
2. Se nenhum assina, retorna sem inserir nada ([09:34] Bruno; [09:34] Diego).
3. Monta o payload já renderizado, o snapshot do pedido naquele instante ([09:52] Larissa; [09:52] Diego).
4. Gera um único `event_id` (UUID) para o evento ([09:25] Diego).
5. Insere uma linha na outbox por webhook assinante, todas com o mesmo `event_id`, em status `pendente`.

Proposta (derivada de [09:25] Diego, [09:34] Bruno e [09:44] Sofia; pendente da RFC-OQ-04): o fan-out é uma linha por evento e por endpoint, todas com o mesmo `event_id` (valor de `X-Event-Id`); o `X-Webhook-Id` distingue o cadastro que originou cada envio e o cliente deduplica por `event_id`. A linha fica com `X-Webhook-Id` próprio porque cada cadastro tem sua secret, sua URL e seu histórico de retentativas, de modo que a falha de um endpoint não atrasa os outros.

Se qualquer inserção falhar, o erro propaga e o Prisma desfaz a mudança de status, o histórico e o estoque ([09:40] Bruno).

```mermaid
sequenceDiagram
    participant C as Operador
    participant API as PATCH /orders/:id/status
    participant S as OrderService.changeStatus
    participant P as publishWebhookEvent
    participant DB as MySQL

    C->>API: toStatus
    API->>S: changeStatus(id, input, userId)
    S->>DB: BEGIN
    S->>DB: valida transição, ajusta estoque, atualiza pedido
    S->>DB: grava order_status_history
    S->>P: publishWebhookEvent(tx, order, from, to)
    P->>DB: lê webhooks ativos do cliente que assinam o status
    alt nenhum webhook assina o status
        P-->>S: sem inserção
    else há assinantes
        P->>DB: INSERT webhook_outbox, uma linha por endpoint, mesmo event_id
    end
    alt qualquer passo falha
        S->>DB: ROLLBACK
        S-->>API: erro
    else tudo certo
        S->>DB: COMMIT
        S-->>API: pedido atualizado
    end
    API-->>C: 200
```

#### FDD-FLX-02 Processamento pelo worker

Fonte: [09:08] Diego; [09:09] Diego; [09:11] Larissa; [09:11] Diego; [09:42] Diego; [09:44] Diego

O worker é um processo próprio, iniciado por `src/worker.ts` (a criar) e pelo script `npm run worker`, com o mesmo banco e sua própria instância do `PrismaClient` ([09:11] Larissa; [09:30] Bruno). Molde: o bootstrap com encerramento ordenado de `src/server.ts`.

A cada 2 segundos o worker executa um ciclo:

1. Seleciona, em lote pequeno, as linhas `pendente` com `next_attempt_at` vencido, da mais antiga para a mais nova por `created_at` ([09:08] Diego; [09:09] Diego; [09:12] Diego).
2. Marca cada linha como `processando` (com o instante da marcação).
3. Carrega o webhook; se estiver removido ou inativo, a linha vai para `falhou` sem envio.
4. Verifica o tamanho do payload: acima de 64 KB não envia (erro `WEBHOOK_PAYLOAD_TOO_LARGE`).
5. Assina o corpo com HMAC-SHA256 usando a secret do endpoint e envia `POST` à URL com os headers `X-Event-Id`, `X-Signature`, `X-Timestamp`, `X-Webhook-Id` e `Content-Type: application/json`, com timeout de 10 segundos ([09:44] Diego; [09:44] Sofia; [09:42] Diego).
6. Grava uma linha em `webhook_deliveries` com o resultado, a resposta e o tempo ([09:34] Marcos).
7. Resposta de sucesso: a linha vai para `entregue`. Falha ou timeout: segue o fluxo de retry (FDD-FLX-03).

Proposta (derivada de [09:42] Diego; sem decisão na reunião): resposta com status 2xx conta como sucesso; qualquer outro status, erro de rede ou timeout conta como falha e entra no retry.

```mermaid
sequenceDiagram
    participant W as Worker (src/worker.ts, a criar)
    participant DB as MySQL
    participant E as Endpoint do cliente

    loop a cada 2 s
        W->>DB: seleciona pendentes vencidos, mais antigos primeiro, em lote
        W->>DB: marca como processando
        W->>W: monta corpo e assina com HMAC-SHA256
        W->>E: POST com X-Event-Id, X-Signature, X-Timestamp, X-Webhook-Id
        alt 2xx em até 10 s
            E-->>W: resposta de sucesso
            W->>DB: grava delivery e marca entregue
        else falha, status diferente de 2xx ou timeout de 10 s
            W->>DB: grava delivery e aplica retry ou dead letter
        end
    end
```

#### FDD-FLX-03 Retry com backoff e transições de status da outbox

Fonte: [09:08] Diego; [09:15] Diego; [09:17] Diego; [09:17] Larissa; [09:18] Diego

O status da outbox tem os quatro valores citados na reunião: `pendente`, `processando`, `entregue` e `falhou` ([09:08] Diego). A reunião não detalhou as transições.

Proposta (derivada de [09:08] Diego, [09:17] Larissa e [09:18] Diego; pendente da RFC-OQ-05):

- `pendente` para `processando`: o worker pegou a linha.
- `processando` para `entregue`: resposta 2xx.
- `processando` para `pendente`: falha transitória; o contador de falhas sobe e `next_attempt_at` é agendado pelo backoff.
- `processando` para `falhou`: esgotou as 5 retentativas; a linha é copiada para `webhook_dead_letter` e permanece na outbox como histórico.
- `falhou` para `pendente`: replay manual (FDD-FLX-04).
- `processando` para `pendente`: recuperação da linha presa (Hipótese descrita em FDD-RES-06).

Backoff: o envio inicial é a tentativa 0. A falha número 1 agenda a retentativa para 1 minuto depois, a 2 para 5 minutos, a 3 para 30 minutos, a 4 para 2 horas e a 5 para 12 horas. A falha seguinte à 5ª retentativa, a sexta ao todo, leva à dead letter. A soma dos intervalos é de cerca de 14,6 horas, coerente com o "quase 15 horas" da reunião ([09:17] Diego). A leitura "1 envio inicial + 5 retentativas" é a interpretação do ADR-003 e segue como questão em aberto (RFC-OQ-01).

```mermaid
stateDiagram-v2
    [*] --> pendente: evento inserido na transação
    pendente --> processando: worker pega a linha
    processando --> entregue: resposta 2xx
    processando --> pendente: falha com retentativas restantes, agenda backoff
    processando --> falhou: esgotou as 5 retentativas, copia para dead letter
    processando --> pendente: linha presa recuperada por tempo limite (Hipótese)
    falhou --> pendente: replay manual por ADMIN
    entregue --> [*]
```

#### FDD-FLX-04 Dead letter e replay manual

Fonte: [09:18] Diego; [09:19] Larissa; [09:35] Diego; [09:36] Sofia; [09:36] Larissa

Ao esgotar as retentativas, o worker grava em `webhook_dead_letter` o payload, o motivo da falha e o horário ([09:18] Diego) e marca a linha da outbox como `falhou`. O reprocessamento é manual, por endpoint administrativo que exige a role ADMIN, reaproveita `requireRole` e registra em log quem fez o replay, para auditoria ([09:36] Sofia; [09:36] Larissa).

Proposta (derivada de [09:18] Diego e [09:35] Diego; pendente da RFC-OQ-05): o replay não cria linha nova; ele recoloca a mesma linha da outbox em `pendente`, com contador de falhas zerado e `next_attempt_at` igual ao instante atual. Isso preserva a unicidade de evento e endpoint e mantém o mesmo `event_id`, de modo que o cliente deduplica normalmente. A entrada da dead letter permanece como evidência de debug ([09:18] Diego).

```mermaid
sequenceDiagram
    participant A as Admin
    participant R as POST /admin/webhooks/dead-letter/:id/replay
    participant DB as MySQL
    participant W as Worker

    A->>R: replay com JWT
    R->>R: authenticate e requireRole ADMIN
    R->>DB: busca webhook_dead_letter pelo id
    alt não encontrada
        R-->>A: 404 WEBHOOK_DEAD_LETTER_NOT_FOUND
    else encontrada
        R->>DB: webhook_outbox volta para pendente, falhas zeradas
        R->>R: log de auditoria com id do usuário
        R-->>A: 202
        W->>DB: próximo ciclo pega a linha pendente
    end
```

#### FDD-FLX-05 Cadastro e rotação de secret

Fonte: [09:21] Sofia; [09:22] Sofia; [09:31] Marcos; [09:44] Diego

No cadastro, o servidor gera a secret do endpoint e a devolve na resposta de criação ([09:31] Marcos). Proposta (derivada de [09:31] Marcos e [09:22] Diego; pendente da RFC-OQ-03): a secret só é devolvida no cadastro e na rotação, nunca em consultas posteriores, porque o cliente já vazou secret em log ([09:22] Diego).

Proposta (derivada de [09:21] Sofia; pendente da RFC-OQ-03): a rotação é `POST /api/v1/webhooks/:id/rotate-secret`. A resposta traz a nova secret uma única vez. A secret anterior e o instante de expiração (agora mais 24 horas) ficam guardados no endpoint. Durante as 24 horas, o `X-Signature` carrega duas assinaturas, a da nova e a da anterior, separadas por vírgula, e o cliente aceita o envio se qualquer uma conferir; depois da expiração só a nova é enviada ([09:21] Sofia). O formato do valor do header é `sha256=<hex>` (Proposta derivada de [09:20] Sofia, sem decisão da reunião).

```mermaid
sequenceDiagram
    participant C as Cliente
    participant API as POST /webhooks/:id/rotate-secret
    participant DB as MySQL
    participant W as Worker

    C->>API: rotate-secret com JWT
    API->>DB: previous_secret recebe a secret atual, expira em agora + 24 h
    API->>DB: secret recebe o novo valor
    API-->>C: nova secret, exibida uma única vez
    W->>DB: lê endpoint ao enviar
    alt previous_secret ainda não expirou
        W->>W: X-Signature com duas assinaturas, nova e anterior
    else expirou
        W->>W: X-Signature só com a nova
    end
```

#### Modelo de dados (proposta)

Proposta (derivada de [09:06] Diego, [09:18] Diego, [09:21] Bruno, [09:21] Sofia, [09:33] Marcos, [09:34] Marcos e [09:51] Larissa; pendente da RFC-OQ-04 e da RFC-OQ-05): quatro tabelas novas no padrão de `prisma/schema.prisma`, com IDs UUID em `Char(36)`, tabelas em snake_case via `@@map` e colunas em camelCase como nos models existentes ([09:51] Larissa). Os valores `pendente`, `processando`, `entregue` e `falhou` da reunião viram o enum `WebhookOutboxStatus`.

```prisma
enum WebhookOutboxStatus {
  PENDING    // pendente
  PROCESSING // processando
  DELIVERED  // entregue
  FAILED     // falhou
}

model WebhookEndpoint {
  id                      String    @id @default(uuid()) @db.Char(36)
  customerId              String    @db.Char(36)
  url                     String    @db.VarChar(2048)
  secret                  String    @db.VarChar(255)
  previousSecret          String?   @db.VarChar(255)
  previousSecretExpiresAt DateTime?
  events                  Json      // lista de valores de OrderStatus assinados
  active                  Boolean   @default(true)
  deletedAt               DateTime? // remoção lógica, preserva o histórico de entregas
  createdAt               DateTime  @default(now())
  updatedAt               DateTime  @updatedAt

  customer    Customer            @relation(fields: [customerId], references: [id])
  outbox      WebhookOutbox[]
  deliveries  WebhookDelivery[]

  @@index([customerId])
  @@map("webhook_endpoints")
}

model WebhookOutbox {
  id            String              @id @default(uuid()) @db.Char(36)
  eventId       String              @db.Char(36) // mesmo valor para todos os endpoints do evento
  endpointId    String              @db.Char(36)
  orderId       String              @db.Char(36)
  eventType     String              @db.VarChar(64)
  payload       Json                // snapshot montado na inserção
  status        WebhookOutboxStatus @default(PENDING)
  failureCount  Int                 @default(0)
  nextAttemptAt DateTime            @default(now())
  processingAt  DateTime?           // instante em que foi marcada como processando
  lastError     String?             @db.Text
  createdAt     DateTime            @default(now())
  updatedAt     DateTime            @updatedAt

  endpoint WebhookEndpoint @relation(fields: [endpointId], references: [id])

  @@unique([eventId, endpointId])
  @@index([status])
  @@index([createdAt])
  @@index([status, nextAttemptAt])
  @@map("webhook_outbox")
}

model WebhookDeadLetter {
  id         String   @id @default(uuid()) @db.Char(36)
  outboxId   String   @db.Char(36)
  eventId    String   @db.Char(36)
  endpointId String   @db.Char(36)
  payload    Json
  reason     String   @db.Text
  failedAt   DateTime @default(now())

  @@index([endpointId])
  @@map("webhook_dead_letter")
}

model WebhookDelivery {
  id           String   @id @default(uuid()) @db.Char(36)
  outboxId     String   @db.Char(36)
  endpointId   String   @db.Char(36)
  eventId      String   @db.Char(36)
  attempt      Int
  success      Boolean
  httpStatus   Int?
  responseBody String?  @db.Text
  errorCode    String?  @db.VarChar(64)
  durationMs   Int
  createdAt    DateTime @default(now())

  endpoint WebhookEndpoint @relation(fields: [endpointId], references: [id])

  @@index([endpointId, createdAt])
  @@map("webhook_deliveries")
}
```

Os índices por status e `created_at` vêm da reunião ([09:08] Diego); os demais são derivados das consultas do worker e do histórico. A secret é guardada de forma recuperável, porque o worker precisa dela para assinar. Hipótese: a proteção em repouso (cifragem da coluna) fica para a revisão de segurança do código de geração e assinatura ([09:46] Sofia). Hipótese: o corpo da resposta do cliente guardado em `responseBody` é truncado para limitar o volume da tabela, com o tamanho a definir.

#### Arquivos a criar

| Arquivo | Papel | Fonte |
|---|---|---|
| `src/worker.ts` (a criar) | Ponto de entrada do processo do worker, com loop de polling de 2 s e encerramento ordenado, no molde de `src/server.ts` | [09:11] Larissa; [09:28] Bruno |
| `src/modules/webhooks/` (a criar) | Pasta do módulo, com a estrutura dos demais módulos de `src/modules/` | [09:27] Bruno |
| `src/modules/webhooks/webhook.routes.ts` (a criar) | Routers do módulo: rotas aninhadas ao customer e rotas por id | [09:27] Bruno |
| `src/modules/webhooks/webhook.admin.routes.ts` (a criar) | Router admin do replay, com `authenticate` e `requireRole('ADMIN')` | [09:35] Diego; [09:36] Larissa |
| `src/modules/webhooks/webhook.controller.ts` (a criar) | Handlers HTTP do cadastro, edição, remoção, listagem, deliveries, rotação e replay | [09:27] Bruno |
| `src/modules/webhooks/webhook.service.ts` (a criar) | Regras de cadastro, rotação de secret e replay | [09:27] Bruno |
| `src/modules/webhooks/webhook.repository.ts` (a criar) | Acesso ao Prisma para endpoints, outbox, dead letter e deliveries | [09:27] Bruno |
| `src/modules/webhooks/webhook.schemas.ts` (a criar) | Schemas Zod de body e params (URL, lista de status) | [09:23] Sofia; [09:27] Bruno |
| `src/modules/webhooks/webhook.publisher.ts` (a criar) | Função `publishWebhookEvent(tx, order, fromStatus, toStatus)`, chamada dentro do `changeStatus` | [09:41] Bruno |
| `src/modules/webhooks/webhook.processor.ts` (a criar) | Lógica de processamento do worker: seleção, envio, retry e dead letter | [09:28] Bruno |
| `src/modules/webhooks/webhook.signature.ts` (a criar) | Cálculo do HMAC-SHA256 e montagem do header `X-Signature` | [09:20] Sofia |
| `prisma/migrations/YYYYMMDDHHMMSS_add_webhooks/migration.sql` (a criar) | Migração das quatro tabelas e do enum, gerada por `prisma migrate dev` | [09:51] Larissa |
| `tests/webhooks.test.ts` (a criar) | Testes de integração dos endpoints e da publicação na outbox, no molde de `tests/orders.test.ts` | [09:46] Larissa |
| `tests/webhook-processor.test.ts` (a criar) | Testes do processamento, retry, dead letter e assinatura | [09:46] Larissa |

A escolha entre `webhook.worker.ts` e `webhook.processor.ts` ficou aberta na reunião ([09:28] Bruno); este FDD adota `webhook.processor.ts` como Proposta (derivada de [09:28] Bruno). Os nomes dos demais arquivos seguem a convenção `*.routes.ts`, `*.controller.ts`, `*.service.ts`, `*.repository.ts` e `*.schemas.ts` de `src/modules/orders/`; `webhook.publisher.ts`, `webhook.signature.ts` e `webhook.admin.routes.ts` são Proposta (derivada de [09:41] Bruno, [09:20] Sofia e [09:35] Diego, respectivamente).

### 5. Contratos públicos

Todas as rotas ficam sob `/api/v1`, prefixo montado em `src/routes/index.ts`. Erros seguem o formato `{ "error": { "code", "message", "details?" } }` do middleware de erro. Os identificadores e datas dos exemplos são fictícios e as secrets aparecem mascaradas. Os campos das APIs de gestão seguem o camelCase dos demais módulos, e o payload do webhook de saída usa os nomes definidos na reunião ([09:43] Diego).

Proposta (derivada de [09:32] Larissa; pendente da RFC-OQ-02): o `customerId` vai no caminho, e não no body nem no JWT, nas rotas de criação e de listagem; as operações sobre um webhook específico usam o id do webhook. A matriz de erros está na seção 6.1. Além dos códigos `WEBHOOK_*`, valem os erros herdados `UNAUTHORIZED` (401), `FORBIDDEN` (403), `VALIDATION_ERROR` (400) e `NOT_FOUND` (404, de `NotFoundError('Customer')`, como em `src/modules/customers/customer.service.ts`), que o projeto já devolve.

#### FDD-CONTRATO-01 POST /api/v1/customers/:customerId/webhooks

Cadastra um webhook para o cliente. Fonte: [09:31] Marcos; [09:32] Larissa; [09:33] Bruno.

- **Autenticação:** JWT Bearer (`authenticate`); qualquer role autenticada ([09:36] Marcos; [09:37] Sofia).
- **Status:** 201 criado; 400 `VALIDATION_ERROR` ou `WEBHOOK_INVALID_URL` (URL que não é https, [09:23] Sofia); 401; 404 `NOT_FOUND` (cliente inexistente).

**Request**

```json
{
  "url": "https://api.cliente-exemplo.test/hooks/pedidos",
  "events": ["SHIPPED", "DELIVERED"]
}
```

**Response**

```json
{
  "id": "6b0f9c2e-1d3a-4f5b-8c7d-0a1b2c3d4e5f",
  "customerId": "c1a2b3d4-0000-4000-8000-00000000c001",
  "url": "https://api.cliente-exemplo.test/hooks/pedidos",
  "events": ["SHIPPED", "DELIVERED"],
  "active": true,
  "secret": "whsec_****************************",
  "createdAt": "2026-12-09T12:00:00.000Z"
}
```

A secret é gerada pelo servidor e devolvida só aqui ([09:31] Marcos). Os valores de `events` são os do enum `OrderStatus` de `prisma/schema.prisma`; `PENDING` é aceito pelo schema mas nunca dispara, porque nenhuma transição de `src/modules/orders/order.status.ts` leva a ele.

#### FDD-CONTRATO-02 GET /api/v1/customers/:customerId/webhooks

Lista os webhooks do cliente. Fonte: [09:33] Bruno.

- **Autenticação:** JWT Bearer (`authenticate`); qualquer role autenticada ([09:37] Sofia).
- **Status:** 200; 401; 404 `NOT_FOUND` (cliente inexistente).

Parâmetro de caminho: `customerId` (UUID). Sem corpo de request. Proposta (derivada de [09:33] Bruno): a lista não é paginada e omite webhooks removidos; Hipótese: o volume por cliente é pequeno. A secret nunca é devolvida.

**Response**

```json
{
  "data": [
    {
      "id": "6b0f9c2e-1d3a-4f5b-8c7d-0a1b2c3d4e5f",
      "customerId": "c1a2b3d4-0000-4000-8000-00000000c001",
      "url": "https://api.cliente-exemplo.test/hooks/pedidos",
      "events": ["SHIPPED", "DELIVERED"],
      "active": true,
      "createdAt": "2026-12-09T12:00:00.000Z"
    }
  ]
}
```

#### FDD-CONTRATO-03 PATCH /api/v1/webhooks/:id

Edita URL, lista de status ou estado ativo. Fonte: [09:33] Bruno; [09:33] Marcos.

- **Autenticação:** JWT Bearer (`authenticate`); qualquer role autenticada ([09:37] Sofia).
- **Status:** 200; 400 `VALIDATION_ERROR` ou `WEBHOOK_INVALID_URL`; 401; 404 `WEBHOOK_NOT_FOUND`.

**Request**

```json
{
  "events": ["PAID", "SHIPPED", "DELIVERED"],
  "active": true
}
```

**Response**

```json
{
  "id": "6b0f9c2e-1d3a-4f5b-8c7d-0a1b2c3d4e5f",
  "customerId": "c1a2b3d4-0000-4000-8000-00000000c001",
  "url": "https://api.cliente-exemplo.test/hooks/pedidos",
  "events": ["PAID", "SHIPPED", "DELIVERED"],
  "active": true,
  "updatedAt": "2026-12-09T13:30:00.000Z"
}
```

Todos os campos do body são opcionais, mas ao menos um é obrigatório. A alteração da lista de status vale para eventos futuros; eventos já gravados na outbox mantêm o snapshot e seguem para a URL e a secret vigentes no envio.

#### FDD-CONTRATO-04 DELETE /api/v1/webhooks/:id

Remove o webhook. Fonte: [09:33] Bruno.

- **Autenticação:** JWT Bearer (`authenticate`); qualquer role autenticada ([09:37] Sofia).
- **Status:** 200; 401; 404 `WEBHOOK_NOT_FOUND`.

Parâmetro de caminho: `id` (UUID do webhook). Sem corpo de request. Proposta (derivada de [09:33] Bruno e [09:34] Marcos): a remoção é lógica (`deletedAt`), para preservar o histórico de entregas e a integridade das linhas da outbox; linhas pendentes de um webhook removido seguem para `falhou` sem envio (FDD-FLX-02). Diferente dos `delete` de `src/modules/customers/customer.controller.ts`, que devolvem 204 sem corpo, este contrato devolve 200 com o JSON abaixo.

**Response**

```json
{
  "id": "6b0f9c2e-1d3a-4f5b-8c7d-0a1b2c3d4e5f",
  "deletedAt": "2026-12-09T14:00:00.000Z"
}
```

#### FDD-CONTRATO-05 GET /api/v1/webhooks/:id/deliveries

Histórico das últimas 100 entregas do webhook. Fonte: [09:34] Marcos.

- **Autenticação:** JWT Bearer (`authenticate`); qualquer role autenticada ([09:37] Sofia).
- **Status:** 200; 401; 404 `WEBHOOK_NOT_FOUND`.

Parâmetro de caminho: `id` (UUID do webhook). Sem corpo de request. O histórico traz sucesso ou falha, payload, resposta e tempo de resposta ([09:34] Marcos). Proposta (derivada de [09:34] Marcos): a rota é a literal da reunião mais o prefixo `/api/v1`, ordenada da entrega mais recente para a mais antiga, sem paginação. O payload vem da linha da outbox (snapshot).

**Response**

```json
{
  "data": [
    {
      "id": "d4e5f6a7-0000-4000-8000-00000000d001",
      "eventId": "e7f8a9b0-0000-4000-8000-00000000e001",
      "attempt": 0,
      "success": true,
      "httpStatus": 200,
      "responseBody": "ok",
      "durationMs": 184,
      "payload": {
        "event_id": "e7f8a9b0-0000-4000-8000-00000000e001",
        "event_type": "order.status_changed",
        "timestamp": "2026-12-09T15:00:00.000Z",
        "order_id": "0a0b0c0d-0000-4000-8000-00000000a001",
        "order_number": "ORD-0001",
        "from_status": "PROCESSING",
        "to_status": "SHIPPED",
        "customer_id": "c1a2b3d4-0000-4000-8000-00000000c001",
        "total_cents": 125000
      },
      "createdAt": "2026-12-09T15:00:01.000Z"
    }
  ]
}
```

#### FDD-CONTRATO-06 POST /api/v1/webhooks/:id/rotate-secret

Rotaciona a secret do webhook. Fonte: [09:21] Sofia; [09:22] Sofia.

- **Autenticação:** JWT Bearer (`authenticate`); qualquer role autenticada, como o resto do CRUD ([09:37] Sofia).
- **Status:** 200; 401; 404 `WEBHOOK_NOT_FOUND`.

Proposta (derivada de [09:21] Sofia; pendente da RFC-OQ-03): a reunião definiu que o cliente rotaciona a secret pela API e que a antiga vale 24 h, mas não definiu a rota; esta é a rota proposta. Sem corpo de request. A nova secret é devolvida uma única vez ([09:21] Sofia).

**Response**

```json
{
  "id": "6b0f9c2e-1d3a-4f5b-8c7d-0a1b2c3d4e5f",
  "secret": "whsec_****************************",
  "previousSecretExpiresAt": "2026-12-10T15:00:00.000Z"
}
```

#### FDD-CONTRATO-07 POST /api/v1/admin/webhooks/dead-letter/:id/replay

Recoloca na outbox um evento da dead letter. Fonte: [09:18] Diego; [09:35] Diego; [09:36] Sofia; [09:36] Larissa.

- **Autenticação:** JWT Bearer com `authenticate` e `requireRole('ADMIN')` ([09:36] Larissa); a rota é a literal da reunião mais o prefixo `/api/v1`, em um router admin novo montado em `src/routes/index.ts` (Proposta derivada de [09:35] Diego).
- **Status:** 202 aceito; 401; 403 `FORBIDDEN` (role OPERATOR); 404 `WEBHOOK_DEAD_LETTER_NOT_FOUND`.

Parâmetro de caminho: `id` (UUID da entrada da dead letter). O replay gera log de auditoria com o id do usuário ([09:36] Sofia). Proposta (derivada de [09:36] Sofia): o body aceita um `reason` opcional, como o `reason` de `updateOrderStatusSchema` em `src/modules/orders/order.schemas.ts`, registrado no log de auditoria.

**Request**

```json
{
  "reason": "cliente corrigiu a indisponibilidade"
}
```

**Response**

```json
{
  "deadLetterId": "f0e1d2c3-0000-4000-8000-00000000f001",
  "outboxId": "b1b2b3b4-0000-4000-8000-00000000b001",
  "eventId": "e7f8a9b0-0000-4000-8000-00000000e001",
  "status": "PENDING"
}
```

#### FDD-CONTRATO-08 POST {url do cliente}

Contrato de saída: a chamada que o worker faz ao endpoint cadastrado pelo cliente. Fonte: [09:43] Diego; [09:44] Diego; [09:44] Sofia; [09:42] Diego.

- **Autenticação:** assinatura HMAC-SHA256 do corpo no header `X-Signature`, com a secret do endpoint ([09:22] Sofia); a URL é obrigatoriamente https ([09:23] Sofia).
- **Status:** o cliente deve responder em até 10 s. Proposta (derivada de [09:42] Diego): qualquer resposta de 200 a 299 conta como sucesso; qualquer outra resposta, erro de rede ou timeout é falha e entra no retry.

Headers enviados ([09:44] Diego; [09:44] Sofia):

| Header | Valor |
|---|---|
| `Content-Type` | `application/json` |
| `X-Event-Id` | UUID do evento, o mesmo para todos os webhooks do cliente que assinam o evento e para os reenvios ([09:25] Diego) |
| `X-Signature` | `sha256=<hex>` do HMAC-SHA256 sobre o corpo; durante a rotação, duas assinaturas separadas por vírgula (FDD-FLX-05) |
| `X-Timestamp` | instante do envio, para o cliente detectar replay se quiser |
| `X-Webhook-Id` | id do webhook cadastrado, para o cliente que tem vários saber qual cadastro originou o envio |

**Request**

```json
{
  "event_id": "e7f8a9b0-0000-4000-8000-00000000e001",
  "event_type": "order.status_changed",
  "timestamp": "2026-12-09T15:00:00.000Z",
  "order_id": "0a0b0c0d-0000-4000-8000-00000000a001",
  "order_number": "ORD-0001",
  "from_status": "PROCESSING",
  "to_status": "SHIPPED",
  "customer_id": "c1a2b3d4-0000-4000-8000-00000000c001",
  "total_cents": 125000
}
```

O payload não traz a lista de itens; o cliente que precisar de detalhes consulta o pedido depois ([09:43] Diego). Os campos básicos além de `total_cents` não foram enumerados na reunião; este FDD fixa só os listados acima. O limite de 64 KB vale para este corpo ([09:24] Larissa).

**Response**

```json
{
  "received": true
}
```

O corpo da resposta do cliente não é interpretado; só o status HTTP decide sucesso ou falha. O exemplo acima é ilustrativo e o conteúdo fica guardado em `responseBody` do histórico.

### 6. Erros, exceções e fallback

#### 6.1 Matriz de erros previstos

Os códigos de endpoints HTTP saem pelo `errorMiddleware` de `src/middlewares/error.middleware.ts` sem alteração, no formato `{ error: { code, message, details? } }`, como os códigos `INVALID_STATUS_TRANSITION` e `INSUFFICIENT_STOCK` do projeto ([09:28] Bruno; [09:29] Bruno). O prefixo `WEBHOOK_` vale para todo o módulo ([09:29] Larissa). As classes citadas existem em `src/shared/errors/http-errors.ts`; `BadRequestError`, `UnprocessableEntityError` e `ConflictError` já aceitam o `code` no construtor, mas `NotFoundError` fixa `NOT_FOUND`. Proposta (derivada de [09:28] Bruno): `NotFoundError` ganha um segundo parâmetro opcional `code`, com `NOT_FOUND` como padrão, sem afetar os usos atuais (FDD-INT-03).

| ID | Código | Condição | HTTP | Classe reutilizada | Tratamento |
|---|---|---|---|---|---|
| FDD-ERR-01 | `WEBHOOK_NOT_FOUND` | Webhook inexistente ou removido nas rotas por id (edição, remoção, deliveries, rotação) | 404 | `NotFoundError` | Resposta de erro; sem efeito no estado ([09:28] Bruno) |
| FDD-ERR-02 | `WEBHOOK_INVALID_URL` | URL do cadastro ou da edição que não usa https | 400 | `BadRequestError` | Recusa na entrada; nada é gravado ([09:23] Sofia; [09:28] Bruno) |
| FDD-ERR-03 | `WEBHOOK_SECRET_REQUIRED` | Reservado (citado em [09:28] Bruno), sem gatilho nesta fase: a secret é sempre gerada pelo servidor | 422 | `UnprocessableEntityError` | Nenhum endpoint o emite nesta fase; Hipótese: se vier a ter gatilho, recusa com 422 |
| FDD-ERR-04 | `WEBHOOK_DEAD_LETTER_NOT_FOUND` | Replay de entrada da dead letter inexistente | 404 | `NotFoundError` | Resposta de erro; sem log de replay (Proposta derivada de [09:35] Diego) |
| FDD-ERR-05 | `WEBHOOK_DELIVERY_TIMEOUT` | O endpoint do cliente não respondeu em 10 s | interno do worker | interno do worker | Falha transitória: grava a entrega, agenda retry no backoff e, esgotado, envia à dead letter ([09:42] Diego) |
| FDD-ERR-06 | `WEBHOOK_DELIVERY_FAILED` | Resposta fora de 2xx ou erro de rede ao chamar o endpoint | interno do worker | interno do worker | Mesmo tratamento de retry e dead letter (Proposta derivada de [09:42] Diego) |
| FDD-ERR-07 | `WEBHOOK_PAYLOAD_TOO_LARGE` | Payload acima de 64 KB | interno do worker | interno do worker | Não envia; retry não resolve, então vai direto para a dead letter com o motivo gravado (Proposta derivada de [09:23] Sofia e [09:24] Larissa) |

A decisão de recusar o payload grande em vez de truncar é de [09:23] Sofia ("erra"). Proposta: a recusa ocorre no worker e não na inserção, porque um erro dentro de `publishWebhookEvent` desfaria a mudança de status do pedido, que o evento não pode impedir. A verificação de https está no service e não só no schema Zod, porque o `validate` de `src/middlewares/validate.middleware.ts` converte todo erro de schema em `VALIDATION_ERROR`; o schema continua checando o formato da URL.

#### 6.2 Estratégias de resiliência

- **FDD-RES-01 Timeout:** cada chamada HTTP do worker tem timeout de 10 segundos; estourar o tempo é falha e entra no retry ([09:42] Diego).
- **FDD-RES-02 Backoff:** falha transitória reagenda a linha para 1m/5m/30m/2h/12h depois, em até 5 retentativas após o envio inicial ([09:17] Diego).
- **FDD-RES-03 Dead letter:** esgotadas as retentativas, a linha vai para `falhou` e uma entrada é gravada em `webhook_dead_letter`, com payload, motivo e horário, e fica disponível ao replay do ADMIN ([09:18] Diego; [09:36] Larissa).
- **FDD-RES-04 Fallback:** não há canal alternativo de aviso ao cliente; o aviso por e-mail ficou para a próxima fase ([09:37] Larissa), e o recurso de recuperação é o replay manual. Proposta (derivada de [09:43] Diego, que cita `GET /orders/:id` para o cliente buscar detalhes do pedido): o cliente que perder eventos também pode consultar o pedido por essa rota.
- **FDD-RES-05 Invariantes:** (a) evento e mudança de status são atômicos; (b) o snapshot do payload não muda depois da inserção ([09:52] Larissa); (c) a entrega é at-least-once e o `event_id` não muda em retries nem em replays ([09:24] Diego); (d) a ordem só é garantida por pedido, com um único worker e sem falhas, pela ordenação por `created_at` ([09:12] Diego; [09:13] Larissa); uma retentativa pode inverter a ordem (FDD-RISK-03); (e) a falha de um endpoint não afeta outros endpoints nem a API.
- **FDD-RES-06 Linha presa em processando:** Hipótese: se o worker cair depois de marcar a linha como `processando` e antes de registrar o resultado, a linha ficaria parada. A recuperação proposta é o worker, a cada ciclo, devolver para `pendente` as linhas `processando` há mais tempo que um limite configurável, com `processingAt` como referência; o limite deve ser bem maior que o timeout de 10 s multiplicado pelo tamanho do lote. A reunião não tratou o caso (Proposta derivada de [09:11] Diego; pendente da RFC-OQ-05). A consequência é um reenvio, aceitável no at-least-once.
- **FDD-RES-07 Encerramento ordenado:** o worker trata SIGINT e SIGTERM como `src/server.ts`: para de aceitar novos ciclos, deixa o lote corrente terminar, desconecta o Prisma e sai. Um reinício no meio do lote cai no caso de FDD-RES-06 ([09:11] Diego).
- **FDD-RES-08 Isolamento de processo:** o worker roda fora da API, então reiniciar a API não perde o worker, e a lentidão do cliente nunca ocupa a transação do pedido ([09:11] Diego; [09:04] Bruno).

### 7. Observabilidade

O projeto usa Pino (`src/shared/logger/index.ts`) e propaga `X-Request-Id` (`src/middlewares/request-logger.middleware.ts`); não há biblioteca de métricas, Prometheus, OpenTelemetry nem tracing distribuído em `package.json`. Nada novo é afirmado como adotado: o que depende de ferramenta ausente vem marcado como Hipótese. Tudo neste capítulo é derivado do padrão do projeto ([09:29] Bruno: "não vamos botar nada novo" para o logger).

#### Métricas

- **FDD-OBS-01** Hipótese: sem biblioteca de métricas hoje, os indicadores abaixo são obtidos inicialmente por contagem nas tabelas (`webhook_outbox`, `webhook_deliveries`, `webhook_dead_letter`) e pelos logs; uma biblioteca de métricas só entra se a equipe decidir. Nomes propostos: `webhook_outbox_pending` (linhas por status), `webhook_outbox_oldest_pending_age_seconds` (idade da linha pendente mais antiga, mede o atraso contra a meta de 10 s), `webhook_deliveries_total` (por resultado), `webhook_delivery_duration_ms` (tempo de resposta do cliente) e `webhook_dead_letter_total`.
- **FDD-OBS-02** Hipótese: taxa de falha por endpoint, derivada de `webhook_deliveries`, para identificar cliente com problema de forma ativa, já que o aviso por e-mail ficou fora do escopo ([09:37] Larissa).

#### Logs

- **FDD-OBS-03** Os logs usam o Pino existente, no formato JSON do projeto, com mensagem em `snake_case` como `http_request` e `server_started`. Eventos propostos: `webhook_outbox_enqueued` (na API, com `requestId`, `eventId`, `orderId`, `webhookId`), `webhook_delivery_succeeded`, `webhook_delivery_failed` (com `attempt`, `httpStatus`, `durationMs`, `errorCode`), `webhook_moved_to_dead_letter` e `webhook_replayed` (com `userId` e `reason`).
- **FDD-OBS-04** O `webhook_replayed` é o log de auditoria que registra quem fez o replay ([09:36] Sofia).
- **FDD-OBS-05** A secret, a secret anterior e o valor de `X-Signature` nunca são logados: os campos `secret` e `previousSecret` entram nos `redactPaths` de `src/shared/logger/index.ts`, porque já houve cliente que vazou secret em log ([09:22] Diego). Corpo de resposta do cliente também não vai para o log, só para `webhook_deliveries`.
- **FDD-OBS-06** O `eventId` correlaciona a linha de log da API (`webhook_outbox_enqueued`, que carrega o `requestId`) com as linhas do worker, que não atende requisições HTTP e por isso não tem `requestId` próprio.

#### Tracing

- **FDD-OBS-07** Hipótese: sem OpenTelemetry no projeto, o rastreamento é por correlação de logs: `requestId` na API e `eventId` entre API e worker (FDD-OBS-06), e `X-Event-Id` e `X-Webhook-Id` no lado do cliente. Se uma biblioteca de tracing vier a ser adotada, os spans propostos são `webhook.publish` (dentro do `changeStatus`), `webhook.process_batch` (um ciclo do worker) e `webhook.deliver` (cada chamada HTTP), com amostragem a definir.

#### Dashboards e alertas

- **FDD-OBS-08** Proposta (derivada de [09:02] Marcos, [09:18] Diego e [09:11] Diego): alertas operacionais, sem ferramenta definida, sobre a idade da linha pendente mais antiga acima de 10 s por tempo sustentado, sobre qualquer entrada nova na dead letter e sobre linhas `processando` além do limite de FDD-RES-06. A interface visual para o cliente está fora do escopo ([09:40] Larissa); aqui se trata só de monitoramento interno.

### 8. Dependências e compatibilidade

| Componente | Versão mínima | Observações |
|---|---|---|
| Node.js | 20 | `engines` de `package.json`; o cliente HTTP do worker usa o `fetch` nativo com `AbortSignal.timeout(10000)` (Hipótese: sem dependência nova) |
| MySQL | 8.0 | Imagem de `docker-compose.yml`; a outbox usa o mesmo banco ([09:07] Diego) |
| Prisma e `@prisma/client` | 5.22.0 | Novos models em `prisma/schema.prisma`; `PrismaClient` próprio no processo do worker ([09:30] Bruno) |
| Express | 4.21.1 | Novos routers montados em `src/routes/index.ts` |
| Zod | 3.23.8 | Schemas do módulo, no padrão de `src/modules/orders/order.schemas.ts` |
| Pino | 9.5.0 | Logger do projeto, também no worker ([09:29] Bruno) |
| uuid | 11.0.3 | Geração do `event_id`, já usada em `src/middlewares/request-logger.middleware.ts` |
| Módulo `crypto` do Node | embutido | HMAC-SHA256; secret gerada com `randomBytes` (Hipótese, a validar na revisão de segurança, [09:46] Sofia) |

Compatibilidade: a migração só cria tabelas e um enum, sem alterar tabelas existentes além da relação inversa em `Customer`. Os endpoints atuais e os contratos de `orders` não mudam. O `changeStatus` passa a fazer consultas e inserções extras dentro da mesma transação, e a falha na outbox agora reverte a mudança de status, como pedido ([09:40] Bruno). A API sobe sem o worker; sem o worker, os eventos se acumulam como `pendente` e são entregues quando ele voltar.

Proposta (derivada de [09:09] Diego, [09:42] Diego e [09:08] Diego; pendente da RFC-OQ-05): novas variáveis de ambiente validadas em `src/config/env.ts`, com padrões fiéis à reunião: intervalo de polling de 2000 ms, timeout de envio de 10000 ms, tamanho do lote pequeno e limite da linha presa (FDD-RES-06).

### 9. Integração com o sistema existente

#### FDD-INT-01 `src/modules/orders/order.service.ts`

Único ponto crítico de alteração: o `changeStatus` (método nas linhas 126 a 179; `prisma.$transaction` nas linhas 131 a 178) passa a chamar `publishWebhookEvent(tx, order, from, to)` logo após `tx.orderStatusHistory.create` e antes da releitura final, dentro do mesmo `prisma.$transaction` ([09:40] Bruno; [09:41] Bruno). O `create` não publica evento. A assinatura do serviço não muda.

#### FDD-INT-02 `src/modules/orders/order.status.ts`

Reutilizado sem alteração: `canTransition` já garante que só existem as mudanças válidas, e os valores de `OrderStatus` alimentam a lista de status aceitos no filtro de eventos.

#### FDD-INT-03 `src/shared/errors/http-errors.ts`

Reutilizado: `BadRequestError`, `UnprocessableEntityError` e `NotFoundError` são as classes da matriz de erros. Alteração proposta e compatível: `NotFoundError` aceita um `code` opcional, com padrão `NOT_FOUND`, para emitir `WEBHOOK_NOT_FOUND` e `WEBHOOK_DEAD_LETTER_NOT_FOUND`. `src/shared/errors/app-error.ts` é a base e não muda.

#### FDD-INT-04 `src/middlewares/error.middleware.ts`

Sem alteração: serializa `AppError` com `code`, `message` e `details`, trata `ZodError` e Prisma `P2002`/`P2025`, e já devolve os erros do módulo ([09:29] Bruno).

#### FDD-INT-05 `src/middlewares/auth.middleware.ts`

Reutilizado: `authenticate` em todas as rotas de webhook e `requireRole('ADMIN')` no replay da dead letter ([09:36] Larissa). O `req.user.id` alimenta o log de auditoria.

#### FDD-INT-06 `src/middlewares/validate.middleware.ts`

Reutilizado para `body` e `params` dos schemas novos (URL, lista de status, UUIDs), no padrão de `src/modules/orders/order.routes.ts`.

#### FDD-INT-07 `src/shared/logger/index.ts`

Alterado de forma mínima: `*.secret` e `*.previousSecret` entram em `redactPaths`, ao lado de `*.token` e `*.password` ([09:22] Diego). O worker usa o mesmo `logger`.

#### FDD-INT-08 `src/middlewares/request-logger.middleware.ts`

Reutilizado sem alteração: o `requestId` do log de `webhook_outbox_enqueued` vem daqui (FDD-OBS-06). O worker não passa por este middleware.

#### FDD-INT-09 `src/config/env.ts`

Alterado: recebe as variáveis do worker (intervalo de polling, timeout, lote, limite da linha presa), com os valores padrão da reunião ([09:09] Diego; [09:42] Diego).

#### FDD-INT-10 `src/config/database.ts`

Reutilizado: o worker importa o mesmo módulo, que cria um `PrismaClient` próprio por processo, com a mesma `DATABASE_URL` ([09:30] Bruno).

#### FDD-INT-11 `src/server.ts`

Molde do novo `src/worker.ts` (a criar): bootstrap, tratamento de SIGINT e SIGTERM e encerramento ordenado, com `logger.fatal` se o bootstrap falhar ([09:11] Larissa). Não é alterado. O `package.json` ganha o script `worker` para subir o novo ponto de entrada, ao lado de `dev` e `start`, sem dependência nova ([09:11] Larissa).

#### FDD-INT-12 `src/app.ts`

Alterado: `buildControllers` instancia `WebhookRepository`, `WebhookService` e `WebhookController`, no padrão manual de composição dos demais módulos ([09:27] Bruno).

#### FDD-INT-13 `src/routes/index.ts`

Alterado: o tipo `Controllers` ganha o controller de webhooks e `buildApiRouter` monta as rotas aninhadas ao customer em `/customers/:customerId/webhooks` (antes do router de `/customers`), as rotas por id em `/webhooks` e o router admin em `/admin/webhooks`. Proposta (derivada de [09:32] Larissa; pendente da RFC-OQ-02).

#### FDD-INT-14 `prisma/schema.prisma`

Alterado: recebe os models e o enum do modelo de dados e uma relação inversa em `Customer`. Segue o padrão de IDs `Char(36)` e `@@map` snake_case dos models existentes.

#### FDD-INT-15 `tests/setup.ts`

Alterado: o `beforeEach` passa a limpar as quatro tabelas novas, antes de `customer` e `order`, por causa das chaves estrangeiras. Os novos testes seguem o molde de `tests/orders.test.ts` (Vitest e Supertest contra MySQL real).

### 10. Critérios de aceite técnicos

- [ ] **FDD-AC-01** Mudar o status de um pedido cujo cliente tem um webhook ativo assinando o novo status grava uma linha `pendente` na outbox na mesma transação; se a inserção falhar, o status, o histórico e o estoque permanecem como antes ([09:40] Bruno).
- [ ] **FDD-AC-02** Quando nenhum webhook ativo do cliente assina o novo status, nenhuma linha é gravada na outbox ([09:34] Bruno).
- [ ] **FDD-AC-03** Com dois webhooks assinando o mesmo status, a outbox recebe duas linhas com o mesmo `event_id`, e cada envio leva o `X-Webhook-Id` do seu cadastro (Proposta, RFC-OQ-04).
- [ ] **FDD-AC-04** O worker roda por `npm run worker`, em processo separado da API, com ciclo de 2 segundos ([09:09] Diego; [09:11] Larissa).
- [ ] **FDD-AC-05** Cada envio leva `X-Event-Id`, `X-Signature`, `X-Timestamp`, `X-Webhook-Id` e `Content-Type: application/json`, e o `X-Signature` confere com o HMAC-SHA256 do corpo recalculado com a secret do endpoint ([09:44] Diego; [09:44] Sofia; [09:22] Sofia).
- [ ] **FDD-AC-06** Uma chamada que não responde em 10 segundos é registrada como falha e a linha volta para `pendente` com o próximo horário do backoff ([09:42] Diego).
- [ ] **FDD-AC-07** As retentativas ocorrem a 1m, 5m, 30m, 2h e 12h após as falhas sucessivas, e a falha seguinte à quinta retentativa grava a dead letter e marca a linha como `falhou` ([09:17] Diego).
- [ ] **FDD-AC-08** O replay devolve 202 para ADMIN, 403 para OPERATOR e 401 sem token; recoloca a linha em `pendente` mantendo o `event_id` e gera log com o id do usuário ([09:36] Sofia; [09:36] Larissa).
- [ ] **FDD-AC-09** Cadastro com URL `http` é recusado com `WEBHOOK_INVALID_URL` e status 400 ([09:23] Sofia).
- [ ] **FDD-AC-10** Um payload acima de 64 KB não é enviado e a entrada da dead letter registra `WEBHOOK_PAYLOAD_TOO_LARGE` ([09:24] Larissa).
- [ ] **FDD-AC-11** Após a rotação, a nova secret é devolvida uma única vez e, por 24 horas, o `X-Signature` traz as assinaturas da nova e da anterior; depois só a nova (Proposta, RFC-OQ-03; [09:21] Sofia).
- [ ] **FDD-AC-12** O histórico devolve as últimas 100 entregas com sucesso ou falha, payload, resposta e tempo ([09:34] Marcos).
- [ ] **FDD-AC-13** Nenhuma secret nem assinatura aparece nos logs do Pino de API ou worker ([09:22] Diego).
- [ ] **FDD-AC-14** Todo erro de endpoint do módulo usa o formato `{ error: { code, message } }` e um código com prefixo `WEBHOOK_`, ou um dos erros herdados do projeto ([09:29] Larissa).
- [ ] **FDD-AC-15** Os testes de integração do módulo rodam com `npm test` e passam, e `npm run lint` passa sem erros (verificação do `package.json`).

### 11. Riscos e mitigação

#### FDD-RISK-01 Linha presa em processando

Hipótese: um worker que cai no meio de um envio deixa a linha em `processando`, sem retentativa; a reunião não tratou o caso (RFC-OQ-05). Fonte: [09:11] Diego.

- **Probabilidade:** média, estimativa do redator, porque o risco de reinício do processo foi citado na reunião.
- **Impacto:** médio; o evento deixa de ser entregue até alguém perceber.
- **Mitigação:** recuperação por tempo limite em `processingAt` (FDD-RES-06) e alerta de linhas `processando` além do limite (FDD-OBS-08).
- **Plano de contingência:** reenvio manual por consulta às linhas `processando` e correção do status para `pendente`.

#### FDD-RISK-02 Evento duplicado no cliente

O at-least-once pode entregar o mesmo evento mais de uma vez, inclusive por replay e por recuperação de linha presa. Fonte: [09:24] Diego; [09:25] Sofia.

- **Probabilidade:** alta, é uma consequência da decisão de entrega.
- **Impacto:** baixo para quem deduplica por `X-Event-Id`; médio para quem ignorar.
- **Mitigação:** `event_id` estável em retries e replays e documentação destacada no portal do desenvolvedor ([09:26] Marcos).
- **Plano de contingência:** orientar o cliente afetado a deduplicar e, se preciso, pedir o histórico de entregas do webhook.

#### FDD-RISK-03 Ordem de entrega com retry

A ordem só é garantida por pedido e com um único worker. Hipótese: como uma linha em backoff sai da fila, um evento posterior do mesmo pedido pode ser entregue antes de um anterior que falhou, e o cliente receber `SHIPPED` antes de `PROCESSING`. Fonte: [09:12] Diego; [09:13] Larissa.

- **Probabilidade:** baixa, estimativa do redator.
- **Impacto:** baixo; os clientes nunca pediram ordenação global ([09:14] Marcos), e o payload traz `from_status`, `to_status` e `timestamp`.
- **Mitigação:** documentar como limitação conhecida; o cliente ordena por `timestamp`.
- **Plano de contingência:** se a ordem virar requisito, particionar por pedido ou usar lock pessimista ([09:13] Diego).

#### FDD-RISK-04 Vazamento de secret

A secret pode vazar do lado do cliente, em log ou no armazenamento. Fonte: [09:22] Diego; [09:46] Sofia.

- **Probabilidade:** média; já houve caso na base de clientes.
- **Impacto:** alto; permite forjar envios para o cliente afetado.
- **Mitigação:** secret por endpoint, devolvida só no cadastro e na rotação, redact nos logs (FDD-OBS-05), rotação com 24 h de convivência e revisão de segurança do código de geração e assinatura, com pelo menos dois dias úteis antes do deploy.
- **Plano de contingência:** rotacionar a secret do endpoint comprometido e, se for o caso, desativá-lo.

#### FDD-RISK-05 Carga no banco principal

A outbox cresce e o worker consulta o banco a cada 2 segundos, o que pode pesar sobre o mesmo MySQL da API. Fonte: [09:07] Bruno; [09:08] Diego.

- **Probabilidade:** baixa a média, estimativa do redator.
- **Impacto:** médio; consultas lentas atrasam eventos e podem afetar a API.
- **Mitigação:** índices por status e `created_at` e por `status` com `next_attempt_at`, leitura em lote pequeno; o arquivamento das linhas entregues fica para depois desta feature ([09:08] Diego).
- **Plano de contingência:** medir o tamanho da tabela e antecipar a limpeza das linhas entregues se a leitura degradar.

#### FDD-RISK-06 Inserção na outbox aumenta a transação do changeStatus

A transação de mudança de status já é pesada ([09:04] Bruno) e passa a incluir consultas aos webhooks do cliente e inserções na outbox. Hipótese: o custo extra é pequeno perto do estoque e do histórico, mas não foi medido.

- **Probabilidade:** baixa, estimativa do redator.
- **Impacto:** médio; mais tempo de transação aberta aumenta a contenção de locks.
- **Mitigação:** o filtro na inserção evita linhas desnecessárias ([09:34] Bruno) e o índice `customerId` limita a consulta; o payload é montado a partir do pedido já carregado pela transação.
- **Plano de contingência:** medir a duração do `changeStatus` antes e depois e reavaliar a estratégia de leitura dos webhooks.

# Architectural Decision Records

Este diretório armazena os ADRs (Architectural Decision Records) do projeto de webhooks de notificação de pedidos.
Cada decisão arquitetural relevante é registrada em um arquivo individual, com uma decisão por arquivo.

## Convenção

- Nome do arquivo: `ADR-NNN-titulo-em-kebab-case.md`, com numeração sequencial a partir de 001, sem acentos no nome.
- Título do documento: `# ADR-NNN: Título`.
- Seções: Status, Contexto, Fatores de decisão, Alternativas Consideradas, Decisão, Consequências (Positivas, Negativas e Trade-off) e Referências.
- Cada decisão e cada alternativa descartada traz a fonte na reunião técnica no formato `[hh:mm] Nome`.
- Detalhe de contrato, payload e erros fica no FDD, não nos ADRs.

## Índice

| ADR | Decisão |
|---|---|
| [ADR-001](ADR-001-outbox-transacional-no-mysql.md) | Outbox transacional no MySQL, gravada na mesma transação da mudança de status |
| [ADR-002](ADR-002-worker-separado-com-polling.md) | Worker em processo separado com polling de 2 segundos |
| [ADR-003](ADR-003-retry-com-backoff-e-dead-letter-queue.md) | Retry com backoff exponencial e dead letter queue em tabela separada |
| [ADR-004](ADR-004-assinatura-hmac-sha256-com-secret-por-endpoint.md) | Assinatura HMAC-SHA256 com secret por endpoint e rotação com período de convivência |
| [ADR-005](ADR-005-entrega-at-least-once-com-x-event-id.md) | Entrega at-least-once com X-Event-Id para deduplicação no cliente |
| [ADR-006](ADR-006-reuso-dos-padroes-do-projeto.md) | Reuso máximo dos padrões existentes do projeto |
| [ADR-007](ADR-007-snapshot-do-payload-e-filtro-na-insercao.md) | Snapshot do payload e filtro de eventos na inserção da outbox |

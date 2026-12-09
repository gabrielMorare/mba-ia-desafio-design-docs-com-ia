# RFC: Sistema de Webhooks de Notificação de Pedidos

## Metadados

| Campo | Valor |
|---|---|
| Autor | gabrielMorare |
| Status | Em revisão |
| Data | 2026-12-09 (data da redação; a reunião de origem foi numa quinta-feira sem data de calendário na transcrição, e prazos como "fim de novembro" são os citados nela) |
| Revisores | Larissa (Tech Lead), Marcos (Product Manager), Bruno (Engenheiro Pleno, time de Pedidos), Diego (Engenheiro Sênior, time de Plataforma), Sofia (Engenheira de Segurança) |

## Resumo executivo (TL;DR)

Três clientes B2B querem ser avisados quando o status de seus pedidos muda, em vez de consultar a listagem de pedidos de tempos em tempos. Propomos notificações por webhook de saída, baseadas em uma outbox no MySQL gravada na mesma transação da mudança de status, enviadas por um worker separado que faz polling a cada 2 segundos. As falhas são tratadas com retentativas em backoff e uma dead letter queue, e cada envio é assinado com HMAC-SHA256 usando uma secret por endpoint. A garantia de entrega é at-least-once, com deduplicação no cliente por identificador de evento. O desenho reaproveita os padrões que o projeto já tem e não adiciona infraestrutura nova. A meta é notificar em menos de 10 segundos, com entrega pedida para fim de novembro e estimativa de três sprints, incluindo a revisão de segurança ([09:02] Marcos; [09:45] Marcos; [09:47] Larissa).

## Contexto e problema

Atlas Comercial, MaxDistribuição e Nova Cargo fizeram um pedido formal. Hoje eles consultam a listagem de pedidos de tempos em tempos, o que deixa a integração lenta e cara para eles, e a Atlas sugeriu que pode migrar para um concorrente se a entrega não ocorrer até o fim do trimestre ([09:00] Marcos). Para esses clientes, "tempo real" significa qualquer coisa abaixo de 10 segundos ([09:02] Marcos).

O escopo são webhooks de saída: a plataforma envia, os clientes recebem, e não há envio de eventos pelos clientes ([09:02] Marcos; [09:03] Sofia).

O sistema atual não tem fila, mensageria nem mecanismo de eventos. A mudança de status já acontece numa transação pesada, que atualiza o pedido, grava o histórico e ajusta o estoque ([09:04] Bruno). O problema é publicar o evento de forma confiável, sem que a lentidão ou a queda de um cliente afete essa transação, e sem que haja mudança de status sem evento nem evento sem mudança de status.

## Proposta técnica

### RFC-PROP-01 Outbox transacional no MySQL

Quando o status de um pedido muda, o evento é gravado numa tabela de outbox dentro da mesma transação que atualiza o pedido. Se a gravação falhar, tudo sofre rollback. O ponto de integração é a mudança de status do serviço de pedidos, que chama uma função de publicação recebendo o cliente transacional ([09:06] Diego; [09:40] Bruno; [09:41] Bruno). Detalhes em ADR-001.

### RFC-PROP-02 Worker separado com polling de 2 segundos

Um processo próprio, com ponto de entrada novo e mesmo banco, lê a cada 2 segundos os eventos pendentes mais antigos em lotes pequenos e faz as chamadas HTTP, com timeout de 10 segundos por chamada ([09:09] Diego; [09:11] Diego; [09:42] Diego). Roda um único worker, e a ordem só é garantida por pedido ([09:12] Diego; [09:13] Larissa). Detalhes em ADR-002.

### RFC-PROP-03 Retentativas com backoff e dead letter queue

Cada evento tem um envio inicial e até 5 retentativas, nos intervalos de 1 minuto, 5 minutos, 30 minutos, 2 horas e 12 horas. Esgotadas as retentativas, o evento vai para uma tabela de dead letter, que guarda payload, motivo e horário, e pode ser reenviado por um endpoint administrativo restrito ao papel de administrador ([09:17] Diego; [09:18] Diego; [09:36] Larissa). Detalhes em ADR-003.

### RFC-PROP-04 Assinatura HMAC-SHA256 com secret por endpoint

O corpo é assinado com HMAC-SHA256 e cada endpoint tem sua secret, gerada pelo servidor. A secret pode ser rotacionada pelo cliente, e a antiga segue válida por 24 horas ([09:22] Sofia; [09:31] Marcos). Detalhes em ADR-004.

### RFC-PROP-05 Entrega at-least-once com identificador de evento

O mesmo evento pode chegar mais de uma vez. Cada evento tem um UUID, enviado em `X-Event-Id`, e o cliente deduplica por ele ([09:24] Diego; [09:25] Diego). Detalhes em ADR-005.

### RFC-PROP-06 Reuso dos padrões do projeto

O módulo de webhooks segue a estrutura dos demais módulos, com os mesmos erros, logger, middleware de erro, controle de papel, schemas de validação e identificadores UUID ([09:30] Larissa; [09:51] Larissa). Detalhes em ADR-006.

### RFC-PROP-07 Snapshot do payload e filtro na inserção

O payload é montado na inserção, para refletir o estado no momento da mudança, e o evento só é gravado se algum webhook ativo do cliente assina o novo status ([09:34] Bruno; [09:52] Larissa). Detalhes em ADR-007.

O fluxo geral está no diagrama a seguir. Contratos, tabelas e erros ficam no FDD.

```mermaid
flowchart LR
    API[API de pedidos] -->|mesma transação| OUT[(Outbox no MySQL)]
    OUT -->|polling de 2 s| WRK[Worker separado]
    WRK -->|HTTPS assinado, timeout de 10 s| CLI[Endpoint do cliente]
    WRK -->|esgotou as retentativas| DLQ[(Dead letter)]
    DLQ -->|replay manual por admin| OUT
```

## Alternativas consideradas

### RFC-ALT-01 Disparo HTTP síncrono no serviço de pedidos

**Trade-off que levou ao descarte:** seria a opção mais simples de implementar, mas um cliente lento travaria mudanças de status de outros pedidos e, com o cliente fora do ar, não haveria como reverter a mudança de forma aceitável.

Fonte: [09:04] Bruno; [09:06] Diego

### RFC-ALT-02 Redis Streams ou fila externa

**Trade-off que levou ao descarte:** ofereceria mais escala e desacoplamento, mas exigiria subir e operar infraestrutura nova, o que para um time pequeno foi considerado excesso de engenharia.

Fonte: [09:07] Larissa; [09:07] Diego

Além disso (análise do redator, não dito na reunião), um broker externo deixaria a gravação do evento fora da transação do banco.

### RFC-ALT-03 Retry indefinido ou apenas 3 tentativas

**Trade-off que levou ao descarte:** o retry indefinido deixaria eventos pendurados para sempre quando o cliente sumiu, e 3 tentativas se esgotariam em cerca de 30 minutos, insuficiente para uma indisponibilidade de duas horas como a de uma manutenção planejada já vista.

Fonte: [09:15] Diego; [09:16] Bruno; [09:16] Diego

### RFC-ALT-04 Secret global da plataforma

**Trade-off que levou ao descarte:** teria gestão mais simples, mas o vazamento de uma secret comprometeria todos os clientes, e já houve cliente que vazou uma secret em log.

Fonte: [09:21] Sofia; [09:22] Diego

### RFC-ALT-05 Entrega exactly-once

**Trade-off que levou ao descarte:** evitaria duplicatas no cliente, mas exige coordenação dos dois lados e é bem mais complexa. O padrão de mercado é at-least-once com deduplicação no cliente.

Fonte: [09:25] Diego

## Questões em aberto

### RFC-OQ-01 Semântica exata de "5 tentativas"

A reunião fala em 5 tentativas, mas lista cinco intervalos de espera. Interpretamos como um envio inicial mais 5 retentativas, somando cerca de 14,6 horas, coerente com o "quase 15 horas" dito na reunião. Falta confirmação dos revisores.

Fonte: [09:17] Diego; [09:48] Larissa

### RFC-OQ-02 Onde fica o identificador do cliente

O cliente deve vir no corpo da requisição ou no caminho da rota, e não do JWT. A reunião não escolheu. O FDD vai propor rotas aninhadas ao cliente.

Fonte: [09:32] Larissa; [09:33] Bruno

### RFC-OQ-03 Rota da rotação de secret

A reunião definiu que o cliente rotaciona a secret pela API, mas não definiu a rota. O FDD vai propor uma rota.

Fonte: [09:21] Sofia

### RFC-OQ-04 Entrega com vários webhooks por cliente

Quando mais de um webhook do mesmo cliente assina o status, não ficou dito como a outbox se organiza. O FDD vai propor uma linha por evento e endpoint, com o mesmo identificador de evento, e o cabeçalho de identificação do webhook para distinguir o cadastro.

Fonte: [09:25] Diego; [09:34] Bruno; [09:44] Sofia

### RFC-OQ-05 Estados da outbox e eventos presos

A reunião citou quatro estados (pendente, processando, falhou, entregue), sem detalhar as transições. Também não foi tratado o que ocorre se o worker cair no meio de um envio. O FDD vai propor as transições e tratar a linha presa como hipótese.

Fonte: [09:08] Diego; [09:11] Diego

### RFC-OQ-06 Rate limiting de saída

Se um cliente tiver muitos pedidos mudando de status num minuto, ele receberá uma chamada por evento. Ficou como "observar e decidir depois", fora do escopo desta fase.

Fonte: [09:38] Diego; [09:39] Larissa

### RFC-OQ-07 Escalar para vários workers

Com mais de um worker a ordem por pedido se perde. Particionar por pedido ou usar lock pessimista foram citados como caminhos, deixados para o futuro.

Fonte: [09:13] Diego; [09:13] Larissa

### RFC-OQ-08 Permissão do CRUD e aviso por e-mail

O CRUD de configuração é liberado para qualquer papel autenticado por enquanto, com possível endurecimento depois. Aviso por e-mail ao cliente após falhas ficou para uma próxima fase, depois de medir o impacto.

Fonte: [09:37] Sofia; [09:37] Larissa

## Impacto e riscos

### RFC-RISK-01 Ordem de entrega limitada

A garantia vale só por pedido, só com um worker e sem falhas, porque uma retentativa pode inverter a ordem (análise do redator). Mitigação: registrar como limitação conhecida e documentar para os clientes, que nunca pediram ordenação global. Probabilidade e detalhe técnico em FDD-RISK-03 do FDD.

Fonte: [09:13] Larissa; [09:14] Marcos

### RFC-RISK-02 Eventos duplicados no cliente

Integrações que ignorarem o identificador processarão o mesmo evento duas vezes. Mitigação: destacar a deduplicação na documentação do portal do desenvolvedor. Probabilidade e detalhe técnico em FDD-RISK-02 do FDD.

Fonte: [09:25] Sofia; [09:26] Marcos

### RFC-RISK-03 Vazamento de secret

A secret pode vazar no lado do cliente ou em logs. Mitigação: secret por endpoint, rotação com período de convivência de 24 horas e revisão de segurança do código de geração e assinatura antes do deploy.

Fonte: [09:22] Diego; [09:46] Sofia

### RFC-RISK-04 Prazo apertado

A estimativa é de três sprints para atender o prazo de fim de novembro, e a revisão de segurança exige pelo menos dois dias úteis antes do deploy. Mitigação: reservar a revisão no fim do cronograma e agendá-la desde já.

Fonte: [09:45] Marcos; [09:46] Larissa; [09:46] Sofia; [09:49] Sofia

### RFC-RISK-05 Carga no banco principal

A outbox cresce e o worker consulta o banco continuamente. Mitigação: índices por situação e data de criação, leitura em lotes pequenos e arquivamento de entregues posterior, fora desta fase. Probabilidade e detalhe técnico em FDD-RISK-05 do FDD.

Fonte: [09:07] Bruno; [09:08] Diego

## Decisões relacionadas

- [ADR-001: Outbox transacional no MySQL para publicar eventos de webhook](adrs/ADR-001-outbox-transacional-no-mysql.md)
- [ADR-002: Worker em processo separado com polling de 2 segundos](adrs/ADR-002-worker-separado-com-polling.md)
- [ADR-003: Retry com backoff exponencial e dead letter queue em tabela separada](adrs/ADR-003-retry-com-backoff-e-dead-letter-queue.md)
- [ADR-004: Assinatura HMAC-SHA256 com secret por endpoint e rotação com período de convivência](adrs/ADR-004-assinatura-hmac-sha256-com-secret-por-endpoint.md)
- [ADR-005: Entrega at-least-once com X-Event-Id para deduplicação no cliente](adrs/ADR-005-entrega-at-least-once-com-x-event-id.md)
- [ADR-006: Reuso máximo dos padrões existentes do projeto](adrs/ADR-006-reuso-dos-padroes-do-projeto.md)
- [ADR-007: Snapshot do payload e filtro de eventos na inserção da outbox](adrs/ADR-007-snapshot-do-payload-e-filtro-na-insercao.md)

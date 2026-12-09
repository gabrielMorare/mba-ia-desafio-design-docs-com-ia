# ADR-001: Outbox transacional no MySQL para publicar eventos de webhook

## Status

Aceito na reunião técnica de quinta-feira (a transcrição não registra a data do calendário; registrado em 2026-12-09, data da redação). Decidido em [09:08] Larissa ("Tá decidido então: outbox em MySQL"), com a atomicidade com a mudança de status confirmada em [09:40] Bruno e [09:41] Diego.

## Contexto

Três clientes B2B (Atlas Comercial, MaxDistribuição e Nova Cargo) pediram para ser notificados quando o status dos pedidos muda, em vez de consultar a listagem de pedidos de tempos em tempos ([09:00] Marcos). A mudança de status já ocorre numa transação do banco que atualiza o pedido, grava o histórico e ajusta o estoque ([09:04] Bruno).

É preciso garantir que toda mudança de status confirmada gere um evento, e que nenhum evento exista para uma mudança que sofreu rollback. Também não se pode acoplar a velocidade da mudança de status à disponibilidade do sistema de cada cliente.

O projeto não possui fila, mensageria nem mecanismo de eventos, e o time é pequeno ([09:07] Diego).

## Fatores de decisão

- Consistência: evento registrado se, e somente se, a transação principal for confirmada ([09:06] Diego).
- Isolamento: cliente lento ou fora do ar não pode travar a mudança de status de outros pedidos ([09:04] Bruno).
- Infraestrutura mínima: aproveitar o MySQL existente em vez de subir um componente novo ([09:07] Diego).
- Consulta eficiente dos eventos pendentes, com índice por situação e por data de criação ([09:08] Diego).

## Alternativas Consideradas

### Alternativa 1: Disparo HTTP síncrono dentro do serviço de pedidos

Chamar o endpoint do cliente dentro da própria transação de mudança de status.

Fonte: [09:04] Bruno; [09:06] Diego

Descartada porque a transação já é pesada, um cliente lento travaria mudanças de status de outros pedidos, e com o cliente fora do ar não haveria como reverter a mudança de status de forma aceitável. Diego classificou a opção como fora de questão.

### Alternativa 2: Redis Streams ou infraestrutura de fila equivalente

Publicar o evento num broker externo após a mudança de status.

Fonte: [09:07] Larissa; [09:07] Diego

Descartada porque exigiria subir e operar mais infraestrutura, o que para um time pequeno foi tratado como excesso de engenharia. Além disso (análise do redator, não dito na reunião), publicar num broker externo deixaria a gravação do evento fora da transação do banco.

## Decisão

Adotamos o padrão outbox no MySQL existente. Quando o status de um pedido muda, o evento é inserido numa tabela de outbox dentro da mesma transação que atualiza o pedido e grava o histórico. Se a inserção do evento falhar, a transação inteira sofre rollback, de modo que não existe mudança de status sem evento nem evento sem mudança de status ([09:06] Diego; [09:40] Bruno).

O ponto de integração é o método de mudança de status do serviço de pedidos. Ele chama uma função de publicação que recebe o cliente transacional corrente, sem injetar um repositório inteiro no serviço de pedidos ([09:41] Bruno; [09:41] Diego). A tabela tem índice na situação do evento (pendente, processando, falhou, entregue) e na data de criação ([09:08] Diego).

O envio HTTP em si não faz parte da transação: é feito por um worker separado, tratado no ADR-002.

## Consequências

### Positivas

- Garantia forte de consistência entre mudança de status e registro do evento, sem janela de inconsistência.
- Nenhuma infraestrutura nova para operar; o evento vive no banco que o time já mantém.
- A mudança de status deixa de depender da disponibilidade dos clientes.

### Negativas

- A transação de mudança de status ganha uma escrita a mais e passa a falhar se a inserção do evento falhar.
- A tabela de outbox cresce com o tempo; o arquivamento de eventos entregues foi mencionado como algo para depois de cerca de 30 dias e ficou fora do escopo ([09:08] Diego).
- O banco principal passa a ser também o meio de entrega, concentrando carga nele.

### Trade-off

Troca-se a simplicidade e a consistência forte de uma outbox no próprio MySQL pela escalabilidade que um broker dedicado ofereceria. Para o volume e o tamanho do time atuais, a equipe aceitou o custo de carga extra no banco em troca de não operar infraestrutura nova.

## Referências

- Transcrição: [09:04] Bruno; [09:06] Diego; [09:07] Larissa; [09:07] Diego; [09:08] Diego; [09:08] Larissa; [09:40] Bruno; [09:41] Diego; [09:41] Bruno
- Código existente onde a decisão se encaixa: `src/modules/orders/order.service.ts` (método de mudança de status e sua transação), `src/modules/orders/order.status.ts` (estados do pedido)
- ADR relacionado: ADR-002 (worker que consome a outbox)

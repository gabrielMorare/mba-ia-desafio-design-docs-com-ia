# ADR-007: Snapshot do payload e filtro de eventos na inserção da outbox

## Status

Aceito na reunião técnica de quinta-feira (a transcrição não registra a data do calendário; registrado em 2026-12-09, data da redação). Decidido em [09:52] Bruno ("Beleza, snapshot. Decidido."), com o filtro na inserção acordado em [09:34] Bruno e [09:34] Diego.

## Contexto

Cada webhook pode escolher quais status de pedido quer ouvir, por exemplo apenas os que indicam envio e entrega ([09:33] Marcos). Isso levanta duas perguntas sobre a outbox: em que momento decidir se um evento deve existir para determinado webhook, e o que guardar no evento, apenas a referência do pedido ou o conteúdo já montado ([09:51] Bruno).

Os pedidos continuam mudando depois do evento, então o conteúdo enviado ao cliente pode divergir do estado que originou a notificação, caso seja montado tarde demais ([09:52] Larissa).

## Fatores de decisão

- Fidelidade do evento ao estado do pedido no instante da mudança de status ([09:52] Larissa).
- Volume da tabela de outbox, evitando linhas que ninguém vai consumir ([09:34] Bruno).
- Payload enxuto, sem inflar o evento com dados que o cliente pode consultar depois ([09:43] Diego; [09:44] Bruno).
- Coerência com a transação única de ADR-001, onde o evento nasce junto com a mudança de status.

## Alternativas Consideradas

### Alternativa 1: Renderizar o payload no momento do envio

Guardar só a referência do pedido e montar o conteúdo quando o worker for enviar.

Fonte: [09:51] Bruno; [09:52] Larissa

Descartada porque, se o pedido mudar entre o registro do evento e o envio, o evento deixaria de refletir o estado de quando o status mudou, gerando casos esquisitos para o cliente.

### Alternativa 2: Filtrar por status apenas na hora de enviar

Inserir sempre o evento na outbox e descartar no worker os que nenhum webhook quer.

Fonte: [09:34] Diego; [09:34] Bruno

Descartada porque inserir eventos que ninguém assina ocuparia linhas da tabela sem necessidade. Filtrar na inserção evita essa linha ([09:34] Bruno).

## Decisão

O payload é montado e gravado já pronto no evento da outbox, no momento da inserção, formando um snapshot do pedido no instante da mudança de status. Se o pedido mudar depois, o evento continua refletindo o estado de quando o status mudou ([09:52] Larissa; [09:52] Diego; [09:52] Bruno).

O filtro de eventos é aplicado na inserção. Cada webhook mantém uma lista dos status que quer receber, e a inserção na outbox só ocorre se algum webhook ativo do cliente assina o novo status. Se nenhum webhook do cliente quer aquele status, o evento não é inserido ([09:33] Marcos; [09:34] Bruno; [09:34] Diego).

O conteúdo do snapshot é enxuto: identificadores do evento e do pedido, status anterior e novo, cliente e valor total do pedido, sem a lista de itens. O cliente que precisar de mais detalhe consulta o pedido depois ([09:43] Diego).

## Consequências

### Positivas

- O evento é um registro fiel do estado no momento da mudança, independentemente de alterações posteriores no pedido.
- O worker não precisa consultar o pedido para montar o conteúdo, o que o torna mais simples e reduz a leitura ao banco no envio.
- A tabela de outbox só cresce com eventos que alguém realmente vai receber.

### Negativas

- O payload é gravado na transação do pedido, aumentando um pouco o custo de escrita da mudança de status.
- Alterar um webhook depois da inserção não afeta os eventos já registrados, pois o filtro foi aplicado no momento da criação deles.
- Cada linha da outbox guarda uma cópia do conteúdo, ocupando mais espaço do que apenas uma referência.

### Trade-off

Gasta-se um pouco mais de trabalho e de espaço no momento da mudança de status em troca de fidelidade do evento e de uma outbox sem linhas inúteis. A equipe preferiu pagar esse custo na escrita, já dentro da transação, a lidar com divergências entre o evento e o estado real do pedido.

## Referências

- Transcrição: [09:33] Marcos; [09:34] Bruno; [09:34] Diego; [09:43] Diego; [09:44] Bruno; [09:51] Bruno; [09:52] Larissa; [09:52] Diego; [09:52] Bruno
- ADR relacionado: ADR-001 (transação em que o evento e o snapshot são gravados)

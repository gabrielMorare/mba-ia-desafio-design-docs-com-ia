# ADR-005: Entrega at-least-once com X-Event-Id para deduplicação no cliente

## Status

Aceito em 2026-12-09. Decidido na reunião técnica em [09:26] Larissa ("At-least-once com X-Event-Id pra dedup do lado do cliente. Decisão.").

## Contexto

Com retentativas (ADR-003) e um worker que pode falhar entre o envio e o registro do resultado, o mesmo evento pode chegar mais de uma vez ao cliente. É preciso definir a garantia de entrega que a plataforma oferece e como o cliente lida com repetições ([09:24] Diego).

A garantia mais forte, de entrega exatamente uma vez, exigiria coordenação entre os dois lados da comunicação ([09:25] Diego).

Os clientes que pediram a funcionalidade só querem saber se cada pedido deles mudou, e não pediram garantias além disso ([09:14] Marcos). Isso reduz a pressão por uma garantia mais forte do que a que o mercado pratica.

## Fatores de decisão

- Simplicidade de implementação e de operação para um time pequeno ([09:25] Diego).
- Alinhamento com o padrão de mercado, seguido por Stripe e GitHub ([09:25] Diego).
- Capacidade do cliente de reconhecer repetições com um identificador único por evento ([09:25] Bruno; [09:25] Diego).
- Clareza da documentação voltada ao cliente ([09:26] Marcos).
- Custo baixo de evolução: a garantia pode ser reavaliada depois sem refazer o desenho de entrega.

## Alternativas Consideradas

### Alternativa 1: Entrega exactly-once

Garantir que cada evento seja entregue e processado uma única vez.

Fonte: [09:25] Diego

Descartada porque exige coordenação dos dois lados e fica muito mais complexo. Diego avaliou que at-least-once com identificador de evento resolve 99% dos casos, e o padrão de mercado é at-least-once.

## Decisão

A plataforma garante entrega at-least-once. O mesmo evento pode ser recebido mais de uma vez, e o cliente deve estar preparado para isso ([09:24] Diego).

Cada evento recebe um UUID no momento em que entra na outbox, único por evento, enviado no cabeçalho `X-Event-Id`. Se o cliente recebe o mesmo evento duas vezes, deduplica pelo valor desse cabeçalho do lado dele ([09:25] Diego).

O produto documenta a necessidade de deduplicação de forma destacada no portal do desenvolvedor, voltado aos clientes ([09:26] Marcos).

## Consequências

### Positivas

- Nenhum evento é perdido silenciosamente: na dúvida, a plataforma reenvia.
- Retentativas e replay passam a ser seguros do ponto de vista da plataforma, pois repetir o envio é um comportamento previsto.
- Solução simples de implementar e coerente com o que grandes provedores de webhook praticam.
- O identificador único também serve como chave de correlação entre os componentes e o cliente.

### Negativas

- O cliente precisa implementar a deduplicação, o que transfere responsabilidade a ele ([09:25] Sofia).
- Integrações que ignorarem o identificador podem processar o mesmo evento duas vezes.
- Exige documentação clara e bem destacada para evitar erros de integração.

### Trade-off

Escolhe-se garantir que nenhum evento se perca, aceitando a possibilidade de duplicatas e empurrando a deduplicação ao cliente, em vez de assumir a complexidade de coordenar uma entrega exatamente uma vez. Sofia registrou que a decisão joga responsabilidade para o cliente, e Diego respondeu que é o padrão de mercado ([09:25] Sofia; [09:25] Diego).

## Referências

- Transcrição: [09:14] Marcos; [09:24] Diego; [09:25] Bruno; [09:25] Diego; [09:25] Sofia; [09:26] Marcos; [09:26] Larissa
- ADR relacionados: ADR-003 (retentativas que geram duplicatas) e ADR-004 (assinatura enviada junto do identificador)

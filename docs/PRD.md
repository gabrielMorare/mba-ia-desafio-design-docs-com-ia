### PRD: OMS Sistema de Webhooks de Notificação de Pedidos

- **Versão:** 1.0
- **Data:** 2026-12-09
- **Responsável:** gabrielMorare

Este documento diz o que o produto entrega e por quê. A arquitetura está no [RFC](RFC.md), cada decisão pontual nos [ADRs](adrs/README.md) e o contrato técnico (rotas, JSON, erros) no [FDD](FDD.md). Tudo que a reunião não fixou aparece como `Proposta (derivada de ...)` ou `Hipótese:`.

### Resumo e contexto

O OMS é a plataforma de pedidos B2B. Hoje ela não avisa ninguém quando o status de um pedido muda: os clientes precisam consultar a listagem de pedidos de tempos em tempos. Esta feature adiciona notificações por webhook de saída, para que o cliente receba um aviso assinado, em poucos segundos, sempre que o status de um pedido dele mudar ([09:00] Marcos; [09:02] Marcos).

O pedido veio de três clientes B2B, Atlas Comercial, MaxDistribuição e Nova Cargo, e a Atlas quer a entrega para fim de novembro ([09:00] Marcos; [09:45] Marcos). A estimativa da reunião é de três sprints, com a revisão de segurança incluída ([09:46] Larissa; [09:47] Larissa).

### Problema e motivação

Os três clientes consultam a listagem de pedidos repetidamente para descobrir se algo mudou, o que deixa a integração lenta e cara ([09:00] Marcos). Eles não pedem um tempo real estrito: qualquer notificação abaixo de 10 segundos já é tempo real para eles, desde que não precisem ficar atualizando manualmente ([09:02] Marcos).

A motivação de negócio é retenção. A Atlas ameaça migrar para um concorrente, e a entrega da notificação é o que ela pediu formalmente ([09:00] Marcos). Do lado técnico, a mudança de status não pode ficar mais lenta nem falhar por causa de um cliente fora do ar ([09:04] Bruno), então a notificação não pode ser parte da operação que muda o status.

### Público-alvo e cenários de uso

- **Sistema do cliente B2B (consumidor do webhook):** recebe a notificação e confere a assinatura. Como a entrega pode repetir um evento, ele precisa deduplicar pelo identificador do evento ([09:24] Diego; [09:25] Diego).
- **Usuário que representa o cliente:** cadastra, edita, remove e lista os webhooks pela API, autenticado no sistema, e consulta o histórico de entregas ([09:32] Marcos; [09:34] Marcos).
- **Administrador da plataforma:** reprocessa notificações que esgotaram as retentativas ([09:35] Diego; [09:36] Sofia).
- **Produto e documentação:** Marcos documenta a integração e o aviso sobre eventos repetidos no portal do desenvolvedor ([09:26] Marcos; [09:40] Marcos).

Cenários principais (ilustrativos; a reunião não liga cada cenário a um cliente específico):

1. Um cliente cadastra um endpoint e escolhe só os status SHIPPED e DELIVERED. Quando um pedido dela muda para um desses status, recebe a notificação em menos de 10 segundos ([09:33] Marcos; [09:02] Marcos).
2. O sistema de um cliente fica fora do ar por uma manutenção de duas horas. As retentativas cobrem a janela e a notificação é entregue quando ele volta ([09:16] Diego; [09:17] Diego).
3. Um cliente suspeita que uma secret vazou. Ele pede uma nova pela API e migra seus sistemas dentro de 24 horas, com a antiga ainda válida ([09:21] Sofia).

### Objetivos e métricas de sucesso

| ID | Objetivo | Métrica | Meta | Fonte |
|---|---|---|---|---|
| PRD-OBJ-01 | Notificar o cliente em tempo real | Tempo entre a mudança de status e a chegada da notificação | < 10 s | [09:02] Marcos |
| PRD-OBJ-02 | Manter a latência previsível | Intervalo de leitura dos eventos pendentes | 2 s (pior caso de espera de cerca de 2 s) | [09:10] Larissa |
| PRD-OBJ-03 | Não perder notificação por indisponibilidade curta do cliente | Retentativas após o envio inicial, nos intervalos 1m/5m/30m/2h/12h (cerca de 15 h) | 5 retentativas | [09:17] Larissa; [09:17] Diego |
| PRD-OBJ-04 | Nunca mudar o status sem registrar o evento | Mudanças de status confirmadas sem evento registrado | 0 casos | [09:40] Bruno; [09:41] Diego |
| PRD-OBJ-05 | Atender os clientes que fizeram o pedido formal | Clientes B2B notificados por webhook | 3 clientes (Atlas Comercial, MaxDistribuição, Nova Cargo) | [09:00] Marcos |
| PRD-OBJ-06 | Entregar no prazo combinado | Esforço estimado, com a revisão de segurança incluída | 3 sprints, para o prazo de fim de novembro | [09:46] Larissa; [09:45] Marcos |

### Escopo

#### Incluso

- Registro do evento de mudança de status junto com a própria mudança, sem afetar a transação de pedidos além da inserção do evento ([09:40] Bruno).
- Cadastro, edição, remoção e listagem de webhooks por cliente, com filtro por status ([09:33] Bruno; [09:33] Marcos).
- Entrega assinada do evento ao endpoint do cliente, com retentativas e reprocessamento manual ([09:20] Sofia; [09:17] Larissa; [09:18] Diego).
- Histórico das últimas 100 entregas de cada webhook ([09:34] Marcos).
- Rotação de secret pela API, com 24 horas de convivência da antiga ([09:21] Sofia).
- Limites de segurança: URL https e payload de até 64 KB ([09:23] Sofia; [09:24] Larissa).

#### Fora de escopo

- **PRD-OOS-01** Aviso por e-mail ao cliente quando o webhook falha. Fica para uma próxima fase, depois de medir o impacto ([09:37] Larissa; [09:38] Marcos).
- **PRD-OOS-02** Dashboard visual para o cliente acompanhar seus webhooks. Só haverá endpoints; o painel é projeto separado do time de frontend ([09:40] Larissa; [09:39] Marcos).
- **PRD-OOS-03** Rate limiting de envio por cliente. Fica como "observar e decidir depois" ([09:39] Larissa; [09:38] Diego).
- **PRD-OOS-04** Arquivamento das notificações entregues após cerca de 30 dias ([09:08] Diego).
- **PRD-OOS-05** Mais de um worker em paralelo e garantia de ordem global. A ordem vale só por pedido e enquanto houver um único worker ([09:12] Diego; [09:13] Larissa; [09:14] Marcos).
- **PRD-OOS-06** Webhooks de entrada: o cliente não envia eventos para a plataforma ([09:02] Marcos; [09:03] Sofia).
- **PRD-OOS-07** Garantia de entrega exactly-once. A garantia é at-least-once e o cliente deduplica ([09:25] Diego; [09:26] Larissa).
- **PRD-OOS-08** Restrição do cadastro de webhooks a papéis específicos. Por enquanto qualquer usuário autenticado pode; a regra pode endurecer depois ([09:36] Marcos; [09:37] Sofia).

### Requisitos funcionais

#### PRD-FR-01 Registrar o evento na mudança de status

Fonte: [09:40] Bruno; [09:41] Diego; [09:41] Bruno

- **Fluxo principal:** quando o status de um pedido muda, a plataforma registra o evento de notificação na mesma operação que atualiza o pedido e o histórico. Se a mudança for confirmada, o evento existe; se for desfeita, o evento também some ([09:06] Diego).
- **Fluxos alternativos e exceções:** se nenhum webhook ativo do cliente assina o novo status, o evento não é registrado ([09:34] Bruno). Se o registro do evento falhar, a mudança de status é desfeita ([09:40] Bruno).
- **Erros previstos:** falha ao registrar o evento resulta em erro interno na mudança de status, sem estado parcial. Códigos no FDD.
- **Prioridade:** Alta (base de toda a feature).

#### PRD-FR-02 Cadastrar webhook

Fonte: [09:31] Marcos; [09:32] Marcos; [09:32] Larissa; [09:21] Sofia

- **Fluxo principal:** o usuário autenticado informa o cliente, a URL e a lista de status desejados. A plataforma gera a secret do endpoint e a devolve somente nessa resposta ([09:31] Marcos). A secret é única por endpoint ([09:21] Sofia).
- **Fluxos alternativos e exceções:** o identificador do cliente vem na requisição, não do token de autenticação, porque o token representa o operador ([09:32] Bruno; [09:32] Larissa). Requisição sem autenticação é recusada.
- **Erros previstos:** dados inválidos, cliente inexistente e acesso não autenticado. Códigos e formatos no FDD.
- **Prioridade:** Alta.

#### PRD-FR-03 Exigir URL https

Fonte: [09:23] Sofia

- **Fluxo principal:** a URL do webhook só é aceita se usar https.
- **Fluxos alternativos e exceções:** uma URL http é recusada com erro de validação, tanto no cadastro quanto na edição ([09:23] Sofia).
- **Erros previstos:** erro de validação da URL. Código no FDD.
- **Prioridade:** Alta.

#### PRD-FR-04 Listar, editar e remover webhooks

Fonte: [09:33] Bruno; [09:36] Marcos; [09:37] Sofia

- **Fluxo principal:** o usuário lista os webhooks de um cliente, edita a URL, o estado ou os status assinados de um webhook e remove um webhook que não quer mais ([09:33] Bruno).
- **Fluxos alternativos e exceções:** qualquer usuário autenticado pode fazer essas operações por enquanto ([09:36] Marcos; [09:37] Sofia). Editar ou remover um webhook que não existe devolve erro de não encontrado.
- **Erros previstos:** webhook não encontrado e dados inválidos. Códigos no FDD.
- **Prioridade:** Alta.

#### PRD-FR-05 Filtrar eventos por status

Fonte: [09:33] Marcos; [09:34] Bruno; [09:34] Diego

- **Fluxo principal:** cada webhook declara a lista de status que quer ouvir, por exemplo apenas SHIPPED e DELIVERED. Só mudanças para esses status geram evento ([09:33] Marcos).
- **Fluxos alternativos e exceções:** o filtro é aplicado na hora de registrar o evento, e não no envio, para economizar linhas ([09:34] Bruno; [09:34] Diego). Se houver vários webhooks do mesmo cliente, o evento só é gerado para o que assina aquele status.
- **Erros previstos:** lista de status vazia ou com status inexistente é recusada como erro de validação.
- **Prioridade:** Alta.

#### PRD-FR-06 Entregar a notificação assinada

Fonte: [09:20] Sofia; [09:22] Sofia; [09:44] Diego; [09:44] Sofia; [09:45] Diego

- **Fluxo principal:** um worker, em processo separado da API, lê a cada 2 segundos os eventos pendentes mais antigos e envia cada um ao endpoint do cliente ([09:09] Diego; [09:11] Diego). O envio leva a assinatura HMAC-SHA256 do corpo, calculada com a secret do endpoint, e os cabeçalhos `X-Event-Id`, `X-Signature`, `X-Timestamp` e `X-Webhook-Id` ([09:22] Sofia; [09:44] Diego; [09:45] Diego).
- **Fluxos alternativos e exceções:** o envio que não recebe resposta em 10 segundos conta como falha e segue para retentativa ([09:42] Diego). O cliente pode receber o mesmo evento mais de uma vez, e o `X-Event-Id` serve para deduplicar ([09:24] Diego; [09:25] Diego).
- **Erros previstos:** endpoint fora do ar, resposta de erro e tempo esgotado são falhas de entrega tratadas pelo RF de retentativas.
- **Prioridade:** Alta.

#### PRD-FR-07 Conteúdo da notificação

Fonte: [09:43] Diego; [09:44] Bruno; [09:52] Larissa

- **Fluxo principal:** a notificação traz o identificador do evento, o tipo `order.status_changed`, o instante em formato ISO 8601, o pedido, seu número, o status anterior e o novo, o cliente e o valor total em centavos ([09:43] Diego).
- **Fluxos alternativos e exceções:** a notificação não inclui os itens do pedido, para manter o corpo enxuto. Quem quiser detalhes consulta o pedido depois ([09:43] Diego; [09:44] Bruno). O conteúdo é congelado no momento em que o evento é registrado, mesmo que o pedido mude em seguida ([09:52] Larissa; [09:52] Diego).
- **Erros previstos:** não se aplica a erro de usuário. O limite de tamanho está no RF de limite de payload.
- **Prioridade:** Alta.

#### PRD-FR-08 Retentativas e fila de falhas

Fonte: [09:15] Diego; [09:17] Larissa; [09:18] Diego

- **Fluxo principal:** quando a entrega falha, a plataforma tenta de novo com intervalos crescentes de 1 minuto, 5 minutos, 30 minutos, 2 horas e 12 horas, o que cobre cerca de 15 horas ([09:17] Diego; [09:17] Larissa). Interpretação adotada: o envio inicial mais 5 retentativas, mantida como questão em aberto no RFC.
- **Fluxos alternativos e exceções:** esgotadas as retentativas, o evento sai da fila principal e vai para uma tabela separada de falhas definitivas, com o conteúdo, o motivo e o instante ([09:18] Diego). A tentativa ilimitada foi descartada porque deixaria evento pendurado para sempre ([09:15] Diego).
- **Erros previstos:** falha definitiva fica registrada para reprocessamento, sem aviso automático ao cliente nesta fase.
- **Prioridade:** Alta.

#### PRD-FR-09 Consultar o histórico de entregas

Fonte: [09:34] Marcos

- **Fluxo principal:** o cliente consulta as últimas 100 entregas de um webhook, com resultado (sucesso ou falha), conteúdo enviado, resposta recebida e tempo de resposta ([09:34] Marcos).
- **Fluxos alternativos e exceções:** webhook sem entregas devolve lista vazia. Webhook inexistente devolve erro de não encontrado.
- **Erros previstos:** webhook não encontrado e acesso não autenticado. Códigos no FDD.
- **Prioridade:** Média.

#### PRD-FR-10 Reprocessar uma falha definitiva

Fonte: [09:18] Diego; [09:35] Diego; [09:36] Sofia; [09:36] Larissa

- **Fluxo principal:** um administrador pede o reprocessamento de uma falha definitiva e o evento volta para a fila como pendente ([09:18] Diego; [09:35] Diego).
- **Fluxos alternativos e exceções:** só o papel ADMIN pode fazer isso, reaproveitando o controle de papéis existente em `src/middlewares/auth.middleware.ts` ([09:36] Larissa). A plataforma registra quem fez o reprocessamento, para auditoria ([09:36] Sofia).
- **Erros previstos:** usuário sem o papel ADMIN recebe acesso negado; falha inexistente devolve não encontrado. Códigos no FDD.
- **Prioridade:** Alta.

#### PRD-FR-11 Rotacionar a secret

Fonte: [09:21] Sofia; [09:22] Sofia

- **Fluxo principal:** o cliente pede uma nova secret pela API. A nova passa a assinar os envios, e a antiga continua válida por 24 horas em paralelo, para ele migrar seus sistemas ([09:21] Sofia).
- **Fluxos alternativos e exceções:** passadas as 24 horas, a antiga deixa de valer ([09:21] Sofia). A reunião não definiu a rota desse pedido, e a proposta está no FDD, pendente de decisão no RFC.
- **Erros previstos:** webhook não encontrado e acesso não autenticado. Códigos no FDD.
- **Prioridade:** Alta.

#### PRD-FR-12 Limitar o tamanho do payload

Fonte: [09:23] Sofia; [09:24] Diego; [09:24] Larissa

- **Fluxo principal:** um evento cujo conteúdo passe de 64 KB não é enviado e gera erro, sem truncar ([09:23] Sofia; [09:24] Larissa).
- **Fluxos alternativos e exceções:** o limite é um requisito não funcional, não uma decisão de arquitetura separada ([09:24] Larissa). Na prática nenhum evento previsto chega perto do limite ([09:24] Diego).
- **Erros previstos:** conteúdo acima do limite. Código no FDD.
- **Prioridade:** Média.

### Requisitos não funcionais

#### Desempenho

- **PRD-NFR-01** Latência de notificação abaixo de 10 segundos ([09:02] Marcos).
- **PRD-NFR-02** Leitura dos eventos pendentes a cada 2 segundos, o que aceita até 2 segundos de espera no pior caso ([09:10] Larissa).
- **PRD-NFR-03** Tempo máximo de 10 segundos por chamada ao endpoint do cliente ([09:42] Diego).
- **PRD-NFR-04** Leitura em lotes pequenos e tabela de eventos indexada por estado e por data de criação ([09:08] Diego).

#### Segurança

- **PRD-NFR-05** Toda notificação é assinada com HMAC-SHA256 sobre o corpo, com secret única por endpoint ([09:22] Sofia; [09:21] Sofia).
- **PRD-NFR-06** A secret não aparece nos logs. O cliente já teve uma secret vazada em log de aplicação dele ([09:22] Diego).
- **PRD-NFR-07** TLS obrigatório: só URLs https ([09:23] Sofia).
- **PRD-NFR-08** O reprocessamento manual deixa registro de quem o executou ([09:36] Sofia).
- **PRD-NFR-09** Revisão de segurança de pelo menos 2 dias úteis antes do deploy ([09:46] Sofia; [09:49] Sofia).

#### Confiabilidade

- **PRD-NFR-10** Entrega at-least-once, com identificador único por evento para deduplicação no cliente ([09:24] Diego; [09:25] Diego).
- **PRD-NFR-11** Evento registrado de forma atômica com a mudança de status ([09:40] Bruno).
- **PRD-NFR-12** O worker roda separado da API, para que o reinício da API não o derrube ([09:11] Diego).

#### Escalabilidade e limitações conhecidas

- **PRD-NFR-13** Um único worker; a ordem de entrega vale só por pedido, com um único worker e sem falhas, e é registrada como limitação conhecida ([09:12] Diego; [09:13] Larissa). Uma retentativa pode inverter a ordem de dois eventos do mesmo pedido (análise do redator; ver FDD-RISK-03 no FDD).
- **PRD-NFR-14** Payload de até 64 KB ([09:24] Larissa).

#### Manutenibilidade e consistência

- **PRD-NFR-15** Reuso dos padrões do projeto: módulo por domínio, classe de erro comum, Pino, middleware de erro, validação Zod e UUID como identificador ([09:30] Larissa; [09:29] Bruno; [09:51] Larissa).
- **PRD-NFR-16** Nenhuma infraestrutura nova, como fila externa ([09:07] Larissa; [09:07] Diego).

### Arquitetura e abordagem

A visão completa está no [RFC](RFC.md). Em uma frase: a mudança de status grava o evento numa tabela do próprio MySQL, na mesma transação, e um worker separado lê essa tabela e faz as chamadas HTTP, com retentativas e uma fila de falhas definitivas. Não há fila externa nem processo extra além do worker ([09:06] Diego; [09:11] Diego). O ponto de integração com o código existente é o método de mudança de status em `src/modules/orders/order.service.ts`, descrito no FDD.

### Decisões e trade-offs principais

#### PRD-DEC-01 Decisão: gravar o evento no banco, na mesma transação do pedido

**Justificativa:** garante que não haja mudança de status sem evento nem evento sem mudança, e evita travar pedidos de outros clientes por causa de um endpoint lento ([09:04] Bruno; [09:06] Diego). Detalhe em [ADR-001](adrs/ADR-001-outbox-transacional-no-mysql.md).

**Trade-off:** a transação de mudança de status fica um pouco maior, e a tabela cresce até que o arquivamento seja tratado em outra fase ([09:08] Diego).

#### PRD-DEC-02 Decisão: worker separado lendo a tabela a cada 2 segundos

**Justificativa:** o MySQL não avisa processo externo, e 2 segundos atendem a meta de menos de 10 segundos ([09:09] Diego; [09:10] Marcos). Processo separado evita perder o worker se a API reiniciar ([09:11] Diego). Detalhe em [ADR-002](adrs/ADR-002-worker-separado-com-polling.md).

**Trade-off:** a notificação espera até 2 segundos, e a ordem de entrega só é garantida por pedido, com um único worker ([09:13] Larissa).

#### PRD-DEC-03 Decisão: retentativas com intervalos crescentes e fila de falhas

**Justificativa:** cobre indisponibilidades de algumas horas, como a manutenção planejada de duas horas de um cliente, sem deixar evento pendurado para sempre ([09:16] Diego; [09:15] Diego). Detalhe em [ADR-003](adrs/ADR-003-retry-com-backoff-e-dead-letter-queue.md).

**Trade-off:** um cliente fora do ar por mais de cerca de 15 horas só recebe o evento por reprocessamento manual de um administrador ([09:17] Marcos; [09:18] Diego).

#### PRD-DEC-04 Decisão: assinatura HMAC-SHA256 com secret por endpoint

**Justificativa:** o cliente precisa provar que a mensagem veio da plataforma e não foi alterada; com secret por endpoint, o vazamento de uma não expõe as demais ([09:19] Sofia; [09:21] Sofia). Detalhe em [ADR-004](adrs/ADR-004-assinatura-hmac-sha256-com-secret-por-endpoint.md).

**Trade-off:** o cliente precisa implementar a verificação, e a rotação exige uma janela de 24 horas com duas secrets válidas ([09:21] Sofia).

#### PRD-DEC-05 Decisão: entrega at-least-once com identificador de evento

**Justificativa:** é o padrão de mercado e resolve a grande maioria dos casos, sem a coordenação dos dois lados que outras garantias exigiriam ([09:25] Diego). Detalhe em [ADR-005](adrs/ADR-005-entrega-at-least-once-com-x-event-id.md).

**Trade-off:** o cliente passa a ser responsável por deduplicar ([09:25] Sofia). Por isso a documentação do portal destaca esse ponto ([09:26] Marcos).

#### PRD-DEC-06 Decisão: reaproveitar os padrões do projeto

**Justificativa:** o time é pequeno, e o módulo de webhooks segue a mesma estrutura dos demais, sem tecnologia nova ([09:30] Larissa; [09:29] Bruno). Detalhe em [ADR-006](adrs/ADR-006-reuso-dos-padroes-do-projeto.md).

**Trade-off:** o módulo herda as limitações dos padrões atuais, por exemplo a observabilidade restrita aos logs.

#### PRD-DEC-07 Decisão: congelar o conteúdo na hora do registro e filtrar na inserção

**Justificativa:** a notificação reflete o estado do pedido no momento da mudança, e eventos que ninguém quer não ocupam linha na tabela ([09:52] Larissa; [09:34] Bruno). Detalhe em [ADR-007](adrs/ADR-007-snapshot-do-payload-e-filtro-na-insercao.md).

**Trade-off:** o conteúdo é gravado no registro (mais espaço), e um webhook criado depois da mudança não recebe eventos antigos.

### Dependências

#### PRD-DEP-01 Sistema existente: fluxo de mudança de status

O registro do evento depende de uma alteração em `src/modules/orders/order.service.ts`, no método que muda o status, e das regras de `src/modules/orders/order.status.ts` ([09:40] Bruno; [09:41] Bruno).

#### PRD-DEP-02 Sistema existente: erros, autenticação e logs

A feature reaproveita as classes de erro de `src/shared/errors/http-errors.ts`, o controle de papéis de `src/middlewares/auth.middleware.ts` e o Pino de `src/shared/logger/index.ts` ([09:28] Bruno; [09:29] Bruno; [09:36] Larissa).

#### PRD-DEP-03 Infraestrutura: banco MySQL existente

As tabelas novas ficam no MySQL já usado pelo projeto, modeladas em `prisma/schema.prisma`; nenhuma fila externa é necessária ([09:07] Diego).

#### PRD-DEP-04 Equipe: revisão de segurança

A Sofia reserva pelo menos 2 dias úteis para revisar a assinatura e a geração de secret antes do deploy, e precisa ser agendada ([09:46] Sofia; [09:49] Sofia).

#### PRD-DEP-05 Produto: documentação no portal do desenvolvedor

O Marcos documenta a integração e o aviso sobre eventos repetidos no portal do desenvolvedor ([09:26] Marcos; [09:40] Marcos).

#### PRD-DEP-06 Clientes: preparo do lado do cliente

Os clientes precisam expor um endpoint https, verificar a assinatura e deduplicar pelo identificador do evento ([09:23] Sofia; [09:25] Diego).

### Riscos e mitigação

#### PRD-RISK-01 Prazo apertado para o fim de novembro

- **Probabilidade:** Média. A estimativa é de três sprints, incluindo a revisão de segurança, para um prazo pedido pelo cliente ([09:46] Larissa; [09:45] Marcos).
- **Impacto:** Alto. A Atlas ameaça migrar para um concorrente ([09:00] Marcos).
- **Mitigação:**
  - Marcos confirma o prazo com a Atlas e atualiza os clientes ([09:47] Marcos; [09:49] Marcos).
  - A revisão de segurança é agendada com antecedência ([09:49] Sofia).
  - Escopo cortado ao essencial, com o que foi adiado registrado em Fora de escopo.
- **Plano de contingência:** Proposta (derivada de [09:46] Larissa): se o prazo estourar, entregar primeiro o registro do evento, o worker e a entrega assinada, e deixar o histórico de entregas e a rotação de secret para o fim.

#### PRD-RISK-02 Cliente recebe o mesmo evento mais de uma vez

- **Probabilidade:** Alta, como em FDD-RISK-02. A garantia é at-least-once, então a repetição é esperada em falhas ([09:24] Diego). Detalhe técnico em FDD-RISK-02 do FDD.
- **Impacto:** Médio. Um cliente que não deduplica pode processar o mesmo pedido duas vezes ([09:25] Sofia).
- **Mitigação:**
  - Cada evento traz um identificador único em `X-Event-Id` ([09:25] Diego).
  - A documentação do portal destaca o aviso ([09:26] Marcos).
- **Plano de contingência:** Proposta (derivada de [09:25] Diego): se um cliente reportar duplicidade, o suporte usa o histórico de entregas para mostrar os envios repetidos e orienta a deduplicação.

#### PRD-RISK-03 Vazamento de secret

- **Probabilidade:** Média. Já houve cliente que vazou uma secret em log da própria aplicação ([09:22] Diego).
- **Impacto:** Alto. Quem tem a secret consegue forjar notificações para aquele endpoint ([09:19] Sofia).
- **Mitigação:**
  - Secret única por endpoint limita o dano a um endpoint ([09:21] Sofia).
  - Rotação pela API, com 24 horas de convivência ([09:21] Sofia).
  - Secret fora dos logs da plataforma e revisão de segurança antes do deploy ([09:46] Sofia).
- **Plano de contingência:** Proposta (derivada de [09:21] Sofia): o cliente rotaciona a secret imediatamente pela API e confere no histórico de entregas se houve envio suspeito.

#### PRD-RISK-04 Ordem de entrega limitada

- **Probabilidade:** Baixa (estimativa do redator, como em FDD-RISK-03). Uma retentativa pode fazer um evento posterior do mesmo pedido chegar antes do anterior que falhou (análise do redator); a reunião só garantiu a ordem por pedido com um único worker ([09:12] Diego). Detalhe técnico em FDD-RISK-03 do FDD.
- **Impacto:** Baixo. Os clientes nunca pediram ordem global, só saber se cada pedido mudou ([09:14] Marcos).
- **Mitigação:**
  - A limitação é documentada como conhecida ([09:13] Larissa).
  - Um único worker mantém a ordem por pedido no caso comum ([09:12] Diego).
- **Plano de contingência:** Hipótese: se algum cliente passar a exigir ordem estrita, reavaliar a estratégia do worker, como particionar por pedido ([09:13] Diego).

#### PRD-RISK-05 Carga no banco principal

- **Probabilidade:** Baixa a média (estimativa do redator, como em FDD-RISK-05). A leitura é em lotes pequenos e a tabela tem índices ([09:08] Diego). Detalhe técnico em FDD-RISK-05 do FDD.
- **Impacto:** Médio. A tabela de eventos fica no mesmo banco dos pedidos ([09:07] Diego).
- **Mitigação:**
  - Índices por estado e por data de criação ([09:08] Diego).
  - Filtro na inserção, que evita linhas sem interessado ([09:34] Bruno).
- **Plano de contingência:** Proposta (derivada de [09:08] Diego): se a tabela crescer demais, antecipar o arquivamento das notificações entregues, hoje adiado.

### Critérios de aceitação

- [ ] **PRD-AC-01** Dado um webhook ativo que assina SHIPPED, quando o status de um pedido do cliente muda para SHIPPED, então uma notificação assinada chega ao endpoint em menos de 10 segundos ([09:02] Marcos; [09:33] Marcos).
- [ ] **PRD-AC-02** Dado que o registro do evento falha, quando o status do pedido muda, então a mudança é desfeita e o status continua o anterior ([09:40] Bruno).
- [ ] **PRD-AC-03** Dado que nenhum webhook do cliente assina o novo status, quando o status muda, então nenhum evento é registrado ([09:34] Bruno).
- [ ] **PRD-AC-04** Dado o cadastro de um webhook com URL http, quando a requisição é enviada, então é recusada com erro de validação ([09:23] Sofia).
- [ ] **PRD-AC-05** Dado um cadastro válido, quando o webhook é criado, então a resposta traz a secret uma única vez e consultas posteriores não a trazem ([09:31] Marcos).
- [ ] **PRD-AC-06** Dado um endpoint que não responde em 10 segundos, quando o envio é feito, então conta como falha e entra na sequência de retentativas de 1m/5m/30m/2h/12h ([09:42] Diego; [09:17] Larissa).
- [ ] **PRD-AC-07** Dado um evento que esgotou as retentativas, quando a sequência termina, então o evento fica na tabela de falhas definitivas com o conteúdo, o motivo e o instante ([09:18] Diego).
- [ ] **PRD-AC-08** Dado um usuário com papel ADMIN, quando ele reprocessa uma falha definitiva, então o evento volta como pendente e o log registra quem agiu ([09:18] Diego; [09:36] Sofia).
- [ ] **PRD-AC-09** Dado um usuário sem o papel ADMIN, quando ele tenta reprocessar uma falha definitiva, então o acesso é negado ([09:36] Larissa).
- [ ] **PRD-AC-10** Dado um evento acima de 64 KB, quando o worker o processa, então não é enviado e gera erro, sem truncar ([09:24] Larissa).
- [ ] **PRD-AC-11** Dada uma secret rotacionada, quando passam menos de 24 horas, então assinaturas feitas com a antiga ainda são válidas, e depois disso deixam de ser ([09:21] Sofia).
- [ ] **PRD-AC-12** Dado um envio qualquer, quando o endpoint o recebe, então vêm os cabeçalhos `X-Event-Id`, `X-Signature`, `X-Timestamp` e `X-Webhook-Id` e o corpo não inclui itens do pedido ([09:44] Diego; [09:44] Sofia; [09:43] Diego).
- [ ] **PRD-AC-13** Dado um webhook com entregas, quando o histórico é consultado, então vêm as últimas 100, com resultado, conteúdo, resposta e tempo de resposta ([09:34] Marcos).

### Estratégia de testes e validação

A validação deste pacote é documental: o verificador `scripts/check-design-docs.mjs` confere seções, IDs, fontes `[hh:mm] Nome` reais, caminhos de código e valores técnicos, e cada fonte foi lida contra a transcrição. Como a feature ainda não foi implementada, os critérios de aceitação acima são a base para os testes futuros.

Proposta (derivada de [09:46] Larissa): na implementação, cobrir cada critério com testes de ponta a ponta, como a reunião previu ao estimar a integração no fluxo de pedidos, seguindo o padrão de testes já usado no projeto (`tests/setup.ts`). A homologação inclui a revisão de segurança de pelo menos 2 dias úteis ([09:46] Sofia) e a sessão de revisão do documento de design com Bruno e Diego antes do início do código ([09:50] Larissa).

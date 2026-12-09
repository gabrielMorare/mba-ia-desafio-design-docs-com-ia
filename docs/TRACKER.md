# Tracker de rastreabilidade

Cada linha liga um item dos documentos do pacote à sua origem: uma fala da reunião (`TRANSCRICAO`, com os `[hh:mm] Nome` em Localização) ou um arquivo do repositório (`CODIGO`, com o caminho em Localização). A fonte de cada linha é a mesma que o documento de origem cita para o item. As linhas `ADR-NNN-*` cobrem contexto (CTX), decisão (DEC) e alternativas descartadas (ALTn) de cada ADR.

Itens marcados como hipótese ou proposta nos documentos mantêm a marca no resumo; a fonte deles é o que sustenta a base da proposta, nunca uma decisão da reunião que não existiu.

| ID | Documento | Tipo | Conteúdo (resumo) | Fonte | Localização |
| --- | --- | --- | --- | --- | --- |
| PRD-OBJ-01 | docs/PRD.md | Objetivo | Notificar o cliente em tempo real; meta: < 10 s | TRANSCRICAO | [09:02] Marcos |
| PRD-OBJ-02 | docs/PRD.md | Objetivo | Manter a latência previsível; meta: 2 s (pior caso de espera de cerca de 2 s) | TRANSCRICAO | [09:10] Larissa |
| PRD-OBJ-03 | docs/PRD.md | Objetivo | Não perder notificação por indisponibilidade curta do cliente; meta: 5 retentativas | TRANSCRICAO | [09:17] Larissa; [09:17] Diego |
| PRD-OBJ-04 | docs/PRD.md | Objetivo | Nunca mudar o status sem registrar o evento; meta: 0 casos | TRANSCRICAO | [09:40] Bruno; [09:41] Diego |
| PRD-OBJ-05 | docs/PRD.md | Objetivo | Atender os clientes que fizeram o pedido formal; meta: 3 clientes (Atlas Comercial, MaxDistribuição, Nova Cargo) | TRANSCRICAO | [09:00] Marcos |
| PRD-OBJ-06 | docs/PRD.md | Objetivo | Entregar no prazo combinado; meta: 3 sprints, para o prazo de fim de novembro | TRANSCRICAO | [09:46] Larissa; [09:45] Marcos |
| PRD-OOS-01 | docs/PRD.md | Fora de escopo | Aviso por e-mail ao cliente quando o webhook falha. Fica para uma próxima fase, depois de medir o impacto | TRANSCRICAO | [09:37] Larissa; [09:38] Marcos |
| PRD-OOS-02 | docs/PRD.md | Fora de escopo | Dashboard visual para o cliente acompanhar seus webhooks. Só haverá endpoints; o painel é projeto separado do time de… | TRANSCRICAO | [09:40] Larissa; [09:39] Marcos |
| PRD-OOS-03 | docs/PRD.md | Fora de escopo | Rate limiting de envio por cliente. Fica como "observar e decidir depois" | TRANSCRICAO | [09:39] Larissa; [09:38] Diego |
| PRD-OOS-04 | docs/PRD.md | Fora de escopo | Arquivamento das notificações entregues após cerca de 30 dias | TRANSCRICAO | [09:08] Diego |
| PRD-OOS-05 | docs/PRD.md | Fora de escopo | Mais de um worker em paralelo e garantia de ordem global. A ordem vale só por pedido e enquanto houver um único worker | TRANSCRICAO | [09:12] Diego; [09:13] Larissa; [09:14] Marcos |
| PRD-OOS-06 | docs/PRD.md | Fora de escopo | Webhooks de entrada: o cliente não envia eventos para a plataforma | TRANSCRICAO | [09:02] Marcos; [09:03] Sofia |
| PRD-OOS-07 | docs/PRD.md | Fora de escopo | Garantia de entrega exactly-once. A garantia é at-least-once e o cliente deduplica | TRANSCRICAO | [09:25] Diego; [09:26] Larissa |
| PRD-OOS-08 | docs/PRD.md | Fora de escopo | Restrição do cadastro de webhooks a papéis específicos. Por enquanto qualquer usuário autenticado pode; a regra pode… | TRANSCRICAO | [09:36] Marcos; [09:37] Sofia |
| PRD-FR-01 | docs/PRD.md | Requisito funcional | Registrar o evento na mudança de status | TRANSCRICAO | [09:40] Bruno; [09:41] Diego; [09:41] Bruno |
| PRD-FR-02 | docs/PRD.md | Requisito funcional | Cadastrar webhook | TRANSCRICAO | [09:31] Marcos; [09:32] Marcos; [09:32] Larissa; [09:21] Sofia |
| PRD-FR-03 | docs/PRD.md | Requisito funcional | Exigir URL https | TRANSCRICAO | [09:23] Sofia |
| PRD-FR-04 | docs/PRD.md | Requisito funcional | Listar, editar e remover webhooks | TRANSCRICAO | [09:33] Bruno; [09:36] Marcos; [09:37] Sofia |
| PRD-FR-05 | docs/PRD.md | Requisito funcional | Filtrar eventos por status | TRANSCRICAO | [09:33] Marcos; [09:34] Bruno; [09:34] Diego |
| PRD-FR-06 | docs/PRD.md | Requisito funcional | Entregar a notificação assinada | TRANSCRICAO | [09:20] Sofia; [09:22] Sofia; [09:44] Diego; [09:44] Sofia; [09:45] Diego |
| PRD-FR-07 | docs/PRD.md | Requisito funcional | Conteúdo da notificação | TRANSCRICAO | [09:43] Diego; [09:44] Bruno; [09:52] Larissa |
| PRD-FR-08 | docs/PRD.md | Requisito funcional | Retentativas e fila de falhas | TRANSCRICAO | [09:15] Diego; [09:17] Larissa; [09:18] Diego |
| PRD-FR-09 | docs/PRD.md | Requisito funcional | Consultar o histórico de entregas | TRANSCRICAO | [09:34] Marcos |
| PRD-FR-10 | docs/PRD.md | Requisito funcional | Reprocessar uma falha definitiva | TRANSCRICAO | [09:18] Diego; [09:35] Diego; [09:36] Sofia; [09:36] Larissa |
| PRD-FR-11 | docs/PRD.md | Requisito funcional | Rotacionar a secret | TRANSCRICAO | [09:21] Sofia; [09:22] Sofia |
| PRD-FR-12 | docs/PRD.md | Requisito funcional | Limitar o tamanho do payload | TRANSCRICAO | [09:23] Sofia; [09:24] Diego; [09:24] Larissa |
| PRD-NFR-01 | docs/PRD.md | Requisito não funcional | Latência de notificação abaixo de 10 segundos | TRANSCRICAO | [09:02] Marcos |
| PRD-NFR-02 | docs/PRD.md | Requisito não funcional | Leitura dos eventos pendentes a cada 2 segundos, o que aceita até 2 segundos de espera no pior caso | TRANSCRICAO | [09:10] Larissa |
| PRD-NFR-03 | docs/PRD.md | Requisito não funcional | Tempo máximo de 10 segundos por chamada ao endpoint do cliente | TRANSCRICAO | [09:42] Diego |
| PRD-NFR-04 | docs/PRD.md | Requisito não funcional | Leitura em lotes pequenos e tabela de eventos indexada por estado e por data de criação | TRANSCRICAO | [09:08] Diego |
| PRD-NFR-05 | docs/PRD.md | Requisito não funcional | Toda notificação é assinada com HMAC-SHA256 sobre o corpo, com secret única por endpoint | TRANSCRICAO | [09:22] Sofia; [09:21] Sofia |
| PRD-NFR-06 | docs/PRD.md | Requisito não funcional | A secret não aparece nos logs. O cliente já teve uma secret vazada em log de aplicação dele | TRANSCRICAO | [09:22] Diego |
| PRD-NFR-07 | docs/PRD.md | Requisito não funcional | TLS obrigatório: só URLs https | TRANSCRICAO | [09:23] Sofia |
| PRD-NFR-08 | docs/PRD.md | Requisito não funcional | O reprocessamento manual deixa registro de quem o executou | TRANSCRICAO | [09:36] Sofia |
| PRD-NFR-09 | docs/PRD.md | Requisito não funcional | Revisão de segurança de pelo menos 2 dias úteis antes do deploy | TRANSCRICAO | [09:46] Sofia; [09:49] Sofia |
| PRD-NFR-10 | docs/PRD.md | Requisito não funcional | Entrega at-least-once, com identificador único por evento para deduplicação no cliente | TRANSCRICAO | [09:24] Diego; [09:25] Diego |
| PRD-NFR-11 | docs/PRD.md | Requisito não funcional | Evento registrado de forma atômica com a mudança de status | TRANSCRICAO | [09:40] Bruno |
| PRD-NFR-12 | docs/PRD.md | Requisito não funcional | O worker roda separado da API, para que o reinício da API não o derrube | TRANSCRICAO | [09:11] Diego |
| PRD-NFR-13 | docs/PRD.md | Requisito não funcional | Um único worker; a ordem de entrega vale só por pedido, com um único worker e sem falhas (retentativa pode inverter, análise do redator), e é registrada como limitação conhecida | TRANSCRICAO | [09:12] Diego; [09:13] Larissa |
| PRD-NFR-14 | docs/PRD.md | Requisito não funcional | Payload de até 64 KB | TRANSCRICAO | [09:24] Larissa |
| PRD-NFR-15 | docs/PRD.md | Requisito não funcional | Reuso dos padrões do projeto: módulo por domínio, classe de erro comum, Pino, middleware de erro, validação Zod e UUID… | TRANSCRICAO | [09:30] Larissa; [09:29] Bruno; [09:51] Larissa |
| PRD-NFR-16 | docs/PRD.md | Requisito não funcional | Nenhuma infraestrutura nova, como fila externa | TRANSCRICAO | [09:07] Larissa; [09:07] Diego |
| PRD-DEC-01 | docs/PRD.md | Decisão | Decisão: gravar o evento no banco, na mesma transação do pedido | TRANSCRICAO | [09:04] Bruno; [09:06] Diego; [09:08] Diego |
| PRD-DEC-02 | docs/PRD.md | Decisão | Decisão: worker separado lendo a tabela a cada 2 segundos | TRANSCRICAO | [09:09] Diego; [09:10] Marcos; [09:11] Diego; [09:13] Larissa |
| PRD-DEC-03 | docs/PRD.md | Decisão | Decisão: retentativas com intervalos crescentes e fila de falhas | TRANSCRICAO | [09:16] Diego; [09:15] Diego; [09:17] Marcos; [09:18] Diego |
| PRD-DEC-04 | docs/PRD.md | Decisão | Decisão: assinatura HMAC-SHA256 com secret por endpoint | TRANSCRICAO | [09:19] Sofia; [09:21] Sofia |
| PRD-DEC-05 | docs/PRD.md | Decisão | Decisão: entrega at-least-once com identificador de evento | TRANSCRICAO | [09:25] Diego; [09:25] Sofia; [09:26] Marcos |
| PRD-DEC-06 | docs/PRD.md | Decisão | Decisão: reaproveitar os padrões do projeto | TRANSCRICAO | [09:30] Larissa; [09:29] Bruno |
| PRD-DEC-07 | docs/PRD.md | Decisão | Decisão: congelar o conteúdo na hora do registro e filtrar na inserção | TRANSCRICAO | [09:52] Larissa; [09:34] Bruno |
| PRD-DEP-01 | docs/PRD.md | Dependência | Sistema existente: fluxo de mudança de status | TRANSCRICAO | [09:40] Bruno; [09:41] Bruno |
| PRD-DEP-02 | docs/PRD.md | Dependência | Sistema existente: erros, autenticação e logs | TRANSCRICAO | [09:28] Bruno; [09:29] Bruno; [09:36] Larissa |
| PRD-DEP-03 | docs/PRD.md | Dependência | Infraestrutura: banco MySQL existente | TRANSCRICAO | [09:07] Diego |
| PRD-DEP-04 | docs/PRD.md | Dependência | Equipe: revisão de segurança | TRANSCRICAO | [09:46] Sofia; [09:49] Sofia |
| PRD-DEP-05 | docs/PRD.md | Dependência | Produto: documentação no portal do desenvolvedor | TRANSCRICAO | [09:26] Marcos; [09:40] Marcos |
| PRD-DEP-06 | docs/PRD.md | Dependência | Clientes: preparo do lado do cliente | TRANSCRICAO | [09:23] Sofia; [09:25] Diego |
| PRD-RISK-01 | docs/PRD.md | Risco | Prazo apertado para o fim de novembro | TRANSCRICAO | [09:46] Larissa; [09:45] Marcos; [09:00] Marcos; [09:47] Marcos; [09:49] Marcos; [09:49] Sofia |
| PRD-RISK-02 | docs/PRD.md | Risco | Cliente recebe o mesmo evento mais de uma vez | TRANSCRICAO | [09:24] Diego; [09:25] Sofia; [09:25] Diego; [09:26] Marcos |
| PRD-RISK-03 | docs/PRD.md | Risco | Vazamento de secret | TRANSCRICAO | [09:22] Diego; [09:19] Sofia; [09:21] Sofia; [09:46] Sofia |
| PRD-RISK-04 | docs/PRD.md | Risco | Ordem de entrega limitada | TRANSCRICAO | [09:12] Diego; [09:14] Marcos; [09:13] Larissa; [09:13] Diego |
| PRD-RISK-05 | docs/PRD.md | Risco | Carga no banco principal | TRANSCRICAO | [09:08] Diego; [09:07] Diego; [09:34] Bruno |
| PRD-AC-01 | docs/PRD.md | Critério de aceite | Dado um webhook ativo que assina SHIPPED, quando o status de um pedido do cliente muda para SHIPPED, então uma… | TRANSCRICAO | [09:02] Marcos; [09:33] Marcos |
| PRD-AC-02 | docs/PRD.md | Critério de aceite | Dado que o registro do evento falha, quando o status do pedido muda, então a mudança é desfeita e o status continua o… | TRANSCRICAO | [09:40] Bruno |
| PRD-AC-03 | docs/PRD.md | Critério de aceite | Dado que nenhum webhook do cliente assina o novo status, quando o status muda, então nenhum evento é registrado | TRANSCRICAO | [09:34] Bruno |
| PRD-AC-04 | docs/PRD.md | Critério de aceite | Dado o cadastro de um webhook com URL http, quando a requisição é enviada, então é recusada com erro de validação | TRANSCRICAO | [09:23] Sofia |
| PRD-AC-05 | docs/PRD.md | Critério de aceite | Dado um cadastro válido, quando o webhook é criado, então a resposta traz a secret uma única vez e consultas… | TRANSCRICAO | [09:31] Marcos |
| PRD-AC-06 | docs/PRD.md | Critério de aceite | Dado um endpoint que não responde em 10 segundos, quando o envio é feito, então conta como falha e entra na sequência… | TRANSCRICAO | [09:42] Diego; [09:17] Larissa |
| PRD-AC-07 | docs/PRD.md | Critério de aceite | Dado um evento que esgotou as retentativas, quando a sequência termina, então o evento fica na tabela de falhas… | TRANSCRICAO | [09:18] Diego |
| PRD-AC-08 | docs/PRD.md | Critério de aceite | Dado um usuário com papel ADMIN, quando ele reprocessa uma falha definitiva, então o evento volta como pendente e o log… | TRANSCRICAO | [09:18] Diego; [09:36] Sofia |
| PRD-AC-09 | docs/PRD.md | Critério de aceite | Dado um usuário sem o papel ADMIN, quando ele tenta reprocessar uma falha definitiva, então o acesso é negado | TRANSCRICAO | [09:36] Larissa |
| PRD-AC-10 | docs/PRD.md | Critério de aceite | Dado um evento acima de 64 KB, quando o worker o processa, então não é enviado e gera erro, sem truncar | TRANSCRICAO | [09:24] Larissa |
| PRD-AC-11 | docs/PRD.md | Critério de aceite | Dada uma secret rotacionada, quando passam menos de 24 horas, então assinaturas feitas com a antiga ainda são válidas,… | TRANSCRICAO | [09:21] Sofia |
| PRD-AC-12 | docs/PRD.md | Critério de aceite | Dado um envio qualquer, quando o endpoint o recebe, então vêm os cabeçalhos X-Event-Id, X-Signature, X-Timestamp e… | TRANSCRICAO | [09:44] Diego; [09:44] Sofia; [09:43] Diego |
| PRD-AC-13 | docs/PRD.md | Critério de aceite | Dado um webhook com entregas, quando o histórico é consultado, então vêm as últimas 100, com resultado, conteúdo,… | TRANSCRICAO | [09:34] Marcos |
| RFC-PROP-01 | docs/RFC.md | Proposta técnica | Outbox transacional no MySQL | TRANSCRICAO | [09:06] Diego; [09:40] Bruno; [09:41] Bruno |
| RFC-PROP-02 | docs/RFC.md | Proposta técnica | Worker separado com polling de 2 segundos | TRANSCRICAO | [09:09] Diego; [09:11] Diego; [09:42] Diego; [09:12] Diego; [09:13] Larissa |
| RFC-PROP-03 | docs/RFC.md | Proposta técnica | Retentativas com backoff e dead letter queue | TRANSCRICAO | [09:17] Diego; [09:18] Diego; [09:36] Larissa |
| RFC-PROP-04 | docs/RFC.md | Proposta técnica | Assinatura HMAC-SHA256 com secret por endpoint | TRANSCRICAO | [09:22] Sofia; [09:31] Marcos |
| RFC-PROP-05 | docs/RFC.md | Proposta técnica | Entrega at-least-once com identificador de evento | TRANSCRICAO | [09:24] Diego; [09:25] Diego |
| RFC-PROP-06 | docs/RFC.md | Proposta técnica | Reuso dos padrões do projeto | TRANSCRICAO | [09:30] Larissa; [09:51] Larissa |
| RFC-PROP-07 | docs/RFC.md | Proposta técnica | Snapshot do payload e filtro na inserção | TRANSCRICAO | [09:34] Bruno; [09:52] Larissa |
| RFC-ALT-01 | docs/RFC.md | Alternativa descartada | Disparo HTTP síncrono no serviço de pedidos | TRANSCRICAO | [09:04] Bruno; [09:06] Diego |
| RFC-ALT-02 | docs/RFC.md | Alternativa descartada | Redis Streams ou fila externa | TRANSCRICAO | [09:07] Larissa; [09:07] Diego |
| RFC-ALT-03 | docs/RFC.md | Alternativa descartada | Retry indefinido ou apenas 3 tentativas | TRANSCRICAO | [09:15] Diego; [09:16] Bruno; [09:16] Diego |
| RFC-ALT-04 | docs/RFC.md | Alternativa descartada | Secret global da plataforma | TRANSCRICAO | [09:21] Sofia; [09:22] Diego |
| RFC-ALT-05 | docs/RFC.md | Alternativa descartada | Entrega exactly-once | TRANSCRICAO | [09:25] Diego |
| RFC-OQ-01 | docs/RFC.md | Questão em aberto | Semântica exata de "5 tentativas" | TRANSCRICAO | [09:17] Diego; [09:48] Larissa |
| RFC-OQ-02 | docs/RFC.md | Questão em aberto | Onde fica o identificador do cliente | TRANSCRICAO | [09:32] Larissa; [09:33] Bruno |
| RFC-OQ-03 | docs/RFC.md | Questão em aberto | Rota da rotação de secret | TRANSCRICAO | [09:21] Sofia |
| RFC-OQ-04 | docs/RFC.md | Questão em aberto | Entrega com vários webhooks por cliente | TRANSCRICAO | [09:25] Diego; [09:34] Bruno; [09:44] Sofia |
| RFC-OQ-05 | docs/RFC.md | Questão em aberto | Estados da outbox e eventos presos | TRANSCRICAO | [09:08] Diego; [09:11] Diego |
| RFC-OQ-06 | docs/RFC.md | Questão em aberto | Rate limiting de saída | TRANSCRICAO | [09:38] Diego; [09:39] Larissa |
| RFC-OQ-07 | docs/RFC.md | Questão em aberto | Escalar para vários workers | TRANSCRICAO | [09:13] Diego; [09:13] Larissa |
| RFC-OQ-08 | docs/RFC.md | Questão em aberto | Permissão do CRUD e aviso por e-mail | TRANSCRICAO | [09:37] Sofia; [09:37] Larissa |
| RFC-RISK-01 | docs/RFC.md | Risco | Ordem de entrega limitada | TRANSCRICAO | [09:13] Larissa; [09:14] Marcos |
| RFC-RISK-02 | docs/RFC.md | Risco | Eventos duplicados no cliente | TRANSCRICAO | [09:25] Sofia; [09:26] Marcos |
| RFC-RISK-03 | docs/RFC.md | Risco | Vazamento de secret | TRANSCRICAO | [09:22] Diego; [09:46] Sofia |
| RFC-RISK-04 | docs/RFC.md | Risco | Prazo apertado | TRANSCRICAO | [09:45] Marcos; [09:46] Larissa; [09:46] Sofia; [09:49] Sofia |
| RFC-RISK-05 | docs/RFC.md | Risco | Carga no banco principal | TRANSCRICAO | [09:07] Bruno; [09:08] Diego |
| FDD-FLX-01 | docs/FDD.md | Fluxo | Publicação do evento na outbox dentro da transação | TRANSCRICAO | [09:06] Diego; [09:40] Bruno; [09:41] Bruno; [09:41] Diego; [09:52] Larissa |
| FDD-FLX-02 | docs/FDD.md | Fluxo | Processamento pelo worker | TRANSCRICAO | [09:08] Diego; [09:09] Diego; [09:11] Larissa; [09:11] Diego; [09:42] Diego; [09:44] Diego |
| FDD-FLX-03 | docs/FDD.md | Fluxo | Retry com backoff e transições de status da outbox | TRANSCRICAO | [09:08] Diego; [09:15] Diego; [09:17] Diego; [09:17] Larissa; [09:18] Diego |
| FDD-FLX-04 | docs/FDD.md | Fluxo | Dead letter e replay manual | TRANSCRICAO | [09:18] Diego; [09:19] Larissa; [09:35] Diego; [09:36] Sofia; [09:36] Larissa |
| FDD-FLX-05 | docs/FDD.md | Fluxo | Cadastro e rotação de secret | TRANSCRICAO | [09:21] Sofia; [09:22] Sofia; [09:31] Marcos; [09:44] Diego |
| FDD-CONTRATO-01 | docs/FDD.md | Contrato público | POST /api/v1/customers/:customerId/webhooks | TRANSCRICAO | [09:31] Marcos; [09:32] Larissa; [09:33] Bruno; [09:36] Marcos; [09:37] Sofia; [09:23] Sofia |
| FDD-CONTRATO-02 | docs/FDD.md | Contrato público | GET /api/v1/customers/:customerId/webhooks | TRANSCRICAO | [09:33] Bruno; [09:37] Sofia |
| FDD-CONTRATO-03 | docs/FDD.md | Contrato público | PATCH /api/v1/webhooks/:id | TRANSCRICAO | [09:33] Bruno; [09:33] Marcos; [09:37] Sofia |
| FDD-CONTRATO-04 | docs/FDD.md | Contrato público | DELETE /api/v1/webhooks/:id | TRANSCRICAO | [09:33] Bruno; [09:37] Sofia; [09:34] Marcos |
| FDD-CONTRATO-05 | docs/FDD.md | Contrato público | GET /api/v1/webhooks/:id/deliveries | TRANSCRICAO | [09:34] Marcos; [09:37] Sofia |
| FDD-CONTRATO-06 | docs/FDD.md | Contrato público | POST /api/v1/webhooks/:id/rotate-secret | TRANSCRICAO | [09:21] Sofia; [09:22] Sofia; [09:37] Sofia |
| FDD-CONTRATO-07 | docs/FDD.md | Contrato público | POST /api/v1/admin/webhooks/dead-letter/:id/replay | TRANSCRICAO | [09:18] Diego; [09:35] Diego; [09:36] Sofia; [09:36] Larissa |
| FDD-CONTRATO-08 | docs/FDD.md | Contrato público | POST {url do cliente} | TRANSCRICAO | [09:43] Diego; [09:44] Diego; [09:44] Sofia; [09:42] Diego; [09:22] Sofia; [09:23] Sofia; [09:25] Diego; [09:24] Larissa |
| FDD-ERR-01 | docs/FDD.md | Erro previsto | WEBHOOK_NOT_FOUND: Webhook inexistente ou removido nas rotas por id (edição, remoção, deliveries, rotação) | TRANSCRICAO | [09:28] Bruno |
| FDD-ERR-02 | docs/FDD.md | Erro previsto | WEBHOOK_INVALID_URL: URL do cadastro ou da edição que não usa https | TRANSCRICAO | [09:23] Sofia; [09:28] Bruno |
| FDD-ERR-03 | docs/FDD.md | Erro previsto | WEBHOOK_SECRET_REQUIRED: reservado (citado na reunião), sem gatilho nesta fase | TRANSCRICAO | [09:28] Bruno |
| FDD-ERR-04 | docs/FDD.md | Erro previsto | WEBHOOK_DEAD_LETTER_NOT_FOUND: Replay de entrada da dead letter inexistente | TRANSCRICAO | [09:35] Diego |
| FDD-ERR-05 | docs/FDD.md | Erro previsto | WEBHOOK_DELIVERY_TIMEOUT: O endpoint do cliente não respondeu em 10 s | TRANSCRICAO | [09:42] Diego |
| FDD-ERR-06 | docs/FDD.md | Erro previsto | WEBHOOK_DELIVERY_FAILED: Resposta fora de 2xx ou erro de rede ao chamar o endpoint | TRANSCRICAO | [09:42] Diego |
| FDD-ERR-07 | docs/FDD.md | Erro previsto | WEBHOOK_PAYLOAD_TOO_LARGE: Payload acima de 64 KB | TRANSCRICAO | [09:23] Sofia; [09:24] Larissa |
| FDD-RES-01 | docs/FDD.md | Resiliência | Timeout: cada chamada HTTP do worker tem timeout de 10 segundos; estourar o tempo é falha e entra no retry | TRANSCRICAO | [09:42] Diego |
| FDD-RES-02 | docs/FDD.md | Resiliência | Backoff: falha transitória reagenda a linha para 1m/5m/30m/2h/12h depois, em até 5 retentativas após o envio inicial | TRANSCRICAO | [09:17] Diego |
| FDD-RES-03 | docs/FDD.md | Resiliência | Dead letter: esgotadas as retentativas, a linha vai para falhou e uma entrada é gravada em webhook_dead_letter, com… | TRANSCRICAO | [09:18] Diego; [09:36] Larissa |
| FDD-RES-04 | docs/FDD.md | Resiliência | Fallback: não há canal alternativo de aviso ao cliente; o aviso por e-mail ficou para a próxima fase, e o recurso de… | TRANSCRICAO | [09:37] Larissa; [09:43] Diego |
| FDD-RES-05 | docs/FDD.md | Resiliência | Invariantes: (a) evento e mudança de status são atômicos; (b) o snapshot do payload não muda depois da inserção; (c) a… | TRANSCRICAO | [09:52] Larissa; [09:24] Diego; [09:12] Diego; [09:13] Larissa |
| FDD-RES-06 | docs/FDD.md | Resiliência | Linha presa em processando: Hipótese: se o worker cair depois de marcar a linha como processando e antes de registrar o… | TRANSCRICAO | [09:11] Diego |
| FDD-RES-07 | docs/FDD.md | Resiliência | Encerramento ordenado: o worker trata SIGINT e SIGTERM como src/server.ts: para de aceitar novos ciclos, deixa o lote… | CODIGO | src/server.ts |
| FDD-RES-08 | docs/FDD.md | Resiliência | Isolamento de processo: o worker roda fora da API, então reiniciar a API não perde o worker, e a lentidão do cliente… | TRANSCRICAO | [09:11] Diego; [09:04] Bruno |
| FDD-OBS-01 | docs/FDD.md | Observabilidade | Hipótese: sem biblioteca de métricas hoje, os indicadores abaixo são obtidos inicialmente por contagem nas tabelas… | CODIGO | package.json |
| FDD-OBS-02 | docs/FDD.md | Observabilidade | Hipótese: taxa de falha por endpoint, derivada de webhook_deliveries, para identificar cliente com problema de forma… | TRANSCRICAO | [09:37] Larissa |
| FDD-OBS-03 | docs/FDD.md | Observabilidade | Os logs usam o Pino existente, no formato JSON do projeto, com mensagem em snake_case como http_request e… | CODIGO | src/shared/logger/index.ts |
| FDD-OBS-04 | docs/FDD.md | Observabilidade | O webhook_replayed é o log de auditoria que registra quem fez o replay | TRANSCRICAO | [09:36] Sofia |
| FDD-OBS-05 | docs/FDD.md | Observabilidade | A secret, a secret anterior e o valor de X-Signature nunca são logados: os campos secret e previousSecret entram nos… | TRANSCRICAO | [09:22] Diego |
| FDD-OBS-06 | docs/FDD.md | Observabilidade | O eventId correlaciona a linha de log da API (webhook_outbox_enqueued, que carrega o requestId) com as linhas do… | CODIGO | src/middlewares/request-logger.middleware.ts |
| FDD-OBS-07 | docs/FDD.md | Observabilidade | Hipótese: sem OpenTelemetry no projeto, o rastreamento é por correlação de logs: requestId na API e eventId entre API e… | CODIGO | package.json |
| FDD-OBS-08 | docs/FDD.md | Observabilidade | Proposta: alertas operacionais, sem ferramenta definida, sobre a idade da linha pendente mais antiga acima de 10 s, entradas novas na dead letter e linhas presas em processando | TRANSCRICAO | [09:02] Marcos; [09:18] Diego; [09:11] Diego |
| FDD-INT-01 | docs/FDD.md | Integração com o sistema existente | Reuso/alteração de src/modules/orders/order.service.ts: Único ponto crítico de alteração: o changeStatus (método nas linhas 126 a 179; transação nas linhas 131 a 178) passa a chamar publishWebhookEvent… | CODIGO | src/modules/orders/order.service.ts |
| FDD-INT-02 | docs/FDD.md | Integração com o sistema existente | Reuso/alteração de src/modules/orders/order.status.ts: Reutilizado sem alteração: canTransition já garante que só… | CODIGO | src/modules/orders/order.status.ts |
| FDD-INT-03 | docs/FDD.md | Integração com o sistema existente | Reuso/alteração de src/shared/errors/http-errors.ts: Reutilizado: BadRequestError, UnprocessableEntityError e… | CODIGO | src/shared/errors/http-errors.ts |
| FDD-INT-04 | docs/FDD.md | Integração com o sistema existente | Reuso/alteração de src/middlewares/error.middleware.ts: Sem alteração: serializa AppError com code, message e details,… | CODIGO | src/middlewares/error.middleware.ts |
| FDD-INT-05 | docs/FDD.md | Integração com o sistema existente | Reuso/alteração de src/middlewares/auth.middleware.ts: Reutilizado: authenticate em todas as rotas de webhook e… | CODIGO | src/middlewares/auth.middleware.ts |
| FDD-INT-06 | docs/FDD.md | Integração com o sistema existente | Reuso/alteração de src/middlewares/validate.middleware.ts: Reutilizado para body e params dos schemas novos (URL, lista… | CODIGO | src/middlewares/validate.middleware.ts |
| FDD-INT-07 | docs/FDD.md | Integração com o sistema existente | Reuso/alteração de src/shared/logger/index.ts: Alterado de forma mínima: *.secret e *.previousSecret entram em… | CODIGO | src/shared/logger/index.ts |
| FDD-INT-08 | docs/FDD.md | Integração com o sistema existente | Reuso/alteração de src/middlewares/request-logger.middleware.ts: Reutilizado sem alteração: o requestId do log de… | CODIGO | src/middlewares/request-logger.middleware.ts |
| FDD-INT-09 | docs/FDD.md | Integração com o sistema existente | Reuso/alteração de src/config/env.ts: Alterado: recebe as variáveis do worker (intervalo de polling, timeout, lote,… | CODIGO | src/config/env.ts |
| FDD-INT-10 | docs/FDD.md | Integração com o sistema existente | Reuso/alteração de src/config/database.ts: Reutilizado: o worker importa o mesmo módulo, que cria um PrismaClient… | CODIGO | src/config/database.ts |
| FDD-INT-11 | docs/FDD.md | Integração com o sistema existente | Reuso/alteração de src/server.ts: Molde do novo src/worker.ts (a criar): bootstrap, tratamento de SIGINT e SIGTERM e… | CODIGO | src/server.ts |
| FDD-INT-12 | docs/FDD.md | Integração com o sistema existente | Reuso/alteração de src/app.ts: Alterado: buildControllers instancia WebhookRepository, WebhookService e… | CODIGO | src/app.ts |
| FDD-INT-13 | docs/FDD.md | Integração com o sistema existente | Reuso/alteração de src/routes/index.ts: Alterado: o tipo Controllers ganha o controller de webhooks e buildApiRouter… | CODIGO | src/routes/index.ts |
| FDD-INT-14 | docs/FDD.md | Integração com o sistema existente | Reuso/alteração de prisma/schema.prisma: Alterado: recebe os models e o enum do modelo de dados e uma relação inversa… | CODIGO | prisma/schema.prisma |
| FDD-INT-15 | docs/FDD.md | Integração com o sistema existente | Reuso/alteração de tests/setup.ts: Alterado: o beforeEach passa a limpar as quatro tabelas novas, antes de customer e… | CODIGO | tests/setup.ts |
| FDD-AC-01 | docs/FDD.md | Critério de aceite | Mudar o status de um pedido cujo cliente tem um webhook ativo assinando o novo status grava uma linha pendente na… | TRANSCRICAO | [09:40] Bruno |
| FDD-AC-02 | docs/FDD.md | Critério de aceite | Quando nenhum webhook ativo do cliente assina o novo status, nenhuma linha é gravada na outbox | TRANSCRICAO | [09:34] Bruno |
| FDD-AC-03 | docs/FDD.md | Critério de aceite | Com dois webhooks assinando o mesmo status, a outbox recebe duas linhas com o mesmo event_id, e cada envio leva o… | TRANSCRICAO | [09:25] Diego; [09:34] Bruno; [09:44] Sofia |
| FDD-AC-04 | docs/FDD.md | Critério de aceite | O worker roda por npm run worker, em processo separado da API, com ciclo de 2 segundos | TRANSCRICAO | [09:09] Diego; [09:11] Larissa |
| FDD-AC-05 | docs/FDD.md | Critério de aceite | Cada envio leva X-Event-Id, X-Signature, X-Timestamp, X-Webhook-Id e Content-Type: application/json, e o X-Signature… | TRANSCRICAO | [09:44] Diego; [09:44] Sofia; [09:22] Sofia |
| FDD-AC-06 | docs/FDD.md | Critério de aceite | Uma chamada que não responde em 10 segundos é registrada como falha e a linha volta para pendente com o próximo horário… | TRANSCRICAO | [09:42] Diego |
| FDD-AC-07 | docs/FDD.md | Critério de aceite | As retentativas ocorrem a 1m, 5m, 30m, 2h e 12h após as falhas sucessivas, e a falha seguinte à quinta retentativa… | TRANSCRICAO | [09:17] Diego |
| FDD-AC-08 | docs/FDD.md | Critério de aceite | O replay devolve 202 para ADMIN, 403 para OPERATOR e 401 sem token; recoloca a linha em pendente mantendo o event_id e… | TRANSCRICAO | [09:36] Sofia; [09:36] Larissa |
| FDD-AC-09 | docs/FDD.md | Critério de aceite | Cadastro com URL http é recusado com WEBHOOK_INVALID_URL e status 400 | TRANSCRICAO | [09:23] Sofia |
| FDD-AC-10 | docs/FDD.md | Critério de aceite | Um payload acima de 64 KB não é enviado e a entrada da dead letter registra WEBHOOK_PAYLOAD_TOO_LARGE | TRANSCRICAO | [09:24] Larissa |
| FDD-AC-11 | docs/FDD.md | Critério de aceite | Após a rotação, a nova secret é devolvida uma única vez e, por 24 horas, o X-Signature traz as assinaturas da nova e da… | TRANSCRICAO | [09:21] Sofia |
| FDD-AC-12 | docs/FDD.md | Critério de aceite | O histórico devolve as últimas 100 entregas com sucesso ou falha, payload, resposta e tempo | TRANSCRICAO | [09:34] Marcos |
| FDD-AC-13 | docs/FDD.md | Critério de aceite | Nenhuma secret nem assinatura aparece nos logs do Pino de API ou worker | TRANSCRICAO | [09:22] Diego |
| FDD-AC-14 | docs/FDD.md | Critério de aceite | Todo erro de endpoint do módulo usa o formato { error: { code, message } } e um código com prefixo WEBHOOK_, ou um dos… | TRANSCRICAO | [09:29] Larissa |
| FDD-AC-15 | docs/FDD.md | Critério de aceite | Os testes de integração do módulo rodam com npm test e passam, e npm run lint passa sem erros (verificação do… | CODIGO | package.json |
| FDD-RISK-01 | docs/FDD.md | Risco | Linha presa em processando | TRANSCRICAO | [09:11] Diego |
| FDD-RISK-02 | docs/FDD.md | Risco | Evento duplicado no cliente | TRANSCRICAO | [09:24] Diego; [09:25] Sofia; [09:26] Marcos |
| FDD-RISK-03 | docs/FDD.md | Risco | Ordem de entrega com retry | TRANSCRICAO | [09:12] Diego; [09:13] Larissa; [09:14] Marcos; [09:13] Diego |
| FDD-RISK-04 | docs/FDD.md | Risco | Vazamento de secret | TRANSCRICAO | [09:22] Diego; [09:46] Sofia |
| FDD-RISK-05 | docs/FDD.md | Risco | Carga no banco principal | TRANSCRICAO | [09:07] Bruno; [09:08] Diego |
| FDD-RISK-06 | docs/FDD.md | Risco | Inserção na outbox aumenta a transação do changeStatus | TRANSCRICAO | [09:04] Bruno; [09:34] Bruno |
| ADR-001-CTX | docs/adrs/ADR-001-outbox-transacional-no-mysql.md | Contexto do ADR | Contexto: Outbox transacional no MySQL para publicar eventos de webhook | TRANSCRICAO | [09:00] Marcos; [09:04] Bruno; [09:07] Diego |
| ADR-001-DEC | docs/adrs/ADR-001-outbox-transacional-no-mysql.md | Decisão do ADR | Decisão: Outbox transacional no MySQL para publicar eventos de webhook | TRANSCRICAO | [09:06] Diego; [09:40] Bruno; [09:41] Bruno; [09:41] Diego; [09:08] Diego |
| ADR-001-ALT1 | docs/adrs/ADR-001-outbox-transacional-no-mysql.md | Alternativa do ADR | Alternativa descartada: Disparo HTTP síncrono dentro do serviço de pedidos | TRANSCRICAO | [09:04] Bruno; [09:06] Diego |
| ADR-001-ALT2 | docs/adrs/ADR-001-outbox-transacional-no-mysql.md | Alternativa do ADR | Alternativa descartada: Redis Streams ou infraestrutura de fila equivalente | TRANSCRICAO | [09:07] Larissa; [09:07] Diego |
| ADR-002-CTX | docs/adrs/ADR-002-worker-separado-com-polling.md | Contexto do ADR | Contexto: Worker em processo separado com polling de 2 segundos | TRANSCRICAO | [09:02] Marcos; [09:09] Diego; [09:11] Larissa |
| ADR-002-DEC | docs/adrs/ADR-002-worker-separado-com-polling.md | Decisão do ADR | Decisão: Worker em processo separado com polling de 2 segundos | TRANSCRICAO | [09:11] Larissa; [09:11] Bruno; [09:30] Bruno; [09:09] Diego; [09:08] Diego; [09:10] Larissa; [09:10] Marcos; [09:12] Diego; [09:13] Larissa |
| ADR-002-ALT1 | docs/adrs/ADR-002-worker-separado-com-polling.md | Alternativa do ADR | Alternativa descartada: Gatilho de banco ou mecanismo de notificação para acordar o worker | TRANSCRICAO | [09:09] Bruno; [09:09] Diego |
| ADR-002-ALT2 | docs/adrs/ADR-002-worker-separado-com-polling.md | Alternativa do ADR | Alternativa descartada: Worker dentro do mesmo processo da API | TRANSCRICAO | [09:11] Diego |
| ADR-003-CTX | docs/adrs/ADR-003-retry-com-backoff-e-dead-letter-queue.md | Contexto do ADR | Contexto: Retry com backoff exponencial e dead letter queue em tabela separada | TRANSCRICAO | [09:15] Diego; [09:42] Diego; [09:16] Diego |
| ADR-003-DEC | docs/adrs/ADR-003-retry-com-backoff-e-dead-letter-queue.md | Decisão do ADR | Decisão: Retry com backoff exponencial e dead letter queue em tabela separada | TRANSCRICAO | [09:17] Diego; [09:18] Diego; [09:19] Larissa; [09:48] Larissa |
| ADR-003-ALT1 | docs/adrs/ADR-003-retry-com-backoff-e-dead-letter-queue.md | Alternativa do ADR | Alternativa descartada: Retry indefinido com backoff | TRANSCRICAO | [09:15] Diego |
| ADR-003-ALT2 | docs/adrs/ADR-003-retry-com-backoff-e-dead-letter-queue.md | Alternativa do ADR | Alternativa descartada: Apenas 3 tentativas | TRANSCRICAO | [09:16] Bruno; [09:16] Diego; [09:16] Larissa |
| ADR-003-ALT3 | docs/adrs/ADR-003-retry-com-backoff-e-dead-letter-queue.md | Alternativa do ADR | Alternativa descartada: Marcar o evento como falho na própria outbox | TRANSCRICAO | [09:17] Larissa; [09:18] Diego |
| ADR-004-CTX | docs/adrs/ADR-004-assinatura-hmac-sha256-com-secret-por-endpoint.md | Contexto do ADR | Contexto: Assinatura HMAC-SHA256 com secret por endpoint e rotação com período de convivência | TRANSCRICAO | [09:19] Sofia; [09:22] Diego; [09:23] Sofia |
| ADR-004-DEC | docs/adrs/ADR-004-assinatura-hmac-sha256-com-secret-por-endpoint.md | Decisão do ADR | Decisão: Assinatura HMAC-SHA256 com secret por endpoint e rotação com período de convivência | TRANSCRICAO | [09:20] Sofia; [09:21] Sofia; [09:31] Marcos; [09:44] Diego; [09:46] Sofia |
| ADR-004-ALT1 | docs/adrs/ADR-004-assinatura-hmac-sha256-com-secret-por-endpoint.md | Alternativa do ADR | Alternativa descartada: Secret global da plataforma | TRANSCRICAO | [09:21] Sofia |
| ADR-005-CTX | docs/adrs/ADR-005-entrega-at-least-once-com-x-event-id.md | Contexto do ADR | Contexto: Entrega at-least-once com X-Event-Id para deduplicação no cliente | TRANSCRICAO | [09:24] Diego; [09:25] Diego; [09:14] Marcos |
| ADR-005-DEC | docs/adrs/ADR-005-entrega-at-least-once-com-x-event-id.md | Decisão do ADR | Decisão: Entrega at-least-once com X-Event-Id para deduplicação no cliente | TRANSCRICAO | [09:24] Diego; [09:25] Diego; [09:26] Marcos |
| ADR-005-ALT1 | docs/adrs/ADR-005-entrega-at-least-once-com-x-event-id.md | Alternativa do ADR | Alternativa descartada: Entrega exactly-once | TRANSCRICAO | [09:25] Diego |
| ADR-006-CTX | docs/adrs/ADR-006-reuso-dos-padroes-do-projeto.md | Contexto do ADR | Contexto: Reuso máximo dos padrões existentes do projeto | TRANSCRICAO | [09:27] Bruno; [09:07] Diego |
| ADR-006-DEC | docs/adrs/ADR-006-reuso-dos-padroes-do-projeto.md | Decisão do ADR | Decisão: Reuso máximo dos padrões existentes do projeto | TRANSCRICAO | [09:30] Larissa; [09:27] Bruno; [09:28] Bruno; [09:29] Larissa; [09:29] Bruno; [09:36] Larissa; [09:36] Sofia; [09:23] Sofia; [09:51] Larissa |
| ADR-006-ALT1 | docs/adrs/ADR-006-reuso-dos-padroes-do-projeto.md | Alternativa do ADR | Alternativa descartada: Introduzir biblioteca ou infraestrutura nova de log ou de erro para o módulo | TRANSCRICAO | [09:29] Bruno |
| ADR-006-ALT2 | docs/adrs/ADR-006-reuso-dos-padroes-do-projeto.md | Alternativa do ADR | Alternativa descartada: Identificador numérico auto incremental nas novas tabelas | TRANSCRICAO | [09:51] Diego; [09:51] Larissa |
| ADR-007-CTX | docs/adrs/ADR-007-snapshot-do-payload-e-filtro-na-insercao.md | Contexto do ADR | Contexto: Snapshot do payload e filtro de eventos na inserção da outbox | TRANSCRICAO | [09:33] Marcos; [09:51] Bruno; [09:52] Larissa |
| ADR-007-DEC | docs/adrs/ADR-007-snapshot-do-payload-e-filtro-na-insercao.md | Decisão do ADR | Decisão: Snapshot do payload e filtro de eventos na inserção da outbox | TRANSCRICAO | [09:52] Larissa; [09:52] Diego; [09:52] Bruno; [09:33] Marcos; [09:34] Bruno; [09:34] Diego; [09:43] Diego |
| ADR-007-ALT1 | docs/adrs/ADR-007-snapshot-do-payload-e-filtro-na-insercao.md | Alternativa do ADR | Alternativa descartada: Renderizar o payload no momento do envio | TRANSCRICAO | [09:51] Bruno; [09:52] Larissa |
| ADR-007-ALT2 | docs/adrs/ADR-007-snapshot-do-payload-e-filtro-na-insercao.md | Alternativa do ADR | Alternativa descartada: Filtrar por status apenas na hora de enviar | TRANSCRICAO | [09:34] Diego; [09:34] Bruno |

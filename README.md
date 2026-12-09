# Da Reunião ao Documento: Design Docs Gerados por IA

Este repositório contém o pacote de design docs do **Sistema de Webhooks de Notificação de Pedidos**, produzido com apoio de IA a partir da transcrição de uma reunião técnica e do código de uma aplicação de gestão de pedidos (OMS) já existente. O enunciado original do desafio está no [repositório base](https://github.com/devfullcycle/mba-ia-desafio-design-docs-com-ia) e no histórico git deste `README.md` (o conteúdo anterior a este processo era o enunciado).

## Sobre o desafio

A tarefa era transformar `TRANSCRICAO.md`, uma reunião com cinco participantes (Larissa, Marcos, Bruno, Diego e Sofia) sobre como notificar clientes por webhook quando o status de um pedido muda, em um pacote de documentos de design: um PRD (produto), uma RFC (arquitetura), um FDD (implementação), ADRs (decisões pontuais) e um TRACKER (rastreabilidade de cada item até a fala da reunião ou o arquivo do código). A aplicação em `src/` não tem eventos, filas nem webhooks, e o código serve só de contexto: nada nele foi alterado.

O ponto central é não inventar nada. Cada requisito, decisão e restrição precisa apontar para um `[hh:mm] Nome` da transcrição ou para um arquivo real do repositório, e o que foi descartado ou adiado na reunião não pode virar requisito. Por isso o processo girou em torno de uma verificação automática (`scripts/check-design-docs.mjs`), que funciona como guarda contra alucinação: confere seções, contagens mínimas, caminhos de arquivo, timestamps e falantes citados.

## Ferramentas de IA utilizadas

- **Claude Code**: ambiente principal, no planejamento e na escrita de todos os documentos.
- **Skills da esteira de desenvolvimento** (`/esteira-init`, `/esteira-planejar`, `/esteira-executar`): a esteira planeja (spec, plan e contrato) e depois executa o plano em waves.
- **Agentes da esteira**: `esteira-dev` implementou cada wave; `esteira-avaliador` e `esteira-revisor` são os agentes de avaliação e revisão do ciclo (três avaliações e duas revisões rodaram sobre este pacote antes da entrega; ver "Iterações e ajustes").
- **Skills de apoio**: `skill-refinamento-negocio` e `foursys-plan-node` no planejamento, `skill-mermaid-generator` nos diagramas, `skill-verificacao-pre-conclusao` no fechamento de cada wave.
- **Claude in Chrome**: leitura das páginas do Notion do curso, que o web-fetch comum não conseguiu renderizar.
- **Plugins do curso** (marketplace `devfullcycle/claude-mkt-place`): fonte do formato de ADR (`adrs-management`) e do material de PRD e FDD.

## Workflow adotado

1. **Planejamento** com `/esteira-planejar`: leitura do enunciado, da transcrição e do material do professor; entrevista com o autor; refinamento da história; spec, plan e contrato com critérios verificáveis. A esteira guarda esses arquivos numa pasta local de trabalho (`doc_projeto/`), ignorada pelo git e fora desta entrega.
2. **Verificador primeiro (TDD documental)**: antes de qualquer documento, a wave 1 escreveu `scripts/check-design-docs.mjs` com fixtures de casos bons e ruins. As fixtures foram temporárias: serviram para validar o verificador e foram apagadas no fim da wave 1, por isso não estão no repositório. Todo documento depois dele nasceu com o critério "o verificador sai 0".
3. **Documentos na ordem do enunciado**, uma wave por entrega, cada uma com um agente `esteira-dev` e um commit: wave 2 ADRs, wave 3 RFC, wave 4 FDD, wave 5 PRD, wave 6 TRACKER, wave 7 este README e a revisão cruzada. A wave 3 foi continuada pelo mesmo agente da wave 2, para reaproveitar o contexto dos ADRs; as demais usaram um agente novo.
4. **Revisão cruzada** do pacote contra o checklist do enunciado, com correção pontual da redação onde dois documentos divergiam.
5. **Ciclo de avaliação e revisão** pelos agentes `esteira-avaliador` e `esteira-revisor`: avaliação, revisão, correção dos achados e nova rodada de revisão e de avaliação final. Rodaram três avaliações, duas revisões e duas correções; a terceira avaliação, sobre o último commit da entrega, foi limpa, e só então a entrega foi aprovada (ver "Iterações e ajustes").
6. **Correções pós-entrega**: depois da entrega, uma revisão independente contra os critérios do enunciado apontou ressalvas, corrigidas fora da esteira e conferidas pelo verificador completo.

Docker ficou parado durante todo o trabalho, então `npm test` não faz parte das verificações; a integridade do código é provada por `git diff` contra `e7f6311` (último commit do repositório base), sem mudanças em `src/`, `prisma/`, `tests/`. As únicas mudanças fora de `docs/`, `scripts/` e `README.md` foram `.gitignore` (a linha `doc_projeto/`) e `CLAUDE.md`.

## Prompts customizados

O único prompt digitado à mão pelo autor é o de abertura, abaixo. Os prompts de wave seguem o molde que o autor definiu na skill da esteira que ele criou (`/esteira-planejar` e `/esteira-executar`), com as seções Persona, Problema/Contexto, Objetivo, Referências, Resultado final, Critérios de aceite, Limites/guidelines, Formato de retorno e Pontos de parada; o orquestrador da esteira preenche cada seção do molde com o conteúdo da wave.

### Prompt de abertura do autor

Escrito pelo autor para iniciar o planejamento com `/esteira-planejar`. Os caminhos locais foram trocados por marcadores.

```text
Persona:
    Engenheiro de software Senior com mais de 10 anos de mercado. Voce deve conter plenos
    conhecimentos em Claude Code, Engenharia de software com IA, engenharia de contexto e criação
    de skills. Conhecimentos também em arquitetura de Software

Problema/Contexto:
    Vamos desenvolver uma atividade da faculdade - Estou cursando engenharia de software com IA.
    A atividade está em: <vault>/mba/Atividades/Atividade 4.md
    Read-me da aplicação: <repo base>/README.md
    Projeto base do professor com skills uteis: <repo do curso>/plugins/development-guidelines
    Documentação base do professor com todos os prompts utilizados durante a aula: <vault>/mba/Modulo 3/Material/Material.md
    Verifique primeiro se voce consegue abrir o notion pois nele tem quase tudo que vamos precisar
    para montar as documentações.

Objetivo:
    Leia os repos de base, e crie um plano de implementação

Resultado final:
    Plano feito com spec e waves que serão executadas

Critérios de aceite:
    Documentação clara e bem escrita

Limites/guidelines:
    Atenção aos detalhes e nuances da atividade, o proprio documento dela já possui insights e
    recomendações. Aqui voce pode fazer commits mas nunca push.
```

### Prompt da wave 3 (RFC)

O prompt efetivamente enviado pelo orquestrador da esteira ao agente `esteira-dev`, na wave 3. Ele segue a estrutura Persona, Problema, Objetivo, Referências, Resultado, Critérios, Limites e Formato de retorno, e reaproveita o contexto da wave 2 em vez de repeti-lo.

```text
Wave 3 (RFC) da feature 01-design-docs-webhooks: siga com o mesmo contexto da wave 2.

##PROMPT IA

Persona:
O mesmo desenvolvedor sênior e redator técnico da wave 2, no projeto mba-ia-desafio-design-docs-com-ia.

Problema/Contexto:
Feature 01-design-docs-webhooks, pasta doc_projeto/dev/01-design-docs-webhooks/ (spec.md, plan.md, contract.md; sem desvios.md). Branch feature/gabriel-sm; commit de partida 27eb9c5. O autor aprovou o plano; não reabra decisões.
Modo: wave 3 — "RFC" do plan.md.
Já pronto: verificador (b72f2fe) e os 7 ADRs + índice (78cb47a, seu commit). Em conflito com a convenção C-RFC da spec.md seção (c), o documento se ajusta à convenção; não altere o verificador. O RFC fica na altura de arquitetura: sem JSON, sem WEBHOOK_*, sem matriz (isso é FDD). As questões em aberto incluem as da seção (d) da spec.md que o FDD vai concretizar como proposta.
Ambiente: Docker parado; nunca faça `cd`, trabalhe da raiz.

Objetivo:
wave: entregar a wave 3 como o plan.md descreve, com `node scripts/check-design-docs.mjs --only=adr,rfc` saindo 0.

Referencias (few shots/entradas):
- Você já tem spec.md, plan.md e contract.md na conversa; releia só a convenção C-RFC, os itens DOC-RFC-* e o campo "Arquivos" da wave 3 se precisar.
- TRANSCRICAO.md para cada `[hh:mm] Nome` (falante certo); os ADRs da wave 2 para os links relativos.
- Skills da wave: skill-mermaid-generator. Onde divergirem do projeto, vale o projeto.
- Convenção de commit: `git log --oneline -10`.

Resultado final:
Commit na branch feature/gabriel-sm com docs/RFC.md; evidências (verificador --only=adr,rfc, contagem de palavras, conferência de timestamps) em doc_projeto/dev/01-design-docs-webhooks/evidencias/ com prefixo wave3-.

Critérios de aceite:
- `node scripts/check-design-docs.mjs --only=adr,rfc` sai 0 no fim, saída gravada em evidencias/ e só o resumo lido; `npm run lint` passando uma vez.
- 700 a 2000 palavras; nada inventado; itens descartados/adiados não viram requisito.
- Só a branch feature/gabriel-sm; nada de doc_projeto/ no commit; mensagem sem "Co-Authored-By" nem outra linha que cite a IA (a guarda recusa).
- Nenhum ID da esteira nos documentos. Nada em src/, prisma/, tests/, TRANSCRICAO.md, scripts/ ou configs muda.

Limites/guidelines:
- Só docs/RFC.md. Fora do escopo (FDD, PRD, TRACKER, README): não escreva; devolva como sugestão.
- Contrato inviável: pare com "contrato-inviavel". Sem push, sem trocar de branch, sem reescrever histórico.

Formato de retorno:
O mesmo bloco JSON da wave 2, com "wave":3.

Pontos de parada:
Os mesmos da wave 2 ("contrato-inviavel" e "bloqueado").
```

### Prompt da wave 7 (este README e a revisão cruzada)

O prompt enviado ao agente `esteira-dev` que escreveu este README. Mostra o mesmo molde com o contexto da execução (o que já estava pronto, os fatos a registrar e os cuidados com caminhos) e a instrução de alinhar a redação do ADR-003 ao FDD.

```text
##PROMPT IA

Persona:
Desenvolvedor sênior da stack Node.js 20 + TypeScript e redator técnico no projeto mba-ia-desafio-design-docs-com-ia (desafio documental: pacote de design docs a partir de TRANSCRICAO.md e do código), com commits pequenos.

Problema/Contexto:
Feature 01-design-docs-webhooks, pasta doc_projeto/dev/01-design-docs-webhooks/ (spec.md, plan.md, contract.md, processo.md; ainda não há desvios.md). Branch feature/gabriel-sm; commit de partida 27eb9c5. O autor aprovou o plano; as decisões de planejamento já foram tomadas — não as reabra.
Modo: wave 7 — "README do processo e revisão final" do plan.md.
Já pronto: verificador (b72f2fe), 7 ADRs (78cb47a), RFC (048cf12), FDD (17b156f), PRD (617ecb5), TRACKER (913092f); `--only=adr,rfc,fdd,prd,tracker` sai 0 hoje. O verificador lê exatamente a convenção C-RDM (e C-GER) da seção "(c)" da spec.md; em conflito, o documento se ajusta à convenção, não altere o verificador. Atenção: ele confere caminhos entre crases também dentro de blocos de código cercados — caminho citado precisa existir; e acusa travessão ("—") em texto corrido (no bloco cercado é aceito).
Insumos do README:
- doc_projeto/dev/01-design-docs-webhooks/processo.md: prompt de abertura do autor (verbatim, já com caminhos locais trocados por <vault>/<repo ...>) e a linha do tempo do planejamento com as iterações reais.
- Fatos da execução (esta sessão): waves 1 a 6 executadas por agentes esteira-dev (um dev por wave, exceto a wave 3, continuada pelo mesmo dev da wave 2); o verificador foi escrito primeiro (TDD documental) e cada wave tinha critério "verificador --only=<docs> sai 0"; o dev da wave 4 encontrou incoerência de redação entre ADR-003 ("sai da outbox") e o FDD (linha fica como "falhou" e é copiada para webhook_dead_letter); o DELETE do FDD devolve 200 com JSON por exigência da convenção, divergindo dos 204 de src/modules/customers/customer.controller.ts (registrado no FDD); avaliador e revisor ainda não rodaram (a seção "Iterações e ajustes" será complementada nos ciclos de correção).
- Prompt de uma wave efetivamente usado (o da wave 3, enviado pelo orquestrador ao mesmo dev da wave 2). Cite-o verbatim em bloco cercado:
[...prompt da wave 3, reproduzido acima...]
Cuidado com caminhos: doc_projeto/ é gitignorado e não vai na entrega. No README, refira-se a ele como pasta local de trabalho da esteira; dentro dos prompts citados, se um caminho entre crases não existir no repositório entregue e o verificador acusar, a saída correta é status "contrato-inviavel" com a evidência (não edite o prompt para escondê-lo sem registrar), ou tirar as crases mantendo o texto, desde que isso não altere o sentido — prefira a segunda e diga nas observações o que fez.
Ambiente: Docker parado, `npm test` fora. Nunca faça `cd`: trabalhe sempre a partir da raiz do projeto.

Objetivo:
wave: entregar a wave 7 como o plan.md descreve: README do processo na convenção C-RDM e revisão cruzada do pacote contra o checklist do enunciado (o README.md atual, lido antes de sobrescrever), com `node scripts/check-design-docs.mjs` completo saindo 0.

Referencias (few shots/entradas):
- doc_projeto/dev/01-design-docs-webhooks/{spec.md, plan.md, contract.md, processo.md}; CLAUDE.md do projeto. No contract.md: DOC-RDM-* e as quatro verificações do contrato.
- README.md atual (enunciado, requisito 6 e checklist), lido antes de sobrescrever; link para o enunciado original (repositório público do desafio, se o README atual o indicar; senão, para o histórico git do README).
- Revisão cruzada: na incoerência ADR-003 × FDD acima, alinhe a redação do ADR-003 à seção (d) da spec.md, sem mudar a decisão. Outras incoerências que achar entre docs: corrija a redação pontualmente; nada de reescrever docs.
- Skills da wave: skill-verificacao-pre-conclusao. Onde divergirem do projeto, vale o projeto.
- Convenção de commit: `git log --oneline -10` (português, `docs: ...`).

Resultado final:
Commit(s) na branch feature/gabriel-sm com README.md (e ajustes pontuais da revisão cruzada, em commit separado); evidências (verificador completo, checklist do enunciado item a item, lint) em doc_projeto/dev/01-design-docs-webhooks/evidencias/ com prefixo wave7-.

Critérios de aceite:
- `node scripts/check-design-docs.mjs` completo sai 0 no fim, saída gravada em evidencias/ e só o resumo lido; `npm run lint` e `npx tsc --noEmit -p tsconfig.json` passando uma vez.
- README sem caminho absoluto local nem dado pessoal (nada de e-mail, nome de pasta de usuário do Windows); prompts citados verbatim em blocos de código cercados; ≥3 prompts; ≥4 iterações concretas, só com fatos reais (processo.md e os fatos da execução acima).
- Nada inventado. Só a branch feature/gabriel-sm; nenhum arquivo de doc_projeto/ no commit; mensagem na convenção do projeto.
- Nenhum ID da esteira (DV-NN) nos documentos entregues. Nada em src/, prisma/, tests/, TRANSCRICAO.md, scripts/ ou configs muda.

Limites/guidelines:
- Comece pela lista "Arquivos" da wave e pelos insumos acima; não explore além. Arquivos grandes por trecho (Grep antes, Read com offset/limit).
- Fora do escopo: não implemente; devolva como sugestão de feature.
- Contrato inviável: pare e devolva status "contrato-inviavel" — nunca contorne.
- Não confira item do contrato além do verificador e do checklist do enunciado: a avaliação formal é do avaliador.
- Sem push, sem trocar de branch, sem reescrever histórico. Nenhum dado pessoal.

Formato de retorno:
Só este bloco JSON, no fim:
{"papel":"dev","modo":"wave","wave":7,
 "status":"ok|contrato-inviavel|bloqueado",
 "commits":["<sha curto> <mensagem>"],
 "testes":"<resumo: verificador completo, lint, tsc>",
 "evidencias":["evidencias/<arquivo>"],
 "inviavel":{"item":"<ID>","motivo":"<o que se descobriu>","evidencia":"evidencias/<arquivo>","opcoes":["<A>","<B>"]} ou null,
 "bloqueio":{"sintoma":"<o que aconteceu>","evidencia":"evidencias/<arquivo>","onde":"<arquivo:linha>"} ou null,
 "simplificacao":null,
 "sugestoes_de_feature":["<achado fora do escopo>"],
 "observacoes":"<curto>"}
```

Nota: neste último bloco, só o trecho do prompt da wave 3 (já mostrado acima) foi elidido, com o marcador entre colchetes, para não repetir texto; o restante é literal.

## Iterações e ajustes

Ao todo foram 7 iterações de ajuste no planejamento e na escrita (abaixo), 3 ciclos de avaliação e revisão antes da entrega e uma passada de correções pós-entrega.

### Iteração 1: o web-fetch não leu o Notion

O agente de web-fetch devolveu só a palavra "Notion", porque as páginas do curso são renderizadas por JavaScript. A ferramenta foi trocada pelo Claude in Chrome, que abriu as páginas, expandiu os toggles via JavaScript e extraiu o prompt de entrevista de PRD e o prompt de FDD. O primeiro `get_page_text` do FDD ainda veio truncado por blocos recolhidos, por isso foi preciso conferir a extração.

### Iteração 2: formato de ADR do plugin contra a exigência do enunciado

O plugin `adrs-management` do curso define o ADR em 7 seções (MADR) e proíbe caminho de arquivo dentro do ADR, enquanto o enunciado exige pelo menos 1 ADR que cite arquivos do código. A decisão foi manter os headings obrigatórios do enunciado mais Fatores de decisão e Referências, e permitir caminhos só na seção Referências (ADR-001 e ADR-006). O curso também não tem template de RFC, então a RFC seguiu as convenções do enunciado.

### Iteração 3: o retry de "5 tentativas" era ambíguo

Em [09:17] Diego a reunião fala de 5 tentativas com intervalos de 1 minuto, 5 minutos, 30 minutos, 2 horas e 12 horas (cerca de 14,6 horas, "quase 15 horas"). Isso entra em conflito com o resumo de [09:48] Larissa. Sem decidir sozinha, a IA levou a dúvida ao autor, que escolheu a leitura "1 envio + 5 retentativas". A escolha ficou registrada como interpretação nos documentos e como questão em aberto na RFC.

### Iteração 4: `LOG_LEVEL=silent` recusado no smoke da API

Ao subir a API para um smoke test, a configuração `LOG_LEVEL=silent` foi rejeitada, porque `src/config/env.ts` só aceita fatal, error, warn, info, debug ou trace. Com `LOG_LEVEL=error`, `GET /health` respondeu 200 sem banco. Como o Docker ficou parado, `npm test` saiu das verificações e a prova de que o código não mudou passou a ser o `git diff` contra `e7f6311` (último commit do repositório base).

### Iteração 5: a sonda de timestamps pegou um falante errado

A regex da transcrição foi validada antes de virar regra do verificador (151 falas, 128 chaves únicas de `[hh:mm] Nome`). Por exemplo, `[09:17] Bruno` é recusado porque Bruno não fala nesse minuto. Isso tornou o TRACKER verificável contra alucinação: toda citação de timestamp com falante é conferida contra a transcrição real.

### Iteração 6: incoerência entre o ADR-003 e o FDD

O agente da wave 4 notou que o ADR-003 dizia que, esgotadas as retentativas, o evento "sai da outbox", enquanto o FDD (seguindo a proposta fixada no planejamento) mantém a linha com o status `falhou` e copia o conteúdo para a tabela de dead letter. Na revisão cruzada da wave 7 a redação do ADR-003 foi alinhada ao FDD, sem mudar a decisão (a tabela separada continua sendo a evidência de depuração; a linha fica como histórico e o polling a ignora).

### Iteração 7: DELETE devolve 200 no FDD, e o código existente devolve 204

A convenção do pacote exige que cada endpoint do FDD tenha response em JSON, e por isso o DELETE do webhook devolve 200 com corpo. O controller de clientes (`src/modules/customers/customer.controller.ts`) devolve 204 sem corpo. A divergência ficou registrada no próprio FDD, em vez de ser escondida.

### Ciclos de avaliação e revisão

Primeiro ciclo, com resultados reais:

- **Avaliação (escopo completo)**: veredito limpo. Os 32 itens do contrato ficaram ✅, as 4 verificações do projeto passaram e o smoke `GET /health` devolveu 200 sem banco.
- **Revisão**: veredito bloqueante, com 2 bloqueantes neste próprio README. O primeiro era a afirmação de que avaliador e revisor "ainda não rodaram", já falsa quando a revisão leu o texto. O segundo era o prompt da wave 7 citado como verbatim com uma linha de "Formato de retorno" resumida dentro do bloco cercado. A revisão trouxe ainda 5 achados de simplificação (cache de leitura no verificador, reuso da função `sequencial`, uma variável redundante, `Math.floor` calculado uma vez e a lista "Excluído" do FDD trocada por remissão ao Fora de escopo do PRD) e 12 de backlog.
- **Correção (ciclo 1 de 3, commit `8b01b10`)**: os dois bloqueantes e as cinco simplificações foram aplicados numa passada só, mas uma das simplificações do verificador entrou pela metade e um teste redundante ficou (ver a revisão seguinte). As passagens desatualizadas deste README foram trocadas pelos ciclos reais, e o texto literal do "Formato de retorno" da wave 7 entrou no bloco cercado. O verificador completo imprimiu as mesmas linhas PASS/FAIL/SKIP antes e depois das simplificações do script.

Segundo ciclo, com resultados reais:

- **Revisão (seguinte)**: veredito ok. Os dois bloqueantes deste README estavam corrigidos. Trouxe 3 achados de backlog; um deles apontava que uma das cinco simplificações do verificador entrou pela metade e que um teste redundante ficou.
- **Avaliação (escopo completo)**: veredito limpo. Os 34 itens do contrato ficaram ✅, as 4 verificações passaram e o smoke `GET /health` devolveu 200 sem banco.
- **Correção (ciclo 2 de 3, commit `0b11fe3`)**: na pausa de aprovação da entrega, o autor decidiu corrigir antes de entregar três achados de backlog: um motivo de descarte atribuído à reunião sem que ela o tivesse dito, o status do replay no FDD fora do enum proposto e esta própria passagem desatualizada do README.

Terceiro ciclo, com resultado real:

- **Avaliação (final, escopo completo)**: veredito limpo sobre `0b11fe3`, com os 34 itens do contrato ✅. A entrega foi aprovada e publicada.

Regra do fluxo: a entrega só é aprovada com a última avaliação limpa sobre o mesmo código avaliado.

Depois da entrega: uma revisão independente contra os critérios do enunciado deu o veredito "cumpre com ressalvas" e motivou correções pós-entrega nos documentos (fontes atribuídas a falas que não as sustentavam, a ordem por pedido sem a ressalva das retentativas, probabilidades de risco divergentes entre PRD e FDD e esta narrativa dos ciclos), além de ajustes pontuais de redação no FDD, no PRD e no TRACKER. Essas correções foram feitas fora da esteira, sem novo ciclo de avaliação, e conferidas pelo verificador completo.

## Como navegar a entrega

```text
.
├── README.md                    este documento (o processo)
├── TRANSCRICAO.md               a reunião (fonte; não alterada)
├── docs/
│   ├── PRD.md                   o que e por quê (produto)
│   ├── RFC.md                   proposta de arquitetura e questões em aberto
│   ├── adrs/
│   │   ├── README.md            índice dos ADRs
│   │   ├── ADR-001-outbox-transacional-no-mysql.md
│   │   ├── ADR-002-worker-separado-com-polling.md
│   │   ├── ADR-003-retry-com-backoff-e-dead-letter-queue.md
│   │   ├── ADR-004-assinatura-hmac-sha256-com-secret-por-endpoint.md
│   │   ├── ADR-005-entrega-at-least-once-com-x-event-id.md
│   │   ├── ADR-006-reuso-dos-padroes-do-projeto.md
│   │   └── ADR-007-snapshot-do-payload-e-filtro-na-insercao.md
│   ├── FDD.md                   como implementar (endpoints, erros, observabilidade)
│   └── TRACKER.md               rastreabilidade de cada item até a transcrição ou o código
├── scripts/check-design-docs.mjs  verificador do pacote
└── src/, prisma/, tests/        aplicação existente (não alterada)
```

Ordem sugerida de leitura:

1. [`docs/PRD.md`](docs/PRD.md): o problema, o escopo e o que ficou fora dele.
2. [`docs/RFC.md`](docs/RFC.md): a arquitetura proposta, as alternativas descartadas e as questões em aberto.
3. [`docs/adrs/`](docs/adrs/README.md): cada decisão pontual, com alternativas e consequências.
4. [`docs/FDD.md`](docs/FDD.md): o desenho de implementação e a integração com o sistema existente.
5. [`docs/TRACKER.md`](docs/TRACKER.md): a ligação de cada item com a fala da reunião ou com o código.

Para rodar a verificação do pacote: `node scripts/check-design-docs.mjs` (com `--only=adr,rfc,fdd,prd,tracker,readme` para checar um conjunto).

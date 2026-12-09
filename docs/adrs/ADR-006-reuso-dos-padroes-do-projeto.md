# ADR-006: Reuso máximo dos padrões existentes do projeto

## Status

Aceito na reunião técnica de quinta-feira (a transcrição não registra a data do calendário; registrado em 2026-12-09, data da redação). Decidido em [09:30] Larissa ("Decisão: reuso máximo do que já existe"), com a identificação por UUID confirmada em [09:51] Larissa.

## Contexto

O projeto já tem convenções consolidadas: cada domínio é um módulo com controller, service, repository, routes e schemas ([09:27] Bruno); erros que seguem uma classe base com códigos em maiúsculas; logger único; middleware de erro centralizado; autenticação por JWT com controle de papel; validação por schemas. A funcionalidade de webhooks é nova e poderia tentar introduzir ferramentas próprias.

É preciso decidir se o novo módulo segue o que existe ou traz padrões próprios, considerando um time pequeno que precisa manter tudo ([09:07] Diego).

## Fatores de decisão

- Consistência com o restante da base de código, para quem já a conhece ([09:27] Bruno).
- Menor custo de manutenção, sem ferramentas novas ([09:29] Bruno).
- Aproveitar o tratamento centralizado de erros, que já cobre os erros de domínio, de validação e de banco ([09:29] Bruno).
- Reaproveitar o controle de acesso por papel já existente ([09:36] Larissa).

## Alternativas Consideradas

### Alternativa 1: Introduzir biblioteca ou infraestrutura nova de log ou de erro para o módulo

Adotar ferramentas dedicadas só para webhooks.

Fonte: [09:29] Bruno

Descartada porque o logger Pino já está no projeto inteiro e o middleware de erro já trata os erros da aplicação, de validação e do banco. Bruno resumiu como "não vamos botar nada novo".

### Alternativa 2: Identificador numérico auto incremental nas novas tabelas

Usar inteiros sequenciais como chave primária da outbox.

Fonte: [09:51] Diego; [09:51] Larissa

Descartada porque o restante do projeto usa UUID em todas as tabelas. Larissa decidiu seguir o padrão existente.

## Decisão

A funcionalidade de webhooks segue os padrões do projeto, sem componente novo ([09:30] Larissa):

- Estrutura de módulo própria para webhooks, com controller, service, repository, routes e schemas, como os demais domínios ([09:27] Bruno). O processamento do worker fica em arquivo dentro do módulo, e o ponto de entrada do worker é separado ([09:28] Bruno).
- Erros seguem a classe base de erro da aplicação, com códigos de erro em prefixo próprio do módulo ([09:28] Bruno; [09:29] Larissa).
- O logger é o Pino já existente, e o middleware de erro centralizado trata os erros do módulo sem alteração ([09:29] Bruno).
- A restrição de papel do replay reaproveita o controle de papel já existente, com papel de administrador obrigatório ([09:36] Larissa; [09:36] Sofia).
- Validação de entrada com schemas Zod, como nos outros módulos ([09:23] Sofia; [09:30] Larissa).
- Identificadores em UUID, como o restante do projeto ([09:51] Larissa).

## Consequências

### Positivas

- Curva de aprendizado quase nula para quem já trabalha no projeto, e revisão mais simples.
- Nenhuma dependência nova para manter, atualizar ou auditar.
- Tratamento de erro, logging e autorização uniformes entre o módulo novo e os existentes.

### Negativas

- O módulo herda também as limitações dos padrões atuais, como a ausência de métricas e de tracing distribuído no projeto.
- A secret de cada endpoint precisa ser protegida pela configuração de redação de campos sensíveis do logger, que hoje não a conhece ([09:22] Diego).
- O worker, sendo outro processo, não herda a composição da API e precisa reproduzir parte dela.

### Trade-off

Troca-se a liberdade de escolher ferramentas possivelmente mais adequadas para um domínio de entrega assíncrona pela uniformidade e pelo baixo custo de manutenção. A equipe priorizou consistência e simplicidade sobre otimização local do módulo novo.

## Referências

- Transcrição: [09:23] Sofia; [09:27] Bruno; [09:28] Bruno; [09:29] Larissa; [09:29] Bruno; [09:30] Larissa; [09:36] Larissa; [09:36] Sofia; [09:51] Diego; [09:51] Larissa
- Código existente que serve de molde: `src/modules/orders/order.routes.ts`, `src/modules/orders/order.controller.ts`, `src/modules/orders/order.service.ts`, `src/modules/orders/order.repository.ts`, `src/modules/orders/order.schemas.ts`
- Erros e logs: `src/shared/errors/app-error.ts`, `src/shared/errors/http-errors.ts`, `src/shared/logger/index.ts`, `src/middlewares/error.middleware.ts`
- Autenticação e validação: `src/middlewares/auth.middleware.ts`, `src/middlewares/validate.middleware.ts`
- Novo módulo proposto: `src/modules/webhooks/` (a criar)
- ADR relacionado: ADR-002 (worker em processo separado)

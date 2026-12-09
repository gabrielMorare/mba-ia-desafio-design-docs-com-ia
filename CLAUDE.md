# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Natureza do repositório

Este repo é um **desafio documental** (MBA IA): a partir de `TRANSCRICAO.md` (reunião técnica sobre um *Sistema de Webhooks de Notificação de Pedidos*) e do código existente, produzir o pacote de design docs em `docs/`. O enunciado completo, com critérios de aceite, está em `README.md` (que ao final deve ser substituído pela descrição do processo).

Restrições absolutas:

- **Não alterar** `src/`, `prisma/`, `tests/`, configs nem `TRANSCRICAO.md`. O código é apenas contexto/referência.
- **Nada inventado**: todo requisito, decisão ou restrição nos docs precisa ser rastreável a um timestamp da transcrição (`[hh:mm] Nome`) ou a um caminho de arquivo real. Itens descartados/adiados na reunião não podem virar requisito.
- Todo caminho de arquivo citado nos docs deve existir no repositório.

## Entregáveis e fronteiras entre documentos

| Arquivo | Altura | Observações obrigatórias |
| --- | --- | --- |
| `docs/adrs/ADR-NNN-titulo-kebab.md` | Decisão pontual | 5–8 ADRs (MADR: Status, Contexto, Decisão, Alternativas Consideradas, Consequências). Cobrir ≥5 de: Outbox no MySQL, retry com backoff + DLQ, HMAC-SHA256 com secret por endpoint, at-least-once com `X-Event-Id`, worker separado em polling, reuso dos padrões do projeto. ≥1 ADR cita arquivos do código. |
| `docs/RFC.md` | Arquitetura (2–4 páginas) | Metadados com participantes da reunião como revisores; ≥2 alternativas descartadas com trade-off; ≥2 questões em aberto; links para ≥2 ADRs. Não descer ao detalhe do FDD. |
| `docs/FDD.md` | Implementação | ≥4 endpoints com request/response e status codes; matriz de erros com prefixo `WEBHOOK_`; observabilidade com métricas, logs e tracing; seção **"Integração com o sistema existente"** com ≥4 caminhos reais. |
| `docs/PRD.md` | Produto | ≥8 RFs; ≥1 métrica quantitativa; "Fora de escopo" com ≥2 itens descartados/adiados; ≥2 riscos com probabilidade/impacto/mitigação. |
| `docs/TRACKER.md` | Transversal | Tabela `ID \| Documento \| Tipo \| Conteúdo (resumo) \| Fonte \| Localização`; Fonte = `TRANSCRICAO` ou `CODIGO`; ≥80% dos itens cobertos, ≥70% das linhas com `[hh:mm] Nome`, ≥5 linhas `CODIGO`. |

Ordem sugerida pelo enunciado: ADRs → RFC → FDD → PRD → Tracker → README. Conteúdo duplicado entre documentos indica item no lugar errado.

Participantes da transcrição: Larissa (Tech Lead), Marcos (PM), Bruno (Eng. Pleno, Pedidos), Diego (Eng. Sênior, Plataforma), Sofia (Segurança).

## Aplicação de referência (OMS)

Node.js ≥20 + TypeScript (ESM, imports com sufixo `.js`), Express, Prisma sobre MySQL 8, Zod, Pino, Vitest + Supertest. Não há nenhum mecanismo de eventos, filas ou webhooks — é o vácuo que a feature preenche.

### Comandos

```bash
docker compose up -d          # MySQL 8 (credenciais em .env.example)
cp .env.example .env
npm run db:migrate            # prisma migrate dev
npm run db:seed
npm run dev                   # tsx watch src/server.ts
npm run build && npm start
npm run lint
npm test                      # vitest run (banco real; precisa de DATABASE_URL e JWT_SECRET no ambiente)
npx vitest run tests/orders.test.ts -t "trecho do nome do teste"   # teste único
```

Os testes rodam serialmente (`singleFork`) contra o MySQL; `tests/setup.ts` limpa as tabelas antes de cada teste. `vitest run` não carrega `.env` automaticamente.

### Arquitetura (pontos que os docs vão referenciar)

- **Composição manual de dependências**: `src/app.ts` (`buildControllers`) instancia Repository → Service → Controller por módulo; `src/routes/index.ts` monta os routers sob `/api/v1`. Um novo módulo `webhooks` seguiria o mesmo padrão em `src/modules/<modulo>/` (`*.routes.ts`, `*.controller.ts`, `*.service.ts`, `*.repository.ts`, `*.schemas.ts`).
- **Máquina de estados do pedido**: `src/modules/orders/order.status.ts` (`canTransition`, `shouldDebitStock`, `shouldReplenishStock`). Estados: `PENDING → PAID → PROCESSING → SHIPPED → DELIVERED`, com `CANCELLED` a partir de PENDING/PAID/PROCESSING.
- **Transação do `changeStatus`**: `src/modules/orders/order.service.ts` executa tudo em `prisma.$transaction` (valida transição, debita/repõe estoque, atualiza status, grava `OrderStatusHistory`). É o gancho natural para inserir o evento na outbox na mesma transação. `create` também usa transação e grava o histórico inicial.
- **Erros**: `src/shared/errors/app-error.ts` (`AppError` com `statusCode`, `errorCode`, `details`) e subclasses em `src/shared/errors/http-errors.ts`; códigos em UPPER_SNAKE_CASE (`INVALID_STATUS_TRANSITION`, `INSUFFICIENT_STOCK`). `src/middlewares/error.middleware.ts` serializa como `{ error: { code, message, details? } }` e trata `ZodError` e Prisma `P2002`/`P2025`.
- **Auth/RBAC**: `src/middlewares/auth.middleware.ts` — `authenticate` (JWT Bearer) e `requireRole('ADMIN' | 'OPERATOR')`.
- **Validação**: `src/middlewares/validate.middleware.ts` com schemas Zod para `body`/`query`/`params`.
- **Logs**: `src/shared/logger/index.ts` (Pino com `redact` de campos sensíveis); `src/middlewares/request-logger.middleware.ts` propaga/gera `X-Request-Id`.
- **Config**: `src/config/env.ts` valida variáveis com Zod (novas configs do worker entrariam aqui). `src/server.ts` é o bootstrap HTTP com graceful shutdown.
- **Schema**: `prisma/schema.prisma` (IDs UUID `Char(36)`, valores monetários em centavos `Int`, tabelas em snake_case via `@@map`).

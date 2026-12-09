# ADR-002: Worker em processo separado com polling de 2 segundos

## Status

Aceito na reunião técnica de quinta-feira (a transcrição não registra a data do calendário; registrado em 2026-12-09, data da redação). Decidido em [09:10] Larissa ("Worker em polling, 2s"), com o processo separado definido em [09:11] Diego e a limitação de ordenação registrada em [09:13] Larissa.

## Contexto

Com os eventos gravados na outbox (ADR-001), é preciso um componente que leia os eventos pendentes e faça as chamadas HTTP aos clientes. O requisito de negócio é que a notificação chegue em menos de 10 segundos, que para os clientes já é "tempo real" ([09:02] Marcos).

O MySQL não oferece mecanismo nativo de notificação a processos externos, ao contrário do que existe em outros bancos ([09:09] Diego). O projeto já tem um ponto de entrada HTTP próprio, `src/server.ts`, com encerramento ordenado (tratamento de SIGINT e SIGTERM no código), que serve de molde para um segundo ponto de entrada ([09:11] Larissa).

## Fatores de decisão

- Latência: o pior caso precisa ficar bem abaixo de 10 segundos ([09:02] Marcos; [09:10] Larissa).
- Isolamento de falhas: reiniciar a API não pode derrubar o envio de webhooks ([09:11] Diego).
- Simplicidade: reutilizar o mesmo banco e a mesma stack, sem novos componentes ([09:11] Bruno; [09:11] Diego).
- Ordem de entrega por pedido, sem exigir ordenação global que os clientes nunca pediram ([09:14] Marcos).

## Alternativas Consideradas

### Alternativa 1: Gatilho de banco ou mecanismo de notificação para acordar o worker

Usar trigger do MySQL para avisar o processo de envio assim que uma linha entrar na outbox.

Fonte: [09:09] Bruno; [09:09] Diego

Descartada porque o trigger do MySQL só executa SQL e não notifica processo externo. Avisar o worker exigiria improvisos, como escrever em arquivo ou chamar um endpoint, o que Diego considerou esquisito. O polling de 2 segundos já atende o requisito.

### Alternativa 2: Worker dentro do mesmo processo da API

Rodar o laço de envio na mesma instância que atende as requisições HTTP.

Fonte: [09:11] Diego

Descartada porque um reinício da API faria o worker ser perdido. Manter processos separados isola as falhas e permite reiniciar cada parte de forma independente.

## Decisão

O envio é feito por um worker em processo separado da API, com seu próprio ponto de entrada e um script de execução próprio, seguindo o molde do bootstrap da API ([09:11] Larissa). Ele usa o mesmo banco e a mesma stack, mas abre sua própria instância do cliente Prisma, porque o cliente é por processo ([09:11] Bruno; [09:30] Bruno).

O worker faz polling a cada 2 segundos: busca os eventos pendentes mais antigos em lotes pequenos, processa e marca o resultado ([09:09] Diego; [09:08] Diego). A latência adicionada é de no máximo cerca de 2 segundos no pior caso, aceita explicitamente por Larissa e Marcos ([09:10] Larissa; [09:10] Marcos).

Roda um único worker. Ele processa na ordem de criação dos eventos, o que dá ordenação implícita por pedido. Não há garantia de ordenação global, e a garantia por pedido vale apenas enquanto houver um único worker, limitação registrada como conhecida ([09:12] Diego; [09:13] Larissa). Mesmo com um único worker, a ordem por pedido só vale sem falhas: uma retentativa pode fazer um evento posterior do mesmo pedido chegar antes do anterior que falhou (análise do redator; ver FDD-RISK-03 no [FDD](../FDD.md)).

## Consequências

### Positivas

- O reinício da API não interrompe o envio, e o worker pode ser reiniciado sem afetar o atendimento HTTP.
- Latência previsível e baixa, com o pior caso em torno de 2 segundos, dentro do limite de 10 segundos.
- Reaproveita banco, Prisma e padrões de bootstrap do projeto, sem componente novo.

### Negativas

- O polling consulta o banco mesmo sem eventos pendentes, gerando carga constante pequena.
- Passa a existir um segundo processo para implantar, monitorar e manter no ar.
- A ordenação só é garantida por pedido e apenas com um único worker.

### Trade-off

Aceita-se uma latência mínima de até 2 segundos e uma consulta periódica ao banco em troca de simplicidade operacional e isolamento de falhas. Para escalar para vários workers seria preciso particionar por pedido ou usar lock pessimista, o que foi deixado como problema futuro ([09:13] Diego).

## Referências

- Transcrição: [09:02] Marcos; [09:08] Diego; [09:09] Diego; [09:10] Larissa; [09:11] Diego; [09:11] Larissa; [09:11] Bruno; [09:12] Diego; [09:13] Diego; [09:13] Larissa; [09:14] Marcos; [09:30] Bruno
- Código: `src/server.ts` (molde do bootstrap com encerramento ordenado), `src/worker.ts` (a criar)
- ADR relacionados: ADR-001 (outbox lida pelo worker) e ADR-003 (retentativas feitas pelo worker)

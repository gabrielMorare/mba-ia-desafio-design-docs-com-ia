# ADR-003: Retry com backoff exponencial e dead letter queue em tabela separada

## Status

Aceito na reunião técnica de quinta-feira (a transcrição não registra a data do calendário; registrado em 2026-12-09, data da redação). Decidido em [09:17] Larissa ("Decidido: 5 tentativas, backoff 1m/5m/30m/2h/12h"), com a DLQ em tabela separada definida em [09:18] Diego e o resumo final em [09:48] Larissa.

## Contexto

Clientes podem ficar indisponíveis por algum tempo. Quando uma entrega falha, o sistema precisa tentar de novo sem sobrecarregar o cliente e, passado um limite, parar de insistir e preservar o evento para análise e reprocessamento ([09:15] Diego).

Uma chamada que não responde dentro de 10 segundos é tratada como falha e marcada para nova tentativa ([09:42] Diego). Já houve cliente nosso com indisponibilidade de duas horas em manutenção planejada ([09:16] Diego).

## Fatores de decisão

- Cobrir janelas realistas de indisponibilidade do cliente, de horas, sem perder o evento ([09:16] Diego).
- Evitar evento pendurado para sempre quando o cliente deixou de existir ([09:15] Diego).
- Manter a leitura da outbox principal limpa e deixar evidência para depuração e reprocessamento ([09:18] Diego).
- Aceitação do negócio sobre o tempo total até a falha definitiva ([09:17] Marcos).

## Alternativas Consideradas

### Alternativa 1: Retry indefinido com backoff

Continuar tentando sem limite, com intervalos crescentes.

Fonte: [09:15] Diego

Descartada porque o evento ficaria pendurado para sempre se o cliente sumiu, ocupando a fila sem chance de sucesso.

### Alternativa 2: Apenas 3 tentativas

Um teto menor, mais agressivo, antes de considerar falha permanente.

Fonte: [09:16] Bruno; [09:16] Diego

Descartada porque três tentativas se esgotariam em cerca de 30 minutos, e uma indisponibilidade matinal, como a manutenção planejada de duas horas já vista num cliente, mataria o evento. Larissa fechou em cinco ([09:16] Larissa).

### Alternativa 3: Marcar o evento como falho na própria outbox

Sem tabela separada, a falha definitiva seria apenas um estado na outbox.

Fonte: [09:17] Larissa; [09:18] Diego

Descartada porque uma tabela separada deixa a leitura da outbox principal mais limpa e funciona como evidência para depuração e reprocessamento.

## Decisão

Cada evento tem um envio inicial e, em caso de falha, até 5 retentativas com backoff exponencial nos intervalos de 1 minuto, 5 minutos, 30 minutos, 2 horas e 12 horas ([09:17] Diego). Esgotadas as retentativas, o evento é copiado para uma tabela de dead letter separada, que guarda o payload, o motivo da falha e o horário ([09:18] Diego); a linha da outbox fica com o status `falhou`, como histórico, e deixa de ser lida pelo polling do worker. O reprocessamento é manual, por um endpoint administrativo que recoloca o evento na outbox como pendente ([09:18] Diego; [09:19] Larissa).

Interpretação registrada: a reunião fala em "5 tentativas" em [09:17] Diego e em [09:48] Larissa, mas os cinco intervalos listados só fazem sentido se houver um envio inicial seguido de 5 retentativas. Essa leitura soma cerca de 14,6 horas entre o primeiro envio e a última retentativa, coerente com o "quase 15 horas" dito por Diego em [09:17] Diego. A ambiguidade não foi esclarecida na reunião e permanece como questão em aberto.

## Consequências

### Positivas

- Janela de cerca de 14,6 horas cobre manutenções e quedas longas sem manter eventos pendurados indefinidamente.
- Eventos que falharam de vez ficam preservados e consultáveis, com reprocessamento controlado.
- A outbox principal permanece enxuta, o que ajuda o polling do worker.

### Negativas

- Uma segunda tabela para modelar, manter e eventualmente limpar.
- O reprocessamento depende de ação manual de um administrador.
- Cliente fora do ar por mais de cerca de 15 horas só recebe o evento após replay.

### Trade-off

Escolhe-se um teto finito com intervenção humana no final em vez de insistir para sempre. Perde-se a entrega automática de longa duração, e ganha-se previsibilidade, evidência para suporte e uma fila principal sem acúmulo. O negócio considerou aceitável a janela de cerca de 15 horas ([09:17] Marcos).

## Referências

- Transcrição: [09:15] Diego; [09:16] Bruno; [09:16] Diego; [09:16] Larissa; [09:17] Diego; [09:17] Marcos; [09:17] Larissa; [09:18] Diego; [09:19] Larissa; [09:42] Diego; [09:48] Larissa
- ADR relacionados: ADR-001 (outbox à qual o replay devolve o evento) e ADR-002 (worker que executa as retentativas)

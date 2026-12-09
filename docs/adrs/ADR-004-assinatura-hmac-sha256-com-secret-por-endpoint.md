# ADR-004: Assinatura HMAC-SHA256 com secret por endpoint e rotação com período de convivência

## Status

Aceito na reunião técnica de quinta-feira (a transcrição não registra a data do calendário; registrado em 2026-12-09, data da redação). Decidido em [09:22] Sofia ("Decidido: HMAC-SHA256 sobre o corpo do request, secret por endpoint, suporte a rotação com grace period de 24h").

## Contexto

Os eventos carregam dados de pedidos e saem para endpoints fora da infraestrutura da plataforma. O cliente precisa conseguir validar que a requisição veio realmente da plataforma e que ninguém adulterou o corpo no caminho ([09:19] Sofia).

Já houve cliente que vazou uma secret em log da própria aplicação ([09:22] Diego), então o desenho precisa limitar o estrago de um vazamento e permitir a troca da secret sem interromper o cliente.

Como complemento, a URL cadastrada precisa usar https, validação feita no schema de entrada e não uma decisão arquitetural separada ([09:23] Sofia). A assinatura cobre a integridade do corpo; o sigilo em trânsito fica a cargo do TLS.

## Fatores de decisão

- Autenticidade e integridade do corpo do evento ([09:19] Sofia).
- Padrão de mercado, com bibliotecas disponíveis em qualquer cliente sério ([09:20] Sofia).
- Contenção de dano em caso de vazamento de uma secret ([09:21] Sofia; [09:22] Diego).
- Segredo único por destino, para que cada cliente tenha uma chave independente das demais ([09:21] Sofia).
- Tempo para o cliente migrar seus sistemas ao trocar a secret ([09:21] Sofia).

## Alternativas Consideradas

### Alternativa 1: Secret global da plataforma

Uma única secret compartilhada por todos os endpoints de webhook.

Fonte: [09:21] Sofia

Descartada porque, se uma secret vaza, vazam todas: um único incidente comprometeria a assinatura de todos os clientes.

## Decisão

O corpo do request é assinado com HMAC usando SHA-256, e a assinatura segue num cabeçalho dedicado, de onde o cliente a verifica do seu lado ([09:20] Sofia). Cada endpoint de webhook tem uma secret única, não uma global ([09:21] Sofia). A secret é gerada pelo servidor e devolvida ao cliente no momento do cadastro ([09:31] Marcos).

A secret é rotacionável pelo próprio cliente pela API. Quando ele rotaciona, a secret antiga continua válida por 24 horas em paralelo com a nova, para que ele migre seus sistemas; depois desse período a antiga deixa de valer ([09:21] Sofia).

O cabeçalho de timestamp do envio permite ao cliente detectar replay, se quiser ([09:44] Diego). A revisão do código de geração de secret e de HMAC pela segurança foi reservada antes do deploy ([09:46] Sofia).

## Consequências

### Positivas

- O cliente consegue verificar origem e integridade de cada evento com uma técnica amplamente conhecida.
- O vazamento de uma secret afeta um único endpoint, não a plataforma inteira.
- A rotação com período de convivência permite trocar a secret sem janela de indisponibilidade.

### Negativas

- A plataforma precisa armazenar uma secret por endpoint e protegê-la, inclusive fora dos logs.
- Durante o período de convivência, duas secrets ficam válidas ao mesmo tempo, o que amplia a superfície por até 24 horas.
- A rotação exige que a plataforma controle qual secret é válida em cada momento durante o período de convivência.
- O cliente assume o trabalho de implementar a verificação da assinatura.

### Trade-off

Gerenciar muitas secrets (geração, armazenamento, rotação e convivência de duas versões) é mais complexo do que manter uma única secret global. A equipe aceitou esse custo operacional em troca de isolamento do impacto de vazamentos, que já aconteceram com um cliente ([09:22] Diego).

## Referências

- Transcrição: [09:19] Sofia; [09:20] Sofia; [09:20] Bruno; [09:21] Sofia; [09:21] Bruno; [09:22] Diego; [09:22] Sofia; [09:23] Sofia; [09:31] Marcos; [09:44] Diego; [09:46] Sofia
- ADR relacionado: ADR-005 (identificação do evento enviada junto com a assinatura)

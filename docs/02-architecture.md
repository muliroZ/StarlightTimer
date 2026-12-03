# 02 — Arquitetura

**Revisado em 27/11/2026.** O desenho [Macro-arquitetura](Macro-arquitetura.md) define a topologia; [Contexo](Contexo.md) §5–6 define responsabilidades e regras de dependência. O ER define o schema. As regras de tempo, XP, orbit e constelações estão em [10-domain-rules-decisions](10-domain-rules-decisions.md).

## Topologia

```mermaid
graph LR
    SPA["SPA React + TypeScript"] --> N["nginx"] --> API["API Spring Boot 4.1.1"]
    API --> PG[(PostgreSQL)]
    API -. cache-aside .-> R[(Redis)]
    API --> O[(Outbox no PostgreSQL)]
    O --> P["Publicador agendado"] --> K{{Kafka}} --> W["Workers"]
```

Na `dev`, o Compose executa nginx com a SPA, a API, PostgreSQL, Redis, Kafka e o worker de auditoria. A outbox publica os eventos externos no Kafka. A autenticação usa e-mail e senha com JWT e refresh token (#73, #74); o perfil `local` permite selecionar um usuário por `X-Usuario-Id`.

Na topologia, nginx recebe `/api/**` e serve o build estático. A API é um único artefato Spring Boot e a única escritora do schema principal. PostgreSQL é a fonte autoritativa; Flyway gerencia o schema com `ddl-auto=validate`. Redis é cache-aside para catálogos e leituras frequentes, com falha tratada como *miss*. O estado que decide conclusão de sessão nunca vem do cache. O worker de auditoria grava em [`auditoria.evento`](Contexo.md#er-de-auditoria), em schema separado e de acesso exclusivo do worker na aplicação. A posição das tarefas colaterais de autenticação segue aberta (ABERTO-03); login e emissão de token são síncronos na API.

## Organização do backend

O pacote base é `dev.amigoes.starlighttimer`. Desde o PR #126, o backend segue o estilo Spring MVC: `controller`, `service` e `repository`, com os módulos `identity`, `session`, `annotation`, `progression` e `social` como subpacotes de cada camada. As regras ficam em `model/domain/<module>`, em Java puro, e as entidades JPA, chaves e mapeadores, em `model/jpa/<module>`. Serviços em `service/<module>` coordenam as operações e delimitam as transações.

Os controllers e handlers HTTP ficam em `controller`. Controllers chamam os serviços diretamente, e os módulos se comunicam por serviços públicos ou eventos internos. Eventos, listeners e tipos auxiliares dos eventos ficam em `events`. `enums` e `records` agrupam os demais tipos por módulo. Exceções comuns ficam em `exceptions`, e configurações, em `config`. A árvore completa está em [Contexo](Contexo.md) §6.

## AD-2 — Tempo autoritativo no servidor

O cliente deriva a contagem de timestamps ancorados no horário do servidor. O servidor usa `iniciado_em` e `sessao_evento.ocorrido_em`, desconta pausas e decide a conclusão. D-1 exige 100% do tempo de foco; D-3 permite aviso até 5 segundos antes do fim e responde `409` com segundos restantes se faltar mais. `reportado_em` é apenas informativo. Descanso também exige 100% para ser `COMPLETED`, mas rende zero XP.

D-2 permite pausa apenas em foco, com teto acumulado de 10 minutos. Ao ultrapassá-lo, a sessão vira `ABANDONED` sem XP. A sessão nasce no início (AD-3) e cada transição gera `sessao_evento`. O job conclui sessões `RUNNING` vencidas com `terminado_em` calculado; abandono é reservado aos casos próprios, incluindo pausa acima do teto.

## AD-4 — ER e migrations

Toda mudança de schema começa no ER e segue para uma migration Flyway nova. `spring.jpa.hibernate.ddl-auto=validate`; `Clock` injetado para ler o tempo; UTC no banco. A data `sessao.dia_local` é fixada no início com virada às 04:00 no fuso IANA do perfil. A API devolve erros em `ProblemDetail` (RFC 9457). Os valores válidos de enum vêm das migrations.

## AD-5 e AD-6 — Progressão

A conclusão emite evento interno (`ApplicationEventPublisher`); `progression` concede XP, avalia insígnias e constelações na mesma transação da conclusão, de forma consistente com a resposta HTTP. `ganho_xp` é ledger append-only, com uma origem por linha. `perfil.xp_total` é cache transacional do ledger. Níveis, patentes e orbit são derivados. D-5 a D-11 estão detalhados em [10-domain-rules-decisions](10-domain-rules-decisions.md).

## Eventos externos e outbox

Eventos para workers não saem diretamente do serviço para Kafka. A transação de negócio grava uma linha de outbox; um publicador agendado envia ao Kafka e marca como publicada. A entrega é *at-least-once*, então consumidores deduplicam pelo ID do evento. A tabela de outbox está no ER. A #69 definiu os tópicos, o envelope JSON versionado e o primeiro lote de eventos em [Mapeamento de Eventos](11-event-mapping.md). A #77 entregou a migration e a publicação no Kafka. A #83 (BL-13) definiu o schema e os [eventos auditados](11-event-mapping.md#auditoria-do-primeiro-lote), e a #93 implementou o worker em `workers/audit`.

## Fora do MVP

WebSocket e salas co-op, presença, música, lembretes, cosméticos e ranking de amigos são posteriores. D-10 já define ranking semanal por minutos de foco, reiniciado segunda às 00:00 em `America/Sao_Paulo`; ele pode ser calculado na leitura. Não criar snapshots sem requisito de histórico.

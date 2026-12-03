# Backlog — StarlightTimer

**Revisado em 03/12/2026.** Fontes: [Contexo](Contexo.md) para arquitetura, colaboração e estado do projeto; [10-domain-rules-decisions](10-domain-rules-decisions.md) para D-1 a D-11. O ER e o diagrama macro continuam superiores para schema e topologia. Esta lista organiza trabalho e aponta para as issues do GitHub; o estado da implementação usa a `dev` em `4364f97`.

## Escopo e marcos

O MVP inclui autenticação, timer solo e descanso, histórico, anotações privadas, XP, níveis, 12 patentes, 22 insígnias, seis constelações e amizades. Ranking de amigos tem regra D-10 decidida, mas a funcionalidade é pós-MVP. Salas co-op, música, lembretes e cosméticos também são pós-MVP.

| Marco | Objetivo | Evidência de conclusão |
| --- | --- | --- |
| **M0 — Infra e regras de negócio (06/11)** | Infra, migrations e regras de negócio do domínio aos controllers | ✅ Fechado: 20/20 issues |
| **M1 — Autenticação, handlers e base do frontend (15/11)** | Auth, resumo do dia, cache, perfil de amigo, testes de fluxo, outbox + Kafka e base do frontend | ✅ Fechado em 03/12: 15/15 issues (#66–#80) |
| **M2 — Frontend: progressão (22/11)** | Telas de progressão, arte dos catálogos, nginx, convenções de API e worker de auditoria | ✅ Fechado em 03/12: 13/13 issues (#81–#93) |
| **M3 — Entrega (27/11)** | Nenhuma feature nova: bugs, dados de demonstração, README e ensaio | Em andamento: #94–#101 entregues; seguem #102, #103 e os ajustes de contrato #117–#121. O bug #151 foi corrigido na `dev` pelo PR #153 |
| **Pós-MVP** | Ranking, salas, música, lembretes, cosméticos | Decisões específicas e mudanças prévias nos diagramas |

A política de testes pós-M0 foi decidida em 17/11/2026 e está em [Contexo](Contexo.md) §10.1. A cobertura inicial (#76) roda na CI desde a #99 (BL-18).

## Decisões e bloqueios

- **D-1 a D-11:** resolvidos em [10-domain-rules-decisions](10-domain-rules-decisions.md). D-2 estabelece abandono da sessão ao ultrapassar 10 minutos acumulados de pausa, conforme confirmação do time em 05/11.
- **A-2** e **ABERTO-08** decididos na #66. O MVP usa e-mail e senha com acesso imediato. As restrições de `PASSWORD` estão no ER e na migration V8 (#74).
- **L-5** resolvido na #67. A matriz campo a campo está em [05-planning-checklist](05-planning-checklist.md) e é aplicada pelo perfil de amigo (#75). Anotações nunca são visíveis a terceiros.
- **T-1** resolvido na #70: monorepo, com o frontend em `frontend/`. **Q-4:** estratégia decidida em [Contexo](Contexo.md) §10.1 (#68); a CI executa `FluxoApiTest` (#99).
- **ABERTO-03:** confirmar tarefas colaterais de autenticação em worker ou API. Login e emissão de token permanecem síncronos na API.
- **ABERTO-10** resolvido na #83. O [ER](Contexo.md#er-de-auditoria) define `auditoria.evento` e o [mapeamento](11-event-mapping.md#auditoria-do-primeiro-lote) registra o lote auditado. Implementado na #93.

## Fila de implementação

Os IDs **BL-01 a BL-18** preservam as referências de [Contexo](Contexo.md) §13. Cada entrega aponta para as issues do GitHub; branches saem de `dev` como `<tipo>/<número-da-issue>-<descrição>`. As relações de bloqueio entre issues estão registradas no próprio GitHub (*blocked by*). Estado da implementação conferido na `dev` em `4364f97`. A cópia das notas no GitHub fica na `dev-docs`.

| ID | Entrega | Estado na `dev` | Issues |
| --- | --- | --- | --- |
| **BL-01** | Compose local para PostgreSQL e Redis, `.env.example` sem segredos | ✅ Concluído no M0; o Compose ganhou Kafka, nginx e o worker de auditoria no M1 e no M2 | #13, #22 |
| **BL-02** | Versionar ER e diagrama macro, com links nas notas e no repositório | ✅ Concluído no M3: diagramas em `docs/assets/` | #96 |
| **BL-03** | Datasource, Flyway, `ddl-auto=validate`, Redis e `open-in-view=false` | ✅ Concluído; `open-in-view=false` corrigido no M3 | #13 · M3: #94 |
| **BL-04** | Esqueleto hexagonal, `Clock`, erros RFC 9457 | ✅ Concluído no M0 (`GlobalExceptionHandler` com `ProblemDetail`) | #17 |
| **BL-05** | Spring Security, JWT, rotas públicas/protegidas | ✅ Concluído no M1: JWT stateless com rotas públicas e protegidas | #66 (A-2, ABERTO-08) → #73 |
| **BL-06** | CI de compilação em PR com `./mvnw -DskipTests verify` | ✅ Concluído no M0 (`ci.yml`); hoje a CI também executa `FluxoApiTest` e o lint e o build do frontend | #22 |
| **BL-07** | Cadastro, login, refresh/logout, perfil e configurações | ✅ Concluído: backend no M0 e no M1, telas no M1 e no M2 | #25, #28 · M1: #74, #79 · M2: #89 |
| **BL-08** | Sessão: início, pausa, retomada, conclusão, abandono, histórico e job | ✅ Concluído: backend e job no M0, Timer e Star Log no M1 e no M2 | #20, #26, #31 · M1: #80 · M2: #84 |
| **BL-09** | CRUD de notas de sessão e de dia | ✅ Concluído: backend no M0, interface no M2 | #29, #33 · M2: #85 |
| **BL-10** | Ledger de XP, nível/patente, orbit, 22 insígnias e seis constelações | ✅ Concluído: resumo do dia, cache dos catálogos, arte e telas no M1 e no M2. Bug #151 (resumo de recompensas) corrigido na `dev` pelo PR #153 | #21, #27, #32, #35, #37 · M1: #71, #72 · M2: #81, #86, #87, #88 |
| **BL-11** | Pedido, aceite/recusa/cancelamento, amizade, bloqueio, perfil de amigo | ✅ Concluído: perfil de amigo conforme L-5 no M1, interface no M2 | #19, #30, #34 · M1: #67 (L-5) → #75 · M2: #90 |
| **BL-12** | Outbox e Kafka: ER, migration, payload versionado, publicador, idempotência | ✅ Concluído no M1: migration V7 e publicador agendado | #69 → #77 |
| **BL-13** | Worker de auditoria e schema próprio | ✅ Concluído no M2: migration V9 e worker em Go em `workers/audit` | #83 → #93 |
| **BL-14** | nginx para API e build estático | ✅ Concluído no M2: serviço `star-web` | #92 |
| **BL-15** | Publicar a cópia de referência na `dev-docs` e alinhar os guias da branch de código | ✅ Concluído: cópia de referência na #66; notas, índice e guias da branch de código sincronizados na #100 e README da raiz na #101 | #66, #100, #101 |
| **BL-16** | Decidir T-1 e criar frontend Vite + React + TypeScript | ✅ Concluído: base no M1, telas no M2, acessibilidade e céu pessoal no M3 | M1: #70, #78, #79, #80 · M2: #84–#91 · M3: #98, #144–#146, #149 |
| **BL-17** | Convenções de API, paginação e formato de erro; avaliar OpenAPI | ✅ Concluído no M2 (T-9, T-10). Ajustes de contrato em aberto no M3 | #82 · M3: #117–#121 |
| **BL-18** | Implementar cobertura prioritária de Q-4 e tornar a suíte obrigatória na CI | ✅ Concluído: a cobertura de fluxo da #76 roda no job `CI backend`, check obrigatório em `dev` e `main` desde a #99. A suíte completa (`./mvnw test`) roda localmente | #68 → #76 · M3: #99 (regressão manual) |

### Issues por milestone

**M1 — Autenticação, handlers e base do frontend (até 15/11):** #66 A-2/ABERTO-08 · #67 L-5 · #68 política de testes · #69 outbox no ER · #70 scaffold do frontend · #71 resumo do dia · #72 `@Cacheable` nos catálogos · #73 Spring Security + JWT · #74 cadastro com senha, login, refresh e logout · #75 perfil de amigo · #76 testes de fluxo · #77 outbox + Kafka · #78 `deriveStage` e `<StellarTimer>` · #79 login e cadastro · #80 tela do Timer.

**M2 — Frontend: progressão (até 22/11):** #81 arte dos catálogos · #82 convenções de API · #83 schema de auditoria · #84 Star Log · #85 anotações · #86 Perfil · #87 Constelações · #88 recompensas · #89 Configurações · #90 amigos · #91 estados vazios e de erro (F-9) · #92 nginx · #93 worker de auditoria.

**M3 — Entrega (até 27/11):** #94 `open-in-view` ativo (bug) · #95 remover classes duplicadas sem uso · #96 versionar ER e diagrama macro · #97 dados de demonstração (perfil `demo`) · #98 acessibilidade (F-3, F-4) · #99 regressão manual e triagem de bugs · #100 sincronizar documentação · #101 README da raiz · #102 promover `dev` para `main` · #103 roteiro e ensaio da apresentação. Entraram depois: #117–#121 ajustes de contrato da API · #144–#146 bugs de foco e contraste (corrigidos) · #149 céu pessoal no fundo (entregue) · #151 resumo de recompensas incompleto (bug, corrigido na `dev` pelo PR #153).

Caminho crítico: #66 → #73 → #74 → #79 → #80 → #88, e #70 → #78 → #80. Arte (#81) bloqueia Perfil e Constelações; estes, com o Star Log, bloqueiam os estados vazios (#91). No M3, a regressão (#99) espera todas as telas do M2, o nginx e o worker; a promoção para `main` (#102) espera regressão, documentação, README, diagramas, acessibilidade e os dois ajustes de código; o ensaio (#103) vem por último, com os dados de demonstração (#97).

## Critérios manuais prioritários

1. Foco de 15 a 90 minutos em passos de 5; descanso curto de 3 a 15 minutos; valores fora da faixa são recusados.
2. Aviso de conclusão com até 5 segundos restantes é aceito; com 6 segundos, responde `409` e informa o tempo restante. Abandono rende zero XP.
3. Sessão `RUNNING` vencida é concluída pelo job com `terminado_em` calculado; pausa acumulada acima de 600 segundos abandona sem XP.
4. `dia_local` é fixado no início usando virada às 04:00 no fuso do perfil; alteração posterior de fuso não reescreve o passado.
5. XP da sessão = minutos planejados; insígnia e constelação usam `xp_recompensa` do catálogo. Um evento não concede XP duplicado.
6. Aceite de pedido gera amizade pelo trigger e remove o pedido; a API consulta a amizade após o `UPDATE`.

Registrar comandos, resposta e consulta SQL observada na seção “Como foi testado” do PR. Esta seção é um roteiro manual, não uma suíte automatizada.

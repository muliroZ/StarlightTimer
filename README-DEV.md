# Guia de desenvolvimento — StarlightTimer

Este guia segue o [contexto do projeto](https://github.com/muliroZ/StarlightTimer/blob/dev-docs/docs/Contexo.md). O [ER original](docs/assets/modelo-er.png) mostra as entidades e seus relacionamentos. O [diagrama de macro-arquitetura](docs/assets/macro-arquitetura.svg) mostra a topologia e os fluxos de dados. A [cena original do macro](docs/assets/Macro-arquitetura.md) pode ser aberta no Obsidian com o Excalidraw. As decisões D-1 a D-11 estão em [10-domain-rules-decisions](https://github.com/muliroZ/StarlightTimer/blob/dev-docs/docs/10-domain-rules-decisions.md).

## Documentação do projeto

As notas do projeto são mantidas no Obsidian e publicadas como cópia de referência na branch [`dev-docs`](https://github.com/muliroZ/StarlightTimer/tree/dev-docs/docs). O [índice das notas](https://github.com/muliroZ/StarlightTimer/blob/dev-docs/docs/README-INTERNAL.md) indica a ordem de leitura e as fontes da verdade.

| Nota | Conteúdo |
| --- | --- |
| [Contexo](https://github.com/muliroZ/StarlightTimer/blob/dev-docs/docs/Contexo.md) | Estado do repositório, stack, arquitetura, convenções, divergências e decisões |
| [01-product-overview](https://github.com/muliroZ/StarlightTimer/blob/dev-docs/docs/01-product-overview.md) | Visão, escopo do MVP e termos temáticos |
| [02-architecture](https://github.com/muliroZ/StarlightTimer/blob/dev-docs/docs/02-architecture.md) | Topologia, organização do backend e decisões AD |
| [03-domain-model](https://github.com/muliroZ/StarlightTimer/blob/dev-docs/docs/03-domain-model.md) | Entidades e regras do modelo |
| [04-frontend-design-system](https://github.com/muliroZ/StarlightTimer/blob/dev-docs/docs/04-frontend-design-system.md) | Tokens, telas e timer estelar |
| [05-planning-checklist](https://github.com/muliroZ/StarlightTimer/blob/dev-docs/docs/05-planning-checklist.md) | IDs de decisões resolvidas e em aberto, incluindo a matriz L-5 |
| [06-git-workflow](https://github.com/muliroZ/StarlightTimer/blob/dev-docs/docs/06-git-workflow.md) | Branches, commits, PRs e CI |
| [07-workflow-additional-ideas](https://github.com/muliroZ/StarlightTimer/blob/dev-docs/docs/07-workflow-additional-ideas.md) | Ideias opcionais de colaboração |
| [08-entity-inventory](https://github.com/muliroZ/StarlightTimer/blob/dev-docs/docs/08-entity-inventory.md) | Tabelas do MVP e escopo posterior |
| [09-architecture-&-action-plan](https://github.com/muliroZ/StarlightTimer/blob/dev-docs/docs/09-architecture-%26-action-plan.md) | Notas complementares de arquitetura |
| [10-domain-rules-decisions](https://github.com/muliroZ/StarlightTimer/blob/dev-docs/docs/10-domain-rules-decisions.md) | D-1 a D-11 e catálogos iniciais |
| [11-event-mapping](https://github.com/muliroZ/StarlightTimer/blob/dev-docs/docs/11-event-mapping.md) | Tópicos Kafka, envelope, eventos e lote auditado |
| [12-api-conventions](https://github.com/muliroZ/StarlightTimer/blob/dev-docs/docs/12-api-conventions.md) | Rotas, campos JSON, datas, paginação e erros |
| [Backlog](https://github.com/muliroZ/StarlightTimer/blob/dev-docs/docs/Backlog.md) | Marcos, estado de BL-01 a BL-18 e critérios manuais |

Quando uma mudança na `dev` altera uma decisão, um fluxo ou o estado do projeto, atualize a nota correspondente no Obsidian e publique a cópia na `dev-docs` por PR, a partir da própria `dev-docs`.

## 1. Arquitetura e dependências

O ER original já inclui identidade por senha, outbox e auditoria. Ainda há diferenças de detalhe entre o desenho e as [migrations Flyway](src/main/resources/db/migration). Por exemplo, os limites de foco e pausa são restrições de `configuracoes_usuario` na V1, e `ganho_xp` tem FKs para `sessao`, `constelacao` e `insignia` na V3.

A API usa Spring MVC. Controllers chamam serviços diretamente. Os serviços coordenam os casos de uso e delimitam as transações. Regras e transições do modelo de negócio são escritas em Java puro. Entidades JPA representam o schema e são convertidas por mapeadores.

As chamadas entre módulos passam pelas operações públicas dos serviços ou por eventos internos. Os repositórios usam Spring Data, `EntityManager` ou JDBC conforme a operação.

## 2. Organização dos pacotes

```text
dev.amigoes.starlighttimer/
├── controller/
├── service/
│   ├── annotation/
│   ├── identity/
│   ├── progression/
│   ├── session/
│   └── social/
├── repository/
│   ├── annotation/
│   ├── identity/
│   ├── progression/
│   ├── session/
│   └── social/
├── model/
│   ├── domain/       # Por módulo
│   └── jpa/         # Entidades, chaves e mapeadores por módulo
├── records/
├── enums/
├── exceptions/
├── events/
│   └── kafka/
│       ├── payloads/
│       └── outbox/
├── config/
└── StarlighttimerApplication.java
```

Os pacotes usam nomes em inglês. Modelos, métodos, campos e mensagens usam português. Identificadores evitam acentos e cedilha. Constantes persistidas em enums seguem os valores definidos nas migrations.

- `controller` reúne endpoints e handlers HTTP. Comandos, respostas e outros records ficam em `records/<module>`, e enums em `enums/<module>`.
- `service/<module>` reúne os serviços Spring. `service/identity` contém também `UsuarioAtualPort` e suas implementações para JWT e para o perfil local.
- `repository/<module>` agrupa operações de persistência. `SessaoRepository` grava a sessão e seu registro de evento; `CirculoSocialRepository` reúne pedidos, amizades e bloqueios. Progressão usa `CatalogoProgressaoRepository` para os catálogos e `ProgressaoRepository` para histórico, XP e conquistas.
- `model/domain/<module>` contém os modelos e regras em Java puro. `SessaoEvento` fica nesse pacote por representar o histórico do timer. Entidades JPA, chaves e mapeadores ficam em `model/jpa/<module>`.
- `events` reúne eventos internos, listeners e o fluxo Kafka. `SessaoConcluida` dispara a concessão de XP. Os contratos Kafka ficam em `events/kafka`, com a gravação e a publicação em `events/kafka/outbox`.
- `exceptions` contém exceções de domínio, e `config` reúne as configurações transversais.

## 3. Implementar um caso de uso

1. Modele as regras em `model/domain/<module>` e injete `Clock` nos serviços que precisam consultar a hora.
2. Implemente a operação em `service/<module>`, com dependências no construtor e a transação adequada ao fluxo.
3. Agrupe operações de banco relacionadas em `repository/<module>`. Declare `@Table(name = ...)` nas entidades JPA e use mapeadores para converter entre entidade e domínio.
4. No controller, injete o serviço e use Bean Validation para formato e obrigatoriedade dos dados de entrada. Os handlers em `controller` traduzem exceções para `ProblemDetail` (RFC 9457).
5. Registre os passos de verificação e os resultados no PR.

### Persistência, cache e eventos

- Mudanças de schema começam no ER e viram uma nova migration Flyway. Nunca edite migrations já mergeadas em `dev`; mantenha `ddl-auto=validate`.
- PostgreSQL é a fonte da verdade. Redis guarda os catálogos de progressão no padrão cache-aside (seção 11). Nesse padrão, escritas invalidam as chaves correspondentes e falhas de cache são tratadas como miss. A validação de conclusão de sessão lê estado autoritativo do banco.
- A progressão reage a eventos internos de conclusão, com XP consistente na mesma transação da sessão. O ledger `ganho_xp` é append-only e `perfil.xp_total` é seu cache transacional.
- Eventos externos são gravados no outbox na transação de negócio e publicados depois no Kafka. Consumidores precisam ser idempotentes. Mudanças na tabela de outbox começam no ER.
- O aceite de amizade atualiza o status do pedido; o trigger cria a amizade e exclui o pedido. O repositório faz flush, e o caso de uso carrega a amizade para a resposta.

## 4. Ambiente local e verificação

Pré-requisitos: Java 21, Docker, Docker Compose e Git. Use sempre o Maven Wrapper do repositório.

Copie `.env.example` para `.env`.

```bash
cp .env.example .env
openssl rand -base64 48
```

Antes de subir o Docker Compose ou iniciar a aplicação, preencha as variáveis em `.env`. Todos os perfis, inclusive `local`, exigem `JWT_SECRET` com pelo menos 32 bytes em UTF-8 e `JWT_VALIDITY_TIME` positivo. Use a saída do OpenSSL como valor de `JWT_SECRET` e mantenha `JWT_VALIDITY_TIME=3600000` para uma hora. Mantenha `.env` fora do versionamento.

Gere valores distintos para `DB_API_PASSWORD` e `DB_AUDIT_PASSWORD` com `openssl rand -hex 32`. Em um ambiente com volume existente, preserve os valores de `POSTGRES_DB`, `POSTGRES_USER` e `POSTGRES_PASSWORD` usados pela instância e acrescente as duas senhas de execução ao `.env`.

### Aplicação completa via Docker Compose

```bash
docker compose up -d --build
```

Abra `http://localhost:8088` ou use a porta configurada em `WEB_PORT`. O serviço `star-web` publica o nginx apenas no loopback. A SPA, as rotas `/api/**` e o Swagger em `/swagger-ui.html` usam a mesma origem e dispensam CORS. A API usa `SERVER_PORT` dentro da rede do Compose.

O Compose executa as migrations no serviço `star-db-migrate`. Depois, `star-db-permissions` aplica as permissões. A API usa `starlight_api` para acessar as tabelas de negócio do schema `public`. O worker usa `starlight_auditoria` para inserir em `auditoria.evento` e ler a coluna `id` exigida pela deduplicação. O histórico do Flyway fica reservado à administração.

### Dados de demonstração (#97)

Em uma instância dedicada à apresentação, configure `SPRING_PROFILES_ACTIVE=demo` e `DEMO_PASSWORD` no `.env` e suba o Compose. Para executar via Maven, prepare o banco como na seção de desenvolvimento e inicie a API com o mesmo perfil. A carga inicial usa uma única transação e preserva o histórico das contas quando a aplicação reinicia. Use uma base nova para iniciar outra apresentação a partir do mesmo cenário.

Entre em `/login` com a senha definida em `DEMO_PASSWORD` e um dos e-mails abaixo.

| Conta | Estado inicial |
| --- | --- |
| `novata@example.test` | Primeiro dia, nível 1, sem estrelas ou XP. Recebeu um pedido da Regular. |
| `regular@example.test` | Nível 13, 60 estrelas em 15 dias ativos ao longo de cerca de três semanas, orbit atual de 6 dias e anotações recentes. Desbloqueou 8 insígnias e The First Firmament. É amiga da Veterana. |
| `veterana@example.test` | Nível 32 (Celestial Warden), 255 estrelas em 72 dias ativos: uma orbit de 10 dias, 18 dias sem estrelas e a orbit atual de 62 dias, com focos de madrugada, amanhecer, almoço e tarde, descansos vinculados e anotações nos últimos 35 dias. Desbloqueou todas as constelações e 19 das 22 insígnias; A Thousand Suns, Event Horizon e Stellar Legacy ficam em progresso. Bloqueou a Novata. |

O histórico termina no dia lógico anterior à primeira inicialização. Para verificar a carga, consulte `GET /api/v1/me/progressao` com o JWT de cada conta e compare `xpTotal` com a soma de `ganho_xp` por usuário. Confira a amizade em `GET /api/v1/me/amigos` e o pedido em `GET /api/v1/me/pedidos`. O teste `DadosDemonstracaoTest` também verifica o bloqueio, que fica em `lista_bloqueio`, e a reexecução da carga.

### Worker de auditoria

O serviço `star-audit` usa o grupo Kafka `starlight-auditoria` e registra os sete eventos v1 de `starlight.sessoes`, `starlight.pedidos-amizade` e `starlight.perfis`. O worker confirma o offset após a gravação ou a detecção de uma duplicata pelo UUID do evento. Tipos fora do escopo são ignorados. Se uma mensagem auditada estiver inválida ou o banco falhar, o worker registra tópico, partição e offset no log e encerra o consumo sem confirmar a mensagem.

```bash
docker compose up -d --build star-audit
docker compose logs -f star-audit
```

Para testar o módulo com Go 1.26 ou superior, execute `go test ./...` dentro de `workers/audit`.

### Desenvolvimento com Maven e Vite

Suba PostgreSQL, Redis e Kafka e espere o provisionamento do banco concluir antes de iniciar a API pelo Maven. Se a stack completa estiver em execução, pare `star-web` e `star-api` com `docker compose stop star-web star-api`.

```bash
docker compose up -d --build star-db-permissions star-redis star-kafka
docker compose wait star-db-permissions
./mvnw -DskipTests compile
./mvnw -DskipTests spring-boot:run
```

Neste modo, a API atende em `http://localhost:8081` por padrão e publica o health em `http://localhost:8081/actuator/health`. O Vite serve a SPA em `http://localhost:5173` quando iniciado conforme os passos de frontend abaixo.

No Windows, use `mvnw.cmd`:

```powershell
.\mvnw.cmd -DskipTests compile
.\mvnw.cmd -DskipTests spring-boot:run
```

Para empacotar ou executar a verificação de build:

```bash
./mvnw -DskipTests clean package
./mvnw -DskipTests verify
```

**Política de testes (Q-4).** Assistentes de IA podem executar os testes relevantes. Podem escrever ou alterar testes quando a tarefa pedir, quando a política do projeto exigir ou para cobrir uma regressão concreta que a suíte existente não detecta.

Priorize testes unitários para invariantes de domínio e testes de integração para persistência e transações. A primeira cobertura inclui conclusão e abandono de sessão, concessão única de XP, autorização de anotações e aceite de amizade via trigger. Use PostgreSQL via Testcontainers e inclua Redis nos cenários de cache. Mantenha o Docker disponível para os testes com containers.

```bash
./mvnw test
```

A CI verifica o build e executa `FluxoApiTest` com `-Dtest=FluxoApiTest verify`. O teste cobre o fluxo da #76 com PostgreSQL e Redis via Testcontainers. Registre os testes executados e os passos manuais relevantes no PR. Consulte também o [registro da regressão manual](docs/regressao-manual.md).

### Swagger e OpenAPI

O springdoc gera a spec OpenAPI a partir dos controllers e dos records de `records/<module>`. Health, Swagger e a spec têm acesso público em todos os perfis.

| Modo | Swagger UI | Spec JSON |
| --- | --- | --- |
| Maven | `http://localhost:8081/swagger-ui.html` | `http://localhost:8081/v3/api-docs` |
| Docker Compose | `http://localhost:8088/swagger-ui.html` | `http://localhost:8088/v3/api-docs` |

No Docker Compose, use a porta de `WEB_PORT` se ela tiver sido alterada. O nginx encaminha o Swagger e a spec à API na mesma origem da SPA.

No perfil `local`, as rotas de negócio funcionam no **Try it out** sem token, com o usuário padrão. O Swagger não oferece campo para `X-Usuario-Id`; para operar como outro usuário, use `curl` conforme [Acesso local sem JWT](#acesso-local-sem-jwt). Fora do `local`, execute `POST /api/v1/auth/login` no próprio Swagger e copie o `accessToken` da resposta. Em seguida, clique em **Authorize** e cole o token, sem o prefixo `Bearer`.

A spec é a referência do contrato da API (**T-10**). No MVP, o frontend não gera tipos a partir dela: cada feature escreve os próprios tipos ao lado das chamadas, espelhando os records de resposta. As convenções de rotas, campos JSON, datas, paginação e erros estão em [12-api-conventions](https://github.com/muliroZ/StarlightTimer/blob/dev-docs/docs/12-api-conventions.md) (**T-9**). Endpoints novos seguem essas convenções. As divergências conhecidas da spec, como status de sucesso e campos obrigatórios, são tratadas na #121.

### Autenticação

Fora do perfil `local`, envie `Authorization: Bearer <JWT>` nas chamadas protegidas. O token usa HS256, com o UUID de um usuário ativo em `sub`, expiração em `exp` e identificador único em `jti`. No Swagger, use **Authorize** para informar o token.

A configuração de assinatura é obrigatória em todos os perfis, inclusive `local`.

- `JWT_SECRET` é o segredo de assinatura, com pelo menos 32 bytes em UTF-8. Gere o valor com `openssl rand -base64 48`.
- `JWT_VALIDITY_TIME` deve ser positivo. O valor `3600000` representa uma hora em milissegundos.
- `JWT_REFRESH_VALIDITY_TIME` deve ser positivo. O padrão `2592000000` representa 30 dias em milissegundos.
- `CORS_ALLOWED_ORIGINS` aceita origens separadas por vírgula. O padrão de desenvolvimento é `http://localhost:5173`.

Health, Swagger e as quatro operações de autenticação têm acesso público. As operações abaixo recebem JSON via POST. O servidor ignora o cabeçalho `Authorization` nesses POSTs, inclusive quando o Bearer expirou.

| Rota | Campos do corpo | Resposta |
| --- | --- | --- |
| `/api/v1/auth/cadastro` | `email`, `senha`, `nomeExibido`, `fusoHorario` | `201` com `id`, `email`, `nomeExibido` e `fusoHorario` |
| `/api/v1/auth/login` | `email`, `senha` | `200` com o par de tokens |
| `/api/v1/auth/refresh` | `refreshToken` | `200` com um novo par de tokens |
| `/api/v1/auth/logout` | `refreshToken` | `204`, inclusive se o token já foi revogado |

No cadastro, informe um fuso IANA e uma senha de pelo menos 8 caracteres e até 72 bytes em UTF-8. O servidor armazena o hash BCrypt da senha e responde `409` para um e-mail já cadastrado. O login responde `401` com a mesma mensagem para credenciais inválidas.

O par contém `accessToken`, `refreshToken`, `tipoToken` (`Bearer`) e `expiraEmSegundos` (do access token). O servidor persiste apenas o hash SHA-256 do refresh token e registra o `User-Agent` de login ou refresh quando fornecido. Substitua os dois tokens a cada refresh bem-sucedido. Se o refresh token for desconhecido, expirado ou já revogado, o refresh responde `401`.

O logout revoga o refresh token apresentado. Um access token já emitido continua válido durante sua vigência. Se um refresh concorrente vencer o logout do mesmo token, o refresh token sucessor continua válido.

### Frontend e autenticação

Configure `VITE_API_BASE_URL=/api` no `.env` da raiz. Se o seu `.env` ainda usa `/api/v1`, atualize para `/api`. As chamadas do frontend já incluem o prefixo `/v1`. Em desenvolvimento, o Vite encaminha `/api` para `http://localhost:${SERVER_PORT}`, com porta padrão `8081`.

Com PostgreSQL, Redis e Kafka ativos, inicie a API a partir da raiz com `SPRING_PROFILES_ACTIVE=jwt JWT_VALIDITY_TIME=60000 ./mvnw -DskipTests spring-boot:run`. Esse perfil valida o JWT. Para exercitar a renovação após o primeiro 401, aguarde a validade curta e a tolerância de relógio do validador.

Em outro terminal, entre em `frontend/` e execute `bun install --frozen-lockfile` e `bun run dev`. Abra `http://localhost:5173`, a origem permitida pela API por padrão. Para rodar o Vite em outra origem, inclua-a na configuração existente `CORS_ALLOWED_ORIGINS`. Na [aplicação completa via Docker Compose](#aplicação-completa-via-docker-compose), `star-web` encaminha `/api/**` à API e serve a SPA também no acesso direto a rotas como `/login` e `/cadastro`.

### Acesso local sem JWT

Sem perfil ativo explícito, a API usa o perfil `local`. Para iniciar nesse perfil, configure `JWT_SECRET` e `JWT_VALIDITY_TIME` em `.env` conforme os passos de setup. A API cria no startup um usuário padrão (`00000000-0000-0000-0000-000000000001`) com perfil e configurações. Os endpoints de negócio usam esse usuário sem exigir autenticação nem cabeçalhos. As rotas `/api/v1/auth/**` também funcionam em `local` para exercitar o fluxo de login, mas o adaptador local ignora o access token emitido. Use `X-Usuario-Id` para selecionar a conta nas rotas de negócio.

Para criar outro usuário local, chame `POST /api/v1/usuarios/local` com `email`, `nomeExibido` e `fusoHorario` IANA. A resposta `201` contém o `id`. Envie `X-Usuario-Id: <id>` nas chamadas seguintes para selecionar esse usuário. O cabeçalho é opcional e só funciona no perfil `local`; IDs inexistentes ou inativos recebem `404`. Não use o perfil `local` em ambiente exposto a usuários externos.

```bash
curl -i http://localhost:8081/api/v1/me/perfil
curl -i -X POST http://localhost:8081/api/v1/usuarios/local \
  -H 'Content-Type: application/json' \
  -d '{"email":"outra-pessoa@example.test","nomeExibido":"Outra pessoa","fusoHorario":"America/Recife"}'
curl -i http://localhost:8081/api/v1/me/perfil -H 'X-Usuario-Id: <id-retornado>'
```

Para verificar um CRUD, crie uma anotação com `POST /api/v1/anotacoes` (`conteudo` e `dataAnotacao`), consulte com `GET /api/v1/anotacoes?data=YYYY-MM-DD`, edite com `PATCH /api/v1/anotacoes/{id}` (`conteudo`) e remova com `DELETE /api/v1/anotacoes/{id}`. Use o mesmo cabeçalho nas quatro chamadas se quiser operar como o segundo usuário. As rotas locais também aparecem em `/swagger-ui.html`.

## 5. Contribuição

- Use os templates de issue existentes. Preserve os títulos dos campos usados pela triagem automática.
- Crie a branch a partir de `dev`, no padrão `<tipo>/<numero-da-issue>-<descricao>`, como `fix/21-alinha-guia-contexto`.
- Use Conventional Commits: `<tipo>(<escopo>): <resumo>`. Os escopos de commit continuam em português conforme o contexto; são independentes dos nomes dos pacotes e incluem áreas como `docs`, `infra` e `ci`.
- Abra PR para `dev` e preencha o template. Use `Closes #N` quando o PR resolver a issue e cite IDs de decisões sem renomeá-los.
- Na seção de validação, registre os testes executados, passos manuais ou revisão documental e descreva o resultado.
- Atualize a documentação no mesmo PR quando mudar uma decisão ou fluxo e marque a opção correspondente no template.
- Não faça commit, push ou merge direto em `dev` ou `main`.

## 6. Checklist de revisão

- [ ] Classes estão na camada e no módulo corretos, com pacotes em inglês e identificadores de negócio em português?
- [ ] `model/domain` usa apenas Java e tipos do próprio domínio, sem imports de Spring ou JPA?
- [ ] Serviços em `service/<module>` delimitam as transações e dependem de repositórios do próprio módulo?
- [ ] Comunicação entre módulos usa operação pública de serviço ou evento interno?
- [ ] Controllers chamam serviços e usam records próprios de `records/<module>`?
- [ ] Entidades JPA e modelos de domínio estão separados por mapeadores?
- [ ] Tempo usa `Clock`, e enums seguem as migrations?
- [ ] Schema, cache, transações e eventos respeitam as fontes da verdade?
- [ ] O PR registra a validação realizada e respeita a política de testes?

## 7. Contrato declarativo das insígnias (D-9)

O seed `V6__seed_catalogos.sql` propõe a versão 1 de `insignia.criterio_json`. A migration guarda dados do catálogo como contrato declarativo; `CalculadoraMetricasInsignias` calcula em código as métricas de cada insígnia. `contagem_alvo` é o limiar numérico, e `xp_recompensa` é concedido uma única vez no desbloqueio.

| `tipo_criterio` | Medida para comparar com `contagem_alvo` | Campos da versão 1 |
| --- | --- | --- |
| `CONTAGEM_SESSOES` | Quantidade de sessões que passam pelos filtros | `filtros` e, quando aplicável, `janela_hora_local` |
| `MINUTOS_FOCO` | Soma do foco de sessões concluídas em minutos | `filtros`, `campo_soma`, `unidade_origem`, `unidade_alvo` |
| `ORBIT` | Maior sequência de dias lógicos consecutivos com estrela | `filtros`, `campo_dia`, `agregacao` |
| `DIAS_ATIVOS` | Dias lógicos distintos com estrela | `filtros`, `campo_dia`, `consecutivos` |
| `CONTAGEM_DESCANSOS` | Descansos concluídos vinculados a foco | `filtros`, `vinculo_foco` |
| `CONTAGEM_ANOTACOES` | Anotações de sessões concluídas | `sessao_vinculada` |
| `DIAS_ANOTACOES` | Dias lógicos distintos de criação de anotações | `campo_instante`, `fuso`, `virada_dia_local`, `consecutivos` |
| `ESPECIAL` | Medida da regra nomeada em `regra` | Parâmetros próprios de `CELESTIAL_CLOCKWORK`, `STABLE_FUSION`, `REIGNITION` ou `PHOENIX_FLAME` |

Todo JSON tem `versao: 1`. Em `filtros`, `tipo` e `status` usam os valores das migrations; `tempo_de_pausa: 0` restringe a sessão sem pausa. `janela_hora_local` usa `iniciado_em`, com limite inicial inclusivo e final exclusivo. `PERFIL_NA_AVALIACAO` significa interpretar o instante no fuso do perfil vigente na avaliação, conforme D-9; não altera `sessao.dia_local`, congelado no início pela D-7.

`campo_dia: "dia_local"` usa o dia lógico da sessão, cuja virada é às 04:00 locais. Em `MINUTOS_FOCO`, `tempo_de_foco` está em segundos e o alvo em minutos. `vinculo_foco` requer foco concluído do mesmo usuário e início do descanso entre 0 e 120 segundos depois do término do foco. `DIAS_ANOTACOES` deriva o dia lógico de `criado_em`, nunca de `data_anotacao`. Para `ESPECIAL`, o avaliador em código usa `regra` para selecionar uma das quatro regras de D-9; não há avaliador genérico de JSON (regra 10 do Contexo §8).

## 8. Concessão de progressão na conclusão (D-5, D-6, D-9 e D-11)

O caso de uso persiste a conclusão em `sessao` e publica `SessaoConcluida` na transação corrente. O listener faz `flush` do contexto JPA e executa `ConcederProgressaoService` com propagação `MANDATORY`. Depois da publicação síncrona, o caso de uso grava a recompensa em `sessao_evento.payload`, junto do tempo de foco. Se a concessão falhar, a mesma transação desfaz a conclusão.

A resposta da conclusão e os itens concluídos de `GET /api/v1/sessoes` trazem o resultado da sessão, com XP, insígnias, constelações, novo nível e a nova patente quando houver mudança. Isso vale para conclusões pelo navegador e pelo job. Para eventos antigos sem recompensa gravada, o histórico retorna `recompensa: null` e o Timer ainda pode usar a diferença entre os snapshots de progressão, quando disponíveis.

O `ProgressaoRepository` bloqueia a linha de `perfil` antes de ler o histórico, serializando concessões do usuário. O ledger usa os índices únicos de `ganho_xp` para tornar a concessão idempotente. Só depois de gravar as três possíveis origens (`origem_sessao`, `origem_insignia`, `origem_constelacao`) o serviço acrescenta o total concedido a `perfil.xp_total`, na mesma transação. Descanso não ganha XP por sessão, mas pode avançar Cooling Nebula. O histórico lê sessões `COMPLETED` do PostgreSQL, sem Redis, e avalia as 22 métricas de D-9. `insignia_usuario` guarda o melhor progresso, com `desbloqueado_em` explicitamente nulo antes do desbloqueio; `constelacao_usuario` só recebe linhas após cumprir insígnias e estrelas. Reprocessar o evento de foco retorna recompensa zero e não avança métricas; o descanso usa métricas absolutas e as chaves únicas de desbloqueio para não repetir recompensa.

Para verificar manualmente: conclua um foco de 25 minutos, confira na resposta 75 XP, First Light e nível 2, e compare `perfil.xp_total` com `SUM(ganho_xp.quantidade)`. Publique de novo o mesmo evento e confirme que as contagens e o ledger não mudam. Conclua um descanso e confirme que não há linha `ganho_xp` com sua sessão como origem. Depois de dez focos e duas insígnias da First Firmament, confirme que o décimo foco desbloqueia a constelação uma única vez. Confira também que um foco abandonado não gera recompensa.

### API de sessão (#31)

`POST /api/v1/sessoes` recebe `tipo` (`FOCUS` ou `SHORT_BREAK`), `duracaoPlanejada` opcional e `reportadoEm` opcional. A duração padrão vem de `configuracoes_usuario`; `diaLocal` é calculado no fuso IANA do perfil, com virada às 04:00. A resposta 201 inclui `id`, `iniciadoEm`, `duracaoPlanejada` e `horarioServidor`. Uma sessão ativa devolve 409 com `sessaoId`, com o índice parcial do banco como garantia final.

`PATCH /api/v1/sessoes/{id}` recebe `status` (`PAUSED`, `RUNNING`, `ABANDONED` ou `COMPLETED`) e `reportadoEm` opcional. Cada transição grava `sessao_evento` com `origem=CLIENTE`; o horário informado pelo cliente nunca decide a conclusão. Um pedido de conclusão mais de cinco segundos antes do fim devolve 409 com `segundosRestantes` e preserva `CONCLUSAO_REJEITADA`. Uma conclusão válida devolve a recompensa concedida pela progressão na mesma transação. O job percorre sessões ativas a cada 30 segundos, conclui as vencidas e abandona as pausadas por mais de 600 segundos acumulados, com eventos de origem `AGENDADOR`.

`GET /api/v1/me/sessao-ativa` devolve 200 ou 204. `GET /api/v1/sessoes` aceita `pagina` a partir de zero, `tamanho` de 1 a 100 e filtros opcionais `dataInicio` e `dataFim` em ISO 8601, sobre `dia_local`. O resultado contém `itens`, `pagina`, `tamanho` e `proximaPagina`. O acesso a uma sessão de outro usuário devolve 404.

No perfil `local`, esses endpoints usam o usuário padrão ou o UUID selecionado pelo cabeçalho opcional. Para verificar manualmente, inicie uma sessão e confira `INICIADA` e `dia_local` no banco; repita o POST e confira 409 com o mesmo ID; pause, retome e confira `ocorrido_em` e `reportado_em` distintos; tente concluir cedo e confira 409 e `CONCLUSAO_REJEITADA`; conclua no tempo e compare a recompensa com `ganho_xp`; depois confira a recuperação, a paginação filtrada, o 404 para sessão alheia e o encerramento pelo job. A compilação local usa `sh ./mvnw -DskipTests compile` enquanto o wrapper não tiver permissão de execução.

### Consulta do perfil de progressão (#35)

`GET /api/v1/me/progressao` pode ser consultado no perfil `local`, sem login. A resposta contém `nivel`, `patente` (`codigo`, `nome`, `imagemTitulo`), `xpTotal`, `xpAtual` dentro do nível, `xpDoProximoNivel` como limite acumulado e `xpParaProximoNivel` como saldo faltante. No nível 60, os dois campos de próximo nível são `null`. Também devolve `estrelasForjadas`, `segundosEmOrbit`, `horasEmOrbit` com duas casas decimais e `orbitAtual` em dias lógicos consecutivos. Para cada insígnia, a resposta inclui código, nome, descrição, ícone, contagem atual, alvo e instante de desbloqueio; para cada constelação, inclui o total de estrelas, a meta de estrelas, o número de insígnias do grupo desbloqueadas, a meta de insígnias, os códigos das insígnias do conjunto (`insigniasDoConjunto`) e o instante de desbloqueio.

O caso de uso lê o perfil e os desbloqueios do PostgreSQL, os catálogos pelo `CatalogoProgressaoRepository` e as sessões concluídas pelo histórico da #32. `orbitAtual` considera o dia lógico vigente no fuso IANA do perfil, com virada às 04:00; enquanto o dia ainda não tem foco, a sequência encerrada no dia anterior continua visível. A data `sessao.dia_local` já foi fixada quando a sessão começou e não é recalculada após troca de fuso. A ausência de sessões produz nível 1, patente inicial, zero estrelas, zero tempo e zero Orbit, com os catálogos completos e progresso zero. Um UUID sem perfil recebe `404` em `ProblemDetail`.

Verificação manual: com a API no perfil `local`, chame `curl -i http://localhost:8081/api/v1/me/progressao`. Num banco local migrado até V6, um perfil sem sessões deve retornar nível 1, patente `STARGAZER`, XP zero, 22 insígnias e seis constelações. Duas sessões de foco concluídas em `dia_local` consecutivos devem retornar duas estrelas, 3.000 segundos, 0,83 hora e Orbit de dois dias. Um UUID inexistente no cabeçalho recebe `404`. Confira XP e desbloqueios contra `perfil`, `sessao`, `insignia_usuario` e `ganho_xp`; para a virada, consulte antes e depois das 04:00 no fuso do perfil.

### Perfil e configurações do próprio usuário (#28)

`GET` e `PATCH /api/v1/me/perfil` consultam e alteram nome de exibição, avatar, bio e fuso horário. O GET inclui `xpTotal`; o PATCH não altera esse cache do ledger. `GET` e `PATCH /api/v1/me/configuracoes` consultam e alteram foco, pausa, início automático da pausa e som. O fuso e as durações são validados pelo domínio. No perfil `local`, os quatro endpoints usam o usuário padrão ou o UUID do cabeçalho opcional.

Verificação manual: envie GET e PATCH aos quatro endpoints, com e sem `X-Usuario-Id`, e confirme que os dados pertencem ao usuário selecionado. Confira `404` para UUID inexistente, `400` para fuso ou durações inválidos e que editar o perfil não altera `perfil.xp_total` nem cria uma linha em `ganho_xp`.

## 9. Pedidos de amizade

`POST /api/v1/amizades/pedidos` recebe `destinatarioId` (UUID) e cria um pedido `PENDENTE` para o usuário atual. Remetente e destinatário precisam ter `usuario.status = ACTIVE` e `excluido_em` nulo; um destinatário inexistente, desativado ou excluído retorna 404. Um pedido pendente já existente para o par, em qualquer direção, retorna 409. A consulta de bloqueio e amizade considera as duas direções do par. A persistência serializa operações do mesmo par com um lock transacional no PostgreSQL.

`PATCH /api/v1/amizades/pedidos/{id}` recebe `acao` (`ACEITAR`, `RECUSAR` ou `CANCELAR`). Só o destinatário pode aceitar ou recusar; só o remetente pode cancelar. O serviço valida a transição de estado antes de atualizar a linha. Na aceitação, a aplicação altera somente `pedido_amizade.status`; o trigger da migration V5 cria a `amizade` com os UUIDs em ordem canônica e remove o pedido na mesma transação. O `CirculoSocialRepository` limpa o contexto JPA após o `UPDATE` e consulta a amizade para a resposta. Recusa e cancelamento mantêm o pedido com o status e `respondido_em` atualizados.

As ações usam `ConsultarIdentidadeService` para obter o usuário atual. No perfil `local`, crie um segundo usuário pelo endpoint local e selecione cada participante pelo cabeçalho `X-Usuario-Id`. Verifique envio, aceite, recusa, cancelamento e o efeito do trigger no PostgreSQL.

### Círculo social (#34)

`GET /api/v1/me/amigos` devolve uma lista com `id`, `amizadeId`, `nomeExibido` e `avatar` do perfil de cada amigo. `GET /api/v1/me/pedidos` devolve `recebidos` e `enviados`, contendo apenas pedidos `PENDENTE`, cada item enriquecido com `outroUsuario` (`id`, `nomeExibido` e `avatar` do remetente nos recebidos e do destinatário nos enviados). `GET /api/v1/me/bloqueios` devolve uma lista com `id`, `nomeExibido` e `avatar` apenas dos usuários bloqueados pelo usuário atual, sem revelar quem o bloqueou. A consulta de perfil público passa por `ConsultarIdentidadeService`; o módulo social não acessa as entidades JPA de identidade.

`DELETE /api/v1/amizades/{id}` permite que qualquer participante remova a amizade e devolve `204`; para um ID inexistente ou de outra pessoa, devolve `404`. `POST /api/v1/me/bloqueios/{usuarioId}` grava o bloqueio, remove a amizade e marca os pedidos pendentes do par como `CANCELADO` com `respondido_em`, tudo na mesma transação. `DELETE` no mesmo caminho remove somente o bloqueio: não recria amizade nem pedido. Bloquear e desbloquear novamente devolvem `204`. Bloquear a si mesmo devolve `422`; bloquear um usuário inexistente ou inativo devolve `404`. As mutações usam o lock por par de usuários já adotado nos pedidos de amizade.

No perfil `local`, verifique com dois usuários: aceite um pedido, consulte as duas listas, desfaça a amizade de cada lado, crie novo pedido e bloqueie o par. Confira no PostgreSQL que a amizade sumiu, que o pedido passou a `CANCELADO` com `respondido_em` e que `lista_bloqueio` manteve a linha. Desbloqueie e confirme que a amizade continua ausente.

## 10. Anotações privadas

`POST`, `GET`, `PATCH` e `DELETE /api/v1/anotacoes` usam `ConsultarIdentidadeService` para obter o usuário atual. No perfil `local`, o cabeçalho `X-Usuario-Id` seleciona um usuário existente sem autenticação. A leitura, edição e exclusão de uma anotação alheia retornam `404`. A criação e a listagem por sessão também retornam `404` quando a sessão não pertence ao usuário selecionado.

`GET /api/v1/anotacoes` exige exatamente um filtro: `sessaoId` ou `data` no formato ISO `YYYY-MM-DD`. Enviar os dois filtros ou nenhum retorna `400`. Para verificar manualmente, crie anotações de dia e de sessão com dois usuários locais, confira que cada um só acessa as próprias linhas e valide os retornos `400` e `404` descritos acima.

## 11. Arte dos catálogos

Os ícones dos catálogos de progressão ficam versionados como arquivos SVG estáticos em `frontend/public/progression/` e são referenciados no banco pelo caminho relativo à origem, preenchido pela migration `V10__arte_catalogos.sql`:

| Catálogo | Coluna | Caminho público | `viewBox` |
| --- | --- | --- | --- |
| Insígnias | `insignia.icone` | `/progression/insignias/<slug>.svg` | `0 0 64 64` |
| Constelações | `constelacao.asset_svg` | `/progression/constelacoes/<slug>.svg` | `0 0 200 200` |
| Patentes | `patente.imagem_titulo` | `/progression/patentes/<slug>.svg` | `0 0 96 96` |

- **Convenção de slug:** `lower(replace(codigo, '_', '-'))`, sempre derivado do `codigo` do catálogo e nunca do `nome` (por exemplo, `BADGE_SUPERNOVA` gera `badge-supernova.svg` e `BADGE_COOLING_NEBULA` gera `badge-cooling-nebula.svg`).
- **Contrato dos SVGs:** XML bem formado com raiz `<svg xmlns="http://www.w3.org/2000/svg" viewBox="..." role="img">`, `<title>` igual ao `nome` do catálogo e tamanho de até 6 KB. Não use `<script>`, `<foreignObject>`, `<image>`, `<text>`, `<defs>`, `<style>`, `id`, `style`, atributos `on*`, `href`/`xlink:href`, `url(...)`, `var(...)` nem comentários XML. Use apenas `none` e os valores literais de cor definidos em `frontend/src/app/styles/tokens.css`, podendo combinar `opacity`, `fill-opacity` e `stroke-opacity` numéricos em `[0, 1]`.
- **Regras por família:** o anel externo das insígnias usa o token de estágio da faixa de XP (50 → `--slt-stage-nebula`, 150 → `--slt-stage-cooling-nebula`, 400 → `--slt-stage-main-sequence`, 1000 → `--slt-stage-supernova`). Constelações agrupam linhas em `<g data-papel="linhas">`, estrelas auxiliares em `<circle data-papel="estrela">` e exatamente três pontos de insígnia em `<circle data-insignia="<codigo>">` correspondentes a `insignia_constelacao`. Patentes são emblemas sem texto com complexidade crescente do nível 1 ao 56.
- **Entrega HTTP e adição de arte:** o Vite copia `frontend/public/progression/` para `dist/progression/`, e o `nginx` serve `/progression/` com `try_files $uri =404` e `Cache-Control: no-cache` para permitir atualizar arquivos sem migration e devolver `404` para caminhos ausentes. Para adicionar um item ao catálogo, crie uma nova migration Flyway com o caminho seguindo a convenção de slug, adicione o SVG correspondente em `frontend/public/progression/` e valide com `./mvnw test -Dtest=ArteCatalogosTest`.
- **Cache Redis:** os catálogos ficam em cache no Redis com TTL de 10 minutos (chave `'all'`). Após aplicar a `V10` em um ambiente com cache quente, os caminhos passam a aparecer em até 10 minutos ou imediatamente após `FLUSHDB`.

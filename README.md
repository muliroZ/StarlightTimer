<div align="center">

# StarlightTimer

**Um Pomodoro com tema espacial: cada ciclo de foco forja uma estrela.**

![Java 21](https://img.shields.io/badge/Java-21-ED8B00?logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.1-6DB33F?logo=springboot&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-7-DC382D?logo=redis&logoColor=white)
![Kafka](https://img.shields.io/badge/Apache%20Kafka-KRaft-231F20?logo=apachekafka&logoColor=white)
![Go 1.26](https://img.shields.io/badge/Go-1.26-00ADD8?logo=go&logoColor=white)
[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-blue)](LICENSE)

</div>

StarlightTimer é um Pomodoro com tema espacial. Cada ciclo de foco concluído forja uma estrela e rende XP para subir de nível e ganhar patentes. Ao cumprir metas de foco, você desbloqueia insígnias e constelações. O app também acompanha sua Orbit (dias consecutivos de foco), guarda o histórico de sessões e anotações privadas e permite adicionar amigos.

![Tela do Timer com o ciclo de foco e o painel de progresso da conta de demonstração](docs/assets/timer.webp)

## Sumário

- [Funcionalidades](#funcionalidades)
- [Stack e arquitetura](#stack-e-arquitetura)
- [Como rodar com Docker Compose](#como-rodar-com-docker-compose)
- [Desenvolvimento local](#desenvolvimento-local)
- [Testes e verificação](#testes-e-verificação)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Documentação](#documentação)
- [Como contribuir](#como-contribuir)
- [Créditos e licença](#créditos-e-licença)

## Funcionalidades

| Área | O que oferece |
| --- | --- |
| **Timer** | Ciclos de foco e descanso com tempo validado pelo servidor, pausa (só no foco), início automático do descanso e som ao terminar. |
| **Progressão** | XP por foco concluído, níveis, patentes, 22 insígnias e seis constelações, com a recompensa exibida ao concluir o ciclo. |
| **Orbit e céu pessoal** | Sequência de dias consecutivos com foco e um céu de fundo que cresce com as estrelas forjadas. |
| **Star Log** | Histórico paginado das sessões, filtrado por dia, com a recompensa de cada ciclo. |
| **Anotações** | Notas privadas por sessão ou por dia, visíveis só para quem as escreveu. |
| **Amigos** | Pedidos de amizade, lista de amigos, perfil do amigo e bloqueio. |
| **Configurações** | Durações de foco e descanso, pausa automática, som e fuso horário (o dia vira às 04:00 no fuso do perfil). |
| **Prévia pública** | Página `/previa` para conhecer o app antes de criar uma conta. |

## Stack e arquitetura

| Camada | Tecnologias |
| --- | --- |
| **Frontend** | React, TypeScript e Vite, com Bun para executar o build e nginx para servir os arquivos. |
| **API** | Java 21 com Spring Boot, Spring MVC e Spring Security com JWT. PostgreSQL guarda o estado da aplicação, Flyway versiona o schema e Redis guarda o cache de catálogos. |
| **Eventos e auditoria** | Kafka e um worker em Go que consome eventos e grava a auditoria no PostgreSQL. |

O backend é um monólito modular. O bloco `core` do diagrama corresponde à API Spring Boot. As regras de identidade, sessão, progressão, anotações e amizades ficam em `model/domain`, em Java puro. Os serviços Spring em `service` coordenam os casos de uso, e cada módulo reúne sua persistência em `repository` e `model/jpa`, usando Spring Data, JPA ou JDBC conforme a operação.

O pacote `events` reúne eventos internos, como a conclusão de uma sessão que aciona a progressão. Em `events/kafka`, os eventos são gravados no outbox na mesma transação da operação. O publicador os envia ao Kafka depois do commit.

- [Diagrama de macro-arquitetura](docs/assets/macro-arquitetura.svg) ([original editável no Obsidian](docs/assets/Macro-arquitetura.md))
- [Diagrama entidade-relacionamento (ER)](docs/assets/modelo-er.png)

### Serviços do Docker Compose

| Serviço | Papel |
| --- | --- |
| `star-web` | nginx com o build do frontend; encaminha `/api/` e o Swagger para a API. |
| `star-api` | API Spring Boot. |
| `star-db` | PostgreSQL 17. |
| `star-db-migrate` | Executa as migrations Flyway e termina. |
| `star-db-permissions` | Cria os usuários de banco da API e do worker e aplica as permissões. |
| `star-redis` | Cache dos catálogos de progressão. |
| `star-kafka` | Broker Kafka em modo KRaft. |
| `star-audit` | Worker em Go que grava os eventos em `auditoria.evento`. |
| `star-kafka-ui` | Interface web para inspecionar tópicos e mensagens. |

## Como rodar com Docker Compose

### Pré-requisitos

- Git
- Docker e Docker Compose
- OpenSSL (opcional, para gerar senhas e a chave JWT)

### 1. Clone e configure o `.env`

Clone o repositório e, na raiz, copie `.env.example` para `.env`. A `main` traz a versão entregue; use `--branch dev` para acompanhar o desenvolvimento em andamento.

```bash
git clone https://github.com/muliroZ/StarlightTimer.git
cd StarlightTimer
cp .env.example .env
```

No PowerShell, use `Copy-Item .env.example .env` para copiar o arquivo. Preencha as variáveis abaixo no `.env` antes de subir a aplicação.

| Variáveis | Configuração local |
| --- | --- |
| `POSTGRES_DB`, `POSTGRES_USER` e `DB_PORT` | Por exemplo, `star_db`, `postgres` e `5432`. |
| `POSTGRES_PASSWORD`, `DB_API_PASSWORD` e `DB_AUDIT_PASSWORD` | Use três senhas diferentes para a administração do banco, a API e o worker de auditoria. |
| `REDIS_PORT` e `REDIS_PASSWORD` | Use `6379` e defina uma senha. |
| `JWT_SECRET` | Defina uma chave com pelo menos 32 bytes. Você pode gerar as senhas e a chave com `openssl rand -hex 32`, executando o comando uma vez por valor. |

As demais variáveis já vêm com valores no `.env.example` e podem ficar como estão:

| Variável | Padrão | Uso |
| --- | --- | --- |
| `WEB_PORT` | `8088` | Porta do nginx no host. |
| `SERVER_PORT` | `8081` | Porta da API (dentro da rede do Compose ou no Maven). |
| `JWT_VALIDITY_TIME` | `3600000` | Validade do access token em milissegundos (uma hora). |
| `JWT_REFRESH_VALIDITY_TIME` | `2592000000` | Validade do refresh token em milissegundos (30 dias). |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173` | Origens aceitas pela API, separadas por vírgula. |
| `DEMO_PASSWORD` | Senha fictícia | Senha das contas do perfil `demo`. |
| `REDIS_HOST` | vazio | Use `localhost` ao rodar a API pelo Maven; o Compose define o próprio host. |
| `VITE_API_BASE_URL` | `/api` | Prefixo das chamadas do frontend. |

Mantenha seu `.env` fora do Git.

### 2. Suba a aplicação

```bash
docker compose up -d --build
```

O Compose executa as migrations, aplica as permissões e sobe a API, o frontend, o worker de auditoria, Redis e Kafka. Acompanhe com `docker compose ps` e `docker compose logs -f star-api`.

Abra o [StarlightTimer](http://localhost:8088/). O nginx (`star-web`) serve o frontend e encaminha `/api/` e as rotas do Swagger para o Spring Boot pela mesma porta. Se mudar `WEB_PORT`, use essa porta nos links locais.

| Endereço | Conteúdo |
| --- | --- |
| <http://localhost:8088/> | Aplicação |
| <http://localhost:8088/swagger-ui.html> | Swagger UI |
| <http://localhost:8088/v3/api-docs> | Spec OpenAPI em JSON |
| <http://localhost:8080/> | Kafka UI |
| `localhost:${DB_PORT}` | PostgreSQL |
| `localhost:${REDIS_PORT}` | Redis |
| `localhost:9092` | Kafka |

### 3. Explore as contas de demonstração

Para explorar as contas de apresentação, adicione `SPRING_PROFILES_ACTIVE=demo` ao `.env` e use a senha fictícia definida em `DEMO_PASSWORD` no arquivo de exemplo. Suba o Compose de novo com `docker compose up -d --build`.

No perfil `demo`, entre com um dos e-mails abaixo e a senha de `DEMO_PASSWORD`.

| Conta | Cenário |
| --- | --- |
| `novata@example.test` | Primeiro dia, sem ciclos concluídos. |
| `regular@example.test` | Cerca de três semanas de histórico de foco, com orbit de 6 dias e a primeira constelação. |
| `veterana@example.test` | Cerca de três meses de histórico, orbit de 62 dias, 19 insígnias e todas as constelações. |

A carga inicial preserva o histórico quando a aplicação reinicia. Para recomeçar a apresentação do zero, use uma base nova com `docker compose down -v` (apaga os volumes do banco e do Redis).

### Comandos úteis

```bash
docker compose ps
docker compose logs -f star-api
docker compose logs -f star-audit
docker compose stop
docker compose down
```

## Desenvolvimento local

Para trabalhar no código, rode a infraestrutura no Docker e a API e o frontend direto na máquina. Pré-requisitos adicionais: Java 21, [Bun](https://bun.sh/) e, para o worker, Go 1.26 ou superior. Use sempre o Maven Wrapper do repositório.

### Perfis da API

| Perfil | Como ativar | Comportamento |
| --- | --- | --- |
| `local` | Padrão, sem `SPRING_PROFILES_ACTIVE` | Dispensa JWT nas rotas de negócio e usa o usuário `00000000-0000-0000-0000-000000000001`. |
| `jwt` | `SPRING_PROFILES_ACTIVE=jwt` | Exige `Authorization: Bearer <JWT>` nas rotas protegidas. |
| `demo` | `SPRING_PROFILES_ACTIVE=demo` | Exige JWT e carrega as contas de demonstração. |

Todos os perfis, inclusive `local`, exigem `JWT_SECRET` com pelo menos 32 bytes e `JWT_VALIDITY_TIME` positivo. Não use o perfil `local` em ambiente exposto a usuários externos.

### Backend com Maven

Suba PostgreSQL, Redis e Kafka e espere o provisionamento do banco concluir. Se a stack completa estiver em execução, pare antes `star-web` e `star-api` com `docker compose stop star-web star-api`.

```bash
docker compose up -d --build star-db-permissions star-redis star-kafka
docker compose wait star-db-permissions
./mvnw -DskipTests compile
./mvnw -DskipTests spring-boot:run
```

A API atende em <http://localhost:8081>, com health em <http://localhost:8081/actuator/health> e Swagger em <http://localhost:8081/swagger-ui.html>. No Windows, use `.\mvnw.cmd` no lugar de `./mvnw`.

### Frontend com Vite

```bash
cd frontend
bun install --frozen-lockfile
bun run dev
```

Abra <http://localhost:5173>. Em desenvolvimento, o Vite encaminha `/api` para `http://localhost:${SERVER_PORT}` (padrão `8081`). Para usar o login de verdade, inicie a API com `SPRING_PROFILES_ACTIVE=jwt`.

### Acesso local sem JWT

No perfil `local`, as rotas de negócio funcionam sem token. Para operar como outra pessoa, crie um usuário e envie o cabeçalho `X-Usuario-Id`:

```bash
curl -i http://localhost:8081/api/v1/me/perfil
curl -i -X POST http://localhost:8081/api/v1/usuarios/local \
  -H 'Content-Type: application/json' \
  -d '{"email":"outra-pessoa@example.test","nomeExibido":"Outra pessoa","fusoHorario":"America/Recife"}'
curl -i http://localhost:8081/api/v1/me/perfil -H 'X-Usuario-Id: <id-retornado>'
```

### Worker de auditoria

```bash
docker compose up -d --build star-audit
docker compose logs -f star-audit
```

## Testes e verificação

Os testes de integração usam Testcontainers e exigem o Docker em execução.

| Alvo | Comando |
| --- | --- |
| Todos os testes do backend | `./mvnw test` |
| Uma classe de teste | `./mvnw test -Dtest=NomeDaClasseTest` |
| Build completo sem testes | `./mvnw -DskipTests verify` |
| Mesmo check da CI no backend | `./mvnw -Dtest=FluxoApiTest verify` |
| Lint do frontend | `cd frontend && bun run lint` |
| Build do frontend | `cd frontend && bun run build` |
| Testes do frontend | `cd frontend && bun test` |
| Worker de auditoria | `cd workers/audit && go test ./...` |

A CI roda em todo PR para `dev` e `main` com dois checks obrigatórios: **CI backend** (`./mvnw -Dtest=FluxoApiTest verify`) e **CI frontend** (`bun install --frozen-lockfile`, `bun run lint` e `bun run build`). O roteiro de [regressão manual](docs/regressao-manual.md) e a [revisão de acessibilidade](docs/revisao-acessibilidade.md) complementam os testes automatizados.

## Estrutura do repositório

```text
StarlightTimer/
├── src/main/java/dev/amigoes/starlighttimer/   API Spring Boot
├── src/main/resources/db/migration/            Migrations Flyway
├── src/test/java/dev/amigoes/starlighttimer/   Testes unitários e de integração
├── frontend/                                   SPA React + Vite e configuração do nginx
├── workers/audit/                              Worker de auditoria em Go
├── scripts/                                    SQL de permissões e verificação dos catálogos
├── docs/                                       Diagramas, regressão manual e acessibilidade
├── docker-compose.yaml
└── Dockerfile
```

## Documentação

- [Guia de desenvolvimento](README-DEV.md): arquitetura, pacotes, autenticação, endpoints, regras de domínio e checklist de revisão.
- [Documentação do projeto na branch dev-docs](https://github.com/muliroZ/StarlightTimer/tree/dev-docs/docs): contexto, decisões, modelo de domínio, design system, eventos e convenções da API.
- [Swagger UI](http://localhost:8088/swagger-ui.html), disponível com o Compose em execução.
- [Diagrama de macro-arquitetura](docs/assets/macro-arquitetura.svg) e [diagrama ER](docs/assets/modelo-er.png).

## Como contribuir

1. Abra ou escolha uma issue usando os templates do repositório.
2. Crie a branch a partir de `dev` no padrão `<tipo>/<numero-da-issue>-<descricao>`, como `feat/12-iniciar-sessao`.
3. Escreva commits em [Conventional Commits](https://www.conventionalcommits.org/pt-br/), em português: `<tipo>(<escopo>): <resumo>`.
4. Rode localmente os mesmos comandos da CI.
5. Abra o PR para `dev` preenchendo o template, com `Closes #N` e pelo menos um item marcado em **Como foi testado**.

A `main` recebe apenas PRs revisados vindos da `dev`. Os detalhes do fluxo estão no [guia de desenvolvimento](README-DEV.md#5-contribuição).

## Créditos e licença

Desenvolvido por [Carolina Cabral](https://github.com/CarolinaaCabral), [Gustavo Vilela](https://github.com/Gustavo0606), [Murilo de Andrade](https://github.com/muliroZ) e [Severo Abreu](https://github.com/Severoabreu).

[Licença MIT](LICENSE).

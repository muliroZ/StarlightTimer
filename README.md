# StarlightTimer

StarlightTimer é um Pomodoro com tema espacial. Cada ciclo de foco concluído forja uma estrela e rende XP para subir de nível e ganhar patentes. Ao cumprir metas de foco, você desbloqueia insígnias e constelações. O app também acompanha sua Orbit (dias consecutivos de foco), guarda o histórico de sessões e anotações privadas e permite adicionar amigos.

![Tela do Timer com o ciclo de foco e o painel de progresso da conta de demonstração](docs/assets/timer.webp)

## Como rodar com Docker Compose

Com Docker e Docker Compose instalados, clone a branch `dev` e, na raiz do repositório, copie `.env.example` para `.env`.

```bash
git clone --branch dev https://github.com/muliroZ/StarlightTimer.git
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

Para explorar as contas de apresentação, adicione `SPRING_PROFILES_ACTIVE=demo` ao `.env` e use a senha fictícia definida em `DEMO_PASSWORD` no arquivo de exemplo. Mantenha seu `.env` fora do Git.

```bash
docker compose up -d --build
```

Abra o [StarlightTimer](http://localhost:8088/). O nginx (`star-web`) serve o frontend e encaminha `/api/` e as rotas do Swagger para o Spring Boot pela mesma porta. Se mudar `WEB_PORT`, use essa porta nos links locais.

No perfil `demo`, entre com um dos e-mails abaixo e a senha de `DEMO_PASSWORD`.

| Conta | Cenário |
| --- | --- |
| `novata@example.test` | Primeiro dia, sem ciclos concluídos. |
| `regular@example.test` | Cerca de três semanas de histórico de foco, com orbit de 6 dias e a primeira constelação. |
| `veterana@example.test` | Cerca de três meses de histórico, orbit de 62 dias, 19 insígnias e todas as constelações. |

## Stack e arquitetura

- **Frontend** com React, TypeScript e Vite, com Bun para executar o build e nginx para servir os arquivos.
- **API** em Java 21 com Spring Boot, Spring MVC e Spring Security com JWT. PostgreSQL guarda o estado da aplicação, Flyway versiona o schema e Redis guarda o cache de catálogos.
- **Eventos e auditoria** com Kafka e um worker em Go que consome eventos e grava a auditoria no PostgreSQL.

O backend é um monólito modular. O bloco `core` do diagrama corresponde à API Spring Boot. As regras de identidade, sessão, progressão, anotações e amizades ficam em `model/domain`, em Java puro. Os serviços Spring em `service` coordenam os casos de uso, e cada módulo reúne sua persistência em `repository` e `model/jpa`, usando Spring Data, JPA ou JDBC conforme a operação.

O pacote `events` reúne eventos internos, como a conclusão de uma sessão que aciona a progressão. Em `events/kafka`, os eventos são gravados no outbox na mesma transação da operação. O publicador os envia ao Kafka depois do commit.

- [Diagrama de macro-arquitetura](docs/assets/macro-arquitetura.svg) ([original editável no Obsidian](docs/assets/Macro-arquitetura.md))
- [Diagrama entidade-relacionamento (ER)](docs/assets/modelo-er.png)

## Documentação

- [Guia de desenvolvimento](README-DEV.md)
- [Documentação do projeto na branch dev-docs](https://github.com/muliroZ/StarlightTimer/tree/dev-docs/docs)
- [Swagger UI](http://localhost:8088/swagger-ui.html), disponível com o Compose em execução

## Créditos e licença

Desenvolvido por [Carolina Cabral](https://github.com/CarolinaaCabral), [Gustavo Vilela](https://github.com/Gustavo0606), [Murilo de Andrade](https://github.com/muliroZ) e [Severo Abreu](https://github.com/Severoabreu).

[Licença MIT](LICENSE).

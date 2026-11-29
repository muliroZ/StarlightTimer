# 12 — Convenções de API

Resolve **T-9** e **T-10** do [05-planning-checklist](05-planning-checklist.md) (#82). Vale para todo endpoint novo e descreve o padrão que já predomina na `dev` em `56515e6`. As divergências encontradas estão listadas no fim desta nota e são tratadas em issues de `refactor`. O contrato vivo de cada operação fica no Swagger, descrito em `README-DEV.md`.

## Rotas e versionamento

- Todas as rotas começam com `/api/v1`. A versão fica no caminho e só muda quando houver quebra de contrato. Campo novo e opcional não é quebra.
- Os recursos são substantivos em português, no plural, minúsculos, sem acento e em kebab-case: `/sessoes`, `/anotacoes`, `/amizades/pedidos`.
- Recurso com UUID próprio fica numa coleção de topo, como `/sessoes/{id}` e `/anotacoes/{id}`. O identificador no caminho é sempre o UUID do recurso daquela coleção.
- Dados do usuário autenticado ficam sob `/me`. Isso inclui singletons (`/me/perfil`, `/me/configuracoes`, `/me/progressao`, `/me/sessao-ativa`) e visões do usuário (`/me/amigos`, `/me/pedidos`, `/me/bloqueios/{usuarioId}`). Nenhuma rota recebe o ID do próprio usuário.
- Filtros e paginação vão na query string, em camelCase: `?data=2026-11-28`, `?sessaoId=...`, `?dataInicio=...&dataFim=...`.
- Rotas só de desenvolvimento ficam em perfil próprio e não fazem parte do contrato: `/api/v1/usuarios/local` e o cabeçalho `X-Usuario-Id`, ambos do perfil `local`.

## Métodos e status

| Situação | Método | Status |
| --- | --- | --- |
| Consulta | `GET` | `200` com corpo; `204` quando um singleton opcional não existe (`/me/sessao-ativa`) |
| Criação | `POST` na coleção | `201` com o recurso criado no corpo |
| Alteração parcial ou transição de estado | `PATCH` no recurso | `200` com o recurso atualizado |
| Remoção, ou ação sem retorno | `DELETE` ou `POST` | `204` sem corpo |

- O `PATCH` só altera os campos enviados. Uma transição de estado também usa `PATCH`, com o estado ou a ação desejada no corpo: `status` na sessão e `acao` no pedido de amizade. O servidor valida a transição no domínio.
- Cada operação devolve um único tipo de corpo de sucesso. Quando o resultado pode variar, o DTO de resposta expõe essa variação em campos próprios.

| Status | Quando usar |
| --- | --- |
| `400` | Corpo ou parâmetro malformado, falha de Bean Validation, filtro ou valor recusado pelo domínio (fuso, duração, combinação de filtros) |
| `401` | Sem autenticação válida |
| `404` | Recurso inexistente **ou de outro usuário**. A API não usa `403` para não confirmar a existência de dados privados (D-8, L-5) |
| `409` | Conflito com o estado atual: sessão ativa existente, e-mail já cadastrado, pedido pendente duplicado e conclusão antecipada (D-3) |
| `422` | Requisição bem formada que viola uma regra de transição: transição de sessão inválida, pedido para si mesmo, bloqueio de si mesmo |

## Campos JSON

- Os nomes usam camelCase em português, sem acento nem `ç`, como os campos Java dos records em `records/<module>`. `accessToken` e `refreshToken` são a exceção aceita, por serem termos do protocolo.
- `id` é o UUID do recurso representado. Uma referência a outro recurso usa `<entidade>Id`: `sessaoId`, `usuarioId`, `destinatarioId`.
- Os valores de enum são as constantes das migrations, sem tradução: `FOCUS`, `PAUSED`, `PENDENTE`, `ACEITAR`.
- Um campo sem valor vai como `null`, sem ser omitido. Uma lista vazia vai como `[]`.
- Booleanos descrevem o estado, sem prefixo `is`: `desbloqueada`, `somHabilitado`, `proximaPagina`.
- DTOs de entrada terminam em `Request` e os de saída em `Response`. Entidades JPA e modelos de domínio nunca são serializados diretamente.

## Datas, horários e durações

| Tipo | Formato | Nome do campo | Exemplo |
| --- | --- | --- | --- |
| Instante (`Instant`/`OffsetDateTime`) | ISO 8601 em UTC | Particípio + `Em` | `"iniciadoEm": "2026-11-28T13:05:00Z"` |
| Data lógica (`LocalDate`) | `YYYY-MM-DD` | `dia...` ou `data...` | `"diaLocal": "2026-11-28"` |
| Duração | Inteiro em segundos | Unidade no nome em campos novos | `"focoEmSegundos": 1500` |
| Fuso | Identificador IANA | `fusoHorario` | `"America/Recife"` |

- O cliente não decide tempo. `reportadoEm` é informativo, e a contagem do timer se ancora em `horarioServidor` (AD-2).
- Os campos de sessão `duracaoPlanejada`, `tempoDeFoco` e `tempoDePausa` são anteriores a esta convenção. Eles também estão em segundos e ficam como estão, porque o frontend do timer já depende deles.

## Paginação e listas

- Uma coleção que cresce sem limite, como o histórico de sessões, é paginada por deslocamento:
  - Parâmetros: `pagina` (base zero, padrão `0`) e `tamanho` (padrão `20`, de `1` a `100`).
  - Resposta: `{ "itens": [...], "pagina": 0, "tamanho": 20, "proximaPagina": true }`.
  - Não há total. O servidor busca `tamanho + 1` linhas para preencher `proximaPagina`.
- A ordem padrão de uma coleção paginada é a mais recente primeiro.
- Uma lista limitada pelo próprio filtro ou pelo domínio pode voltar como array JSON, sem envelope: anotações de um dia ou de uma sessão, e amigos.
- Uma resposta com grupos nomeados usa um objeto: `/me/pedidos` devolve `{ "recebidos": [...], "enviados": [...] }`.

## Formato de erro

Todo erro, inclusive os gerados pelo framework, sai como `ProblemDetail` (RFC 9457), com `Content-Type: application/problem+json`.

```json
{
  "title": "Conclusão antecipada",
  "status": 409,
  "detail": "Faltam 42 segundos para concluir a sessão",
  "instance": "/api/v1/sessoes/2f1c...",
  "segundosRestantes": 42
}
```

- O campo `type` fica omitido (`about:blank`). O cliente decide pelo `status` e pelas extensões, nunca pelo texto.
- `title` é fixo por tipo de erro, em português com acentuação e só com a inicial maiúscula: `"Recurso não encontrado"`, `"Sessão ativa existente"`.
- `detail` traz a mensagem do caso concreto e pode ir para a interface. Nunca contém stack trace, SQL ou dado de outro usuário.
- As extensões usam camelCase e são estáveis: `segundosRestantes` (D-3), `sessaoId` (sessão ativa existente). Um erro de validação traz `erros`, uma lista de `{ "campo": "...", "mensagem": "..." }`.
- O mapeamento de exceções fica nos handlers de `controller`. Um handler por módulo só existe para exceções daquele módulo e segue o mesmo formato do global.

## OpenAPI e tipos do frontend (T-10)

- O springdoc gera a spec em `/v3/api-docs` e o Swagger UI em `/swagger-ui.html`. A spec é a referência do contrato e precisa refletir o status, a mídia e a obrigatoriedade reais de cada operação.
- No MVP, o frontend **não** gera tipos a partir da spec. Os tipos ficam escritos à mão em cada feature, ao lado das chamadas (`features/<feature>/*Api.ts`), espelhando os records de resposta.
- A decisão é reavaliada depois do MVP. Gerar tipos exigiria exportar a spec num passo de build com o backend em execução, uma dependência nova no frontend e uma spec sem as lacunas listadas abaixo. Isso não cabe no prazo de M2 e M3.

## Divergências em aberto

Estado medido na `dev` em `56515e6`, com a API no perfil `local`.

| Divergência | Issue |
| --- | --- |
| Falhas de Bean Validation, JSON malformado, enum inválido e rota inexistente devolvem o JSON padrão do Spring Boot. Parâmetro de query fora do intervalo devolve `500` (`GET /sessoes?tamanho=500`) | #117 |
| Títulos com acentuação e caixa mistas, `type` próprio em só dois handlers, `PedidoAmizadeExceptionHandler` sem título e com 404 duplicado | #120 |
| `GET /me/amigos` devolve em `id` o UUID do usuário amigo, mas `DELETE /amizades/{id}` espera o UUID da amizade | #118 |
| `PATCH /amizades/pedidos/{id}` devolve dois formatos e aparece na spec como `object` | #119 |
| A spec documenta como `200` os `POST` que respondem `201` e o `DELETE /anotacoes/{id}`, que responde `204`, omite o `204` de `/me/sessao-ativa`, usa a mídia `*/*`, não marca campos obrigatórios nas respostas e não descreve erros | #121 |

# Regressão manual do StarlightTimer

Revisão da [issue #99](https://github.com/muliroZ/StarlightTimer/issues/99), seguindo os [seis critérios do Backlog](https://github.com/muliroZ/StarlightTimer/blob/dev-docs/docs/Backlog.md#critérios-manuais-prioritários). A regressão inicial usou a `dev` em `02b1828` e foi repetida em `6f633a7`, após a entrada do céu pessoal.

## Ambiente

Chromium com as contas Novata e Regular em contextos separados. O nginx serviu o build do frontend e encaminhou as chamadas ao Spring Boot no perfil `demo`, com PostgreSQL, Redis, Kafka e o worker de auditoria locais. O Compose foi validado com `docker compose config`. A execução usou processos locais, pois o ambiente estava sem daemon Docker.

Para repetir no Compose, use um banco descartável, habilite o perfil `demo` conforme o [guia de desenvolvimento](../README-DEV.md#dados-de-demonstração-97) e abra dois perfis de navegador na porta de `star-web`. Nos limites de tempo, acione o Timer pela tela e use os ajustes descritos a seguir somente no banco descartável. Registre as respostas na aba Network e consulte a base após cada passo.

## Resultados do Backlog

| Critério | Ação e evidência observada |
| --- | --- |
| 1. Durações | Em Configurações, usei os extremos dos controles e iniciei foco e descanso na interface. A API devolveu 201 com 900 e 5.400 s de foco, e 180 e 900 s de pausa. O controle do foco avança em passos de 5 min. Para exercitar a proteção do servidor, enviei pelo navegador a mesma requisição de salvamento com foco de 16 min e descanso de 2 min. A API devolveu 400 e manteve 1.500 e 300 s no banco. |
| 2. Tolerância e abandono | A conclusão disparada pelo Timer a 6 s do fim devolveu 409 com `segundosRestantes: 6` e gravou `CONCLUSAO_REJEITADA`. A nova tentativa a 5 s devolveu 200 e `COMPLETED`. O reset deixou o ciclo `ABANDONED` e sem lançamento de XP. |
| 3. Job e pausa | Na Regular, retomar com 600 s de pausa devolveu 200 e `RUNNING`. Um segundo intervalo que elevou o total a 601 s deu `ABANDONED` sem XP. Em outro ciclo, saí do Timer para o Star Log e deixei o job processar a sessão vencida. O banco registrou `COMPLETED`, origem `AGENDADOR` e `terminado_em = iniciado_em + duracao_planejada`, em segundos. |
| 4. Dia lógico e fuso | Em Configurações, usei `Antarctica/Mawson` antes das 04h e `Antarctica/Casey` depois das 04h. Os ciclos iniciados na interface foram gravados com `dia_local` de 03/12 e 04/12, respectivamente. A mudança de fuso preservou o primeiro dia no banco. |
| 5. Recompensas | A Novata viu **+65 XP** e chegou ao nível 2. Foram 15 XP pelos minutos planejados e 50 XP pela First Light. O reenvio do PATCH de conclusão retornou 422 e manteve uma única linha de 15 XP para a sessão. Na Regular, o ciclo de 25 min rendeu 25 XP, liberou First Orbit e The First Firmament (50 XP cada, conferidos no catálogo). A constelação apareceu na tela. Os totais do perfil e do ledger coincidiram em 65 e 1.975 XP. |
| 6. Amizade | A Novata aceitou na tela de Amigos o pedido da Regular. O PATCH retornou 200, o trigger deixou uma amizade e zero pedidos com o ID aceito. A Regular viu a Novata na lista de amigos. |

Pelo atalho **Anotar este ciclo**, a Novata criou uma nota ligada à sessão, editou o texto e excluiu a nota. A Regular criou uma anotação de dia. Cada conta viu somente a própria nota. A Regular também salvou a pausa de 4 min em Configurações. O worker registrou eventos Kafka em `auditoria.evento`.

### Preparação dos limites de tempo

- Para testar 5 s e 6 s, avance o relógio do navegador até o Timer enviar o PATCH de conclusão. Antes de encaminhar a requisição, ajuste `sessao.iniciado_em` no banco para a hora atual menos a duração planejada e a pausa acumulada, mais os segundos restantes. Mantenha uma margem inferior a um segundo para evitar que a requisição cruze a fronteira.
- Para a pausa, ajuste `ocorrido_em` do evento `PAUSADA` antes do clique em `Resume`. O intervalo dessa pausa é somado ao valor de `tempo_de_pausa` da sessão.
- Para o job, inicie o ciclo pelo Timer, saia para Star Log e ajuste `iniciado_em` para uma duração planejada mais 5 s no passado. Aguarde a execução periódica do servidor.

### Consultas usadas para conferir o estado

Substitua os parâmetros nomeados pelos identificadores das contas, das sessões e do pedido da execução.

```sql
SELECT status, duracao_planejada, tempo_de_pausa, dia_local,
       terminado_em = iniciado_em + duracao_planejada * interval '1 second' AS fim_planejado
FROM sessao WHERE id = :sessao;

SELECT tipo_evento, origem, payload FROM sessao_evento
WHERE sessao_id = :sessao ORDER BY ocorrido_em;

SELECT g.quantidade, i.xp_recompensa AS xp_insignia, c.xp_recompensa AS xp_constelacao
FROM ganho_xp g
LEFT JOIN insignia i ON i.id = g.origem_insignia
LEFT JOIN constelacao c ON c.id = g.origem_constelacao
WHERE g.usuario_id = :usuario;

SELECT count(*), sum(quantidade) FROM ganho_xp WHERE origem_sessao = :sessao;

SELECT p.xp_total, coalesce(sum(g.quantidade), 0) AS ledger
FROM perfil p LEFT JOIN ganho_xp g ON g.usuario_id = p.usuario_id
WHERE p.usuario_id = :usuario GROUP BY p.usuario_id, p.xp_total;

SELECT count(*) FROM amizade
WHERE usuario1_id = least(:novata, :regular) AND usuario2_id = greatest(:novata, :regular);
SELECT count(*) FROM pedido_amizade WHERE id = :pedido;
SELECT sessao_id, conteudo FROM anotacao WHERE usuario_id = :novata;
```

## Testes de fluxo e triagem

`./mvnw -Dtest=FluxoApiTest verify` passou com 12 testes, usando PostgreSQL e Redis locais na execução de verificação. O workflow de CI executa o mesmo teste com Testcontainers. O build, o lint e 374 testes do frontend passaram na base atualizada.

O roteiro de seis critérios passou. No fluxo adicional de recuperação da recompensa, iniciar o foco da Regular, navegar imediatamente para Star Log e voltar após o job exibiu o aviso de conclusão sem o cartão de 125 XP e as conquistas. O ledger e a tela de constelações refletiram os desbloqueios. O caso foi registrado no M3 como [bug #151 de prioridade média](https://github.com/muliroZ/StarlightTimer/issues/151). Nenhuma falha crítica ou alta foi encontrada no roteiro executado.

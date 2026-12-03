package dev.amigoes.starlighttimer;

import dev.amigoes.starlighttimer.config.RelogioAjustavel;
import dev.amigoes.starlighttimer.service.session.EncerrarSessoesVencidasService;
import dev.amigoes.starlighttimer.enums.session.StatusSessao;
import dev.amigoes.starlighttimer.enums.session.TipoSessao;
import dev.amigoes.starlighttimer.enums.social.AcaoPedidoAmizade;
import dev.amigoes.starlighttimer.records.identity.AtualizarPerfilRequest;
import dev.amigoes.starlighttimer.records.identity.CadastroContaRequest;
import dev.amigoes.starlighttimer.records.identity.ContaCriadaResponse;
import dev.amigoes.starlighttimer.records.identity.LoginRequest;
import dev.amigoes.starlighttimer.records.identity.TokensResponse;
import dev.amigoes.starlighttimer.records.session.IniciarSessaoRequest;
import dev.amigoes.starlighttimer.records.session.SessaoResponse;
import dev.amigoes.starlighttimer.records.session.TransicionarSessaoRequest;
import dev.amigoes.starlighttimer.records.social.AmizadeResponse;
import dev.amigoes.starlighttimer.records.social.EnviarPedidoAmizadeRequest;
import dev.amigoes.starlighttimer.records.social.PedidoAmizadeResponse;
import dev.amigoes.starlighttimer.records.social.ResponderPedidoAmizadeRequest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.parallel.Execution;
import org.junit.jupiter.api.parallel.ExecutionMode;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.TaskScheduler;
import org.springframework.scheduling.support.NoOpTaskScheduler;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.ObjectMapper;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

import static java.nio.charset.StandardCharsets.UTF_8;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
@Execution(ExecutionMode.SAME_THREAD)
class FluxoApiTest extends AbstractIntegrationTest {
    private static final String AUTH = "/api/v1/auth";
    private static final String SESSOES = "/api/v1/sessoes";
    private static final String PROGRESSAO = "/api/v1/me/progressao";
    private static final String PEDIDOS = "/api/v1/amizades/pedidos";
    private static final String SENHA = "senha-exclusiva-do-teste";
    private static final int DURACAO_FOCO = 1500;

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired RelogioAjustavel relogio;
    @Autowired EncerrarSessoesVencidasService encerrarSessoes;

    @TestConfiguration(proxyBeanMethods = false)
    static class Configuracao {
        @Bean
        @Primary
        RelogioAjustavel relogioAjustavel() {
            return new RelogioAjustavel(Clock.systemUTC().instant().truncatedTo(ChronoUnit.SECONDS));
        }

        @Bean
        TaskScheduler taskScheduler() {
            return new NoOpTaskScheduler();
        }
    }

    @Test
    void fluxoCompletoDoCadastroAteProgressao() throws Exception {
        Conta conta = cadastrarELogar();
        UUID sessao = iniciarFoco(conta.token(), DURACAO_FOCO);

        relogio.avancar(Duration.ofSeconds(DURACAO_FOCO));
        transicionar(conta.token(), sessao, StatusSessao.COMPLETED)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED"))
                .andExpect(jsonPath("$.recompensa").exists());

        mvc.perform(autorizar(get(PROGRESSAO), conta.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.xpTotal").value(75))
                .andExpect(jsonPath("$.nivel").value(2))
                .andExpect(jsonPath("$.xpAtual").value(25))
                .andExpect(jsonPath("$.xpDoProximoNivel").value(125))
                .andExpect(jsonPath("$.xpParaProximoNivel").value(50))
                .andExpect(jsonPath("$.estrelasForjadas").value(1));

        verificarXpTotal(conta.id(), 75);
        verificarQuantidadeDeGanhosXp(conta.id(), 2);
        assertThat(jdbc.queryForObject("""
                SELECT quantidade FROM ganho_xp WHERE usuario_id = ? AND origem_sessao = ?
                """, Integer.class, conta.id(), sessao)).isEqualTo(25);
        assertThat(jdbc.queryForObject("""
                SELECT quantidade FROM ganho_xp WHERE usuario_id = ? AND origem_insignia IS NOT NULL
                """, Integer.class, conta.id())).isEqualTo(50);
    }

    @Test
    void historicoReconstroiPausaComFiltrosDeDataOpcionais() throws Exception {
        Conta conta = cadastrarELogar();
        UUID sessao = iniciarFoco(conta.token(), DURACAO_FOCO);
        pausar(conta.token(), sessao);
        LocalDate dia = jdbc.queryForObject("SELECT dia_local FROM sessao WHERE id = ?", LocalDate.class, sessao);

        mvc.perform(autorizar(get(SESSOES), conta.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.itens[0].id").value(sessao.toString()))
                .andExpect(jsonPath("$.itens[0].pausaIniciadaEm").exists());

        mvc.perform(autorizar(get(SESSOES).param("dataFim", dia.toString()), conta.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.itens[0].id").value(sessao.toString()));

        mvc.perform(autorizar(get(SESSOES).param("dataInicio", dia.plusDays(1).toString()), conta.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.itens").isEmpty());
    }

    @Test
    void conclusaoCincoSegundosAntesDoFimEhAceita() throws Exception {
        Conta conta = cadastrarELogar();
        UUID sessao = iniciarFoco(conta.token(), DURACAO_FOCO);

        relogio.avancar(Duration.ofSeconds(1495));
        var horarioDoPedido = relogio.instant();
        var resposta = transicionar(conta.token(), sessao, StatusSessao.COMPLETED)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED"));

        assertThat(lerResposta(resposta, SessaoResponse.class).terminadoEm().toInstant())
                .isEqualTo(horarioDoPedido);
    }

    @Test
    void conclusaoSeisSegundosAntesDoFimRetorna409() throws Exception {
        Conta conta = cadastrarELogar();
        UUID sessao = iniciarFoco(conta.token(), DURACAO_FOCO);

        relogio.avancar(Duration.ofSeconds(1494));
        transicionar(conta.token(), sessao, StatusSessao.COMPLETED)
                .andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.segundosRestantes").value(6));

        assertThat(jdbc.queryForObject("SELECT status FROM sessao WHERE id = ?", String.class, sessao))
                .isEqualTo("RUNNING");
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM sessao_evento WHERE sessao_id = ? AND tipo_evento = 'CONCLUSAO_REJEITADA'
                """, Long.class, sessao)).isEqualTo(1L);
        verificarQuantidadeDeGanhosXp(conta.id(), 0);
    }

    @Test
    void pausaDe600SegundosAindaPermiteRetomar() throws Exception {
        Conta conta = cadastrarELogar();
        UUID sessao = iniciarFoco(conta.token(), DURACAO_FOCO);

        relogio.avancar(Duration.ofSeconds(60));
        pausar(conta.token(), sessao);
        relogio.avancar(Duration.ofSeconds(600));

        transicionar(conta.token(), sessao, StatusSessao.RUNNING)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RUNNING"))
                .andExpect(jsonPath("$.tempoDePausa").value(600));
    }

    @Test
    void pausaDe601SegundosAbandonaSemXp() throws Exception {
        Conta conta = cadastrarELogar();
        UUID sessao = iniciarFoco(conta.token(), DURACAO_FOCO);

        relogio.avancar(Duration.ofSeconds(60));
        pausar(conta.token(), sessao);
        relogio.avancar(Duration.ofSeconds(601));

        transicionar(conta.token(), sessao, StatusSessao.RUNNING)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ABANDONED"));

        verificarXpTotal(conta.id(), 0);
        verificarQuantidadeDeGanhosXp(conta.id(), 0);
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM outbox WHERE id_agregado = ? AND tipo_evento = 'SESSAO_ABANDONADA'
                """, Long.class, sessao)).isEqualTo(1L);
    }

    @Test
    void jobConcluiSessaoVencidaComTerminoCalculado() throws Exception {
        Conta conta = cadastrarELogar();
        UUID sessao = iniciarFoco(conta.token(), DURACAO_FOCO);

        relogio.avancar(Duration.ofSeconds(30));
        pausar(conta.token(), sessao);
        relogio.avancar(Duration.ofSeconds(120));
        transicionar(conta.token(), sessao, StatusSessao.RUNNING)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RUNNING"))
                .andExpect(jsonPath("$.tempoDePausa").value(120));

        relogio.avancar(Duration.ofMinutes(30));
        encerrarSessoes.encerrar();

        var persistida = jdbc.queryForObject("""
                SELECT status, iniciado_em, terminado_em, tempo_de_foco FROM sessao WHERE id = ?
                """, (rs, numeroDaLinha) -> new SessaoPersistida(
                rs.getString("status"), rs.getObject("iniciado_em", OffsetDateTime.class),
                rs.getObject("terminado_em", OffsetDateTime.class), rs.getInt("tempo_de_foco")), sessao);

        assertThat(persistida).isNotNull();
        assertThat(persistida.status()).isEqualTo("COMPLETED");
        assertThat(persistida.terminadoEm().toInstant())
                .isEqualTo(persistida.iniciadoEm().toInstant().plusSeconds(1620));
        assertThat(persistida.tempoDeFoco()).isEqualTo(DURACAO_FOCO);
        for (int acesso = 0; acesso < 2; acesso++) {
            mvc.perform(autorizar(get(SESSOES), conta.token()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.itens[0].id").value(sessao.toString()))
                    .andExpect(jsonPath("$.itens[0].recompensa.xpGanho").value(75))
                    .andExpect(jsonPath("$.itens[0].recompensa.novoNivel").value(2))
                    .andExpect(jsonPath("$.itens[0].recompensa.novasInsignias[0]").value("BADGE_FIRST_LIGHT"));
        }
        verificarXpTotal(conta.id(), 75);
        verificarQuantidadeDeGanhosXp(conta.id(), 2);
        assertThat(jdbc.queryForObject("""
                SELECT origem FROM sessao_evento WHERE sessao_id = ? AND tipo_evento = 'CONCLUIDA'
                """, String.class, sessao)).isEqualTo("AGENDADOR");
        assertThat(jdbc.queryForObject("""
                SELECT quantidade FROM ganho_xp WHERE usuario_id = ? AND origem_sessao = ?
                """, Integer.class, conta.id(), sessao)).isEqualTo(25);
        jdbc.update("""
                UPDATE sessao_evento SET payload = (payload::jsonb - 'recompensa')::text
                WHERE sessao_id = ? AND tipo_evento = 'CONCLUIDA'
                """, sessao);
        mvc.perform(autorizar(get(SESSOES), conta.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.itens[0].recompensa").doesNotExist());
    }

    @Test
    void aceiteDePedidoCriaAmizadePeloTriggerERemoveOPedido() throws Exception {
        Conta remetente = cadastrarELogar();
        Conta destinatario = cadastrarELogar();
        var envio = mvc.perform(autorizar(post(PEDIDOS), remetente.token())
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(new EnviarPedidoAmizadeRequest(destinatario.id()))))
                .andExpect(status().isCreated());
        UUID pedido = lerResposta(envio, PedidoAmizadeResponse.class).id();

        var aceite = mvc.perform(autorizar(patch(PEDIDOS + "/{id}", pedido), destinatario.token())
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(new ResponderPedidoAmizadeRequest(AcaoPedidoAmizade.ACEITAR))))
                .andExpect(status().isOk());
        var amizade = lerResposta(aceite, AmizadeResponse.class);

        var parEsperado = jdbc.queryForObject("""
                SELECT LEAST(?::uuid, ?::uuid) AS primeiro, GREATEST(?::uuid, ?::uuid) AS segundo
                """, (rs, numeroDaLinha) -> List.of(rs.getObject("primeiro", UUID.class),
                rs.getObject("segundo", UUID.class)), remetente.id(), destinatario.id(),
                remetente.id(), destinatario.id());
        assertThat(List.of(amizade.usuario1Id(), amizade.usuario2Id())).isEqualTo(parEsperado);

        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM amizade WHERE usuario1_id = ? AND usuario2_id = ?
                """, Long.class, amizade.usuario1Id(), amizade.usuario2Id())).isEqualTo(1L);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM pedido_amizade WHERE id = ?", Long.class, pedido))
                .isZero();
    }

    @Test
    void perfilDeAmigoExpoeMatrizL5EOcultaPrivadosNaoAmigosEBloqueados() throws Exception {
        Conta usuario = cadastrarELogar();
        Conta amigo = cadastrarELogar();

        mvc.perform(autorizar(patch("/api/v1/me/perfil"), amigo.token())
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(new AtualizarPerfilRequest(null, null, "Foco nas estrelas", null))))
                .andExpect(status().isOk());

        UUID sessao = iniciarFoco(amigo.token(), DURACAO_FOCO);
        relogio.avancar(Duration.ofSeconds(DURACAO_FOCO));
        transicionar(amigo.token(), sessao, StatusSessao.COMPLETED)
                .andExpect(status().isOk());

        mvc.perform(autorizar(get("/api/v1/amigos/{id}/perfil", amigo.id()), usuario.token()))
                .andExpect(status().isNotFound())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));

        var envio = mvc.perform(autorizar(post(PEDIDOS), usuario.token())
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(new EnviarPedidoAmizadeRequest(amigo.id()))))
                .andExpect(status().isCreated());
        UUID pedido = lerResposta(envio, PedidoAmizadeResponse.class).id();

        mvc.perform(autorizar(patch(PEDIDOS + "/{id}", pedido), amigo.token())
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(new ResponderPedidoAmizadeRequest(AcaoPedidoAmizade.ACEITAR))))
                .andExpect(status().isOk());

        mvc.perform(autorizar(get("/api/v1/amigos/{id}/perfil", amigo.id()), usuario.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(amigo.id().toString()))
                .andExpect(jsonPath("$.nomeExibido").value("Pessoa de teste"))
                .andExpect(jsonPath("$.bio").value("Foco nas estrelas"))
                .andExpect(jsonPath("$.nivel").value(2))
                .andExpect(jsonPath("$.patente.codigo").exists())
                .andExpect(jsonPath("$.xpTotal").value(75))
                .andExpect(jsonPath("$.estrelasForjadas").value(1))
                .andExpect(jsonPath("$.segundosEmOrbit").value(1500))
                .andExpect(jsonPath("$.orbitAtual").value(1))
                .andExpect(jsonPath("$.insignias.length()").value(1))
                .andExpect(jsonPath("$.insignias[0].progresso").doesNotExist())
                .andExpect(jsonPath("$.constelacoes.length()").value(0))
                .andExpect(jsonPath("$.email").doesNotExist())
                .andExpect(jsonPath("$.fusoHorario").doesNotExist())
                .andExpect(jsonPath("$.xpAtual").doesNotExist())
                .andExpect(jsonPath("$.xpDoProximoNivel").doesNotExist())
                .andExpect(jsonPath("$.xpParaProximoNivel").doesNotExist())
                .andExpect(jsonPath("$.anotacoes").doesNotExist());

        mvc.perform(autorizar(post("/api/v1/me/bloqueios/{usuarioId}", usuario.id()), amigo.token()))
                .andExpect(status().isNoContent());

        mvc.perform(autorizar(get("/api/v1/amigos/{id}/perfil", amigo.id()), usuario.token()))
                .andExpect(status().isNotFound())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));
    }

    @Test
    void fluxoSocialListaPedidosEnriquecidosAmizadeComIdEDesfazAmizade() throws Exception {
        Conta usuarioA = cadastrarELogar("Pessoa A");
        Conta usuarioB = cadastrarELogar("Pessoa B");

        var envio = mvc.perform(autorizar(post(PEDIDOS), usuarioA.token())
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(new EnviarPedidoAmizadeRequest(usuarioB.id()))))
                .andExpect(status().isCreated());
        UUID pedidoId = lerResposta(envio, PedidoAmizadeResponse.class).id();

        mvc.perform(autorizar(get("/api/v1/me/pedidos"), usuarioB.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.recebidos.length()").value(1))
                .andExpect(jsonPath("$.recebidos[0].id").value(pedidoId.toString()))
                .andExpect(jsonPath("$.recebidos[0].outroUsuario.id").value(usuarioA.id().toString()))
                .andExpect(jsonPath("$.recebidos[0].outroUsuario.nomeExibido").value("Pessoa A"))
                .andExpect(jsonPath("$.recebidos[0].outroUsuario.bio").doesNotExist())
                .andExpect(jsonPath("$.enviados").isEmpty());

        mvc.perform(autorizar(get("/api/v1/me/pedidos"), usuarioA.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.recebidos").isEmpty())
                .andExpect(jsonPath("$.enviados.length()").value(1))
                .andExpect(jsonPath("$.enviados[0].id").value(pedidoId.toString()))
                .andExpect(jsonPath("$.enviados[0].outroUsuario.id").value(usuarioB.id().toString()))
                .andExpect(jsonPath("$.enviados[0].outroUsuario.nomeExibido").value("Pessoa B"))
                .andExpect(jsonPath("$.enviados[0].outroUsuario.bio").doesNotExist());

        var aceite = mvc.perform(autorizar(patch(PEDIDOS + "/{id}", pedidoId), usuarioB.token())
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(new ResponderPedidoAmizadeRequest(AcaoPedidoAmizade.ACEITAR))))
                .andExpect(status().isOk());
        UUID amizadeId = lerResposta(aceite, AmizadeResponse.class).id();

        mvc.perform(autorizar(get("/api/v1/me/amigos"), usuarioB.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(usuarioA.id().toString()))
                .andExpect(jsonPath("$[0].amizadeId").value(amizadeId.toString()))
                .andExpect(jsonPath("$[0].nomeExibido").value("Pessoa A"));

        mvc.perform(autorizar(get("/api/v1/me/amigos"), usuarioA.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(usuarioB.id().toString()))
                .andExpect(jsonPath("$[0].amizadeId").value(amizadeId.toString()))
                .andExpect(jsonPath("$[0].nomeExibido").value("Pessoa B"));

        mvc.perform(autorizar(delete("/api/v1/amizades/{id}", amizadeId), usuarioB.token()))
                .andExpect(status().isNoContent());

        mvc.perform(autorizar(get("/api/v1/me/amigos"), usuarioA.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());
        mvc.perform(autorizar(get("/api/v1/me/amigos"), usuarioB.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());
    }

    @Test
    void bloqueioRemoveDaListaDeAmigosListaApenasParaBloqueadorERejeitaPedidos() throws Exception {
        Conta usuarioA = cadastrarELogar("Pessoa A");
        Conta usuarioB = cadastrarELogar("Pessoa B");

        var envio = mvc.perform(autorizar(post(PEDIDOS), usuarioA.token())
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(new EnviarPedidoAmizadeRequest(usuarioB.id()))))
                .andExpect(status().isCreated());
        UUID pedidoId = lerResposta(envio, PedidoAmizadeResponse.class).id();

        mvc.perform(autorizar(patch(PEDIDOS + "/{id}", pedidoId), usuarioB.token())
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(new ResponderPedidoAmizadeRequest(AcaoPedidoAmizade.ACEITAR))))
                .andExpect(status().isOk());

        mvc.perform(autorizar(post("/api/v1/me/bloqueios/{usuarioId}", usuarioB.id()), usuarioA.token()))
                .andExpect(status().isNoContent());

        mvc.perform(autorizar(get("/api/v1/me/amigos"), usuarioA.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());
        mvc.perform(autorizar(get("/api/v1/me/amigos"), usuarioB.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());

        mvc.perform(autorizar(get("/api/v1/me/bloqueios"), usuarioA.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(usuarioB.id().toString()))
                .andExpect(jsonPath("$[0].nomeExibido").value("Pessoa B"))
                .andExpect(jsonPath("$[0].bio").doesNotExist());

        mvc.perform(autorizar(get("/api/v1/me/bloqueios"), usuarioB.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());

        mvc.perform(autorizar(post(PEDIDOS), usuarioB.token())
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(new EnviarPedidoAmizadeRequest(usuarioA.id()))))
                .andExpect(status().is(422))
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));

        mvc.perform(autorizar(post(PEDIDOS), usuarioA.token())
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(new EnviarPedidoAmizadeRequest(usuarioB.id()))))
                .andExpect(status().is(422))
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));

        mvc.perform(autorizar(delete("/api/v1/me/bloqueios/{usuarioId}", usuarioB.id()), usuarioA.token()))
                .andExpect(status().isNoContent());

        mvc.perform(autorizar(get("/api/v1/me/bloqueios"), usuarioA.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());
    }

    @Test
    void rotaProtegidaSemTokenRetorna401() throws Exception {
        mvc.perform(get(PROGRESSAO))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));

        mvc.perform(post(SESSOES)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(new IniciarSessaoRequest(TipoSessao.FOCUS, DURACAO_FOCO, null))))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));
    }

    private Conta cadastrarELogar() throws Exception {
        return cadastrarELogar("Pessoa de teste");
    }

    private Conta cadastrarELogar(String nomeExibido) throws Exception {
        String email = UUID.randomUUID() + "@example.com";
        var cadastro = new CadastroContaRequest(email, SENHA, nomeExibido, "America/Recife");
        var cadastroFeito = mvc.perform(post(AUTH + "/cadastro")
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(cadastro)))
                .andExpect(status().isCreated());
        UUID usuarioId = lerResposta(cadastroFeito, ContaCriadaResponse.class).id();

        var login = mvc.perform(post(AUTH + "/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(new LoginRequest(email, SENHA))))
                .andExpect(status().isOk());
        String token = lerResposta(login, TokensResponse.class).accessToken();
        return new Conta(usuarioId, token);
    }

    private UUID iniciarFoco(String token, int duracao) throws Exception {
        var inicio = mvc.perform(autorizar(post(SESSOES), token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(new IniciarSessaoRequest(TipoSessao.FOCUS, duracao, null))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("RUNNING"))
                .andExpect(jsonPath("$.horarioServidor").exists());
        return lerResposta(inicio, SessaoResponse.class).id();
    }

    private void pausar(String token, UUID id) throws Exception {
        transicionar(token, id, StatusSessao.PAUSED)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PAUSED"));
    }

    private ResultActions transicionar(String token, UUID id, StatusSessao destino) throws Exception {
        return mvc.perform(autorizar(patch(SESSOES + "/{id}", id), token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(new TransicionarSessaoRequest(destino, null))));
    }

    private MockHttpServletRequestBuilder autorizar(MockHttpServletRequestBuilder requisicao, String token) {
        return requisicao.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
    }

    private <T> T lerResposta(ResultActions resposta, Class<T> tipo) throws Exception {
        return json.readValue(resposta.andReturn().getResponse().getContentAsString(UTF_8), tipo);
    }

    private void verificarXpTotal(UUID usuario, int esperado) {
        assertThat(jdbc.queryForObject("SELECT xp_total FROM perfil WHERE usuario_id = ?", Integer.class, usuario))
                .isEqualTo(esperado);
    }

    private void verificarQuantidadeDeGanhosXp(UUID usuario, long esperada) {
        assertThat(jdbc.queryForObject("SELECT count(*) FROM ganho_xp WHERE usuario_id = ?", Long.class, usuario))
                .isEqualTo(esperada);
    }

    private record Conta(UUID id, String token) {}

    private record SessaoPersistida(String status, OffsetDateTime iniciadoEm, OffsetDateTime terminadoEm,
                                   int tempoDeFoco) {}
}

package dev.amigoes.starlighttimer.controller;

import dev.amigoes.starlighttimer.exceptions.ConclusaoAntecipadaException;
import dev.amigoes.starlighttimer.exceptions.ConflitoException;
import dev.amigoes.starlighttimer.exceptions.DomainValidationException;
import dev.amigoes.starlighttimer.exceptions.EmailJaCadastradoException;
import dev.amigoes.starlighttimer.exceptions.RecursoNaoEncontradoException;
import dev.amigoes.starlighttimer.exceptions.RegraAmizadeVioladaExcecao;
import dev.amigoes.starlighttimer.exceptions.RegraDeNegocioException;
import dev.amigoes.starlighttimer.exceptions.SessaoAtivaExistenteException;
import dev.amigoes.starlighttimer.exceptions.TransicaoInvalidaException;
import dev.amigoes.starlighttimer.exceptions.UsuarioNaoAutenticadoException;
import jakarta.validation.ConstraintViolationException;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.converter.json.ProblemDetailJacksonMixin;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.ExceptionHandler;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.lang.reflect.Method;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class ExceptionHandlersProblemDetailTest {

    private final GlobalExceptionHandler global = new GlobalExceptionHandler();
    private final CadastroUsuarioExceptionHandler cadastro = new CadastroUsuarioExceptionHandler();
    private final PedidoAmizadeExceptionHandler amizade = new PedidoAmizadeExceptionHandler();

    @Test
    void globalExceptionHandlerPadronizaStatusTituloETipo() {
        UUID sessaoId = UUID.randomUUID();

        validar(global.recursoNaoEncontrado(new RecursoNaoEncontradoException("Sessão não encontrada")),
                404, "Recurso não encontrado", "Sessão não encontrada");

        validar(global.handleUsuarioNaoAutenticado(new UsuarioNaoAutenticadoException("Token inválido")),
                401, "Não autenticado", "Token inválido");

        validar(global.handleRegraDeNegocio(new RegraDeNegocioException("Fuso inválido")),
                400, "Erro de validação de domínio", "Fuso inválido");

        validar(global.handleRegraDeNegocio(new DomainValidationException("Conteúdo vazio")),
                400, "Erro de validação de domínio", "Conteúdo vazio");

        validar(global.transicaoInvalida(new TransicaoInvalidaException("Transição proibida")),
                422, "Transição de sessão inválida", "Transição proibida");

        ProblemDetail antecipada = global.conclusaoAntecipada(new ConclusaoAntecipadaException(42));
        validar(antecipada, 409, "Conclusão antecipada", antecipada.getDetail());
        assertThat(antecipada.getProperties()).containsEntry("segundosRestantes", 42);

        ProblemDetail sessaoAtiva = global.sessaoAtiva(new SessaoAtivaExistenteException(sessaoId));
        validar(sessaoAtiva, 409, "Sessão ativa existente", sessaoAtiva.getDetail());
        assertThat(sessaoAtiva.getProperties()).containsEntry("sessaoId", sessaoId);

        validar(global.argumentoInvalido(new IllegalArgumentException("Intervalo inválido")),
                400, "Requisição inválida", "Intervalo inválido");
    }

    @Test
    void cadastroUsuarioExceptionHandlerPadronizaSemDefinirTypeENaoDuplicaGlobal() {
        ProblemDetail emailDuplicado = cadastro.handleEmailJaCadastrado(new EmailJaCadastradoException());
        validar(emailDuplicado, 409, "E-mail já cadastrado", emailDuplicado.getDetail());

        boolean duplicaConstraintViolation = Arrays.stream(CadastroUsuarioExceptionHandler.class.getDeclaredMethods())
                .map(Method::getAnnotations)
                .flatMap(Arrays::stream)
                .filter(ExceptionHandler.class::isInstance)
                .map(ExceptionHandler.class::cast)
                .flatMap(anotacao -> Arrays.stream(anotacao.value()))
                .anyMatch(ConstraintViolationException.class::equals);
        assertThat(duplicaConstraintViolation).isFalse();
    }

    @Test
    void pedidoAmizadeExceptionHandlerDefineTitulosENaoDuplicaGlobal() {
        validar(amizade.conflito(new ConflitoException("A amizade já existe")),
                409, "Conflito de estado", "A amizade já existe");

        validar(amizade.regraViolada(new RegraAmizadeVioladaExcecao("Não é permitido bloquear a si mesmo")),
                422, "Regra de amizade violada", "Não é permitido bloquear a si mesmo");

        boolean duplicaRecursoNaoEncontrado = Arrays.stream(PedidoAmizadeExceptionHandler.class.getDeclaredMethods())
                .map(Method::getAnnotations)
                .flatMap(Arrays::stream)
                .filter(ExceptionHandler.class::isInstance)
                .map(ExceptionHandler.class::cast)
                .flatMap(anotacao -> Arrays.stream(anotacao.value()))
                .anyMatch(RecursoNaoEncontradoException.class::equals);
        assertThat(duplicaRecursoNaoEncontrado).isFalse();
    }

    @Test
    void pedidoAmizade404CaiNoGlobalComTituloPadronizadoESemType() throws Exception {
        var servico = mock(dev.amigoes.starlighttimer.service.social.PedidoAmizadeService.class);
        UUID pedidoId = UUID.randomUUID();
        when(servico.responder(any(), any()))
                .thenThrow(new RecursoNaoEncontradoException("Pedido não encontrado"));

        MockMvc mvc = MockMvcBuilders.standaloneSetup(new PedidoAmizadeController(servico))
                .setControllerAdvice(amizade, global)
                .build();

        mvc.perform(patch("/api/v1/amizades/pedidos/{id}", pedidoId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"acao\":\"ACEITAR\"}"))
                .andExpect(status().isNotFound())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.title").value("Recurso não encontrado"))
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.detail").value("Pedido não encontrado"))
                .andExpect(jsonPath("$.type").doesNotExist());
    }

    @Test
    void authenticationEntryPointRetornaTituloAcentuadoESemType() throws Exception {
        ObjectMapper objectMapper = JsonMapper.builder()
                .addMixIn(ProblemDetail.class, ProblemDetailJacksonMixin.class)
                .build();
        var entryPoint = new ProblemDetailAuthenticationEntryPoint(objectMapper);
        var requisicao = new MockHttpServletRequest("GET", "/api/v1/me/perfil");
        var resposta = new MockHttpServletResponse();

        entryPoint.commence(requisicao, resposta, new BadCredentialsException("invalido"));

        assertThat(resposta.getStatus()).isEqualTo(401);
        assertThat(resposta.getHeader(HttpHeaders.WWW_AUTHENTICATE)).isEqualTo("Bearer");
        assertThat(resposta.getContentType()).isEqualTo(MediaType.APPLICATION_PROBLEM_JSON_VALUE);

        var arvore = objectMapper.readTree(resposta.getContentAsString(StandardCharsets.UTF_8));
        assertThat(arvore.get("title").asString()).isEqualTo("Não autenticado");
        assertThat(arvore.get("status").asInt()).isEqualTo(401);
        assertThat(arvore.get("instance").asString()).isEqualTo("/api/v1/me/perfil");
        assertThat(arvore.has("type")).isFalse();
    }

    private static void validar(ProblemDetail problem, int status, String title, String detail) {
        assertThat(problem.getStatus()).isEqualTo(status);
        assertThat(problem.getTitle()).isEqualTo(title);
        assertThat(problem.getDetail()).isEqualTo(detail);
        assertThat(problem.getType()).isNull();
    }
}

package dev.amigoes.starlighttimer.controller;

import dev.amigoes.starlighttimer.records.identity.CadastroUsuarioComando;
import dev.amigoes.starlighttimer.service.identity.AutenticacaoService;
import dev.amigoes.starlighttimer.service.identity.CadastrarContaService;
import dev.amigoes.starlighttimer.service.session.GerenciarSessaoService;
import dev.amigoes.starlighttimer.service.session.TransicoesSessaoService;
import jakarta.validation.ConstraintViolationException;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.aop.framework.ProxyFactory;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.validation.beanvalidation.LocalValidatorFactoryBean;
import org.springframework.validation.beanvalidation.MethodValidationInterceptor;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.blankOrNullString;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.mockito.Mockito.mock;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class FrameworkErrorsProblemDetailTest {

    private MockMvc mvc;
    private GlobalExceptionHandler global;
    private SessaoController sessaoController;

    @BeforeEach
    void configurar() {
        global = new GlobalExceptionHandler();
        sessaoController = new SessaoController(
                mock(GerenciarSessaoService.class),
                mock(TransicoesSessaoService.class));
        var autenticacaoController = new AutenticacaoController(
                mock(CadastrarContaService.class),
                mock(AutenticacaoService.class));
        var validator = new LocalValidatorFactoryBean();
        validator.afterPropertiesSet();
        var proxyFactory = new ProxyFactory(sessaoController);
        proxyFactory.addAdvice(new MethodValidationInterceptor(validator.getValidator()));
        var sessaoValidada = proxyFactory.getProxy();
        mvc = MockMvcBuilders.standaloneSetup(sessaoValidada, autenticacaoController)
                .setControllerAdvice(new CadastroUsuarioExceptionHandler(), global)
                .setValidator(validator)
                .build();
    }

    @Test
    void beanValidationNoCorpoSessaoRetorna400ComErrosDeCampo() throws Exception {
        mvc.perform(post("/api/v1/sessoes")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.title").value("Erro de validação"))
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.detail").value("Um ou mais campos são inválidos"))
                .andExpect(jsonPath("$.type").doesNotExist())
                .andExpect(jsonPath("$.erros[*].campo", hasItem("tipo")))
                .andExpect(jsonPath("$.erros[0].mensagem", not(blankOrNullString())));
    }

    @Test
    void beanValidationNoCadastroRetorna400ComCampoEmail() throws Exception {
        mvc.perform(post("/api/v1/auth/cadastro")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email": "email-invalido",
                                  "senha": "senha-forte-123",
                                  "nomeExibido": "Estrela",
                                  "fusoHorario": "America/Recife"
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.title").value("Erro de validação"))
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.type").doesNotExist())
                .andExpect(jsonPath("$.erros[*].campo", hasItem("email")));
    }

    @Test
    void enumInvalidoNoCorpoRetorna400ProblemDetail() throws Exception {
        mvc.perform(post("/api/v1/sessoes")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tipo\":\"XYZ\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.title").value("Corpo da requisição inválido"))
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.detail").value("Não foi possível ler o corpo da requisição"))
                .andExpect(jsonPath("$.type").doesNotExist());
    }

    @Test
    void jsonMalformadoRetorna400ProblemDetail() throws Exception {
        mvc.perform(post("/api/v1/sessoes")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{malformado"))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.title").value("Corpo da requisição inválido"))
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.type").doesNotExist());
    }

    @Test
    void parametroDeQueryForaDoIntervaloRetorna400ComErros() throws Exception {
        mvc.perform(get("/api/v1/sessoes").param("tamanho", "500"))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.title").value("Erro de validação"))
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.type").doesNotExist())
                .andExpect(jsonPath("$.erros[*].campo", hasItem("tamanho")))
                .andExpect(jsonPath("$.erros[0].mensagem", not(blankOrNullString())));
    }

    @Test
    void constraintViolationDeParametroQueryRetorna400ComNomeDoParametro() throws Exception {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            var metodo = SessaoController.class.getMethod(
                    "historico", int.class, int.class, LocalDate.class, LocalDate.class);
            var violacoes = factory.getValidator().forExecutables()
                    .validateParameters(sessaoController, metodo, new Object[]{0, 500, null, null});
            assertThat(violacoes).isNotEmpty();

            ProblemDetail problem = global.constraintViolation(new ConstraintViolationException(violacoes));
            assertThat(problem.getStatus()).isEqualTo(400);
            assertThat(problem.getTitle()).isEqualTo("Erro de validação");
            assertThat(problem.getType()).isNull();

            @SuppressWarnings("unchecked")
            var erros = (List<GlobalExceptionHandler.ErroCampo>) problem.getProperties().get("erros");
            assertThat(erros).extracting(GlobalExceptionHandler.ErroCampo::campo)
                    .containsExactly("tamanho");
        }
    }

    @Test
    void constraintViolationDoValidatorRetorna400ComErrosDeCampo() {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            Validator validator = factory.getValidator();
            var violacoes = validator.validate(new CadastroUsuarioComando("invalido", "", ""));
            assertThat(violacoes).isNotEmpty();

            ProblemDetail problem = global.constraintViolation(new ConstraintViolationException(violacoes));
            assertThat(problem.getStatus()).isEqualTo(400);
            assertThat(problem.getTitle()).isEqualTo("Erro de validação");
            assertThat(problem.getType()).isNull();

            @SuppressWarnings("unchecked")
            var erros = (List<GlobalExceptionHandler.ErroCampo>) problem.getProperties().get("erros");
            assertThat(erros).extracting(GlobalExceptionHandler.ErroCampo::campo)
                    .contains("email", "nomeExibido", "fusoHorario");
        }
    }

    @Test
    void parametroComTipoErradoRetorna400ProblemDetail() throws Exception {
        mvc.perform(get("/api/v1/sessoes").param("dataInicio", "nao-e-data"))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.title").value("Parâmetro inválido"))
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.detail").value("O parâmetro 'dataInicio' tem um valor inválido"))
                .andExpect(jsonPath("$.type").doesNotExist());

        mvc.perform(patch("/api/v1/sessoes/{id}", "nao-e-uuid")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"PAUSED\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.title").value("Parâmetro inválido"))
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.detail").value("O parâmetro 'id' tem um valor inválido"))
                .andExpect(jsonPath("$.type").doesNotExist());
    }

    @Test
    void rotaInexistenteRetorna404ProblemDetail() throws Exception {
        mvc.perform(get("/api/v1/nao-existe"))
                .andExpect(status().isNotFound())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.title").value("Rota não encontrada"))
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.detail").value("A rota solicitada não existe"))
                .andExpect(jsonPath("$.type").doesNotExist());

        var resposta = global.handleNoResourceFoundException(
                new NoResourceFoundException(HttpMethod.GET, "/api/v1/nao-existe", "nao-existe"),
                new org.springframework.http.HttpHeaders(),
                org.springframework.http.HttpStatus.NOT_FOUND,
                mock(org.springframework.web.context.request.WebRequest.class));
        assertThat(resposta).isNotNull();
        assertThat(resposta.getStatusCode().value()).isEqualTo(404);
        var problem = (ProblemDetail) resposta.getBody();
        assertThat(problem).isNotNull();
        assertThat(problem.getTitle()).isEqualTo("Rota não encontrada");
        assertThat(problem.getType()).isNull();
    }

    @Test
    void metodoNaoPermitidoRetorna405ProblemDetail() throws Exception {
        mvc.perform(post("/api/v1/sessoes/{id}", UUID.randomUUID()))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.title").value("Método não permitido"))
                .andExpect(jsonPath("$.status").value(405))
                .andExpect(jsonPath("$.type").doesNotExist());
    }
}

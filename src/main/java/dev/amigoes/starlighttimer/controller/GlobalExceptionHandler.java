package dev.amigoes.starlighttimer.controller;

import dev.amigoes.starlighttimer.exceptions.ConclusaoAntecipadaException;
import dev.amigoes.starlighttimer.exceptions.RecursoNaoEncontradoException;
import dev.amigoes.starlighttimer.exceptions.RegraDeNegocioException;
import dev.amigoes.starlighttimer.exceptions.SessaoAtivaExistenteException;
import dev.amigoes.starlighttimer.exceptions.TransicaoInvalidaException;
import dev.amigoes.starlighttimer.exceptions.UsuarioNaoAutenticadoException;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.ConstraintViolationException;
import jakarta.validation.ElementKind;
import jakarta.validation.Path;
import org.springframework.beans.TypeMismatchException;
import org.springframework.context.MessageSourceResolvable;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.validation.ObjectError;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.servlet.NoHandlerFoundException;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.util.ArrayList;
import java.util.List;
import java.util.stream.StreamSupport;

@RestControllerAdvice
public class GlobalExceptionHandler extends ResponseEntityExceptionHandler {

    public record ErroCampo(String campo, String mensagem) {}

    @ExceptionHandler(RecursoNaoEncontradoException.class)
    public ProblemDetail recursoNaoEncontrado(RecursoNaoEncontradoException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
        problem.setTitle("Recurso não encontrado");
        return problem;
    }

    @ExceptionHandler(UsuarioNaoAutenticadoException.class)
    public ProblemDetail handleUsuarioNaoAutenticado(UsuarioNaoAutenticadoException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, ex.getMessage());
        problem.setTitle("Não autenticado");
        return problem;
    }

    @ExceptionHandler(RegraDeNegocioException.class)
    public ProblemDetail handleRegraDeNegocio(RegraDeNegocioException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, ex.getMessage());
        problem.setTitle("Erro de validação de domínio");
        return problem;
    }

    @ExceptionHandler(TransicaoInvalidaException.class)
    public ProblemDetail transicaoInvalida(TransicaoInvalidaException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.UNPROCESSABLE_CONTENT, ex.getMessage());
        problem.setTitle("Transição de sessão inválida");
        return problem;
    }

    @ExceptionHandler(ConclusaoAntecipadaException.class)
    public ProblemDetail conclusaoAntecipada(ConclusaoAntecipadaException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
        problem.setTitle("Conclusão antecipada");
        problem.setProperty("segundosRestantes", ex.getSegundosRestantes());
        return problem;
    }

    @ExceptionHandler(SessaoAtivaExistenteException.class)
    public ProblemDetail sessaoAtiva(SessaoAtivaExistenteException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
        problem.setTitle("Sessão ativa existente");
        problem.setProperty("sessaoId", ex.getSessaoId());
        return problem;
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ProblemDetail argumentoInvalido(IllegalArgumentException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, ex.getMessage());
        problem.setTitle("Requisição inválida");
        return problem;
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ProblemDetail constraintViolation(ConstraintViolationException ex) {
        List<ErroCampo> erros = ex.getConstraintViolations().stream()
                .map(GlobalExceptionHandler::paraErroCampo)
                .toList();
        return problemaDeValidacao("Um ou mais campos são inválidos", erros);
    }

    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(
            MethodArgumentNotValidException ex,
            HttpHeaders headers,
            HttpStatusCode status,
            WebRequest request) {
        List<ErroCampo> erros = new ArrayList<>();
        for (FieldError erro : ex.getBindingResult().getFieldErrors()) {
            erros.add(new ErroCampo(erro.getField(), mensagemOuPadrao(erro.getDefaultMessage())));
        }
        for (ObjectError erro : ex.getBindingResult().getGlobalErrors()) {
            erros.add(new ErroCampo(erro.getObjectName(), mensagemOuPadrao(erro.getDefaultMessage())));
        }
        ProblemDetail problem = problemaDeValidacao("Um ou mais campos são inválidos", erros);
        return createResponseEntity(problem, headers, HttpStatus.BAD_REQUEST, request);
    }

    @Override
    protected ResponseEntity<Object> handleHandlerMethodValidationException(
            HandlerMethodValidationException ex,
            HttpHeaders headers,
            HttpStatusCode status,
            WebRequest request) {
        List<ErroCampo> erros = new ArrayList<>();
        ex.getParameterValidationResults().forEach(resultado -> {
            String nomeParametro = resultado.getMethodParameter().getParameterName();
            String campo = (nomeParametro != null && !nomeParametro.isBlank()) ? nomeParametro : "parametro";
            for (MessageSourceResolvable erro : resultado.getResolvableErrors()) {
                erros.add(new ErroCampo(campo, mensagemOuPadrao(erro.getDefaultMessage())));
            }
        });
        ProblemDetail problem = problemaDeValidacao("Um ou mais parâmetros são inválidos", erros);
        return createResponseEntity(problem, headers, HttpStatus.BAD_REQUEST, request);
    }

    @Override
    protected ResponseEntity<Object> handleHttpMessageNotReadable(
            HttpMessageNotReadableException ex,
            HttpHeaders headers,
            HttpStatusCode status,
            WebRequest request) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST, "Não foi possível ler o corpo da requisição");
        problem.setTitle("Corpo da requisição inválido");
        return createResponseEntity(problem, headers, HttpStatus.BAD_REQUEST, request);
    }

    @Override
    protected ResponseEntity<Object> handleTypeMismatch(
            TypeMismatchException ex,
            HttpHeaders headers,
            HttpStatusCode status,
            WebRequest request) {
        String nome = ex.getPropertyName();
        String detalhe = (nome != null && !nome.isBlank())
                ? "O parâmetro '" + nome + "' tem um valor inválido"
                : "Um parâmetro da requisição tem valor inválido";
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, detalhe);
        problem.setTitle("Parâmetro inválido");
        return createResponseEntity(problem, headers, HttpStatus.BAD_REQUEST, request);
    }

    @Override
    protected ResponseEntity<Object> handleMissingServletRequestParameter(
            MissingServletRequestParameterException ex,
            HttpHeaders headers,
            HttpStatusCode status,
            WebRequest request) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST, "O parâmetro '" + ex.getParameterName() + "' é obrigatório");
        problem.setTitle("Parâmetro obrigatório ausente");
        return createResponseEntity(problem, headers, HttpStatus.BAD_REQUEST, request);
    }

    @Override
    protected ResponseEntity<Object> handleNoResourceFoundException(
            NoResourceFoundException ex,
            HttpHeaders headers,
            HttpStatusCode status,
            WebRequest request) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.NOT_FOUND, "A rota solicitada não existe");
        problem.setTitle("Rota não encontrada");
        return createResponseEntity(problem, headers, HttpStatus.NOT_FOUND, request);
    }

    @Override
    protected ResponseEntity<Object> handleNoHandlerFoundException(
            NoHandlerFoundException ex,
            HttpHeaders headers,
            HttpStatusCode status,
            WebRequest request) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.NOT_FOUND, "A rota solicitada não existe");
        problem.setTitle("Rota não encontrada");
        return createResponseEntity(problem, headers, HttpStatus.NOT_FOUND, request);
    }

    @Override
    protected ResponseEntity<Object> handleHttpRequestMethodNotSupported(
            HttpRequestMethodNotSupportedException ex,
            HttpHeaders headers,
            HttpStatusCode status,
            WebRequest request) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.METHOD_NOT_ALLOWED, "Método HTTP não suportado para esta rota");
        problem.setTitle("Método não permitido");
        return createResponseEntity(problem, headers, HttpStatus.METHOD_NOT_ALLOWED, request);
    }

    @Override
    protected ResponseEntity<Object> handleHttpMediaTypeNotSupported(
            HttpMediaTypeNotSupportedException ex,
            HttpHeaders headers,
            HttpStatusCode status,
            WebRequest request) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Tipo de conteúdo da requisição não é suportado");
        problem.setTitle("Tipo de mídia não suportado");
        return createResponseEntity(problem, headers, HttpStatus.UNSUPPORTED_MEDIA_TYPE, request);
    }

    private static ProblemDetail problemaDeValidacao(String detalhe, List<ErroCampo> erros) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, detalhe);
        problem.setTitle("Erro de validação");
        problem.setProperty("erros", erros);
        return problem;
    }

    private static ErroCampo paraErroCampo(ConstraintViolation<?> violacao) {
        String campo = extrairNomeCampo(violacao.getPropertyPath());
        return new ErroCampo(campo, mensagemOuPadrao(violacao.getMessage()));
    }

    private static String extrairNomeCampo(Path caminho) {
        if (caminho == null) {
            return "parametro";
        }
        List<String> segmentos = StreamSupport.stream(caminho.spliterator(), false)
                .filter(no -> no.getKind() != ElementKind.METHOD && no.getKind() != ElementKind.CONSTRUCTOR)
                .map(Path.Node::getName)
                .filter(nome -> nome != null && !nome.isBlank())
                .toList();
        if (!segmentos.isEmpty()) {
            return String.join(".", segmentos);
        }
        String texto = caminho.toString();
        return (texto != null && !texto.isBlank()) ? texto : "parametro";
    }

    private static String mensagemOuPadrao(String mensagem) {
        return (mensagem != null && !mensagem.isBlank()) ? mensagem : "Valor inválido";
    }
}

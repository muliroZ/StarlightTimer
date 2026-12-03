package dev.amigoes.starlighttimer.controller;

import dev.amigoes.starlighttimer.exceptions.EmailJaCadastradoException;

import jakarta.validation.ConstraintViolationException;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice(assignableTypes = {UsuarioLocalController.class, PerfilController.class, ConfiguracoesUsuarioController.class, AutenticacaoController.class})
@Order(Ordered.HIGHEST_PRECEDENCE)
public class CadastroUsuarioExceptionHandler {
    @ExceptionHandler(EmailJaCadastradoException.class)
    public ProblemDetail handleEmailJaCadastrado(EmailJaCadastradoException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
        problem.setTitle("E-mail já cadastrado");
        return problem;
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ProblemDetail handleDadosInvalidos(ConstraintViolationException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST, "Dados de cadastro inválidos");
        problem.setTitle("Erro de validação do cadastro");
        return problem;
    }
}

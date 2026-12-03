package dev.amigoes.starlighttimer.controller;

import dev.amigoes.starlighttimer.exceptions.ConflitoException;
import dev.amigoes.starlighttimer.exceptions.RegraAmizadeVioladaExcecao;

import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice(assignableTypes = {PedidoAmizadeController.class, CirculoSocialController.class})
@Order(Ordered.HIGHEST_PRECEDENCE)
public class PedidoAmizadeExceptionHandler {
    @ExceptionHandler(ConflitoException.class)
    public ProblemDetail conflito(ConflitoException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
        problem.setTitle("Conflito de estado");
        return problem;
    }

    @ExceptionHandler(RegraAmizadeVioladaExcecao.class)
    public ProblemDetail regraViolada(RegraAmizadeVioladaExcecao ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.UNPROCESSABLE_CONTENT, ex.getMessage());
        problem.setTitle("Regra de amizade violada");
        return problem;
    }
}

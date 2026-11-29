package dev.amigoes.starlighttimer.exceptions;

public class PausaExcedidaException extends RuntimeException {
    public PausaExcedidaException(String message) {
        super(message);
    }

    public PausaExcedidaException(String message, Throwable cause) {
        super(message, cause);
    }
}

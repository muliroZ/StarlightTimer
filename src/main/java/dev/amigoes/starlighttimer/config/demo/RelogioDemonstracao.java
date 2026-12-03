package dev.amigoes.starlighttimer.config.demo;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.context.annotation.Profile;

import java.time.Clock;
import java.time.Instant;
import java.time.InstantSource;
import java.time.ZoneOffset;
import java.util.function.Supplier;

@Configuration(proxyBeanMethods = false)
@Profile("demo & !local")
class RelogioDemonstracao {
    private final ThreadLocal<Clock> relogioDaCarga = new ThreadLocal<>();

    @Bean
    @Primary
    Clock relogioDemo(@Qualifier("clock") Clock relogioDoServidor) {
        InstantSource fonte = () -> {
            Clock fixo = relogioDaCarga.get();
            return (fixo == null ? relogioDoServidor : fixo).instant();
        };
        return fonte.withZone(relogioDoServidor.getZone());
    }

    <T> T noInstante(Instant instante, Supplier<T> operacao) {
        relogioDaCarga.set(Clock.fixed(instante, ZoneOffset.UTC));
        try {
            return operacao.get();
        } finally {
            relogioDaCarga.remove();
        }
    }
}

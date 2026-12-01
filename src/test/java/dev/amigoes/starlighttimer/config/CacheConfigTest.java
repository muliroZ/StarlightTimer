package dev.amigoes.starlighttimer.config;

import org.junit.jupiter.api.Test;
import org.springframework.boot.convert.ApplicationConversionService;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.data.redis.connection.RedisStandaloneConfiguration;
import org.springframework.data.redis.connection.lettuce.LettuceClientConfiguration;
import org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory;

import java.net.ServerSocket;
import java.net.Socket;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class CacheConfigTest {

    private static final Instant INICIO = Instant.parse("2026-12-01T12:00:00Z");

    private ApplicationContextRunner contextoComRedisFicticio(RelogioAjustavel relogio) {
        LettuceConnectionFactory factory = new LettuceConnectionFactory(
                new RedisStandaloneConfiguration("localhost", 6379),
                LettuceClientConfiguration.builder().commandTimeout(Duration.ofMillis(100)).build()
        );
        return new ApplicationContextRunner()
                .withInitializer(ctx -> ctx.getBeanFactory().setConversionService(new ApplicationConversionService()))
                .withBean(Clock.class, () -> relogio)
                .withBean(LettuceConnectionFactory.class, () -> factory)
                .withUserConfiguration(CacheConfig.class);
    }

    @Test
    void aceitaFormatoDeDuracaoEValorNumericoParaTtl() {
        var relogio = new RelogioAjustavel(INICIO);

        contextoComRedisFicticio(relogio)
                .withPropertyValues("spring.cache.redis.time-to-live=10m")
                .run(ctx -> {
                    assertThat(ctx).hasNotFailed();
                    assertThat(ctx.getBean(CacheManager.class).getCacheNames())
                            .containsExactlyInAnyOrder(
                                    CacheConfig.CACHE_LIMITES_NIVEL,
                                    CacheConfig.CACHE_PATENTES,
                                    CacheConfig.CACHE_INSIGNIAS,
                                    CacheConfig.CACHE_CONSTELACOES
                            );
                });

        contextoComRedisFicticio(relogio)
                .withPropertyValues("spring.cache.redis.time-to-live=600000")
                .run(ctx -> assertThat(ctx).hasNotFailed());
    }

    @Test
    void limitaEsperaTotalQuandoRedisAceitaConexaoENaoResponde() throws Exception {
        var relogio = new RelogioAjustavel(INICIO);
        List<Socket> conexoesAbertas = new ArrayList<>();

        try (ServerSocket servidorMudo = new ServerSocket(0)) {
            Thread aceitador = Thread.ofVirtual().start(() -> {
                while (!servidorMudo.isClosed()) {
                    try {
                        conexoesAbertas.add(servidorMudo.accept());
                    } catch (Exception ignored) {
                    }
                }
            });

            LettuceConnectionFactory factory = new LettuceConnectionFactory(
                    new RedisStandaloneConfiguration("127.0.0.1", servidorMudo.getLocalPort()),
                    LettuceClientConfiguration.builder()
                            .commandTimeout(Duration.ofMillis(200))
                            .build()
            );
            factory.afterPropertiesSet();

            try {
                new ApplicationContextRunner()
                        .withInitializer(ctx -> ctx.getBeanFactory().setConversionService(new ApplicationConversionService()))
                        .withBean(Clock.class, () -> relogio)
                        .withBean(LettuceConnectionFactory.class, () -> factory)
                        .withPropertyValues(
                                "spring.cache.redis.time-to-live=10m",
                                "app.cache.redis.janela-falha=10s"
                        )
                        .withUserConfiguration(CacheConfig.class)
                        .run(ctx -> {
                            CacheManager manager = ctx.getBean(CacheManager.class);
                            List<String> caches = List.of(
                                    CacheConfig.CACHE_LIMITES_NIVEL,
                                    CacheConfig.CACHE_PATENTES,
                                    CacheConfig.CACHE_INSIGNIAS,
                                    CacheConfig.CACHE_CONSTELACOES
                            );

                            long inicioNano = System.nanoTime();

                            // Primeira tentativa sofre timeout (~200 ms) e abre o circuito
                            Cache primeiro = manager.getCache(caches.getFirst());
                            assertThatThrownBy(() -> primeiro.get("all"))
                                    .isInstanceOf(RuntimeException.class);

                            // As 7 operacoes seguintes (PUT + GET/PUT dos outros 3 catalogos) devem ser imediatas (0 ms)
                            for (String nomeCache : caches) {
                                Cache cache = manager.getCache(nomeCache);
                                assertThat(cache.get("all")).isNull();
                                cache.put("all", List.of());
                            }

                            Duration decorrido = Duration.ofNanos(System.nanoTime() - inicioNano);
                            assertThat(decorrido).isLessThan(Duration.ofMillis(900));

                            // Apos passar a janela de falha, volta a tentar consultar o Redis
                            relogio.avancar(Duration.ofSeconds(11));
                            assertThatThrownBy(() -> primeiro.get("all"))
                                    .isInstanceOf(RuntimeException.class);
                        });
            } finally {
                factory.destroy();
                aceitador.interrupt();
                for (Socket s : conexoesAbertas) {
                    s.close();
                }
            }
        }
    }
}
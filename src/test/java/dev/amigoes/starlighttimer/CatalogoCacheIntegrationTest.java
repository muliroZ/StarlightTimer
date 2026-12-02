package dev.amigoes.starlighttimer;

import dev.amigoes.starlighttimer.config.CacheConfig;
import dev.amigoes.starlighttimer.repository.progression.CatalogoProgressaoRepository;
import jakarta.persistence.EntityManagerFactory;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.CacheManager;
import org.springframework.data.redis.connection.RedisConnectionFactory;

import java.nio.charset.StandardCharsets;
import java.util.Set;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;

class CatalogoCacheIntegrationTest extends AbstractIntegrationTest {

    @Autowired
    private CatalogoProgressaoRepository catalogo;

    @Autowired
    private CacheManager cacheManager;

    @Autowired
    private RedisConnectionFactory redisConnectionFactory;

    @Autowired
    private EntityManagerFactory entityManagerFactory;

    @BeforeEach
    void limparCaches() {
        cacheManager.getCacheNames().forEach(nome -> {
            var cache = cacheManager.getCache(nome);
            if (cache != null) {
                cache.clear();
            }
        });
    }

    @Test
    void segundaLeituraDeCatalogoNaoExecutaSqlEGravaApenasCatalogosNoRedis() {
        SessionFactory sessionFactory = entityManagerFactory.unwrap(SessionFactory.class);
        Statistics stats = sessionFactory.getStatistics();
        stats.setStatisticsEnabled(true);
        stats.clear();

        // 1a leitura: miss no Redis -> consulta PostgreSQL e popula caches
        var limites1 = catalogo.buscarLimites();
        var patentes1 = catalogo.buscarPatentes();
        var insignias1 = catalogo.buscarInsignias();
        var constelacoes1 = catalogo.buscarConstelacoes();

        assertThat(limites1).isNotEmpty();
        assertThat(patentes1).isNotEmpty();
        assertThat(insignias1).isNotEmpty();
        assertThat(constelacoes1).isNotEmpty();
        assertThat(stats.getPrepareStatementCount()).isPositive();

        // 2a leitura: hit no Redis -> zero consultas SQL
        stats.clear();
        assertThat(catalogo.buscarLimites()).isEqualTo(limites1);
        assertThat(catalogo.buscarPatentes()).isEqualTo(patentes1);
        assertThat(catalogo.buscarInsignias()).isEqualTo(insignias1);
        assertThat(catalogo.buscarConstelacoes()).isEqualTo(constelacoes1);
        assertThat(stats.getPrepareStatementCount()).isZero();

        // Garante que apenas os 4 catalogos existem no Redis (nenhum dado de sessao ou sessao_evento)
        try (var conexao = redisConnectionFactory.getConnection()) {
            Set<byte[]> chavesRaw = conexao.keyCommands().keys("*".getBytes(StandardCharsets.UTF_8));
            Set<String> chaves = chavesRaw == null ? Set.of() : chavesRaw.stream()
                    .map(bytes -> new String(bytes, StandardCharsets.UTF_8))
                    .collect(Collectors.toSet());

            assertThat(chaves).containsExactlyInAnyOrder(
                    CacheConfig.CACHE_LIMITES_NIVEL + "::all",
                    CacheConfig.CACHE_PATENTES + "::all",
                    CacheConfig.CACHE_INSIGNIAS + "::all",
                    CacheConfig.CACHE_CONSTELACOES + "::all"
            );
            assertThat(chaves).noneMatch(chave -> chave.contains("sessao"));
        }
    }
}
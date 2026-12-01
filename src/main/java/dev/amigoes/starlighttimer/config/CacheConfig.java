package dev.amigoes.starlighttimer.config;

import dev.amigoes.starlighttimer.records.progression.Constelacao;
import dev.amigoes.starlighttimer.records.progression.Insignia;
import dev.amigoes.starlighttimer.records.progression.LimiteNivel;
import dev.amigoes.starlighttimer.records.progression.Patente;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.CachingConfigurer;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.interceptor.CacheErrorHandler;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;
import org.springframework.data.redis.cache.RedisCacheConfiguration;
import org.springframework.data.redis.cache.RedisCacheManager;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.serializer.RedisSerializationContext;
import org.springframework.data.redis.serializer.RedisSerializer;
import org.springframework.data.redis.serializer.SerializationException;
import org.springframework.data.redis.serializer.StringRedisSerializer;
import tools.jackson.databind.JavaType;
import tools.jackson.databind.json.JsonMapper;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.atomic.AtomicReference;

@Configuration
@EnableCaching(order = Ordered.HIGHEST_PRECEDENCE)
public class CacheConfig implements CachingConfigurer {
    private static final Logger log = LoggerFactory.getLogger(CacheConfig.class);

    public static final String CACHE_LIMITES_NIVEL = "catalogo-limites-nivel";
    public static final String CACHE_PATENTES = "catalogo-patentes";
    public static final String CACHE_INSIGNIAS = "catalogo-insignias";
    public static final String CACHE_CONSTELACOES = "catalogo-constelacoes";

    @Override
    public CacheErrorHandler errorHandler() {
        return new CacheErrorHandler() {
            @Override
            public void handleCacheGetError(RuntimeException exception, Cache cache, Object key) {
                log.warn("Falha ao consultar cache '{}' (chave '{}'): {}",
                        cache.getName(), key, exception.getMessage());
            }

            @Override
            public void handleCachePutError(RuntimeException exception, Cache cache, Object key, Object value) {
                log.warn("Falha ao gravar no cache '{}' (chave '{}'): {}",
                        cache.getName(), key, exception.getMessage());
            }

            @Override
            public void handleCacheEvictError(RuntimeException exception, Cache cache, Object key) {
                log.warn("Falha ao remover entrada do cache '{}' (chave '{}'): {}",
                        cache.getName(), key, exception.getMessage());
            }

            @Override
            public void handleCacheClearError(RuntimeException exception, Cache cache) {
                log.warn("Falha ao limpar cache '{}': {}", cache.getName(), exception.getMessage());
            }
        };
    }

    private <T> RedisSerializationContext.SerializationPair<Object> serializadorLista(
            JsonMapper jsonMapper,
            Class<T> classeItem
    ) {
        JavaType tipoLista = jsonMapper.getTypeFactory().constructCollectionType(List.class, classeItem);

        RedisSerializer<Object> serializer = new RedisSerializer<>() {
            @Override
            public byte[] serialize(Object value) throws SerializationException {
                if (value == null) {
                    return new byte[0];
                }
                try {
                    return jsonMapper.writeValueAsBytes(value);
                } catch (Exception e) {
                    throw new SerializationException("Erro ao serializar lista de " + classeItem.getSimpleName(), e);
                }
            }

            @Override
            public Object deserialize(byte[] bytes) throws SerializationException {
                if (bytes == null || bytes.length == 0) {
                    return null;
                }
                try {
                    return jsonMapper.readValue(bytes, tipoLista);
                } catch (Exception e) {
                    throw new SerializationException("Erro ao desserializar lista de " + classeItem.getSimpleName(), e);
                }
            }
        };

        return RedisSerializationContext.SerializationPair.fromSerializer(serializer);
    }

    @Bean
    public CacheManager cacheManager(
            RedisConnectionFactory connectionFactory,
            @Value("${spring.cache.redis.time-to-live:10m}") Duration ttl,
            @Value("${app.cache.redis.janela-falha:10s}") Duration janelaFalha,
            ObjectProvider<Clock> relogioProvider
    ) {
        if (ttl == null || ttl.isNegative() || ttl.isZero()) {
            throw new IllegalArgumentException("spring.cache.redis.time-to-live deve ser positivo");
        }

        JsonMapper jsonMapper = JsonMapper.builder()
                .findAndAddModules()
                .build();

        RedisCacheConfiguration padrao = RedisCacheConfiguration.defaultCacheConfig()
                .entryTtl(ttl)
                .disableCachingNullValues()
                .serializeKeysWith(RedisSerializationContext.SerializationPair.fromSerializer(new StringRedisSerializer()));

        Map<String, RedisCacheConfiguration> cachesPorNome = Map.of(
                CACHE_LIMITES_NIVEL, padrao.serializeValuesWith(serializadorLista(jsonMapper, LimiteNivel.class)),
                CACHE_PATENTES, padrao.serializeValuesWith(serializadorLista(jsonMapper, Patente.class)),
                CACHE_INSIGNIAS, padrao.serializeValuesWith(serializadorLista(jsonMapper, Insignia.class)),
                CACHE_CONSTELACOES, padrao.serializeValuesWith(serializadorLista(jsonMapper, Constelacao.class))
        );

        RedisCacheManager redisCacheManager = RedisCacheManager.builder(connectionFactory)
                .cacheDefaults(padrao)
                .withInitialCacheConfigurations(cachesPorNome)
                .build();
        redisCacheManager.afterPropertiesSet();

        Clock relogio = relogioProvider.getIfAvailable(Clock::systemUTC);
        return new CacheManagerComAberturaTemporaria(redisCacheManager, relogio, janelaFalha);
    }

    static final class CacheManagerComAberturaTemporaria implements CacheManager {
        private final CacheManager delegado;
        private final Clock relogio;
        private final Duration janelaFalha;
        private final AtomicReference<Instant> abertoAte = new AtomicReference<>(Instant.EPOCH);

        CacheManagerComAberturaTemporaria(CacheManager delegado, Clock relogio, Duration janelaFalha) {
            this.delegado = delegado;
            this.relogio = relogio;
            this.janelaFalha = janelaFalha;
        }

        @Override
        public Cache getCache(String name) {
            Cache cache = delegado.getCache(name);
            return cache == null ? null : new CacheComAberturaTemporaria(cache);
        }

        @Override
        public Collection<String> getCacheNames() {
            return delegado.getCacheNames();
        }

        private boolean estaAberto() {
            return relogio.instant().isBefore(abertoAte.get());
        }

        private void registrarSucesso() {
            abertoAte.set(Instant.EPOCH);
        }

        private void registrarFalha() {
            abertoAte.set(relogio.instant().plus(janelaFalha));
        }

        private final class CacheComAberturaTemporaria implements Cache {
            private final Cache alvo;

            private CacheComAberturaTemporaria(Cache alvo) {
                this.alvo = alvo;
            }

            @Override
            public String getName() {
                return alvo.getName();
            }

            @Override
            public Object getNativeCache() {
                return alvo.getNativeCache();
            }

            @Override
            public ValueWrapper get(Object key) {
                if (estaAberto()) {
                    return null;
                }
                try {
                    ValueWrapper valor = alvo.get(key);
                    registrarSucesso();
                    return valor;
                } catch (RuntimeException ex) {
                    registrarFalha();
                    throw ex;
                }
            }

            @Override
            public <T> T get(Object key, Class<T> type) {
                if (estaAberto()) {
                    return null;
                }
                try {
                    T valor = alvo.get(key, type);
                    registrarSucesso();
                    return valor;
                } catch (RuntimeException ex) {
                    registrarFalha();
                    throw ex;
                }
            }

            @Override
            public <T> T get(Object key, Callable<T> valueLoader) {
                return alvo.get(key, valueLoader);
            }

            @Override
            public void put(Object key, Object value) {
                if (estaAberto()) {
                    return;
                }
                try {
                    alvo.put(key, value);
                    registrarSucesso();
                } catch (RuntimeException ex) {
                    registrarFalha();
                    throw ex;
                }
            }

            @Override
            public void evict(Object key) {
                if (estaAberto()) {
                    return;
                }
                try {
                    alvo.evict(key);
                    registrarSucesso();
                } catch (RuntimeException ex) {
                    registrarFalha();
                    throw ex;
                }
            }

            @Override
            public void clear() {
                if (estaAberto()) {
                    return;
                }
                try {
                    alvo.clear();
                    registrarSucesso();
                } catch (RuntimeException ex) {
                    registrarFalha();
                    throw ex;
                }
            }
        }
    }
}
package dev.amigoes.starlighttimer.repository.progression;

import dev.amigoes.starlighttimer.config.CacheConfig;
import dev.amigoes.starlighttimer.model.jpa.progression.CatalogoMapper;
import dev.amigoes.starlighttimer.model.jpa.progression.ConstelacaoEntity;
import dev.amigoes.starlighttimer.model.jpa.progression.InsigniaConstelacaoEntity;
import dev.amigoes.starlighttimer.model.jpa.progression.InsigniaEntity;
import dev.amigoes.starlighttimer.model.jpa.progression.LimiteNivelEntity;
import dev.amigoes.starlighttimer.model.jpa.progression.PatenteEntity;
import dev.amigoes.starlighttimer.records.progression.Constelacao;
import dev.amigoes.starlighttimer.records.progression.Insignia;
import dev.amigoes.starlighttimer.records.progression.LimiteNivel;
import dev.amigoes.starlighttimer.records.progression.Patente;

import jakarta.persistence.EntityManager;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Repository
@Transactional(readOnly = true)
public class CatalogoProgressaoRepository {
    private final EntityManager entidades;
    private final CatalogoMapper mapper;

    public CatalogoProgressaoRepository(EntityManager entidades, CatalogoMapper mapper) {
        this.entidades = entidades;
        this.mapper = mapper;
    }

    @Cacheable(cacheNames = CacheConfig.CACHE_LIMITES_NIVEL, key = "'all'")
    public List<LimiteNivel> buscarLimites() {
        return entidades.createQuery("select l from LimiteNivelEntity l order by l.nivel", LimiteNivelEntity.class)
                .getResultList().stream().map(mapper::toDomain).toList();
    }

    @Cacheable(cacheNames = CacheConfig.CACHE_PATENTES, key = "'all'")
    public List<Patente> buscarPatentes() {
        return entidades.createQuery("""
                        select p from PatenteEntity p join fetch p.nivelMinimo l order by l.nivel
                        """, PatenteEntity.class)
                .getResultList().stream().map(mapper::toDomain).toList();
    }

    @Cacheable(cacheNames = CacheConfig.CACHE_INSIGNIAS, key = "'all'")
    public List<Insignia> buscarInsignias() {
        return entidades.createQuery("select i from InsigniaEntity i order by i.tipoCriterio", InsigniaEntity.class)
                .getResultList().stream().map(mapper::toDomain).toList();
    }

    @Cacheable(cacheNames = CacheConfig.CACHE_CONSTELACOES, key = "'all'")
    public List<Constelacao> buscarConstelacoes() {
        return entidades.createQuery("select c from ConstelacaoEntity c order by c.codigo", ConstelacaoEntity.class)
                .getResultList().stream().map(c -> mapper.toDomain(c, buscarVinculos(c))).toList();
    }

    private List<InsigniaConstelacaoEntity> buscarVinculos(ConstelacaoEntity constelacao) {
        return entidades.createQuery("""
                        select v from InsigniaConstelacaoEntity v where v.id.constelacaoId = :constelacaoId
                        """, InsigniaConstelacaoEntity.class)
                .setParameter("constelacaoId", constelacao.getId())
                .getResultList();
    }
}
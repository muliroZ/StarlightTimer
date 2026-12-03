package dev.amigoes.starlighttimer.repository.social;

import dev.amigoes.starlighttimer.enums.social.StatusPedidoAmizade;
import dev.amigoes.starlighttimer.exceptions.ConflitoException;
import dev.amigoes.starlighttimer.model.domain.social.PedidoAmizade;
import dev.amigoes.starlighttimer.model.jpa.social.AmizadeEntity;
import dev.amigoes.starlighttimer.model.jpa.social.AmizadeMapper;
import dev.amigoes.starlighttimer.model.jpa.social.BloqueioId;
import dev.amigoes.starlighttimer.model.jpa.social.BloqueioMapper;
import dev.amigoes.starlighttimer.model.jpa.social.ListaBloqueioEntity;
import dev.amigoes.starlighttimer.model.jpa.social.PedidoAmizadeEntity;
import dev.amigoes.starlighttimer.model.jpa.social.PedidoAmizadeMapper;
import dev.amigoes.starlighttimer.records.social.Amizade;
import dev.amigoes.starlighttimer.records.social.Bloqueio;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceException;
import jakarta.persistence.Query;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
@Transactional(readOnly = true)
public class CirculoSocialRepository {
    private final EntityManager entidades;

    public CirculoSocialRepository(EntityManager entidades) {
        this.entidades = entidades;
    }

    public Optional<Amizade> buscarAmizadeEntre(UUID primeiro, UUID segundo) {
        return consultarAmizadeEntre(primeiro, segundo).map(AmizadeMapper::paraDominio);
    }

    public Optional<Amizade> buscarAmizadePorId(UUID id) {
        return Optional.ofNullable(entidades.find(AmizadeEntity.class, id)).map(AmizadeMapper::paraDominio);
    }

    public List<Amizade> listarAmizadesPorUsuario(UUID usuarioId) {
        return entidades.createQuery("""
                        select a from AmizadeEntity a
                        where a.usuario1Id = :usuarioId or a.usuario2Id = :usuarioId
                        order by a.estabelecidaEm desc
                        """, AmizadeEntity.class)
                .setParameter("usuarioId", usuarioId)
                .getResultList().stream().map(AmizadeMapper::paraDominio).toList();
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void removerAmizade(UUID id) {
        Optional.ofNullable(entidades.find(AmizadeEntity.class, id)).ifPresent(entidades::remove);
        entidades.flush();
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void removerAmizadeEntre(UUID primeiro, UUID segundo) {
        consultarAmizadeEntre(primeiro, segundo).ifPresent(entidades::remove);
        entidades.flush();
    }

    public List<Bloqueio> buscarBloqueiosEntre(UUID primeiro, UUID segundo) {
        return entidades.createQuery("""
                        select b from ListaBloqueioEntity b
                        where (b.id.usuarioId = :primeiro and b.id.bloqueadoId = :segundo)
                           or (b.id.usuarioId = :segundo and b.id.bloqueadoId = :primeiro)
                        """, ListaBloqueioEntity.class)
                .setParameter("primeiro", primeiro)
                .setParameter("segundo", segundo)
                .getResultList().stream().map(BloqueioMapper::paraDominio).toList();
    }

    public List<UUID> listarBloqueadosPor(UUID usuarioId) {
        return entidades.createQuery("""
                        select b.id.bloqueadoId from ListaBloqueioEntity b
                        where b.id.usuarioId = :usuarioId
                        order by b.id.bloqueadoId
                        """, UUID.class)
                .setParameter("usuarioId", usuarioId)
                .getResultList();
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void criarBloqueio(UUID usuarioId, UUID bloqueadoId) {
        var id = new BloqueioId(usuarioId, bloqueadoId);
        if (entidades.find(ListaBloqueioEntity.class, id) == null) {
            entidades.merge(new ListaBloqueioEntity(id));
            entidades.flush();
        }
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void removerBloqueio(UUID usuarioId, UUID bloqueadoId) {
        var id = new BloqueioId(usuarioId, bloqueadoId);
        Optional.ofNullable(entidades.find(ListaBloqueioEntity.class, id)).ifPresent(entidades::remove);
    }

    public List<PedidoAmizade> listarPendentesRecebidos(UUID usuarioId) {
        return entidades.createQuery("""
                        select p from PedidoAmizadeEntity p
                        where p.destinatarioId = :usuarioId and p.status = :pendente order by p.enviadoEm desc
                        """, PedidoAmizadeEntity.class)
                .setParameter("usuarioId", usuarioId)
                .setParameter("pendente", StatusPedidoAmizade.PENDENTE)
                .getResultList().stream().map(PedidoAmizadeMapper::paraDominio).toList();
    }

    public List<PedidoAmizade> listarPendentesEnviados(UUID usuarioId) {
        return entidades.createQuery("""
                        select p from PedidoAmizadeEntity p
                        where p.remetenteId = :usuarioId and p.status = :pendente order by p.enviadoEm desc
                        """, PedidoAmizadeEntity.class)
                .setParameter("usuarioId", usuarioId)
                .setParameter("pendente", StatusPedidoAmizade.PENDENTE)
                .getResultList().stream().map(PedidoAmizadeMapper::paraDominio).toList();
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void cancelarPendentesEntre(UUID primeiro, UUID segundo, Instant respondidoEm) {
        executarAtualizacaoDePedido(entidades.createQuery("""
                        update PedidoAmizadeEntity p set p.status = :cancelado, p.respondidoEm = :respondidoEm
                        where p.status = :pendente and
                        ((p.remetenteId = :primeiro and p.destinatarioId = :segundo)
                          or (p.remetenteId = :segundo and p.destinatarioId = :primeiro))
                        """)
                .setParameter("primeiro", primeiro)
                .setParameter("segundo", segundo)
                .setParameter("pendente", StatusPedidoAmizade.PENDENTE)
                .setParameter("cancelado", StatusPedidoAmizade.CANCELADO)
                .setParameter("respondidoEm", respondidoEm));
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public boolean atualizarPendente(PedidoAmizade pedido) {
        var status = pedido.getStatus();
        if (status == StatusPedidoAmizade.PENDENTE) {
            throw new IllegalArgumentException("A resposta precisa alterar o estado do pedido");
        }

        try {
            Query atualizacao;
            if (status == StatusPedidoAmizade.ACEITO) {
                // A V5 cria a amizade e apaga o pedido dentro deste UPDATE.
                atualizacao = entidades.createQuery("""
                        update PedidoAmizadeEntity p set p.status = :status
                        where p.id = :id and p.status = :pendente
                        """);
            } else {
                atualizacao = entidades.createQuery("""
                        update PedidoAmizadeEntity p set p.status = :status, p.respondidoEm = :respondidoEm
                        where p.id = :id and p.status = :pendente
                        """).setParameter("respondidoEm", pedido.getRespondidoEm());
            }
            return executarAtualizacaoDePedido(atualizacao
                    .setParameter("id", pedido.getId())
                    .setParameter("status", status)
                    .setParameter("pendente", StatusPedidoAmizade.PENDENTE)) == 1;
        } catch (PersistenceException ex) {
            if (violouUnicidade(ex, "par_unico")) {
                throw new ConflitoException("A amizade ja existe");
            }
            throw ex;
        }
    }

    private Optional<AmizadeEntity> consultarAmizadeEntre(UUID primeiro, UUID segundo) {
        return Optional.ofNullable(entidades.createQuery("""
                        select a from AmizadeEntity a
                        where (a.usuario1Id = :primeiro and a.usuario2Id = :segundo)
                           or (a.usuario1Id = :segundo and a.usuario2Id = :primeiro)
                        """, AmizadeEntity.class)
                .setParameter("primeiro", primeiro)
                .setParameter("segundo", segundo)
                .getSingleResultOrNull());
    }

    private int executarAtualizacaoDePedido(Query atualizacao) {
        entidades.flush();
        int linhas = atualizacao.executeUpdate();
        entidades.clear();
        return linhas;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void bloquearPar(UUID primeiro, UUID segundo) {
        // A mesma chave e usada nos dois sentidos. O banco libera o lock no fim da transacao.
        entidades.createNativeQuery("""
                select 1 from pg_advisory_xact_lock(hashtextextended(
                    concat('starlight:amizade:',
                        least(cast(:primeiro as uuid), cast(:segundo as uuid)), ':',
                        greatest(cast(:primeiro as uuid), cast(:segundo as uuid))), 0))
                """, Integer.class)
                .setParameter("primeiro", primeiro)
                .setParameter("segundo", segundo)
                .getSingleResult();
    }

    public Optional<PedidoAmizade> buscarPedidoPorId(UUID id) {
        return Optional.ofNullable(entidades.find(PedidoAmizadeEntity.class, id)).map(entity -> {
            var pedido = PedidoAmizadeMapper.paraDominio(entity);
            entidades.detach(entity);
            return pedido;
        });
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void criarPedido(PedidoAmizade pedido) {
        try {
            entidades.persist(PedidoAmizadeMapper.paraEntity(pedido));
            entidades.flush();
        } catch (PersistenceException ex) {
            if (violouUnicidade(ex, "uq_remetente_destinatario")) {
                throw new ConflitoException("Ja existe um pedido pendente entre esses usuarios");
            }
            throw ex;
        }
    }

    private boolean violouUnicidade(Throwable erro, String restricao) {
        for (Throwable causa = erro; causa != null; causa = causa.getCause()) {
            if (causa instanceof ConstraintViolationException violacao
                    && "23505".equals(violacao.getSQLState())
                    && restricao.equals(violacao.getConstraintName())) {
                return true;
            }
        }
        return false;
    }
}

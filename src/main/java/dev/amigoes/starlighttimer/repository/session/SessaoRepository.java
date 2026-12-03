package dev.amigoes.starlighttimer.repository.session;

import dev.amigoes.starlighttimer.enums.session.StatusSessao;
import dev.amigoes.starlighttimer.enums.session.TipoEvento;
import dev.amigoes.starlighttimer.enums.session.TipoSessao;
import dev.amigoes.starlighttimer.model.domain.session.Sessao;
import dev.amigoes.starlighttimer.model.domain.session.SessaoEvento;
import dev.amigoes.starlighttimer.model.jpa.session.SessaoEntity;
import dev.amigoes.starlighttimer.model.jpa.session.SessaoEventoEntity;
import dev.amigoes.starlighttimer.model.jpa.session.SessaoMapper;

import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Repository
public class SessaoRepository {
  private static final Set<StatusSessao> STATUS_ATIVOS = Set.of(StatusSessao.RUNNING, StatusSessao.PAUSED);

  private final EntityManager entidades;

  public SessaoRepository(EntityManager entidades) {
    this.entidades = entidades;
  }

  @Transactional
  public Sessao salvarComEvento(Sessao sessao, SessaoEvento evento) {
    Objects.requireNonNull(sessao, "sessao e obrigatoria");
    Objects.requireNonNull(evento, "evento e obrigatorio");
    if (!sessao.getId().equals(evento.sessaoId())) {
      throw new IllegalArgumentException("evento pertence a outra sessao");
    }
    salvar(sessao);
    salvarEvento(evento);
    return sessao;
  }

  public void salvar(Sessao sessao) {
    entidades.merge(SessaoMapper.paraEntidade(sessao));
  }

  public void salvarEvento(SessaoEvento evento) {
    entidades.merge(SessaoMapper.paraEntidade(evento));
  }

  public List<SessaoEvento> buscarConclusoes(List<UUID> ids) {
    if (ids.isEmpty()) return List.of();

    return entidades.createQuery("""
            select e from SessaoEventoEntity e
            where e.sessaoId in :ids and e.tipoEvento = :tipo
            order by e.ocorridoEm desc, e.id desc
            """, SessaoEventoEntity.class)
        .setParameter("ids", ids)
        .setParameter("tipo", TipoEvento.CONCLUIDA)
        .getResultList().stream().map(SessaoMapper::paraDominio).toList();
  }

  public Optional<Sessao> buscarPorIdEUsuario(UUID id, UUID usuarioId) {
    return buscarEntidadeDoUsuario(id, usuarioId, LockModeType.NONE)
        .map(this::reconstituirSessao);
  }

  public Optional<Sessao> buscarPorIdEUsuarioParaAtualizar(UUID id, UUID usuarioId) {
    return buscarEntidadeDoUsuario(id, usuarioId, LockModeType.PESSIMISTIC_WRITE).map(this::reconstituirSessao);
  }

  public Optional<Sessao> buscarAtivaPorUsuario(UUID usuarioId) {
    return entidades.createQuery("""
            select s from SessaoEntity s where s.usuarioId = :usuarioId and s.status in :status
            """, SessaoEntity.class)
        .setParameter("usuarioId", usuarioId)
        .setParameter("status", STATUS_ATIVOS)
        .setMaxResults(1)
        .getResultList().stream().findFirst()
        .map(this::reconstituirSessao);
  }

  public Optional<SessaoEvento> buscarUltimoEventoPorTipo(UUID sessaoId, TipoEvento tipoEvento) {
    return buscarUltimoEvento(sessaoId, tipoEvento)
        .map(SessaoMapper::paraDominio);
  }

  public List<Sessao> listarHistorico(UUID usuarioId, int limit, int offset) {
    return listarHistorico(usuarioId, null, null, limit, offset);
  }

  public List<Sessao> listarHistorico(UUID usuarioId, LocalDate dataInicio, LocalDate dataFim, int limit, int offset) {
    if (limit < 1 || offset < 0) {
      throw new IllegalArgumentException("limit deve ser positivo e offset nao pode ser negativo");
    }
    List<?> sessoes = entidades.createNativeQuery("""
            SELECT * FROM sessao WHERE usuario_id = :usuarioId
            AND (CAST(:dataInicio AS date) IS NULL OR dia_local >= CAST(:dataInicio AS date))
            AND (CAST(:dataFim AS date) IS NULL OR dia_local <= CAST(:dataFim AS date))
            ORDER BY iniciado_em DESC, id DESC LIMIT :limite OFFSET :deslocamento
            """, SessaoEntity.class)
        .setParameter("usuarioId", usuarioId)
        .setParameter("dataInicio", dataInicio)
        .setParameter("dataFim", dataFim)
        .setParameter("limite", limit)
        .setParameter("deslocamento", offset)
        .getResultList();
    return sessoes.stream().map(SessaoEntity.class::cast).map(this::reconstituirSessao).toList();
  }

  public List<UUID> listarIdsAtivos() {
    return entidades.createQuery("""
            select s.id from SessaoEntity s where s.status in :status order by s.id
            """, UUID.class)
        .setParameter("status", STATUS_ATIVOS)
        .getResultList();
  }

  public Optional<Sessao> buscarAtivaParaAtualizar(UUID id) {
    return entidades.createQuery("""
            select s from SessaoEntity s where s.id = :id and s.status in :status
            """, SessaoEntity.class)
        .setParameter("id", id)
        .setParameter("status", STATUS_ATIVOS)
        .setLockMode(LockModeType.PESSIMISTIC_WRITE)
        .getResultList().stream().findFirst()
        .map(this::reconstituirSessao);
  }

  private Sessao reconstituirSessao(SessaoEntity entity) {
    SessaoEvento ultimoEventoPausa = null;
    if (entity.getStatus() == StatusSessao.PAUSED) {
      ultimoEventoPausa = buscarUltimoEvento(entity.getId(), TipoEvento.PAUSADA)
          .map(SessaoMapper::paraDominio)
          .orElse(null);
    }
    return SessaoMapper.paraDominio(entity, ultimoEventoPausa);
  }

  public List<LocalDate> listarDiasComFocoConcluido(UUID usuarioId, LocalDate dataInicio, LocalDate dataFim) {
    return entidades.createQuery("""
            select distinct s.diaLocal from SessaoEntity s
            where s.usuarioId = :usuarioId and s.tipo = :tipo and s.status = :status
              and s.diaLocal between :dataInicio and :dataFim
            order by s.diaLocal
            """, LocalDate.class)
        .setParameter("usuarioId", usuarioId)
        .setParameter("tipo", TipoSessao.FOCUS)
        .setParameter("status", StatusSessao.COMPLETED)
        .setParameter("dataInicio", dataInicio)
        .setParameter("dataFim", dataFim)
        .getResultList();
  }

  private Optional<SessaoEntity> buscarEntidadeDoUsuario(UUID id, UUID usuarioId, LockModeType lockMode) {
    return entidades.createQuery("""
            select s from SessaoEntity s where s.id = :id and s.usuarioId = :usuarioId
            """, SessaoEntity.class)
        .setParameter("id", id)
        .setParameter("usuarioId", usuarioId)
        .setLockMode(lockMode)
        .getResultList().stream().findFirst();
  }

  private Optional<SessaoEventoEntity> buscarUltimoEvento(UUID sessaoId, TipoEvento tipo) {
      return entidades.createQuery("""
                      select e from SessaoEventoEntity e
                      where e.sessaoId = :sessaoId and e.tipoEvento = :tipo
                      order by e.ocorridoEm desc
                      """, SessaoEventoEntity.class)
              .setParameter("sessaoId", sessaoId)
              .setParameter("tipo", tipo)
              .setMaxResults(1)
              .getResultList().stream().findFirst();
  }
}

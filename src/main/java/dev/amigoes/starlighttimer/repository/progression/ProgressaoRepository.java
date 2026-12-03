package dev.amigoes.starlighttimer.repository.progression;

import dev.amigoes.starlighttimer.model.domain.progression.ProgressoInsignia;
import dev.amigoes.starlighttimer.records.progression.AgregadosFoco;
import dev.amigoes.starlighttimer.records.progression.DadosPerfilProgressao;
import dev.amigoes.starlighttimer.records.progression.GanhoXp;
import dev.amigoes.starlighttimer.records.progression.HistoricoProgressao;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Optional;
import java.util.UUID;

@Repository
public class ProgressaoRepository {
    private final JdbcTemplate jdbc;

    public ProgressaoRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public HistoricoProgressao carregarHistorico(UUID usuarioId) {
        String fuso = jdbc.queryForObject(
                "SELECT fuso_horario FROM perfil WHERE usuario_id = ?", String.class, usuarioId);
        var ciclos = jdbc.query("""
                SELECT id, tipo, tempo_de_foco, tempo_de_pausa, dia_local, iniciado_em, terminado_em
                  FROM sessao WHERE usuario_id = ? AND status = 'COMPLETED'
                  ORDER BY iniciado_em, id
                """, (rs, n) -> new HistoricoProgressao.Ciclo(
                rs.getObject("id", UUID.class), "FOCUS".equals(rs.getString("tipo")),
                "SHORT_BREAK".equals(rs.getString("tipo")), rs.getInt("tempo_de_foco"),
                rs.getInt("tempo_de_pausa"), rs.getDate("dia_local").toLocalDate(),
                rs.getObject("iniciado_em", java.time.OffsetDateTime.class).toInstant(),
                rs.getObject("terminado_em", java.time.OffsetDateTime.class).toInstant()), usuarioId);
        var notas = jdbc.query("""
                SELECT a.sessao_id, a.criado_em FROM anotacao a
                WHERE a.usuario_id = ? AND a.criado_em IS NOT NULL
                """, (rs, n) -> new HistoricoProgressao.Nota(
                rs.getObject("sessao_id", UUID.class),
                rs.getObject("criado_em", java.time.OffsetDateTime.class).toInstant()), usuarioId);
        return new HistoricoProgressao(ZoneId.of(fuso), ciclos, notas);
    }

    public AgregadosFoco carregarAgregadosFoco(UUID usuarioId) {
        var dias = new ArrayList<LocalDate>();
        long[] totais = new long[2];
        jdbc.query("""
                SELECT dia_local, COUNT(*) AS estrelas, COALESCE(SUM(tempo_de_foco), 0) AS segundos
                  FROM sessao
                 WHERE usuario_id = ? AND status = 'COMPLETED' AND tipo = 'FOCUS'
                 GROUP BY dia_local
                 ORDER BY dia_local DESC
                """, rs -> {
            dias.add(rs.getDate("dia_local").toLocalDate());
            totais[0] += rs.getLong("estrelas");
            totais[1] += rs.getLong("segundos");
        }, usuarioId);
        return new AgregadosFoco(totais[0], totais[1], dias);
    }

    public int bloquearEObterTotal(UUID usuarioId) {
        return jdbc.queryForObject("SELECT xp_total FROM perfil WHERE usuario_id = ? FOR UPDATE",
                Integer.class, usuarioId);
    }

    public void adicionar(UUID usuarioId, int quantidade) {
        jdbc.update("UPDATE perfil SET xp_total = xp_total + ? WHERE usuario_id = ?",
                quantidade, usuarioId);
    }

    public Optional<DadosPerfilProgressao> carregarPerfil(UUID usuarioId) {
        var perfis = jdbc.query("SELECT xp_total, fuso_horario FROM perfil WHERE usuario_id = ?",
                (rs, indice) -> new DadosPerfilProgressao(
                        rs.getInt("xp_total"), ZoneId.of(rs.getString("fuso_horario")),
                        jdbc.query("""
                                SELECT insignia_id, contagem_progresso, desbloqueado_em
                                  FROM insignia_usuario WHERE usuario_id = ?
                                """, (linha, item) -> new DadosPerfilProgressao.InsigniaUsuario(
                                linha.getObject("insignia_id", UUID.class),
                                linha.getInt("contagem_progresso"),
                                instante(linha.getObject("desbloqueado_em", OffsetDateTime.class))), usuarioId),
                        jdbc.query("""
                                SELECT constelacao_id, desbloqueado_em
                                  FROM constelacao_usuario WHERE usuario_id = ?
                                """, (linha, item) -> new DadosPerfilProgressao.ConstelacaoUsuario(
                                linha.getObject("constelacao_id", UUID.class),
                                instante(linha.getObject("desbloqueado_em", OffsetDateTime.class))), usuarioId)),
                usuarioId);
        return perfis.stream().findFirst();
    }

    public boolean registrarGanhoXp(GanhoXp ganho) {
        if (ganho.origemSessao() != null) {
            return jdbc.update("""
                    INSERT INTO ganho_xp (id, usuario_id, quantidade, origem_sessao, atribuido_em)
                    VALUES (?, ?, ?, ?, ?)
                    ON CONFLICT (origem_sessao) WHERE origem_sessao IS NOT NULL DO NOTHING
                    """, ganho.id(), ganho.usuarioId(), ganho.quantidade(), ganho.origemSessao(), ganho.atribuidoEm()) == 1;
        }
        if (ganho.origemConstelacao() != null) {
            return jdbc.update("""
                    INSERT INTO ganho_xp (id, usuario_id, quantidade, origem_constelacao, atribuido_em)
                    VALUES (?, ?, ?, ?, ?)
                    ON CONFLICT (usuario_id, origem_constelacao) WHERE origem_constelacao IS NOT NULL DO NOTHING
                    """, ganho.id(), ganho.usuarioId(), ganho.quantidade(), ganho.origemConstelacao(), ganho.atribuidoEm()) == 1;
        }
        if (ganho.origemInsignia() != null) {
            return jdbc.update("""
                    INSERT INTO ganho_xp (id, usuario_id, quantidade, origem_insignia, atribuido_em)
                    VALUES (?, ?, ?, ?, ?)
                    ON CONFLICT (usuario_id, origem_insignia) WHERE origem_insignia IS NOT NULL DO NOTHING
                    """, ganho.id(), ganho.usuarioId(), ganho.quantidade(), ganho.origemInsignia(), ganho.atribuidoEm()) == 1;
        }
        return false;
    }

    public Optional<ProgressoInsignia> buscarProgresso(UUID usuarioId, UUID insigniaId) {
        return jdbc.query("""
                        SELECT contagem_progresso, desbloqueado_em
                          FROM insignia_usuario WHERE usuario_id = ? AND insignia_id = ?
                        """, (rs, indice) -> new ProgressoInsignia(usuarioId, insigniaId,
                        rs.getInt("contagem_progresso"), instante(rs.getObject("desbloqueado_em", OffsetDateTime.class))),
                usuarioId, insigniaId).stream().findFirst();
    }

    public void registrarProgresso(ProgressoInsignia progresso) {
        var desbloqueadoEm = progresso.getDesbloqueadoEm();
        jdbc.update("""
                INSERT INTO insignia_usuario (usuario_id, insignia_id, contagem_progresso, desbloqueado_em)
                VALUES (?, ?, ?, ?)
                ON CONFLICT (usuario_id, insignia_id) DO UPDATE SET
                    contagem_progresso = GREATEST(insignia_usuario.contagem_progresso, EXCLUDED.contagem_progresso),
                    desbloqueado_em = COALESCE(insignia_usuario.desbloqueado_em, EXCLUDED.desbloqueado_em)
                """, progresso.getUsuarioId(), progresso.getInsigniaId(), progresso.getContagemProgresso(),
                desbloqueadoEm == null ? null : desbloqueadoEm.atOffset(ZoneOffset.UTC));
    }

    public boolean registrarDesbloqueio(UUID constelacaoId, UUID usuarioId, Instant desbloqueadoEm) {
        return jdbc.update("""
                INSERT INTO constelacao_usuario (constelacao_id, usuario_id, desbloqueado_em)
                VALUES (?, ?, ?)
                ON CONFLICT (constelacao_id, usuario_id) DO NOTHING
                """, constelacaoId, usuarioId, desbloqueadoEm.atOffset(ZoneOffset.UTC)) == 1;
    }

    private Instant instante(OffsetDateTime data) {
        return data == null ? null : data.toInstant();
    }

    public record EstatisticasDia(long estrelasHoje, long tempoFocoHojeEmSegundos) {}

    public Optional<ZoneId> buscarFusoHorario(UUID usuarioId) {
        return jdbc.query("SELECT fuso_horario FROM perfil WHERE usuario_id = ?",
                        (rs, n) -> ZoneId.of(rs.getString("fuso_horario")), usuarioId)
                .stream().findFirst();
    }

    public EstatisticasDia carregarEstatisticasDia(UUID usuarioId, LocalDate diaLocal) {
        return jdbc.queryForObject("""
                SELECT COUNT(*) AS estrelas, COALESCE(SUM(tempo_de_foco), 0) AS segundos
                  FROM sessao
                 WHERE usuario_id = ?
                   AND dia_local = ?
                   AND tipo = 'FOCUS'
                   AND status = 'COMPLETED'
                """, (rs, n) -> new EstatisticasDia(
                rs.getLong("estrelas"),
                rs.getLong("segundos")
        ), usuarioId, diaLocal);
    }

    public java.util.List<LocalDate> listarDiasFocoConcluido(UUID usuarioId) {
        return jdbc.query("""
                SELECT DISTINCT dia_local
                  FROM sessao
                 WHERE usuario_id = ?
                   AND tipo = 'FOCUS'
                   AND status = 'COMPLETED'
                 ORDER BY dia_local DESC
                """, (rs, n) -> rs.getDate("dia_local").toLocalDate(), usuarioId);
    }
}

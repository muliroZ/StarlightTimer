package dev.amigoes.starlighttimer.records.social;

import dev.amigoes.starlighttimer.records.identity.ResumoPerfilPublico;
import dev.amigoes.starlighttimer.records.progression.ResumoProgressao;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record PerfilAmigo(
        UUID id,
        String nomeExibido,
        String avatar,
        String bio,
        int nivel,
        Patente patente,
        int xpTotal,
        long estrelasForjadas,
        long segundosEmOrbit,
        BigDecimal horasEmOrbit,
        int orbitAtual,
        List<Insignia> insignias,
        List<Constelacao> constelacoes
) {
    private static final int INSIGNIAS_CONSTELACAO_PERFEITA = 3;

    public PerfilAmigo {
        insignias = List.copyOf(insignias);
        constelacoes = List.copyOf(constelacoes);
    }

    public static PerfilAmigo de(ResumoPerfilPublico perfil, ResumoProgressao progressao) {
        var patente = new Patente(
                progressao.patente().codigo(),
                progressao.patente().nome(),
                progressao.patente().imagemTitulo()
        );
        var insigniasDesbloqueadas = progressao.insignias().stream()
                .filter(ResumoProgressao.Insignia::desbloqueada)
                .map(item -> new Insignia(
                        item.codigo(),
                        item.nome(),
                        item.descricao(),
                        item.icone(),
                        item.desbloqueadoEm()
                ))
                .toList();
        var constelacoesDesbloqueadas = progressao.constelacoes().stream()
                .filter(ResumoProgressao.Constelacao::desbloqueada)
                .map(item -> new Constelacao(
                        item.codigo(),
                        item.nome(),
                        item.descricao(),
                        item.assetSvg(),
                        item.insignias(),
                        item.insigniasAlvo(),
                        item.insignias() >= INSIGNIAS_CONSTELACAO_PERFEITA,
                        item.desbloqueadoEm()
                ))
                .toList();
        return new PerfilAmigo(
                perfil.id(),
                perfil.nomeExibido(),
                perfil.avatar(),
                perfil.bio(),
                progressao.nivel(),
                patente,
                progressao.xpTotal(),
                progressao.estrelasForjadas(),
                progressao.segundosEmOrbit(),
                progressao.horasEmOrbit(),
                progressao.orbitAtual(),
                insigniasDesbloqueadas,
                constelacoesDesbloqueadas
        );
    }

    public record Patente(String codigo, String nome, String imagemTitulo) { }

    public record Insignia(String codigo, String nome, String descricao, String icone, Instant desbloqueadoEm) { }

    public record Constelacao(String codigo, String nome, String descricao, String assetSvg,
                              int insignias, int insigniasAlvo, boolean perfeita, Instant desbloqueadoEm) { }
}

package dev.amigoes.starlighttimer.records.progression;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record ResumoProgressaoPublica(
        int nivel,
        ResumoProgressao.Patente patente,
        int xpTotal,
        long estrelasForjadas,
        long segundosEmOrbit,
        BigDecimal horasEmOrbit,
        int orbitAtual,
        List<InsigniaDesbloqueada> insignias,
        List<ConstelacaoDesbloqueada> constelacoes
) {
    public ResumoProgressaoPublica {
        insignias = List.copyOf(insignias);
        constelacoes = List.copyOf(constelacoes);
    }

    public record InsigniaDesbloqueada(String codigo, String nome, String descricao, String icone,
                                       Instant desbloqueadoEm) { }

    public record ConstelacaoDesbloqueada(String codigo, String nome, String descricao, String assetSvg,
                                          int insignias, int insigniasAlvo, Instant desbloqueadoEm) { }
}

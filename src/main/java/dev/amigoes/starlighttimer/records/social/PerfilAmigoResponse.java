package dev.amigoes.starlighttimer.records.social;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record PerfilAmigoResponse(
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
    public static PerfilAmigoResponse de(PerfilAmigo perfil) {
        var patente = new Patente(
                perfil.patente().codigo(),
                perfil.patente().nome(),
                perfil.patente().imagemTitulo()
        );
        var insignias = perfil.insignias().stream()
                .map(item -> new Insignia(
                        item.codigo(),
                        item.nome(),
                        item.descricao(),
                        item.icone(),
                        item.desbloqueadoEm()
                ))
                .toList();
        var constelacoes = perfil.constelacoes().stream()
                .map(item -> new Constelacao(
                        item.codigo(),
                        item.nome(),
                        item.descricao(),
                        item.assetSvg(),
                        item.insignias(),
                        item.insigniasAlvo(),
                        item.perfeita(),
                        item.desbloqueadoEm()
                ))
                .toList();
        return new PerfilAmigoResponse(
                perfil.id(),
                perfil.nomeExibido(),
                perfil.avatar(),
                perfil.bio(),
                perfil.nivel(),
                patente,
                perfil.xpTotal(),
                perfil.estrelasForjadas(),
                perfil.segundosEmOrbit(),
                perfil.horasEmOrbit(),
                perfil.orbitAtual(),
                insignias,
                constelacoes
        );
    }

    public record Patente(String codigo, String nome, String imagemTitulo) { }

    public record Insignia(String codigo, String nome, String descricao, String icone, Instant desbloqueadoEm) { }

    public record Constelacao(String codigo, String nome, String descricao, String assetSvg,
                              int insignias, int insigniasAlvo, boolean perfeita, Instant desbloqueadoEm) { }
}

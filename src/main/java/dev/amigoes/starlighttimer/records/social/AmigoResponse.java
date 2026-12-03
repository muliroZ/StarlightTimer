package dev.amigoes.starlighttimer.records.social;

import java.util.UUID;

public record AmigoResponse(UUID id, UUID amizadeId, String nomeExibido, String avatar) {
    public static AmigoResponse de(AmigoListado amigo) {
        return new AmigoResponse(
                amigo.perfil().id(),
                amigo.amizadeId(),
                amigo.perfil().nomeExibido(),
                amigo.perfil().avatar());
    }
}

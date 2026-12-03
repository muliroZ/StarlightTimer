package dev.amigoes.starlighttimer.records.social;

import dev.amigoes.starlighttimer.records.identity.ResumoPerfilPublico;

import java.util.UUID;

public record UsuarioResumoResponse(UUID id, String nomeExibido, String avatar) {
    public static UsuarioResumoResponse de(ResumoPerfilPublico perfil) {
        return new UsuarioResumoResponse(perfil.id(), perfil.nomeExibido(), perfil.avatar());
    }
}

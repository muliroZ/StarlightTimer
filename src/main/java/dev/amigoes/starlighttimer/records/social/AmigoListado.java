package dev.amigoes.starlighttimer.records.social;

import dev.amigoes.starlighttimer.records.identity.ResumoPerfilPublico;

import java.util.UUID;

public record AmigoListado(UUID amizadeId, ResumoPerfilPublico perfil) {
}

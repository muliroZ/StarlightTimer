package dev.amigoes.starlighttimer.records.social;

import dev.amigoes.starlighttimer.model.domain.social.PedidoAmizade;
import dev.amigoes.starlighttimer.records.identity.ResumoPerfilPublico;

public record PedidoPendente(PedidoAmizade pedido, ResumoPerfilPublico outroUsuario) {
}

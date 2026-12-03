package dev.amigoes.starlighttimer.records.social;

import dev.amigoes.starlighttimer.enums.social.StatusPedidoAmizade;

import java.time.Instant;
import java.util.UUID;

public record PedidoPendenteResponse(UUID id, UUID remetenteId, UUID destinatarioId,
                                     StatusPedidoAmizade status, Instant enviadoEm, Instant respondidoEm,
                                     UsuarioResumoResponse outroUsuario) {
    public static PedidoPendenteResponse de(PedidoPendente item) {
        var pedido = item.pedido();
        return new PedidoPendenteResponse(
                pedido.getId(),
                pedido.getRemetenteId(),
                pedido.getDestinatarioId(),
                pedido.getStatus(),
                pedido.getEnviadoEm(),
                pedido.getRespondidoEm(),
                UsuarioResumoResponse.de(item.outroUsuario()));
    }
}

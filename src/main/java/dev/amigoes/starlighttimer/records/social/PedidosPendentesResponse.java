package dev.amigoes.starlighttimer.records.social;

import java.util.List;

public record PedidosPendentesResponse(List<PedidoPendenteResponse> recebidos,
                                       List<PedidoPendenteResponse> enviados) {
    public static PedidosPendentesResponse de(PedidosPendentes pedidos) {
        return new PedidosPendentesResponse(
                pedidos.recebidos().stream().map(PedidoPendenteResponse::de).toList(),
                pedidos.enviados().stream().map(PedidoPendenteResponse::de).toList());
    }
}

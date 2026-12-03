package dev.amigoes.starlighttimer.records.social;

import java.util.List;

public record PedidosPendentes(List<PedidoPendente> recebidos, List<PedidoPendente> enviados) {
}

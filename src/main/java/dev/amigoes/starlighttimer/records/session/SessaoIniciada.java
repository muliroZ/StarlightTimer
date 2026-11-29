package dev.amigoes.starlighttimer.records.session;

import dev.amigoes.starlighttimer.model.domain.session.Sessao;
import dev.amigoes.starlighttimer.model.domain.session.SessaoEvento;

public record SessaoIniciada(Sessao sessao, SessaoEvento evento) {
}

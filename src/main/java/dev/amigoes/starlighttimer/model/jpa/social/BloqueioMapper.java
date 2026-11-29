package dev.amigoes.starlighttimer.model.jpa.social;

import dev.amigoes.starlighttimer.records.social.Bloqueio;

public class BloqueioMapper {
    public static Bloqueio paraDominio(ListaBloqueioEntity entity) {
        var id = entity.getId();
        return new Bloqueio(id.getUsuarioId(), id.getBloqueadoId());
    }
}

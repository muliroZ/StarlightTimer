package dev.amigoes.starlighttimer.records.progression;

import java.time.LocalDate;
import java.util.List;

public record AgregadosFoco(long estrelasForjadas, long segundosEmOrbit, List<LocalDate> diasAtivos) {
    public AgregadosFoco {
        diasAtivos = List.copyOf(diasAtivos);
    }
}

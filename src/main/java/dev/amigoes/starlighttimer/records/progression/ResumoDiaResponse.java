package dev.amigoes.starlighttimer.records.progression;

import java.time.LocalDate;

public record ResumoDiaResponse(
        LocalDate diaLocal,
        long estrelasHoje,
        long tempoFocoHojeEmSegundos,
        int orbitAtual
) {}
package dev.amigoes.starlighttimer.service.progression;

import dev.amigoes.starlighttimer.exceptions.RecursoNaoEncontradoException;
import dev.amigoes.starlighttimer.records.progression.ResumoDiaResponse;
import dev.amigoes.starlighttimer.repository.progression.CatalogoProgressaoRepository;
import dev.amigoes.starlighttimer.repository.progression.ProgressaoRepository;
import dev.amigoes.starlighttimer.repository.progression.ProgressaoRepository.EstatisticasDia;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ConsultarProgressaoServiceResumoDiaTest {

    @Mock
    private ProgressaoRepository repositorio;

    @Mock
    private CatalogoProgressaoRepository catalogo;

    @Test
    void antesDasQuatroDaManhaDeveConsiderarDiaAnterior() {
        UUID usuarioId = UUID.randomUUID();
        ZoneId fuso = ZoneId.of("America/Sao_Paulo");
        Instant instante = ZonedDateTime.of(2026, 12, 1, 3, 59, 0, 0, fuso).toInstant();
        Clock relogio = Clock.fixed(instante, fuso);

        LocalDate diaEsperado = LocalDate.of(2026, 11, 30);
        when(repositorio.buscarFusoHorario(usuarioId)).thenReturn(Optional.of(fuso));
        when(repositorio.carregarEstatisticasDia(usuarioId, diaEsperado))
                .thenReturn(new EstatisticasDia(2L, 3000L));
        when(repositorio.listarDiasFocoConcluido(usuarioId))
                .thenReturn(List.of(LocalDate.of(2026, 11, 30), LocalDate.of(2026, 11, 29)));

        var service = new ConsultarProgressaoService(repositorio, catalogo, relogio);
        ResumoDiaResponse resposta = service.consultarResumoDia(usuarioId);

        assertEquals(diaEsperado, resposta.diaLocal());
        assertEquals(2L, resposta.estrelasHoje());
        assertEquals(3000L, resposta.tempoFocoHojeEmSegundos());
        assertEquals(2, resposta.orbitAtual());
    }

    @Test
    void aPartirDasQuatroDaManhaDeveIniciarNovoDiaLocal() {
        UUID usuarioId = UUID.randomUUID();
        ZoneId fuso = ZoneId.of("America/Sao_Paulo");
        Instant instante = ZonedDateTime.of(2026, 12, 1, 4, 0, 0, 0, fuso).toInstant();
        Clock relogio = Clock.fixed(instante, fuso);

        LocalDate diaEsperado = LocalDate.of(2026, 12, 1);
        when(repositorio.buscarFusoHorario(usuarioId)).thenReturn(Optional.of(fuso));
        when(repositorio.carregarEstatisticasDia(usuarioId, diaEsperado))
                .thenReturn(new EstatisticasDia(0L, 0L));
        when(repositorio.listarDiasFocoConcluido(usuarioId))
                .thenReturn(List.of(LocalDate.of(2026, 11, 30), LocalDate.of(2026, 11, 29)));

        var service = new ConsultarProgressaoService(repositorio, catalogo, relogio);
        ResumoDiaResponse resposta = service.consultarResumoDia(usuarioId);

        assertEquals(diaEsperado, resposta.diaLocal());
        assertEquals(0L, resposta.estrelasHoje());
        assertEquals(0L, resposta.tempoFocoHojeEmSegundos());
        assertEquals(2, resposta.orbitAtual());
    }

    @Test
    void deveZerarOrbitQuandoUltimoFocoFoiHaDoisDiasOuMais() {
        UUID usuarioId = UUID.randomUUID();
        ZoneId fuso = ZoneId.of("America/Sao_Paulo");
        Instant instante = ZonedDateTime.of(2026, 12, 1, 10, 0, 0, 0, fuso).toInstant();
        Clock relogio = Clock.fixed(instante, fuso);

        LocalDate hoje = LocalDate.of(2026, 12, 1);
        when(repositorio.buscarFusoHorario(usuarioId)).thenReturn(Optional.of(fuso));
        when(repositorio.carregarEstatisticasDia(usuarioId, hoje))
                .thenReturn(new EstatisticasDia(0L, 0L));
        when(repositorio.listarDiasFocoConcluido(usuarioId))
                .thenReturn(List.of(LocalDate.of(2026, 11, 29)));

        var service = new ConsultarProgressaoService(repositorio, catalogo, relogio);
        ResumoDiaResponse resposta = service.consultarResumoDia(usuarioId);

        assertEquals(0, resposta.orbitAtual());
    }

    @Test
    void deveLancarExcecaoQuandoPerfilNaoEncontrado() {
        UUID usuarioId = UUID.randomUUID();
        Clock relogio = Clock.fixed(Instant.parse("2026-12-01T12:00:00Z"), ZoneId.of("UTC"));
        when(repositorio.buscarFusoHorario(usuarioId)).thenReturn(Optional.empty());

        var service = new ConsultarProgressaoService(repositorio, catalogo, relogio);

        assertThrows(RecursoNaoEncontradoException.class, () -> service.consultarResumoDia(usuarioId));
    }
}
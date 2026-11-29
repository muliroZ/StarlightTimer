package dev.amigoes.starlighttimer.core.social.usecase;

import dev.amigoes.starlighttimer.core.identity.usecase.ConsultarIdentidadeService;
import dev.amigoes.starlighttimer.core.progression.usecase.ConsultarProgressaoService;
import dev.amigoes.starlighttimer.core.social.persistence.AmizadeRepository;
import dev.amigoes.starlighttimer.core.social.persistence.BloqueioRepository;
import dev.amigoes.starlighttimer.core.social.persistence.PedidoAmizadeRepository;
import dev.amigoes.starlighttimer.exceptions.RecursoNaoEncontradoException;
import dev.amigoes.starlighttimer.records.identity.ResumoPerfilPublico;
import dev.amigoes.starlighttimer.records.progression.ResumoProgressao;
import dev.amigoes.starlighttimer.records.progression.ResumoProgressaoPublica;
import dev.amigoes.starlighttimer.records.social.Amizade;
import dev.amigoes.starlighttimer.records.social.Bloqueio;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class GerenciarCirculoSocialServiceTest {

    private final ConsultarIdentidadeService identidade = mock(ConsultarIdentidadeService.class);
    private final ConsultarProgressaoService progressao = mock(ConsultarProgressaoService.class);
    private final AmizadeRepository amizades = mock(AmizadeRepository.class);
    private final PedidoAmizadeRepository pedidos = mock(PedidoAmizadeRepository.class);
    private final BloqueioRepository bloqueios = mock(BloqueioRepository.class);
    private final GerenciarCirculoSocialService servico = new GerenciarCirculoSocialService(
            identidade, progressao, amizades, pedidos, bloqueios,
            Clock.fixed(Instant.parse("2026-11-28T12:00:00Z"), ZoneOffset.UTC));

    @Test
    void rejeitaCom404QuandoUsuarioBloqueouAmigoMesmoComAmizadePresente() {
        UUID usuarioId = UUID.randomUUID();
        UUID amigoId = UUID.randomUUID();
        configurarAmizadeAtiva(usuarioId, amigoId);
        when(bloqueios.buscarEntre(usuarioId, amigoId))
                .thenReturn(List.of(new Bloqueio(usuarioId, amigoId)));

        assertThatThrownBy(() -> servico.obterPerfilAmigo(amigoId))
                .isInstanceOf(RecursoNaoEncontradoException.class);
        verifyNoInteractions(progressao);
    }

    @Test
    void rejeitaCom404QuandoAmigoBloqueouUsuarioMesmoComAmizadePresente() {
        UUID usuarioId = UUID.randomUUID();
        UUID amigoId = UUID.randomUUID();
        configurarAmizadeAtiva(usuarioId, amigoId);
        when(bloqueios.buscarEntre(usuarioId, amigoId))
                .thenReturn(List.of(new Bloqueio(amigoId, usuarioId)));

        assertThatThrownBy(() -> servico.obterPerfilAmigo(amigoId))
                .isInstanceOf(RecursoNaoEncontradoException.class);
        verifyNoInteractions(progressao);
    }

    @Test
    void derivaConstelacaoPerfeitaComTresInsigniasENaoComDuas() {
        UUID usuarioId = UUID.randomUUID();
        UUID amigoId = UUID.randomUUID();
        Instant desbloqueadoEm = Instant.parse("2026-11-28T10:00:00Z");

        configurarAmizadeAtiva(usuarioId, amigoId);
        when(bloqueios.buscarEntre(usuarioId, amigoId)).thenReturn(List.of());
        when(identidade.obterPerfilPublico(amigoId))
                .thenReturn(new ResumoPerfilPublico(amigoId, "Pessoa", "avatar.png", "Bio"));
        when(progressao.consultarPublico(amigoId)).thenReturn(new ResumoProgressaoPublica(
                4,
                new ResumoProgressao.Patente("cadete", "Cadete", "cadete.svg"),
                350,
                12L,
                18000L,
                new BigDecimal("5.00"),
                3,
                List.of(new ResumoProgressaoPublica.InsigniaDesbloqueada(
                        "primeira_estrela", "Primeira Estrela", "Desc", "icon.svg", desbloqueadoEm)),
                List.of(
                        new ResumoProgressaoPublica.ConstelacaoDesbloqueada(
                                "orion", "Orion", "Desc", "orion.svg", 2, 2, desbloqueadoEm),
                        new ResumoProgressaoPublica.ConstelacaoDesbloqueada(
                                "lyra", "Lyra", "Desc", "lyra.svg", 3, 2, desbloqueadoEm)
                )));

        var perfil = servico.obterPerfilAmigo(amigoId);

        assertThat(perfil.constelacoes()).hasSize(2);
        assertThat(perfil.constelacoes().get(0).codigo()).isEqualTo("orion");
        assertThat(perfil.constelacoes().get(0).insignias()).isEqualTo(2);
        assertThat(perfil.constelacoes().get(0).perfeita()).isFalse();
        assertThat(perfil.constelacoes().get(1).codigo()).isEqualTo("lyra");
        assertThat(perfil.constelacoes().get(1).insignias()).isEqualTo(3);
        assertThat(perfil.constelacoes().get(1).perfeita()).isTrue();
    }

    private void configurarAmizadeAtiva(UUID usuarioId, UUID amigoId) {
        when(identidade.obterUsuarioAtual()).thenReturn(usuarioId);
        when(identidade.existeUsuarioAtivo(amigoId)).thenReturn(true);
        when(amizades.buscarEntre(usuarioId, amigoId))
                .thenReturn(Optional.of(new Amizade(UUID.randomUUID(), usuarioId, amigoId, Instant.now())));
    }
}

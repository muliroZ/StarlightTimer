package dev.amigoes.starlighttimer.service.social;

import dev.amigoes.starlighttimer.exceptions.RecursoNaoEncontradoException;
import dev.amigoes.starlighttimer.model.domain.social.PedidoAmizade;
import dev.amigoes.starlighttimer.records.identity.ResumoPerfilPublico;
import dev.amigoes.starlighttimer.records.progression.ResumoProgressao;
import dev.amigoes.starlighttimer.records.progression.ResumoProgressaoPublica;
import dev.amigoes.starlighttimer.records.social.Amizade;
import dev.amigoes.starlighttimer.records.social.Bloqueio;
import dev.amigoes.starlighttimer.repository.social.CirculoSocialRepository;
import dev.amigoes.starlighttimer.service.identity.ConsultarIdentidadeService;
import dev.amigoes.starlighttimer.service.progression.ConsultarProgressaoService;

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
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

class GerenciarCirculoSocialServiceTest {

    private final ConsultarIdentidadeService identidade = mock(ConsultarIdentidadeService.class);
    private final ConsultarProgressaoService progressao = mock(ConsultarProgressaoService.class);
    private final CirculoSocialRepository repositorio = mock(CirculoSocialRepository.class);
    private final GerenciarCirculoSocialService servico = new GerenciarCirculoSocialService(
            identidade, progressao, repositorio,
            Clock.fixed(Instant.parse("2026-11-28T12:00:00Z"), ZoneOffset.UTC));

    @Test
    void rejeitaCom404QuandoUsuarioBloqueouAmigoMesmoComAmizadePresente() {
        UUID usuarioId = UUID.randomUUID();
        UUID amigoId = UUID.randomUUID();
        configurarAmizadeAtiva(usuarioId, amigoId);
        when(repositorio.buscarBloqueiosEntre(usuarioId, amigoId))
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
        when(repositorio.buscarBloqueiosEntre(usuarioId, amigoId))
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
        when(repositorio.buscarBloqueiosEntre(usuarioId, amigoId)).thenReturn(List.of());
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

    @Test
    void listarAmigosDevolveAmizadeIdEPerfilDoOutroUsuario() {
        UUID usuarioId = UUID.randomUUID();
        UUID amigo1Id = UUID.randomUUID();
        UUID amigo2Id = UUID.randomUUID();
        UUID amizade1Id = UUID.randomUUID();
        UUID amizade2Id = UUID.randomUUID();
        Instant agora = Instant.parse("2026-11-28T12:00:00Z");

        when(identidade.obterUsuarioAtual()).thenReturn(usuarioId);
        when(repositorio.listarAmizadesPorUsuario(usuarioId)).thenReturn(List.of(
                new Amizade(amizade1Id, usuarioId, amigo1Id, agora),
                new Amizade(amizade2Id, amigo2Id, usuarioId, agora.minusSeconds(60))
        ));
        var perfil1 = new ResumoPerfilPublico(amigo1Id, "Ana", "a.svg", "Bio Ana");
        var perfil2 = new ResumoPerfilPublico(amigo2Id, "Bruno", null, null);
        when(identidade.obterPerfilPublico(amigo1Id)).thenReturn(perfil1);
        when(identidade.obterPerfilPublico(amigo2Id)).thenReturn(perfil2);

        var amigos = servico.listarAmigos();

        assertThat(amigos).hasSize(2);
        assertThat(amigos.get(0).amizadeId()).isEqualTo(amizade1Id);
        assertThat(amigos.get(0).perfil()).isEqualTo(perfil1);
        assertThat(amigos.get(1).amizadeId()).isEqualTo(amizade2Id);
        assertThat(amigos.get(1).perfil()).isEqualTo(perfil2);
    }

    @Test
    void listarPedidosResolveOutroUsuarioNosRecebidosENosEnviados() {
        UUID usuarioId = UUID.randomUUID();
        UUID remetenteId = UUID.randomUUID();
        UUID destinatarioId = UUID.randomUUID();
        Instant agora = Instant.parse("2026-11-28T12:00:00Z");

        var recebido = PedidoAmizade.criarNovo(UUID.randomUUID(), remetenteId, usuarioId, agora);
        var enviado = PedidoAmizade.criarNovo(UUID.randomUUID(), usuarioId, destinatarioId, agora);
        var perfilRemetente = new ResumoPerfilPublico(remetenteId, "Remetente", "r.svg", "Bio R");
        var perfilDestinatario = new ResumoPerfilPublico(destinatarioId, "Destinatario", null, null);

        when(identidade.obterUsuarioAtual()).thenReturn(usuarioId);
        when(repositorio.listarPendentesRecebidos(usuarioId)).thenReturn(List.of(recebido));
        when(repositorio.listarPendentesEnviados(usuarioId)).thenReturn(List.of(enviado));
        when(identidade.obterPerfilPublico(remetenteId)).thenReturn(perfilRemetente);
        when(identidade.obterPerfilPublico(destinatarioId)).thenReturn(perfilDestinatario);

        var pedidos = servico.listarPedidos();

        assertThat(pedidos.recebidos()).hasSize(1);
        assertThat(pedidos.recebidos().get(0).pedido()).isEqualTo(recebido);
        assertThat(pedidos.recebidos().get(0).outroUsuario()).isEqualTo(perfilRemetente);
        assertThat(pedidos.enviados()).hasSize(1);
        assertThat(pedidos.enviados().get(0).pedido()).isEqualTo(enviado);
        assertThat(pedidos.enviados().get(0).outroUsuario()).isEqualTo(perfilDestinatario);
    }

    @Test
    void listarBloqueadosConsultaSomenteBloqueadosPeloUsuarioAtual() {
        UUID usuarioId = UUID.randomUUID();
        UUID bloqueadoId = UUID.randomUUID();
        var perfilBloqueado = new ResumoPerfilPublico(bloqueadoId, "Bloqueado", "b.svg", "Bio B");

        when(identidade.obterUsuarioAtual()).thenReturn(usuarioId);
        when(repositorio.listarBloqueadosPor(usuarioId)).thenReturn(List.of(bloqueadoId));
        when(identidade.obterPerfilPublico(bloqueadoId)).thenReturn(perfilBloqueado);

        var bloqueados = servico.listarBloqueados();

        assertThat(bloqueados).containsExactly(perfilBloqueado);
        verify(repositorio).listarBloqueadosPor(usuarioId);
        verifyNoMoreInteractions(repositorio);
    }

    private void configurarAmizadeAtiva(UUID usuarioId, UUID amigoId) {
        when(identidade.obterUsuarioAtual()).thenReturn(usuarioId);
        when(identidade.existeUsuarioAtivo(amigoId)).thenReturn(true);
        when(repositorio.buscarAmizadeEntre(usuarioId, amigoId))
                .thenReturn(Optional.of(new Amizade(UUID.randomUUID(), usuarioId, amigoId, Instant.now())));
    }
}

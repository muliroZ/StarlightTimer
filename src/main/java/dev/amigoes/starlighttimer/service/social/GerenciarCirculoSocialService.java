package dev.amigoes.starlighttimer.service.social;

import dev.amigoes.starlighttimer.exceptions.RecursoNaoEncontradoException;
import dev.amigoes.starlighttimer.exceptions.RegraAmizadeVioladaExcecao;
import dev.amigoes.starlighttimer.records.identity.ResumoPerfilPublico;
import dev.amigoes.starlighttimer.records.social.AmigoListado;
import dev.amigoes.starlighttimer.records.social.Amizade;
import dev.amigoes.starlighttimer.records.social.PedidoPendente;
import dev.amigoes.starlighttimer.records.social.PedidosPendentes;
import dev.amigoes.starlighttimer.records.social.PerfilAmigo;
import dev.amigoes.starlighttimer.repository.social.CirculoSocialRepository;
import dev.amigoes.starlighttimer.service.identity.ConsultarIdentidadeService;
import dev.amigoes.starlighttimer.service.progression.ConsultarProgressaoService;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.util.List;
import java.util.UUID;

@Service
public class GerenciarCirculoSocialService {
    private final ConsultarIdentidadeService identidade;
    private final ConsultarProgressaoService progressao;
    private final CirculoSocialRepository repositorio;
    private final Clock relogio;

    public GerenciarCirculoSocialService(ConsultarIdentidadeService identidade, ConsultarProgressaoService progressao,
                                         CirculoSocialRepository repositorio, Clock relogio) {
        this.identidade = identidade;
        this.progressao = progressao;
        this.repositorio = repositorio;
        this.relogio = relogio;
    }

    @Transactional(readOnly = true)
    public PerfilAmigo obterPerfilAmigo(UUID amigoId) {
        UUID usuarioId = identidade.obterUsuarioAtual();
        if (usuarioId.equals(amigoId)
                || !identidade.existeUsuarioAtivo(amigoId)
                || !repositorio.buscarBloqueiosEntre(usuarioId, amigoId).isEmpty()
                || repositorio.buscarAmizadeEntre(usuarioId, amigoId).isEmpty()) {
            throw new RecursoNaoEncontradoException("Amigo nao encontrado");
        }
        var perfil = identidade.obterPerfilPublico(amigoId);
        var resumoProgressao = progressao.consultarPublico(amigoId);
        return PerfilAmigo.de(perfil, resumoProgressao);
    }

    @Transactional(readOnly = true)
    public List<AmigoListado> listarAmigos() {
        UUID usuarioId = identidade.obterUsuarioAtual();
        return repositorio.listarAmizadesPorUsuario(usuarioId).stream()
                .map(amizade -> new AmigoListado(
                        amizade.id(),
                        identidade.obterPerfilPublico(outroUsuario(amizade, usuarioId))))
                .toList();
    }

    @Transactional(readOnly = true)
    public PedidosPendentes listarPedidos() {
        UUID usuarioId = identidade.obterUsuarioAtual();
        var recebidos = repositorio.listarPendentesRecebidos(usuarioId).stream()
                .map(pedido -> new PedidoPendente(pedido, identidade.obterPerfilPublico(pedido.getRemetenteId())))
                .toList();
        var enviados = repositorio.listarPendentesEnviados(usuarioId).stream()
                .map(pedido -> new PedidoPendente(pedido, identidade.obterPerfilPublico(pedido.getDestinatarioId())))
                .toList();
        return new PedidosPendentes(recebidos, enviados);
    }

    @Transactional(readOnly = true)
    public List<ResumoPerfilPublico> listarBloqueados() {
        UUID usuarioId = identidade.obterUsuarioAtual();
        return repositorio.listarBloqueadosPor(usuarioId).stream()
                .map(identidade::obterPerfilPublico)
                .toList();
    }

    @Transactional
    public void desfazerAmizade(UUID amizadeId) {
        UUID usuarioId = identidade.obterUsuarioAtual();
        Amizade amizade = repositorio.buscarAmizadePorId(amizadeId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Amizade nao encontrada"));
        UUID outroId = outroUsuario(amizade, usuarioId);
        repositorio.bloquearPar(usuarioId, outroId);
        Amizade atual = repositorio.buscarAmizadePorId(amizadeId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Amizade nao encontrada"));
        outroUsuario(atual, usuarioId);
        repositorio.removerAmizade(amizadeId);
    }

    @Transactional
    public void bloquear(UUID usuarioId) {
        UUID atualId = identidade.obterUsuarioAtual();
        if (atualId.equals(usuarioId)) {
            throw new RegraAmizadeVioladaExcecao("Nao e permitido bloquear a si mesmo");
        }
        if (!identidade.existeUsuarioAtivo(usuarioId)) {
            throw new RecursoNaoEncontradoException("Usuario nao encontrado");
        }
        repositorio.bloquearPar(atualId, usuarioId);
        repositorio.criarBloqueio(atualId, usuarioId);
        repositorio.removerAmizadeEntre(atualId, usuarioId);
        repositorio.cancelarPendentesEntre(atualId, usuarioId, relogio.instant());
    }

    @Transactional
    public void desbloquear(UUID usuarioId) {
        UUID atualId = identidade.obterUsuarioAtual();
        if (atualId.equals(usuarioId)) {
            throw new RegraAmizadeVioladaExcecao("Nao e permitido desbloquear a si mesmo");
        }
        repositorio.bloquearPar(atualId, usuarioId);
        repositorio.removerBloqueio(atualId, usuarioId);
    }

    private UUID outroUsuario(Amizade amizade, UUID usuarioId) {
        if (amizade.usuario1Id().equals(usuarioId)) {
            return amizade.usuario2Id();
        }
        if (amizade.usuario2Id().equals(usuarioId)) {
            return amizade.usuario1Id();
        }
        throw new RecursoNaoEncontradoException("Amizade nao encontrada");
    }
}

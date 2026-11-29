package dev.amigoes.starlighttimer.service.identity;

import dev.amigoes.starlighttimer.exceptions.RecursoNaoEncontradoException;
import dev.amigoes.starlighttimer.records.identity.ResumoPerfilPublico;
import dev.amigoes.starlighttimer.repository.identity.PerfilRepository;
import dev.amigoes.starlighttimer.repository.identity.UsuarioRepository;

import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
public class ConsultarIdentidadeService {
    private final UsuarioAtualPort usuarioAtual;
    private final UsuarioRepository usuarios;
    private final PerfilRepository perfis;

    public ConsultarIdentidadeService(UsuarioAtualPort usuarioAtual, UsuarioRepository usuarios,
                                     PerfilRepository perfis) {
        this.usuarioAtual = usuarioAtual;
        this.usuarios = usuarios;
        this.perfis = perfis;
    }

    public UUID obterUsuarioAtual() {
        return usuarioAtual.getUsuarioId();
    }

    public boolean existeUsuarioAtivo(UUID id) {
        return usuarios.existeAtivoPorId(id);
    }

    public ResumoPerfilPublico obterPerfilPublico(UUID id) {
        var perfil = perfis.buscarPorUsuarioId(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Perfil nao encontrado"));
        return new ResumoPerfilPublico(id, perfil.getNomeExibido(), perfil.getAvatar(), perfil.getBio());
    }
}

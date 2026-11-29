package dev.amigoes.starlighttimer.repository.identity;

import dev.amigoes.starlighttimer.model.domain.identity.Usuario;

import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;
import java.util.UUID;

interface CadastroUsuario {
    @Transactional(readOnly = true)
    Optional<Usuario> buscarPorId(UUID id);

    @Transactional(propagation = Propagation.MANDATORY)
    void criar(Usuario usuario);
}

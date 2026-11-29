package dev.amigoes.starlighttimer.repository.identity;

import dev.amigoes.starlighttimer.model.jpa.identity.ConfiguracoesUsuarioEntity;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface ConfiguracoesUsuarioRepository extends JpaRepository<ConfiguracoesUsuarioEntity, UUID> {
}

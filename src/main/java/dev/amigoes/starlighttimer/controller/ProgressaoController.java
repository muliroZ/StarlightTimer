package dev.amigoes.starlighttimer.controller;

import dev.amigoes.starlighttimer.records.progression.ProgressaoResponse;
import dev.amigoes.starlighttimer.records.progression.ResumoDiaResponse;
import dev.amigoes.starlighttimer.service.identity.UsuarioAtualPort;
import dev.amigoes.starlighttimer.service.progression.ConsultarProgressaoService;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/me")
public class ProgressaoController {
    private final ConsultarProgressaoService consulta;
    private final UsuarioAtualPort usuarioAtual;

    public ProgressaoController(ConsultarProgressaoService consulta, UsuarioAtualPort usuarioAtual) {
        this.consulta = consulta;
        this.usuarioAtual = usuarioAtual;
    }

    @GetMapping("/progressao")
    public ProgressaoResponse consultar() {
        return ProgressaoResponse.de(consulta.consultar(usuarioAtual.getUsuarioId()));
    }

    @GetMapping("/resumo-dia")
    public ResumoDiaResponse consultarResumoDia() {
        return consulta.consultarResumoDia(usuarioAtual.getUsuarioId());
    }
}
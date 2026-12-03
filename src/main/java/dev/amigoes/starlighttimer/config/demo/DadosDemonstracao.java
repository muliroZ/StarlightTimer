package dev.amigoes.starlighttimer.config.demo;

import dev.amigoes.starlighttimer.enums.session.AcaoSessao;
import dev.amigoes.starlighttimer.enums.session.TipoSessao;
import dev.amigoes.starlighttimer.enums.social.AcaoPedidoAmizade;
import dev.amigoes.starlighttimer.records.identity.CadastroContaRequest;
import dev.amigoes.starlighttimer.repository.identity.UsuarioRepository;
import dev.amigoes.starlighttimer.service.identity.CadastrarContaService;
import dev.amigoes.starlighttimer.service.session.GerenciarSessaoService;
import dev.amigoes.starlighttimer.service.social.GerenciarCirculoSocialService;
import dev.amigoes.starlighttimer.service.social.PedidoAmizadeService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.UUID;

import static java.nio.charset.StandardCharsets.UTF_8;

@Component
@Profile("demo & !local")
class DadosDemonstracao implements ApplicationRunner {
    private static final ZoneId FUSO = ZoneId.of("America/Recife");
    private static final String NOVATA = "novata@example.test";
    private static final String REGULAR = "regular@example.test";
    private static final String VETERANA = "veterana@example.test";
    private static final int SEGUNDOS_FOCO = 1500;
    private static final int SEGUNDOS_DESCANSO = 300;

    private final JdbcTemplate jdbc;
    private final UsuarioRepository usuarios;
    private final CadastrarContaService cadastro;
    private final GerenciarSessaoService sessoes;
    private final PedidoAmizadeService pedidos;
    private final GerenciarCirculoSocialService circulo;
    private final Clock relogio;
    private final RelogioDemonstracao relogioDemo;
    private final String senha;

    DadosDemonstracao(JdbcTemplate jdbc, UsuarioRepository usuarios, CadastrarContaService cadastro,
                      GerenciarSessaoService sessoes, PedidoAmizadeService pedidos,
                      GerenciarCirculoSocialService circulo, Clock relogio, RelogioDemonstracao relogioDemo,
                      @Value("${DEMO_PASSWORD:}") String senha) {
        this.jdbc = jdbc;
        this.usuarios = usuarios;
        this.cadastro = cadastro;
        this.sessoes = sessoes;
        this.pedidos = pedidos;
        this.circulo = circulo;
        this.relogio = relogio;
        this.relogioDemo = relogioDemo;
        this.senha = senha;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments argumentos) {
        jdbc.queryForObject("select 1 from pg_advisory_xact_lock(792906197)", Integer.class);

        long existentes = List.of(NOVATA, REGULAR, VETERANA).stream()
                .filter(usuarios::existePorEmail)
                .count();
        if (existentes == 3) {
            return;
        }
        if (existentes != 0) {
            throw new IllegalStateException("Parte dos e-mails da demonstração já está em uso.");
        }
        if (senha.isBlank() || senha.length() < 8 || senha.getBytes(UTF_8).length > 72) {
            throw new IllegalStateException("Configure DEMO_PASSWORD com pelo menos 8 caracteres e até 72 bytes.");
        }

        ZonedDateTime agora = ZonedDateTime.now(relogio.withZone(FUSO));
        LocalDate ontemLogico = agora.minusHours(4).toLocalDate().minusDays(1);
        UUID novata = cadastrar(NOVATA, "Demo Novata", agora.toInstant());
        UUID regular = cadastrar(REGULAR, "Demo Regular", inicioDoDia(ontemLogico.minusDays(19)));
        UUID veterana = cadastrar(VETERANA, "Demo Veterana", inicioDoDia(ontemLogico.minusDays(29)));

        comoUsuario(regular, () -> {
            for (int diasAtras = 19; diasAtras >= 0; diasAtras--) {
                if (diasAtras % 3 != 2) {
                    forjarEstrelas(ontemLogico.minusDays(diasAtras), 4, false);
                }
            }
        });
        comoUsuario(veterana, () -> {
            for (int diasAtras = 29; diasAtras >= 0; diasAtras--) {
                forjarEstrelas(ontemLogico.minusDays(diasAtras), 2, true);
            }
        });

        comoUsuario(regular, () -> {
            var pedido = pedidos.enviar(veterana);
            comoUsuario(veterana, () -> pedidos.responder(pedido.getId(), AcaoPedidoAmizade.ACEITAR));
            pedidos.enviar(novata);
        });
        comoUsuario(veterana, () -> circulo.bloquear(novata));
    }

    private UUID cadastrar(String email, String nome, Instant criadoEm) {
        var request = new CadastroContaRequest(email, senha, nome, FUSO.getId());
        return relogioDemo.noInstante(criadoEm, () -> cadastro.cadastrar(request)).getId();
    }

    private Instant inicioDoDia(LocalDate dia) {
        return dia.atTime(4, 0).atZone(FUSO).toInstant();
    }

    private void forjarEstrelas(LocalDate dia, int quantidade, boolean comDescanso) {
        for (int ciclo = 0; ciclo < quantidade; ciclo++) {
            Instant inicio = dia.atTime(9 + ciclo, 0).atZone(FUSO).toInstant();
            Instant fim = concluirCiclo(TipoSessao.FOCUS, SEGUNDOS_FOCO, inicio);
            if (comDescanso) {
                concluirCiclo(TipoSessao.SHORT_BREAK, SEGUNDOS_DESCANSO, fim);
            }
        }
    }

    private Instant concluirCiclo(TipoSessao tipo, int duracao, Instant inicio) {
        var sessao = relogioDemo.noInstante(inicio, () -> sessoes.iniciar(tipo, duracao, null));
        Instant fim = inicio.plusSeconds(duracao);
        relogioDemo.noInstante(fim, () -> sessoes.transicionar(sessao.getId(), AcaoSessao.CONCLUIR, null));
        return fim;
    }

    private void comoUsuario(UUID id, Runnable operacao) {
        var anterior = SecurityContextHolder.getContext();
        var contexto = SecurityContextHolder.createEmptyContext();
        var jwt = Jwt.withTokenValue("demonstracao").header("typ", "JWT").subject(id.toString()).build();
        contexto.setAuthentication(new JwtAuthenticationToken(jwt, List.of()));
        SecurityContextHolder.setContext(contexto);
        try {
            operacao.run();
        } finally {
            SecurityContextHolder.setContext(anterior);
        }
    }
}

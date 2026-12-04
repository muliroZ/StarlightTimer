package dev.amigoes.starlighttimer.config.demo;

import dev.amigoes.starlighttimer.enums.session.AcaoSessao;
import dev.amigoes.starlighttimer.enums.session.TipoSessao;
import dev.amigoes.starlighttimer.enums.social.AcaoPedidoAmizade;
import dev.amigoes.starlighttimer.records.annotation.CriarAnotacaoCommand;
import dev.amigoes.starlighttimer.records.identity.CadastroContaRequest;
import dev.amigoes.starlighttimer.repository.identity.UsuarioRepository;
import dev.amigoes.starlighttimer.service.annotation.GerenciarAnotacoesService;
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
import java.time.LocalTime;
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
    private static final LocalTime VIRADA_DO_DIA = LocalTime.of(4, 0);
    private static final int SEGUNDOS_FOCO = 1500;
    private static final int SEGUNDOS_FOCO_LONGO = 3000;
    private static final int SEGUNDOS_DESCANSO = 300;
    private static final int REGULAR_DIAS_DA_ORBIT_ATUAL = 6;
    private static final int VETERANA_INICIO_PRIMEIRA_ORBIT = 89;
    private static final int VETERANA_FIM_PRIMEIRA_ORBIT = 80;
    private static final int VETERANA_INICIO_ORBIT_ATUAL = 61;
    private static final int VETERANA_DIAS_COM_ANOTACAO = 35;
    private static final List<String> NOTAS = List.of(
            "Revisei os resumos de cálculo e fechei a lista de integrais.",
            "Terminei o capítulo de redes e separei as dúvidas para a monitoria.",
            "Refatorei o módulo de relatórios; faltam os testes de borda.",
            "Li dois artigos sobre detecção de exoplanetas por trânsito.",
            "Organizei o plano da semana e priorizei a apresentação.",
            "Revisei o vocabulário novo do podcast de inglês.",
            "Fiz os exercícios de estatística e conferi o gabarito.");

    private final JdbcTemplate jdbc;
    private final UsuarioRepository usuarios;
    private final CadastrarContaService cadastro;
    private final GerenciarSessaoService sessoes;
    private final PedidoAmizadeService pedidos;
    private final GerenciarCirculoSocialService circulo;
    private final GerenciarAnotacoesService anotacoes;
    private final Clock relogio;
    private final RelogioDemonstracao relogioDemo;
    private final String senha;

    DadosDemonstracao(JdbcTemplate jdbc, UsuarioRepository usuarios, CadastrarContaService cadastro,
                      GerenciarSessaoService sessoes, PedidoAmizadeService pedidos,
                      GerenciarCirculoSocialService circulo, GerenciarAnotacoesService anotacoes,
                      Clock relogio, RelogioDemonstracao relogioDemo,
                      @Value("${DEMO_PASSWORD:}") String senha) {
        this.jdbc = jdbc;
        this.usuarios = usuarios;
        this.cadastro = cadastro;
        this.sessoes = sessoes;
        this.pedidos = pedidos;
        this.circulo = circulo;
        this.anotacoes = anotacoes;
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
        UUID veterana = cadastrar(VETERANA, "Demo Veterana",
                inicioDoDia(ontemLogico.minusDays(VETERANA_INICIO_PRIMEIRA_ORBIT)));

        comoUsuario(regular, () -> carregarRegular(regular, ontemLogico));
        comoUsuario(veterana, () -> carregarVeterana(veterana, ontemLogico));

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

    private void carregarRegular(UUID usuario, LocalDate ontemLogico) {
        for (int diasAtras = 19; diasAtras >= 0; diasAtras--) {
            if (diasAtras >= REGULAR_DIAS_DA_ORBIT_ATUAL && diasAtras % 3 == 0) {
                continue;
            }
            LocalDate dia = ontemLogico.minusDays(diasAtras);
            String nota = diasAtras < REGULAR_DIAS_DA_ORBIT_ATUAL ? nota(diasAtras) : null;
            forjarEstrela(usuario, dia, LocalTime.of(9, 0), SEGUNDOS_FOCO, true, nota);
            forjarEstrela(usuario, dia, LocalTime.of(10, 0), SEGUNDOS_FOCO, true, null);
            forjarEstrela(usuario, dia, LocalTime.of(11, 0), SEGUNDOS_FOCO, false, null);
            forjarEstrela(usuario, dia, LocalTime.of(12, 0), SEGUNDOS_FOCO, false, null);
        }
    }

    private void carregarVeterana(UUID usuario, LocalDate ontemLogico) {
        for (int diasAtras = VETERANA_INICIO_PRIMEIRA_ORBIT; diasAtras >= VETERANA_FIM_PRIMEIRA_ORBIT; diasAtras--) {
            LocalDate dia = ontemLogico.minusDays(diasAtras);
            for (int hora = 6; hora <= 9; hora++) {
                forjarEstrela(usuario, dia, LocalTime.of(hora, 0), SEGUNDOS_FOCO, true, null);
            }
        }
        for (int diasAtras = VETERANA_INICIO_ORBIT_ATUAL; diasAtras >= 0; diasAtras--) {
            LocalDate dia = ontemLogico.minusDays(diasAtras);
            String nota = diasAtras < VETERANA_DIAS_COM_ANOTACAO ? nota(diasAtras) : null;
            forjarEstrela(usuario, dia, LocalTime.of(9, 0), SEGUNDOS_FOCO, true, null);
            forjarEstrela(usuario, dia, LocalTime.of(10, 0), SEGUNDOS_FOCO_LONGO, true, null);
            forjarEstrela(usuario, dia, LocalTime.of(12, 0), SEGUNDOS_FOCO, true, nota);
            if (diasAtras % 4 == 0) {
                forjarEstrela(usuario, dia, LocalTime.of(15, 0), SEGUNDOS_FOCO, true, null);
            }
            if (diasAtras % 5 == 0) {
                forjarEstrela(usuario, dia, LocalTime.of(1, 0), SEGUNDOS_FOCO, true, null);
            }
        }
    }

    private void forjarEstrela(UUID usuario, LocalDate dia, LocalTime horario, int duracao,
                               boolean comDescanso, String nota) {
        LocalDate data = horario.isBefore(VIRADA_DO_DIA) ? dia.plusDays(1) : dia;
        Instant inicio = data.atTime(horario).atZone(FUSO).toInstant();
        var foco = relogioDemo.noInstante(inicio, () -> sessoes.iniciar(TipoSessao.FOCUS, duracao, null));
        Instant fim = inicio.plusSeconds(duracao);
        concluir(foco.getId(), fim);
        if (nota != null) {
            relogioDemo.noInstante(fim,
                    () -> anotacoes.criar(usuario, new CriarAnotacaoCommand(foco.getId(), nota, dia)));
        }
        if (comDescanso) {
            var descanso = relogioDemo.noInstante(fim,
                    () -> sessoes.iniciar(TipoSessao.SHORT_BREAK, SEGUNDOS_DESCANSO, null));
            concluir(descanso.getId(), fim.plusSeconds(SEGUNDOS_DESCANSO));
        }
    }

    private void concluir(UUID sessao, Instant fim) {
        relogioDemo.noInstante(fim, () -> sessoes.transicionar(sessao, AcaoSessao.CONCLUIR, null));
    }

    private String nota(int diasAtras) {
        return NOTAS.get(diasAtras % NOTAS.size());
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

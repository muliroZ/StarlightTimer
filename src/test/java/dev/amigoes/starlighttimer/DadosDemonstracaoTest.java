package dev.amigoes.starlighttimer;

import dev.amigoes.starlighttimer.records.identity.LoginRequest;
import dev.amigoes.starlighttimer.records.identity.TokensResponse;
import dev.amigoes.starlighttimer.records.progression.ProgressaoResponse;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.TaskScheduler;
import org.springframework.scheduling.support.NoOpTaskScheduler;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.ObjectMapper;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ActiveProfiles({"test", "demo"})
@AutoConfigureMockMvc
class DadosDemonstracaoTest extends AbstractIntegrationTest {
    private static final String NOVATA = "novata@example.test";
    private static final String REGULAR = "regular@example.test";
    private static final String VETERANA = "veterana@example.test";
    private static final String SENHA = UUID.randomUUID().toString();

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired @Qualifier("dadosDemonstracao") ApplicationRunner dados;

    @TestConfiguration(proxyBeanMethods = false)
    static class Configuracao {
        @Bean
        TaskScheduler taskScheduler() {
            return new NoOpTaskScheduler();
        }
    }

    @DynamicPropertySource
    static void senhaDaDemonstracao(DynamicPropertyRegistry registro) {
        registro.add("DEMO_PASSWORD", () -> SENHA);
    }

    @Test
    void contasTemProgressoEConfiguracoesSociaisDaDemonstracao() throws Exception {
        String novata = login(NOVATA);
        String regular = login(REGULAR);
        String veterana = login(VETERANA);

        var progressoNovata = progressao(novata);
        assertThat(progressoNovata.nivel()).isEqualTo(1);
        assertThat(progressoNovata.estrelasForjadas()).isZero();
        assertThat(progressoNovata.orbitAtual()).isZero();
        assertThat(progressoNovata.xpTotal()).isZero();
        assertThat(progressoNovata.insignias()).noneMatch(ProgressaoResponse.Insignia::desbloqueada);

        var progressoRegular = progressao(regular);
        assertThat(progressoRegular.estrelasForjadas()).isEqualTo(60);
        assertThat(progressoRegular.orbitAtual()).isEqualTo(6);
        assertThat(progressoRegular.xpTotal()).isEqualTo(2350);
        assertThat(progressoRegular.nivel()).isEqualTo(13);
        assertThat(progressoRegular.insignias()).filteredOn(ProgressaoResponse.Insignia::desbloqueada)
                .extracting(ProgressaoResponse.Insignia::codigo)
                .contains("BADGE_MERIDIAN", "BADGE_FIRST_ORBIT", "BADGE_COOLING_NEBULA")
                .doesNotContain("BADGE_STEADY_ORBIT", "BADGE_CELESTIAL_SCRIBE");
        assertThat(progressoRegular.constelacoes()).filteredOn(ProgressaoResponse.Constelacao::desbloqueada)
                .extracting(ProgressaoResponse.Constelacao::codigo)
                .containsExactly("THE_FIRST_FIRMAMENT");

        var progressoVeterana = progressao(veterana);
        assertThat(progressoVeterana.estrelasForjadas()).isEqualTo(255);
        assertThat(progressoVeterana.orbitAtual()).isEqualTo(62);
        assertThat(progressoVeterana.xpTotal()).isEqualTo(13850);
        assertThat(progressoVeterana.nivel()).isEqualTo(32);
        assertThat(progressoVeterana.patente().codigo()).isEqualTo("CELESTIAL_WARDEN");
        assertThat(progressoVeterana.insignias()).filteredOn(insignia -> !insignia.desbloqueada())
                .extracting(ProgressaoResponse.Insignia::codigo)
                .containsExactlyInAnyOrder("BADGE_A_THOUSAND_SUNS", "BADGE_EVENT_HORIZON", "BADGE_STELLAR_LEGACY");
        assertThat(progressoVeterana.constelacoes()).allMatch(ProgressaoResponse.Constelacao::desbloqueada);

        for (String email : List.of(NOVATA, REGULAR, VETERANA)) {
            UUID id = idDaConta(email);
            assertThat(jdbc.queryForObject("SELECT xp_total FROM perfil WHERE usuario_id = ?", Integer.class, id))
                    .isEqualTo(jdbc.queryForObject("""
                            SELECT coalesce(sum(quantidade), 0) FROM ganho_xp WHERE usuario_id = ?
                            """, Integer.class, id));
        }
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM ganho_xp g JOIN sessao s ON s.id = g.origem_sessao
                WHERE s.usuario_id = ? AND (s.tipo <> 'FOCUS' OR g.quantidade <> s.duracao_planejada / 60)
                """, Long.class, idDaConta(VETERANA))).isZero();

        mvc.perform(get("/api/v1/me/amigos").header("Authorization", "Bearer " + regular))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].id").value(idDaConta(VETERANA).toString()));
        mvc.perform(get("/api/v1/me/pedidos").header("Authorization", "Bearer " + novata))
                .andExpect(status().isOk()).andExpect(jsonPath("$.recebidos.length()").value(1));
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM lista_bloqueio WHERE usuario_id = ? AND bloqueado_id = ?
                """, Long.class, idDaConta(VETERANA), idDaConta(NOVATA))).isEqualTo(1L);
    }

    @Test
    void reexecutarCargaPreservaContaSessoesELedger() throws Exception {
        UUID id = idDaConta(VETERANA);
        Long sessoes = jdbc.queryForObject("SELECT count(*) FROM sessao WHERE usuario_id = ?", Long.class, id);
        Long ganhos = jdbc.queryForObject("SELECT count(*) FROM ganho_xp WHERE usuario_id = ?", Long.class, id);

        dados.run(new DefaultApplicationArguments());

        assertThat(idDaConta(VETERANA)).isEqualTo(id);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM sessao WHERE usuario_id = ?", Long.class, id))
                .isEqualTo(sessoes);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM ganho_xp WHERE usuario_id = ?", Long.class, id))
                .isEqualTo(ganhos);
    }

    private UUID idDaConta(String email) {
        return jdbc.queryForObject("SELECT id FROM usuario WHERE email = ?", UUID.class, email);
    }

    private String login(String email) throws Exception {
        var resultado = mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(new LoginRequest(email, SENHA))))
                .andExpect(status().isOk()).andReturn();
        return json.readValue(resultado.getResponse().getContentAsByteArray(), TokensResponse.class).accessToken();
    }

    private ProgressaoResponse progressao(String token) throws Exception {
        var resultado = mvc.perform(get("/api/v1/me/progressao").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk()).andReturn();
        return json.readValue(resultado.getResponse().getContentAsByteArray(), ProgressaoResponse.class);
    }
}

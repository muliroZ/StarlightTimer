package dev.amigoes.starlighttimer;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;

import static org.assertj.core.api.Assertions.assertThat;

class ApplicationTests extends AbstractIntegrationTest {

    @Autowired ApplicationContext contexto;
    @Autowired JdbcTemplate jdbc;

    @Test
    void naoCarregaDadosDeDemonstracaoNoPerfilDeTeste() {
        assertThat(contexto.containsBean("dadosDemonstracao")).isFalse();
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM usuario
                WHERE email IN ('novata@example.test', 'regular@example.test', 'veterana@example.test')
                """, Long.class)).isZero();
    }
}

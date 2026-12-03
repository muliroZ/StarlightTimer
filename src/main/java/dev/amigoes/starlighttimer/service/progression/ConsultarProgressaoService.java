package dev.amigoes.starlighttimer.service.progression;

import dev.amigoes.starlighttimer.exceptions.RecursoNaoEncontradoException;
import dev.amigoes.starlighttimer.model.domain.progression.CurvaDeNiveis;
import dev.amigoes.starlighttimer.records.progression.DadosPerfilProgressao;
import dev.amigoes.starlighttimer.records.progression.HistoricoProgressao.Ciclo;
import dev.amigoes.starlighttimer.records.progression.ResumoDiaResponse;
import dev.amigoes.starlighttimer.records.progression.ResumoProgressao;
import dev.amigoes.starlighttimer.records.progression.ResumoProgressaoPublica;
import dev.amigoes.starlighttimer.repository.progression.CatalogoProgressaoRepository;
import dev.amigoes.starlighttimer.repository.progression.ProgressaoRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class ConsultarProgressaoService {
    private final ProgressaoRepository repositorio;
    private final CatalogoProgressaoRepository catalogo;
    private final Clock relogio;
    private final CalculadoraMetricasInsignias metricas = new CalculadoraMetricasInsignias();

    public ConsultarProgressaoService(ProgressaoRepository repositorio, CatalogoProgressaoRepository catalogo, Clock relogio) {
        this.repositorio = repositorio;
        this.catalogo = catalogo;
        this.relogio = relogio;
    }

    @Transactional(readOnly = true)
    public ResumoProgressao consultar(UUID usuarioId) {
        DadosPerfilProgressao dados = repositorio.carregarPerfil(usuarioId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Perfil nao encontrado"));
        var historicoUsuario = repositorio.carregarHistorico(usuarioId);
        var focos = historicoUsuario.ciclos().stream().filter(ciclo -> ciclo.foco()).toList();
        long estrelas = focos.size();
        long segundos = focos.stream().mapToLong(ciclo -> ciclo.segundosFoco()).sum();
        var limites = catalogo.buscarLimites();
        var resultado = new CurvaDeNiveis(limites, catalogo.buscarPatentes()).calcular(dados.xpTotal());
        int inicioNivel = limites.get(resultado.nivel() - 1).xpNecessario();
        Integer proximoNivel = resultado.xpDoProximoNivel().isPresent()
                ? resultado.xpDoProximoNivel().getAsInt() : null;
        var progressoPersistido = dados.insignias().stream().collect(Collectors.toMap(
                DadosPerfilProgressao.InsigniaUsuario::id, Function.identity()));
        Map<String, Integer> valores = metricas.calcular(historicoUsuario);
        var catalogoInsignias = catalogo.buscarInsignias();
        var insignias = catalogoInsignias.stream().map(insignia -> {
            var salvo = progressoPersistido.get(insignia.id());
            int progresso = Math.max(valores.getOrDefault(insignia.codigo(), 0),
                    salvo == null ? 0 : salvo.contagem());
            var desbloqueadoEm = salvo == null ? null : salvo.desbloqueadoEm();
            return new ResumoProgressao.Insignia(insignia.codigo(), insignia.nome(),
                    insignia.descricao(), insignia.icone(), progresso, insignia.contagemAlvo(),
                    desbloqueadoEm != null, desbloqueadoEm);
        }).toList();
        var desbloqueios = dados.constelacoes().stream().collect(Collectors.toMap(
                DadosPerfilProgressao.ConstelacaoUsuario::id, Function.identity()));
        var constelacoes = catalogo.buscarConstelacoes().stream().map(constelacao -> {
            int conquistadas = (int) constelacao.insignias().stream()
                    .filter(id -> progressoPersistido.containsKey(id)
                            && progressoPersistido.get(id).desbloqueadoEm() != null).count();
            var insigniasDoConjunto = catalogoInsignias.stream()
                    .filter(insignia -> constelacao.insignias().contains(insignia.id()))
                    .map(insignia -> insignia.codigo())
                    .sorted()
                    .toList();
            var salvo = desbloqueios.get(constelacao.id());
            var desbloqueadoEm = salvo == null ? null : salvo.desbloqueadoEm();
            return new ResumoProgressao.Constelacao(constelacao.codigo(), constelacao.nome(),
                    constelacao.descricao(), constelacao.assetSvg(), estrelas,
                    constelacao.qtdEstrelas(), conquistadas, constelacao.qtdInsigniasRequeridas(),
                    insigniasDoConjunto, desbloqueadoEm != null, desbloqueadoEm);
        }).toList();
        var dias = focos.stream().map(Ciclo::diaLocal).distinct()
                .sorted(Comparator.reverseOrder()).toList();
        return new ResumoProgressao(resultado.nivel(), new ResumoProgressao.Patente(
                resultado.patente().codigo(), resultado.patente().nome(),
                resultado.patente().imagemTitulo()), dados.xpTotal(), dados.xpTotal() - inicioNivel,
                proximoNivel, proximoNivel == null ? null : proximoNivel - dados.xpTotal(),
                estrelas, segundos, horasEmOrbit(segundos),
                orbitAtual(dias, dados.fuso(), relogio), insignias, constelacoes);
    }

    @Transactional(readOnly = true)
    public ResumoProgressaoPublica consultarPublico(UUID usuarioId) {
        DadosPerfilProgressao dados = repositorio.carregarPerfil(usuarioId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Perfil nao encontrado"));
        var agregados = repositorio.carregarAgregadosFoco(usuarioId);
        var resultado = new CurvaDeNiveis(catalogo.buscarLimites(), catalogo.buscarPatentes())
                .calcular(dados.xpTotal());
        var progressoPersistido = dados.insignias().stream().collect(Collectors.toMap(
                DadosPerfilProgressao.InsigniaUsuario::id, Function.identity()));
        var insignias = catalogo.buscarInsignias().stream()
                .map(insignia -> {
                    var salvo = progressoPersistido.get(insignia.id());
                    if (salvo == null || salvo.desbloqueadoEm() == null) {
                        return null;
                    }
                    return new ResumoProgressaoPublica.InsigniaDesbloqueada(
                            insignia.codigo(), insignia.nome(), insignia.descricao(),
                            insignia.icone(), salvo.desbloqueadoEm());
                })
                .filter(Objects::nonNull)
                .toList();
        var desbloqueios = dados.constelacoes().stream().collect(Collectors.toMap(
                DadosPerfilProgressao.ConstelacaoUsuario::id, Function.identity()));
        var constelacoes = catalogo.buscarConstelacoes().stream()
                .map(constelacao -> {
                    var salvo = desbloqueios.get(constelacao.id());
                    if (salvo == null || salvo.desbloqueadoEm() == null) {
                        return null;
                    }
                    int conquistadas = (int) constelacao.insignias().stream()
                            .filter(id -> progressoPersistido.containsKey(id)
                                    && progressoPersistido.get(id).desbloqueadoEm() != null)
                            .count();
                    return new ResumoProgressaoPublica.ConstelacaoDesbloqueada(
                            constelacao.codigo(), constelacao.nome(), constelacao.descricao(),
                            constelacao.assetSvg(), conquistadas, constelacao.qtdInsigniasRequeridas(),
                            salvo.desbloqueadoEm());
                })
                .filter(Objects::nonNull)
                .toList();
        return new ResumoProgressaoPublica(
                resultado.nivel(),
                new ResumoProgressao.Patente(
                        resultado.patente().codigo(),
                        resultado.patente().nome(),
                        resultado.patente().imagemTitulo()),
                dados.xpTotal(),
                agregados.estrelasForjadas(),
                agregados.segundosEmOrbit(),
                horasEmOrbit(agregados.segundosEmOrbit()),
                orbitAtual(agregados.diasAtivos(), dados.fuso(), relogio),
                insignias,
                constelacoes);
    }

    private BigDecimal horasEmOrbit(long segundos) {
        return BigDecimal.valueOf(segundos).divide(BigDecimal.valueOf(3600), 2, RoundingMode.HALF_UP);
    }

    private int orbitAtual(List<LocalDate> dias, ZoneId fuso, Clock relogio) {
        if (dias.isEmpty()) return 0;
        LocalDate hoje = relogio.instant().atZone(fuso).toLocalDateTime()
                .minusHours(4).toLocalDate();
        LocalDate ultimo = dias.getFirst();
        if (!ultimo.equals(hoje) && !ultimo.equals(hoje.minusDays(1))) return 0;
        int sequencia = 0;
        LocalDate esperado = ultimo;
        for (LocalDate dia : dias) {
            if (!dia.equals(esperado)) break;
            sequencia++;
            esperado = esperado.minusDays(1);
        }
        return sequencia;
    }

    @Transactional(readOnly = true)
    public ResumoDiaResponse consultarResumoDia(UUID usuarioId) {
        ZoneId fuso = repositorio.buscarFusoHorario(usuarioId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Perfil nao encontrado"));

        LocalDate diaLocal = relogio.instant().atZone(fuso).toLocalDateTime()
                .minusHours(4).toLocalDate();

        var estatisticas = repositorio.carregarEstatisticasDia(usuarioId, diaLocal);
        var diasAtivos = repositorio.listarDiasFocoConcluido(usuarioId);

        return new ResumoDiaResponse(
                diaLocal,
                estatisticas.estrelasHoje(),
                estatisticas.tempoFocoHojeEmSegundos(),
                orbitAtual(diasAtivos, fuso, relogio)
        );
    }
}

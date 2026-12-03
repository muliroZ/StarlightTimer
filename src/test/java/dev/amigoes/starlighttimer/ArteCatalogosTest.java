package dev.amigoes.starlighttimer;

import dev.amigoes.starlighttimer.records.identity.CadastroContaRequest;
import dev.amigoes.starlighttimer.records.identity.LoginRequest;
import dev.amigoes.starlighttimer.records.identity.TokensResponse;
import dev.amigoes.starlighttimer.records.progression.ProgressaoResponse;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.NamedNodeMap;
import org.w3c.dom.Node;
import org.w3c.dom.NodeList;
import tools.jackson.databind.ObjectMapper;

import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilderFactory;
import java.io.ByteArrayInputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

import static java.nio.charset.StandardCharsets.UTF_8;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
class ArteCatalogosTest extends AbstractIntegrationTest {
    private static final String SVG_NS = "http://www.w3.org/2000/svg";
    private static final long TAMANHO_MAXIMO_SVG_BYTES = 6144L;
    private static final Set<String> ELEMENTOS_PROIBIDOS = Set.of(
            "script", "foreignobject", "image", "text", "tspan", "defs", "style"
    );
    private static final Set<String> ATRIBUTOS_PROIBIDOS = Set.of("id", "style", "href");
    private static final Set<String> ATRIBUTOS_COR = Set.of("fill", "stroke");
    private static final Set<String> ATRIBUTOS_OPACIDADE = Set.of("opacity", "fill-opacity", "stroke-opacity");
    private static final Map<Integer, String> COR_ANEL_POR_XP = Map.of(
            50, "#8fa8ff",
            150, "#7fd8ff",
            400, "#ffe08a",
            1000, "#ff7ad9"
    );
    private static final Pattern REGEX_COMENTARIO_CSS = Pattern.compile("/\\*.*?\\*/", Pattern.DOTALL);
    private static final Pattern REGEX_TOKEN_COR = Pattern.compile(
            "--slt-[a-z0-9-]+\\s*:\\s*(#[0-9a-fA-F]{3,8}|rgba?\\([^;]+?\\))\\s*;",
            Pattern.DOTALL
    );

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;

    @Test
    void endpointProgressaoRetornaCaminhosDeArtePreenchidos() throws Exception {
        String token = cadastrarELogar();

        var resultado = mvc.perform(get("/api/v1/me/progressao")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();

        var resposta = json.readValue(resultado.getResponse().getContentAsString(UTF_8), ProgressaoResponse.class);

        assertThat(resposta.patente().codigo()).isEqualTo("STARGAZER");
        assertThat(resposta.patente().imagemTitulo())
                .isEqualTo(caminhoEsperado("patentes", resposta.patente().codigo()));

        assertThat(resposta.insignias()).hasSize(22);
        for (var insignia : resposta.insignias()) {
            assertThat(insignia.icone())
                    .as("icone da insignia %s", insignia.codigo())
                    .isNotNull()
                    .isEqualTo(caminhoEsperado("insignias", insignia.codigo()));
        }

        assertThat(resposta.constelacoes()).hasSize(6);
        for (var constelacao : resposta.constelacoes()) {
            assertThat(constelacao.assetSvg())
                    .as("assetSvg da constelacao %s", constelacao.codigo())
                    .isNotNull()
                    .isEqualTo(caminhoEsperado("constelacoes", constelacao.codigo()));

            Set<String> insigniasNoBanco = new HashSet<>(jdbc.queryForList("""
                    SELECT i.codigo
                    FROM insignia_constelacao ic
                    JOIN insignia i ON i.id = ic.insignia_id
                    JOIN constelacao c ON c.id = ic.constelacao_id
                    WHERE c.codigo = ?
                    """, String.class, constelacao.codigo()));

            assertThat(constelacao.insigniasDoConjunto())
                    .as("insigniasDoConjunto da constelacao %s", constelacao.codigo())
                    .hasSize(3)
                    .isSorted();
            assertThat(new HashSet<>(constelacao.insigniasDoConjunto()))
                    .as("conjunto insigniasDoConjunto da constelacao %s", constelacao.codigo())
                    .isEqualTo(insigniasNoBanco);
        }
    }

    @Test
    void bancoPossuiQuarentaCaminhosDistintosENaoNulos() {
        assertThat(jdbc.queryForObject("SELECT count(*) FROM patente WHERE imagem_titulo IS NULL", Long.class))
                .isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM insignia WHERE icone IS NULL", Long.class))
                .isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM constelacao WHERE asset_svg IS NULL", Long.class))
                .isZero();

        List<ItemCatalogo> itens = carregarCatalogoCompleto();
        assertThat(itens).hasSize(40);

        Set<String> caminhosDistintos = new HashSet<>();
        for (ItemCatalogo item : itens) {
            assertThat(item.caminho())
                    .as("caminho de %s", item.codigo())
                    .isEqualTo(caminhoEsperado(item.pasta(), item.codigo()));
            caminhosDistintos.add(item.caminho());
        }
        assertThat(caminhosDistintos).hasSize(40);

        String iconeSupernova = jdbc.queryForObject(
                "SELECT icone FROM insignia WHERE codigo = 'BADGE_SUPERNOVA'", String.class);
        String iconeCoolingNebula = jdbc.queryForObject(
                "SELECT icone FROM insignia WHERE codigo = 'BADGE_COOLING_NEBULA'", String.class);

        assertThat(iconeSupernova).contains("badge-supernova");
        assertThat(iconeCoolingNebula).contains("badge-cooling-nebula");
    }

    @Test
    void arquivosSvgNoDiscoCumpremContratoEBijecaoComBanco() throws Exception {
        Path raizProjeto = localizarRaizProjeto();
        Path pastaPublic = raizProjeto.resolve(Path.of("frontend", "public"));
        Path pastaProgression = pastaPublic.resolve("progression");
        Set<String> coresPermitidas = carregarCoresPermitidas(
                raizProjeto.resolve(Path.of("frontend", "src", "app", "styles", "tokens.css"))
        );

        List<ItemCatalogo> itens = carregarCatalogoCompleto();
        Set<String> caminhosEsperados = new HashSet<>();
        DocumentBuilderFactory factory = criarParserSeguro();

        for (ItemCatalogo item : itens) {
            caminhosEsperados.add(item.caminho());
            Path arquivo = pastaPublic.resolve(item.caminho().substring(1));

            assertThat(arquivo).as("arquivo SVG para %s", item.codigo()).isRegularFile();
            assertThat(Files.size(arquivo))
                    .as("tamanho de %s", item.caminho())
                    .isLessThanOrEqualTo(TAMANHO_MAXIMO_SVG_BYTES);

            String conteudo = Files.readString(arquivo, UTF_8);
            assertThat(conteudo)
                    .as("comentarios em %s", item.caminho())
                    .doesNotContain("<!--");

            Document documento = factory.newDocumentBuilder()
                    .parse(new ByteArrayInputStream(conteudo.getBytes(UTF_8)));
            Element raiz = documento.getDocumentElement();

            assertThat(raiz.getLocalName()).isEqualTo("svg");
            assertThat(raiz.getNamespaceURI()).isEqualTo(SVG_NS);
            assertThat(raiz.getAttribute("role")).isEqualTo("img");
            assertThat(raiz.getAttribute("viewBox")).isEqualTo(item.viewBoxEsperado());

            List<Element> titulos = filhosDiretos(raiz, "title");
            assertThat(titulos).as("<title> de %s", item.caminho()).hasSize(1);
            assertThat(titulos.getFirst().getTextContent()).isEqualTo(item.nome());

            EstadoValidacao estado = new EstadoValidacao();
            inspecionarArvore(raiz, coresPermitidas, estado, item.caminho());

            if ("insignias".equals(item.pasta())) {
                String corEsperada = COR_ANEL_POR_XP.get(item.xpRecompensa());
                assertThat(corEsperada).as("faixa de XP para %s", item.codigo()).isNotNull();
                assertThat(estado.strokesDeCirculos)
                        .as("anel de faixa de XP em %s", item.caminho())
                        .contains(corEsperada);
            }

            if ("constelacoes".equals(item.pasta())) {
                assertThat(estado.possuiGrupoLinhas)
                        .as("<g data-papel=\"linhas\"> em %s", item.caminho())
                        .isTrue();
                assertThat(estado.estrelasDePreenchimento)
                        .as("<circle data-papel=\"estrela\"> em %s", item.caminho())
                        .isPositive();
                assertThat(estado.insigniasDaConstelacao)
                        .as("quantidade de data-insignia em %s", item.caminho())
                        .hasSize(3);

                Set<String> insigniasNoBanco = new HashSet<>(jdbc.queryForList("""
                        SELECT i.codigo
                        FROM insignia_constelacao ic
                        JOIN insignia i ON i.id = ic.insignia_id
                        WHERE ic.constelacao_id = ?
                        """, String.class, item.id()));

                assertThat(new HashSet<>(estado.insigniasDaConstelacao))
                        .as("conjunto data-insignia de %s", item.caminho())
                        .isEqualTo(insigniasNoBanco);
            }
        }

        Set<String> arquivosNoDisco = new HashSet<>();
        try (Stream<Path> fluxo = Files.walk(pastaProgression)) {
            fluxo.filter(Files::isRegularFile).forEach(arquivo -> {
                String relativo = pastaPublic.relativize(arquivo).toString().replace('\\', '/');
                arquivosNoDisco.add("/" + relativo);
            });
        }

        assertThat(arquivosNoDisco)
                .as("nenhum arquivo orfao em frontend/public/progression")
                .containsExactlyInAnyOrderElementsOf(caminhosEsperados);
    }

    private void inspecionarArvore(
            Node no,
            Set<String> coresPermitidas,
            EstadoValidacao estado,
            String caminho
    ) {
        assertThat(no.getNodeType())
                .as("no de comentario em %s", caminho)
                .isNotEqualTo(Node.COMMENT_NODE);

        if (no instanceof Element elemento) {
            String tag = elemento.getLocalName().toLowerCase(Locale.ROOT);
            assertThat(ELEMENTOS_PROIBIDOS)
                    .as("elemento proibido <%s> em %s", tag, caminho)
                    .doesNotContain(tag);

            NamedNodeMap atributos = elemento.getAttributes();
            for (int i = 0; i < atributos.getLength(); i++) {
                Node atributo = atributos.item(i);
                String nome = atributo.getNodeName().toLowerCase(Locale.ROOT);
                String nomeLocal = atributo.getLocalName() == null
                        ? nome
                        : atributo.getLocalName().toLowerCase(Locale.ROOT);
                String valor = atributo.getNodeValue();

                assertThat(ATRIBUTOS_PROIBIDOS)
                        .as("atributo proibido %s em %s", nome, caminho)
                        .doesNotContain(nomeLocal);
                assertThat(nome)
                        .as("handler inline %s em %s", nome, caminho)
                        .doesNotStartWith("on");
                assertThat(valor.toLowerCase(Locale.ROOT))
                        .as("referencia url()/var() no atributo %s de %s", nome, caminho)
                        .doesNotContain("url(")
                        .doesNotContain("var(");

                if (ATRIBUTOS_COR.contains(nomeLocal)) {
                    String corNormalizada = normalizarCor(valor);
                    assertThat(coresPermitidas)
                            .as("cor %s (%s) fora de tokens.css em %s", valor, nomeLocal, caminho)
                            .contains(corNormalizada);
                    if ("circle".equals(tag) && "stroke".equals(nomeLocal)) {
                        estado.strokesDeCirculos.add(corNormalizada);
                    }
                }

                if (ATRIBUTOS_OPACIDADE.contains(nomeLocal)) {
                    double opacidade = Double.parseDouble(valor);
                    assertThat(opacidade)
                            .as("opacidade %s em %s", nomeLocal, caminho)
                            .isBetween(0.0, 1.0);
                }

                if ("data-insignia".equals(nomeLocal)) {
                    assertThat(tag)
                            .as("data-insignia deve estar em <circle> em %s", caminho)
                            .isEqualTo("circle");
                    estado.insigniasDaConstelacao.add(valor);
                }
            }

            if ("g".equals(tag) && "linhas".equals(elemento.getAttribute("data-papel"))) {
                estado.possuiGrupoLinhas = true;
            }
            if ("circle".equals(tag) && "estrela".equals(elemento.getAttribute("data-papel"))) {
                estado.estrelasDePreenchimento++;
            }
        }

        NodeList filhos = no.getChildNodes();
        for (int i = 0; i < filhos.getLength(); i++) {
            inspecionarArvore(filhos.item(i), coresPermitidas, estado, caminho);
        }
    }

    private List<ItemCatalogo> carregarCatalogoCompleto() {
        List<ItemCatalogo> itens = new ArrayList<>();
        itens.addAll(jdbc.query(
                "SELECT id, codigo, nome, imagem_titulo FROM patente ORDER BY nivel_minimo",
                (rs, rowNum) -> new ItemCatalogo(
                        rs.getObject("id", UUID.class),
                        rs.getString("codigo"),
                        rs.getString("nome"),
                        rs.getString("imagem_titulo"),
                        "patentes",
                        "0 0 96 96",
                        null
                )
        ));
        itens.addAll(jdbc.query(
                "SELECT id, codigo, nome, icone, xp_recompensa FROM insignia ORDER BY codigo",
                (rs, rowNum) -> new ItemCatalogo(
                        rs.getObject("id", UUID.class),
                        rs.getString("codigo"),
                        rs.getString("nome"),
                        rs.getString("icone"),
                        "insignias",
                        "0 0 64 64",
                        rs.getInt("xp_recompensa")
                )
        ));
        itens.addAll(jdbc.query(
                "SELECT id, codigo, nome, asset_svg FROM constelacao ORDER BY codigo",
                (rs, rowNum) -> new ItemCatalogo(
                        rs.getObject("id", UUID.class),
                        rs.getString("codigo"),
                        rs.getString("nome"),
                        rs.getString("asset_svg"),
                        "constelacoes",
                        "0 0 200 200",
                        null
                )
        ));
        return itens;
    }

    private String cadastrarELogar() throws Exception {
        String email = UUID.randomUUID() + "@example.com";
        String senha = "senha-exclusiva-do-teste";
        var cadastro = new CadastroContaRequest(email, senha, "Pessoa de teste", "America/Recife");
        mvc.perform(post("/api/v1/auth/cadastro")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(cadastro)))
                .andExpect(status().isCreated());

        var login = mvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(new LoginRequest(email, senha))))
                .andExpect(status().isOk())
                .andReturn();

        return json.readValue(login.getResponse().getContentAsString(UTF_8), TokensResponse.class).accessToken();
    }

    private static String caminhoEsperado(String pasta, String codigo) {
        return "/progression/" + pasta + "/" + codigo.toLowerCase(Locale.ROOT).replace('_', '-') + ".svg";
    }

    private static Path localizarRaizProjeto() {
        Path atual = Path.of("").toAbsolutePath().normalize();
        while (atual != null) {
            if (Files.isRegularFile(atual.resolve("pom.xml"))) {
                return atual;
            }
            atual = atual.getParent();
        }
        throw new IllegalStateException("Raiz do projeto com pom.xml nao encontrada");
    }

    private static Set<String> carregarCoresPermitidas(Path arquivoTokens) throws Exception {
        String semComentarios = REGEX_COMENTARIO_CSS.matcher(Files.readString(arquivoTokens, UTF_8)).replaceAll("");
        Set<String> cores = new HashSet<>();
        cores.add("none");
        Matcher matcher = REGEX_TOKEN_COR.matcher(semComentarios);
        while (matcher.find()) {
            cores.add(normalizarCor(matcher.group(1)));
        }
        assertThat(cores).as("cores extraidas de tokens.css").hasSizeGreaterThan(10);
        return cores;
    }

    private static String normalizarCor(String valor) {
        return valor.trim()
                .replaceAll("\\s+", " ")
                .replaceAll("\\(\\s+", "(")
                .replaceAll("\\s+\\)", ")")
                .replaceAll("\\s*,\\s*", ", ")
                .toLowerCase(Locale.ROOT);
    }

    private static DocumentBuilderFactory criarParserSeguro() throws Exception {
        DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
        factory.setNamespaceAware(true);
        factory.setXIncludeAware(false);
        factory.setExpandEntityReferences(false);
        factory.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
        factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
        factory.setFeature("http://xml.org/sax/features/external-general-entities", false);
        factory.setFeature("http://xml.org/sax/features/external-parameter-entities", false);
        factory.setFeature("http://apache.org/xml/features/nonvalidating/load-external-dtd", false);
        return factory;
    }

    private static List<Element> filhosDiretos(Element pai, String nomeLocal) {
        List<Element> encontrados = new ArrayList<>();
        NodeList filhos = pai.getChildNodes();
        for (int i = 0; i < filhos.getLength(); i++) {
            if (filhos.item(i) instanceof Element elemento && nomeLocal.equals(elemento.getLocalName())) {
                encontrados.add(elemento);
            }
        }
        return encontrados;
    }

    private record ItemCatalogo(
            UUID id,
            String codigo,
            String nome,
            String caminho,
            String pasta,
            String viewBoxEsperado,
            Integer xpRecompensa
    ) {}

    private static final class EstadoValidacao {
        final Set<String> strokesDeCirculos = new HashSet<>();
        final List<String> insigniasDaConstelacao = new ArrayList<>();
        boolean possuiGrupoLinhas;
        int estrelasDePreenchimento;
    }
}

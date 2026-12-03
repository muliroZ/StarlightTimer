import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from "bun:test";
import { readFileSync } from "node:fs";
import { ApiError } from "../../app/shared/api/client";
import { setAccessToken } from "../auth/tokenStore";
import type { InsigniaProgresso } from "../profile/profileApi";
import {
  CODIGO_PRIMEIRA_META,
  caminhoConstelacaoSeguro,
  montarVisoes,
  requisito,
  resumoPrimeiraMeta,
  svgSeguro,
  textoPrimeiraMeta,
} from "./constelacoes";
import { buscarConstelacoes, isConstelacaoProgresso } from "./constellationsApi";
import type { ConstelacaoProgresso, ProgressaoConstelacoes } from "./constellationsApi";

const SVGS_CONSTELACOES = [
  "the-first-firmament.svg",
  "the-eternal-compass.svg",
  "the-night-sentinel.svg",
  "the-starforge.svg",
  "the-emberwing.svg",
  "the-celestial-archive.svg",
] as const;

function criarInsignia(parcial: Partial<InsigniaProgresso> = {}): InsigniaProgresso {
  return {
    codigo: "BADGE_FIRST_LIGHT",
    nome: "First Light",
    descricao: "Concluir 1 ciclo de foco.",
    icone: "/progression/insignias/badge-first-light.svg",
    progresso: 1,
    alvo: 1,
    desbloqueada: true,
    desbloqueadoEm: "2026-12-03T12:00:00Z",
    ...parcial,
  };
}

function criarConstelacao(parcial: Partial<ConstelacaoProgresso> = {}): ConstelacaoProgresso {
  return {
    codigo: CODIGO_PRIMEIRA_META,
    nome: "The First Firmament",
    descricao: "Desbloquear 2 das 3 insignias do conjunto e atingir o minimo de estrelas.",
    assetSvg: "/progression/constelacoes/the-first-firmament.svg",
    estrelas: 4,
    estrelasAlvo: 10,
    insignias: 1,
    insigniasAlvo: 2,
    insigniasDoConjunto: ["BADGE_COOLING_NEBULA", "BADGE_FIRST_LIGHT", "BADGE_FIRST_ORBIT"],
    desbloqueada: false,
    desbloqueadoEm: null,
    ...parcial,
  };
}

function criarProgressaoConstelacoes(
  parcial: Partial<ProgressaoConstelacoes> = {},
): ProgressaoConstelacoes {
  return {
    estrelasForjadas: 4,
    insignias: [
      criarInsignia({ codigo: "BADGE_FIRST_LIGHT", nome: "First Light", desbloqueada: true }),
      criarInsignia({
        codigo: "BADGE_FIRST_ORBIT",
        nome: "First Orbit",
        icone: "/progression/insignias/badge-first-orbit.svg",
        desbloqueada: false,
        desbloqueadoEm: null,
      }),
      criarInsignia({
        codigo: "BADGE_COOLING_NEBULA",
        nome: "Cooling Nebula",
        icone: "/progression/insignias/badge-cooling-nebula.svg",
        desbloqueada: false,
        desbloqueadoEm: null,
      }),
    ],
    constelacoes: [criarConstelacao()],
    ...parcial,
  };
}

describe("requisito", () => {
  test("calcula progresso normal abaixo do alvo", () => {
    expect(requisito(4, 10)).toEqual({
      atual: 4,
      alvo: 10,
      fracao: 0.4,
      cumprido: false,
    });
  });

  test("preserva atual acima do alvo e limita fracao em 1", () => {
    expect(requisito(120, 100)).toEqual({
      atual: 120,
      alvo: 100,
      fracao: 1,
      cumprido: true,
    });
  });

  test("trata alvo zero e negativo sem NaN e sem marcar cumprido", () => {
    expect(requisito(5, 0)).toEqual({
      atual: 5,
      alvo: 0,
      fracao: 0,
      cumprido: false,
    });
    expect(requisito(5, -10)).toEqual({
      atual: 5,
      alvo: 0,
      fracao: 0,
      cumprido: false,
    });
  });

  test("normaliza negativos, NaN e Infinity para zero", () => {
    expect(requisito(-3, 10)).toEqual({
      atual: 0,
      alvo: 10,
      fracao: 0,
      cumprido: false,
    });
    expect(requisito(Number.NaN, 10)).toEqual({
      atual: 0,
      alvo: 10,
      fracao: 0,
      cumprido: false,
    });
    expect(requisito(Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY)).toEqual({
      atual: 0,
      alvo: 0,
      fracao: 0,
      cumprido: false,
    });
    expect(requisito(5, Number.NaN)).toEqual({
      atual: 5,
      alvo: 0,
      fracao: 0,
      cumprido: false,
    });
  });
});

describe("montarVisoes", () => {
  test("resolve conjunto do catalogo e preenche fallback para codigo ausente", () => {
    const progressao = criarProgressaoConstelacoes({
      constelacoes: [
        criarConstelacao({
          insigniasDoConjunto: ["BADGE_FIRST_LIGHT", "BADGE_DESCONHECIDA", "BADGE_FIRST_ORBIT"],
        }),
      ],
    });

    const [visao] = montarVisoes(progressao);
    expect(visao.conjunto).toEqual([
      {
        codigo: "BADGE_FIRST_LIGHT",
        nome: "First Light",
        icone: "/progression/insignias/badge-first-light.svg",
        desbloqueada: true,
      },
      {
        codigo: "BADGE_DESCONHECIDA",
        nome: "BADGE_DESCONHECIDA",
        icone: null,
        desbloqueada: false,
      },
      {
        codigo: "BADGE_FIRST_ORBIT",
        nome: "First Orbit",
        icone: "/progression/insignias/badge-first-orbit.svg",
        desbloqueada: false,
      },
    ]);
    expect(Array.from(visao.pontosAcesos)).toEqual(["BADGE_FIRST_LIGHT"]);
  });

  test("marca perfeita apenas quando todas as insignias do conjunto estao desbloqueadas", () => {
    const tresAcesas = criarProgressaoConstelacoes({
      insignias: [
        criarInsignia({ codigo: "BADGE_FIRST_LIGHT", desbloqueada: true }),
        criarInsignia({ codigo: "BADGE_FIRST_ORBIT", desbloqueada: true }),
        criarInsignia({ codigo: "BADGE_COOLING_NEBULA", desbloqueada: true }),
      ],
      constelacoes: [
        criarConstelacao({ desbloqueada: true, desbloqueadoEm: "2026-12-03T12:00:00Z" }),
      ],
    });
    expect(montarVisoes(tresAcesas)[0].perfeita).toBe(true);
    expect(Array.from(montarVisoes(tresAcesas)[0].pontosAcesos)).toEqual([
      "BADGE_COOLING_NEBULA",
      "BADGE_FIRST_LIGHT",
      "BADGE_FIRST_ORBIT",
    ]);

    const duasAcesas = criarProgressaoConstelacoes({
      insignias: [
        criarInsignia({ codigo: "BADGE_FIRST_LIGHT", desbloqueada: true }),
        criarInsignia({ codigo: "BADGE_FIRST_ORBIT", desbloqueada: true }),
        criarInsignia({ codigo: "BADGE_COOLING_NEBULA", desbloqueada: false }),
      ],
      constelacoes: [criarConstelacao({ desbloqueada: true })],
    });
    expect(montarVisoes(duasAcesas)[0].perfeita).toBe(false);

    const conjuntoVazio = criarProgressaoConstelacoes({
      constelacoes: [criarConstelacao({ insigniasDoConjunto: [] })],
    });
    expect(montarVisoes(conjuntoVazio)[0].perfeita).toBe(false);
  });

  test("permite constelacao perfeita mesmo antes de atingir desbloqueada", () => {
    const progressao = criarProgressaoConstelacoes({
      insignias: [
        criarInsignia({ codigo: "BADGE_FIRST_LIGHT", desbloqueada: true }),
        criarInsignia({ codigo: "BADGE_FIRST_ORBIT", desbloqueada: true }),
        criarInsignia({ codigo: "BADGE_COOLING_NEBULA", desbloqueada: true }),
      ],
      constelacoes: [
        criarConstelacao({
          estrelas: 3,
          estrelasAlvo: 10,
          insignias: 3,
          insigniasAlvo: 2,
          desbloqueada: false,
          desbloqueadoEm: null,
        }),
      ],
    });

    const [visao] = montarVisoes(progressao);
    expect(visao.constelacao.desbloqueada).toBe(false);
    expect(visao.perfeita).toBe(true);
  });

  test("destaca The First Firmament como primeiraMeta apenas enquanto bloqueada", () => {
    const bloqueada = montarVisoes(
      criarProgressaoConstelacoes({
        constelacoes: [criarConstelacao({ codigo: CODIGO_PRIMEIRA_META, desbloqueada: false })],
      }),
    );
    expect(bloqueada[0].primeiraMeta).toBe(true);

    const desbloqueada = montarVisoes(
      criarProgressaoConstelacoes({
        constelacoes: [
          criarConstelacao({
            codigo: CODIGO_PRIMEIRA_META,
            desbloqueada: true,
            desbloqueadoEm: "2026-12-03T12:00:00Z",
          }),
        ],
      }),
    );
    expect(desbloqueada[0].primeiraMeta).toBe(false);
  });

  test("ordena primeiraMeta primeiro e depois estrelasAlvo crescente mantendo estabilidade", () => {
    const entrada = [
      criarConstelacao({ codigo: "THE_CELESTIAL_ARCHIVE", nome: "The Celestial Archive", estrelasAlvo: 150 }),
      criarConstelacao({ codigo: "THE_EMBERWING", nome: "The Emberwing", estrelasAlvo: 100 }),
      criarConstelacao({ codigo: "THE_STARFORGE", nome: "The Starforge", estrelasAlvo: 100 }),
      criarConstelacao({ codigo: "THE_ETERNAL_COMPASS", nome: "The Eternal Compass", estrelasAlvo: 5 }),
      criarConstelacao({
        codigo: CODIGO_PRIMEIRA_META,
        nome: "The First Firmament",
        estrelasAlvo: 10,
        desbloqueada: false,
      }),
    ];
    const copiaCodigos = entrada.map((item) => item.codigo);

    const ordenadas = montarVisoes(criarProgressaoConstelacoes({ constelacoes: entrada }));

    expect(ordenadas.map((item) => item.constelacao.codigo)).toEqual([
      CODIGO_PRIMEIRA_META,
      "THE_ETERNAL_COMPASS",
      "THE_EMBERWING",
      "THE_STARFORGE",
      "THE_CELESTIAL_ARCHIVE",
    ]);
    expect(entrada.map((item) => item.codigo)).toEqual(copiaCodigos);
  });
});

describe("resumoPrimeiraMeta e textoPrimeiraMeta", () => {
  test("extrai nome, alvos e nomes do conjunto a partir do payload quando ha primeira meta", () => {
    const visoes = montarVisoes(
      criarProgressaoConstelacoes({
        estrelasForjadas: 0,
        constelacoes: [
          criarConstelacao({
            codigo: "THE_STARFORGE",
            nome: "The Starforge",
            estrelasAlvo: 50,
            insigniasAlvo: 3,
          }),
          criarConstelacao({
            codigo: CODIGO_PRIMEIRA_META,
            nome: "The First Firmament",
            estrelasAlvo: 12,
            insigniasAlvo: 2,
            insigniasDoConjunto: ["BADGE_FIRST_LIGHT", "BADGE_FIRST_ORBIT", "BADGE_COOLING_NEBULA"],
            desbloqueada: false,
          }),
        ],
      }),
    );

    expect(resumoPrimeiraMeta(visoes)).toEqual({
      nome: "The First Firmament",
      estrelasAlvo: 12,
      insigniasAlvo: 2,
      nomesConjunto: ["First Light", "First Orbit", "Cooling Nebula"],
    });
  });

  test("retorna null quando nao ha primeira meta bloqueada", () => {
    const visoes = montarVisoes(
      criarProgressaoConstelacoes({
        constelacoes: [
          criarConstelacao({
            codigo: CODIGO_PRIMEIRA_META,
            desbloqueada: true,
            desbloqueadoEm: "2026-12-03T12:00:00Z",
          }),
        ],
      }),
    );

    expect(resumoPrimeiraMeta(visoes)).toBeNull();
    expect(resumoPrimeiraMeta([])).toBeNull();
  });

  test("formata texto da primeira meta com nomes, sem nomes e no singular", () => {
    expect(
      textoPrimeiraMeta({
        nome: "The First Firmament",
        estrelasAlvo: 10,
        insigniasAlvo: 2,
        nomesConjunto: ["Cooling Nebula", "First Light", "First Orbit"],
      }),
    ).toBe(
      "Cada estrela forjada acende um pouco do mapa. Comece pela The First Firmament: forje 10 estrelas e desbloqueie 2 de 3 insígnias do conjunto (Cooling Nebula, First Light, First Orbit).",
    );

    expect(
      textoPrimeiraMeta({
        nome: "The First Firmament",
        estrelasAlvo: 1,
        insigniasAlvo: 1,
        nomesConjunto: ["First Light"],
      }),
    ).toBe(
      "Cada estrela forjada acende um pouco do mapa. Comece pela The First Firmament: forje 1 estrela e desbloqueie 1 de 1 insígnia do conjunto (First Light).",
    );

    expect(
      textoPrimeiraMeta({
        nome: "The First Firmament",
        estrelasAlvo: 1,
        insigniasAlvo: 1,
        nomesConjunto: [],
      }),
    ).toBe(
      "Cada estrela forjada acende um pouco do mapa. Comece pela The First Firmament: forje 1 estrela e desbloqueie 1 insígnia do conjunto.",
    );

    expect(
      textoPrimeiraMeta({
        nome: "The First Firmament",
        estrelasAlvo: 10,
        insigniasAlvo: 2,
        nomesConjunto: [],
      }),
    ).toBe(
      "Cada estrela forjada acende um pouco do mapa. Comece pela The First Firmament: forje 10 estrelas e desbloqueie 2 insígnias do conjunto.",
    );
  });
});

describe("caminhoConstelacaoSeguro", () => {
  test("aceita caminhos oficiais de constelacoes", () => {
    for (const arquivo of SVGS_CONSTELACOES) {
      const caminho = `/progression/constelacoes/${arquivo}`;
      expect(caminhoConstelacaoSeguro(caminho)).toBe(caminho);
    }
  });

  test.each([
    null,
    undefined,
    "",
    "/progression/constelacoes/",
    "/progression/constelacoes/.svg",
    "/progression/constelacoes/../insignias/badge-first-light.svg",
    "/progression/constelacoes/..\\segredo.svg",
    "/progression/constelacoes/sub/the-starforge.svg",
    "/progression/insignias/badge-first-light.svg",
    "/progression/constelacoes/the-starforge.png",
    "/progression/constelacoes/the-starforge.svg?x=1",
    "/progression/constelacoes/the-starforge.svg#a",
    "https://cdn.exemplo.test/progression/constelacoes/the-starforge.svg",
  ])("rejeita caminho invalido %j", (caminho) => {
    expect(caminhoConstelacaoSeguro(caminho)).toBeNull();
  });
});

describe("svgSeguro", () => {
  test("aceita todos os SVGs reais de constelacoes do repositorio", () => {
    for (const arquivo of SVGS_CONSTELACOES) {
      const caminho = new URL(`../../../public/progression/constelacoes/${arquivo}`, import.meta.url);
      const conteudo = readFileSync(caminho, "utf8");
      expect(svgSeguro(conteudo)).toBe(true);
    }
  });

  test.each([
    ["nao comeca com svg", "<html><body>oi</body></html>"],
    ["tag semelhante a svg", "<svgfoo xmlns=\"http://www.w3.org/2000/svg\"></svgfoo>"],
    ["script minusculo", "<svg><script>alert(1)</script></svg>"],
    ["script maiusculo", "<svg><SCRIPT>alert(1)</SCRIPT></svg>"],
    ["foreignObject", "<svg><foreignObject><div>x</div></foreignObject></svg>"],
    ["href", "<svg><a href=\"javascript:alert(1)\"></a></svg>"],
    ["xlink:href", "<svg><use xlink:href=\"#x\"/></svg>"],
    ["url(", "<svg><rect fill=\"url(#grad)\"/></svg>"],
    ["evento inline", "<svg onload=\"alert(1)\"></svg>"],
    ["evento inline com espaco", "<svg onclick = \"alert(1)\"></svg>"],
  ])("rejeita padrao proibido (%s)", (_caso, markup) => {
    expect(svgSeguro(markup)).toBe(false);
  });

  test("nao gera falso positivo para atributo com on no meio do nome", () => {
    expect(svgSeguro("<svg viewBox=\"0 0 200 200\"><circle data-constelacao=\"x\" r=\"5\"/></svg>")).toBe(true);
  });
});

describe("isConstelacaoProgresso", () => {
  test("aceita objeto valido com campos preenchidos ou nulos", () => {
    expect(isConstelacaoProgresso(criarConstelacao())).toBe(true);
    expect(
      isConstelacaoProgresso(
        criarConstelacao({
          descricao: null,
          assetSvg: null,
          desbloqueada: true,
          desbloqueadoEm: "2026-12-03T12:00:00Z",
        }),
      ),
    ).toBe(true);
  });

  test("rejeita campo faltando, numero nao finito e insigniasDoConjunto invalido", () => {
    const semNome: Record<string, unknown> = { ...criarConstelacao() };
    delete semNome.nome;
    expect(isConstelacaoProgresso(semNome)).toBe(false);

    expect(isConstelacaoProgresso(criarConstelacao({ estrelas: Number.NaN }))).toBe(false);
    expect(isConstelacaoProgresso(criarConstelacao({ estrelasAlvo: Number.POSITIVE_INFINITY }))).toBe(false);
    expect(
      isConstelacaoProgresso({
        ...criarConstelacao(),
        insigniasDoConjunto: ["BADGE_FIRST_LIGHT", 42],
      }),
    ).toBe(false);
    expect(
      isConstelacaoProgresso({
        ...criarConstelacao(),
        insigniasDoConjunto: "BADGE_FIRST_LIGHT",
      }),
    ).toBe(false);
    expect(isConstelacaoProgresso(null)).toBe(false);
    expect(isConstelacaoProgresso([])).toBe(false);
  });
});

describe("buscarConstelacoes", () => {
  beforeEach(() => {
    setAccessToken("token-teste");
  });

  afterEach(() => {
    mock.restore();
    setAccessToken(null);
  });

  test("faz uma unica chamada a /v1/me/progressao e retorna constelacoes validadas", async () => {
    const constelacao = criarConstelacao();
    const insignia = criarInsignia();
    const fetchSpy = spyOn(globalThis, "fetch").mockResolvedValueOnce(
      Response.json({
        nivel: 2,
        patente: { codigo: "STARGAZER", nome: "Stargazer", imagemTitulo: "/progression/patentes/stargazer.svg" },
        xpTotal: 75,
        xpAtual: 25,
        xpDoProximoNivel: 125,
        xpParaProximoNivel: 50,
        estrelasForjadas: 4,
        segundosEmOrbit: 6000,
        horasEmOrbit: 1.67,
        orbitAtual: 2,
        insignias: [insignia],
        constelacoes: [constelacao],
      }),
    );

    const resultado = await buscarConstelacoes();

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(resultado).toEqual({
      estrelasForjadas: 4,
      insignias: [insignia],
      constelacoes: [constelacao],
    });
  });

  test("rejeita resposta sem constelacoes validas com ApiError", async () => {
    spyOn(globalThis, "fetch").mockResolvedValueOnce(
      Response.json({
        nivel: 1,
        patente: { codigo: "STARGAZER", nome: "Stargazer", imagemTitulo: null },
        xpTotal: 0,
        xpAtual: 0,
        xpDoProximoNivel: 50,
        xpParaProximoNivel: 50,
        estrelasForjadas: 0,
        segundosEmOrbit: 0,
        orbitAtual: 0,
        insignias: [],
        constelacoes: [{ codigo: "INVALIDA" }],
      }),
    );

    await expect(buscarConstelacoes()).rejects.toThrow(ApiError);
  });
});

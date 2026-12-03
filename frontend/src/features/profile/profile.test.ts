import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from "bun:test";
import { setAccessToken } from "../auth/tokenStore";
import {
  AVATARES_PRESET,
  CODIGO_PRIMEIRA_INSIGNIA,
  assetProgressaoSeguro,
  avatarPreset,
  estadoXp,
  formatarDataDesbloqueio,
  formatarOrbit,
  formatarTempoOrbit,
  fracaoInsignia,
  iniciais,
  montarPatchPerfil,
  ordenarInsigniasPrimeiroDia,
  rotuloProgressoInsignia,
  validarPerfil,
} from "./profile";
import { isPerfil, isProgressao } from "./profileApi";
import type { InsigniaProgresso, Perfil, Progressao } from "./profileApi";

function criarPerfil(parcial: Partial<Perfil> = {}): Perfil {
  return {
    usuarioId: "00000000-0000-0000-0000-000000000001",
    nomeExibido: "Ana Silva",
    avatar: AVATARES_PRESET[0].valor,
    bio: "Foco diário",
    fusoHorario: "America/Sao_Paulo",
    xpTotal: 320,
    ...parcial,
  };
}

function criarProgressao(parcial: Partial<Progressao> = {}): Progressao {
  return {
    nivel: 5,
    patente: {
      codigo: "OBSERVADOR",
      nome: "Observador",
      imagemTitulo: "/progression/patentes/observador.svg",
    },
    xpTotal: 450,
    xpAtual: 150,
    xpDoProximoNivel: 600,
    xpParaProximoNivel: 150,
    estrelasForjadas: 12,
    segundosEmOrbit: 18000,
    orbitAtual: 4,
    insignias: [
      {
        codigo: "PRIMEIRA_ESTRELA",
        nome: "Primeira Estrela",
        descricao: "Conclua seu primeiro foco.",
        icone: "/progression/insignias/primeira-estrela.svg",
        progresso: 1,
        alvo: 1,
        desbloqueada: true,
        desbloqueadoEm: "2026-12-03T02:30:00Z",
      },
    ],
    constelacoes: [
      {
        codigo: "THE_FIRST_FIRMAMENT",
        nome: "The First Firmament",
        assetSvg: "/progression/constelacoes/the-first-firmament.svg",
        desbloqueada: false,
      },
    ],
    ...parcial,
  };
}

describe("estadoXp", () => {
  test("calcula progresso no meio do nivel", () => {
    expect(
      estadoXp({
        nivel: 5,
        xpTotal: 450,
        xpAtual: 150,
        xpDoProximoNivel: 600,
        xpParaProximoNivel: 150,
      }),
    ).toEqual({
      teto: false,
      atual: 150,
      total: 300,
      faltam: 150,
      proximoNivel: 6,
      fracao: 0.5,
    });
  });

  test("calcula inicio do nivel com xpAtual igual a zero", () => {
    expect(
      estadoXp({
        nivel: 1,
        xpTotal: 0,
        xpAtual: 0,
        xpDoProximoNivel: 100,
        xpParaProximoNivel: 100,
      }),
    ).toEqual({
      teto: false,
      atual: 0,
      total: 100,
      faltam: 100,
      proximoNivel: 2,
      fracao: 0,
    });
  });

  test("retorna estado de teto quando proximo nivel e nulo", () => {
    expect(
      estadoXp({
        nivel: 60,
        xpTotal: 99999,
        xpAtual: 500,
        xpDoProximoNivel: null,
        xpParaProximoNivel: null,
      }),
    ).toEqual({ teto: true, xpTotal: 99999 });

    expect(
      estadoXp({
        nivel: 60,
        xpTotal: 99999,
        xpAtual: 500,
        xpDoProximoNivel: null,
        xpParaProximoNivel: 0,
      }),
    ).toEqual({ teto: true, xpTotal: 99999 });
  });

  test("evita divisao por zero quando total e zero", () => {
    expect(
      estadoXp({
        nivel: 10,
        xpTotal: 1000,
        xpAtual: 0,
        xpDoProximoNivel: 1000,
        xpParaProximoNivel: 0,
      }),
    ).toEqual({
      teto: false,
      atual: 0,
      total: 0,
      faltam: 0,
      proximoNivel: 11,
      fracao: 0,
    });
  });

  test("aplica clamp quando fracao excede 1", () => {
    expect(
      estadoXp({
        nivel: 10,
        xpTotal: 1150,
        xpAtual: 150,
        xpDoProximoNivel: 1100,
        xpParaProximoNivel: -50,
      }),
    ).toEqual({
      teto: false,
      atual: 150,
      total: 100,
      faltam: 0,
      proximoNivel: 11,
      fracao: 1,
    });
  });
});

describe("rotuloProgressoInsignia e fracaoInsignia", () => {
  test("calcula progresso normal", () => {
    expect(rotuloProgressoInsignia({ progresso: 3, alvo: 10 })).toBe("3 / 10");
    expect(fracaoInsignia({ progresso: 3, alvo: 10 })).toBe(0.3);
  });

  test("limita exibicao e fracao quando progresso supera o alvo", () => {
    expect(rotuloProgressoInsignia({ progresso: 14, alvo: 10 })).toBe("10 / 10");
    expect(fracaoInsignia({ progresso: 14, alvo: 10 })).toBe(1);
  });

  test("trata progresso negativo como zero", () => {
    expect(rotuloProgressoInsignia({ progresso: -4, alvo: 10 })).toBe("0 / 10");
    expect(fracaoInsignia({ progresso: -4, alvo: 10 })).toBe(0);
  });

  test("trata alvo zero sem NaN", () => {
    expect(rotuloProgressoInsignia({ progresso: 5, alvo: 0 })).toBe("0 / 0");
    expect(fracaoInsignia({ progresso: 5, alvo: 0 })).toBe(0);
  });
});

describe("ordenarInsigniasPrimeiroDia", () => {
  function criarInsignia(codigo: string, desbloqueada = false): InsigniaProgresso {
    return {
      codigo,
      nome: codigo,
      descricao: null,
      icone: null,
      progresso: desbloqueada ? 1 : 0,
      alvo: 1,
      desbloqueada,
      desbloqueadoEm: desbloqueada ? "2026-12-03T12:00:00Z" : null,
    };
  }

  test("move First Light para o inicio quando nenhuma insignia esta desbloqueada sem mutar entrada", () => {
    const entrada = [
      criarInsignia("BADGE_FIRST_ORBIT"),
      criarInsignia(CODIGO_PRIMEIRA_INSIGNIA),
      criarInsignia("BADGE_COOLING_NEBULA"),
    ];
    const codigosOriginais = entrada.map((item) => item.codigo);

    const ordenadas = ordenarInsigniasPrimeiroDia(entrada);

    expect(ordenadas.map((item) => item.codigo)).toEqual([
      CODIGO_PRIMEIRA_INSIGNIA,
      "BADGE_FIRST_ORBIT",
      "BADGE_COOLING_NEBULA",
    ]);
    expect(entrada.map((item) => item.codigo)).toEqual(codigosOriginais);
    expect(ordenadas).not.toBe(entrada);
  });

  test("mantem ordem original quando ja existe alguma insignia desbloqueada", () => {
    const entrada = [
      criarInsignia("BADGE_FIRST_ORBIT", true),
      criarInsignia(CODIGO_PRIMEIRA_INSIGNIA, false),
      criarInsignia("BADGE_COOLING_NEBULA", false),
    ];

    const ordenadas = ordenarInsigniasPrimeiroDia(entrada);

    expect(ordenadas.map((item) => item.codigo)).toEqual([
      "BADGE_FIRST_ORBIT",
      CODIGO_PRIMEIRA_INSIGNIA,
      "BADGE_COOLING_NEBULA",
    ]);
    expect(ordenadas).not.toBe(entrada);
  });

  test("mantem ordem original quando First Light nao esta na lista", () => {
    const entrada = [
      criarInsignia("BADGE_FIRST_ORBIT"),
      criarInsignia("BADGE_COOLING_NEBULA"),
    ];

    const ordenadas = ordenarInsigniasPrimeiroDia(entrada);

    expect(ordenadas.map((item) => item.codigo)).toEqual([
      "BADGE_FIRST_ORBIT",
      "BADGE_COOLING_NEBULA",
    ]);
    expect(ordenadas).not.toBe(entrada);
  });
});

describe("avatarPreset e assetProgressaoSeguro", () => {
  test("aceita apenas os 6 presets oficiais", () => {
    for (const preset of AVATARES_PRESET) {
      expect(avatarPreset(preset.valor)).toBe(preset.valor);
    }
    expect(AVATARES_PRESET).toHaveLength(6);
  });

  test("rejeita vazio, nulo, URL externa e path traversal", () => {
    expect(avatarPreset("")).toBeNull();
    expect(avatarPreset(null)).toBeNull();
    expect(avatarPreset(undefined)).toBeNull();
    expect(avatarPreset("https://exemplo.test/avatar.svg")).toBeNull();
    expect(avatarPreset("/progression/constelacoes/../the-starforge.svg")).toBeNull();
    expect(avatarPreset("/progression/outro.svg")).toBeNull();
  });

  test("valida caminho de asset em /progression/", () => {
    expect(assetProgressaoSeguro("/progression/insignias/estrela.svg")).toBe("/progression/insignias/estrela.svg");
    expect(assetProgressaoSeguro("/progression/../segredo.svg")).toBeNull();
    expect(assetProgressaoSeguro("https://cdn.exemplo.test/a.svg")).toBeNull();
    expect(assetProgressaoSeguro("/progression/")).toBeNull();
    expect(assetProgressaoSeguro(null)).toBeNull();
  });
});

describe("iniciais", () => {
  test("extrai primeira e ultima iniciais", () => {
    expect(iniciais("Ana Silva")).toBe("AS");
    expect(iniciais("Ana Clara de Souza")).toBe("AS");
  });

  test("ignora espacos excedentes e trata nome unico", () => {
    expect(iniciais("   Carlos   Eduardo   ")).toBe("CE");
    expect(iniciais("  Luna  ")).toBe("L");
  });

  test("retorna interrogacao para nome vazio", () => {
    expect(iniciais("")).toBe("?");
    expect(iniciais("    ")).toBe("?");
  });

  test("preserva acentos em maiusculas", () => {
    expect(iniciais("átila érico")).toBe("ÁÉ");
    expect(iniciais("êxito")).toBe("Ê");
  });
});

describe("validarPerfil", () => {
  test("rejeita nome vazio ou apenas espacos", () => {
    expect(validarPerfil({ nomeExibido: "", bio: "", avatar: "" }).nomeExibido).toBe("Informe o nome exibido.");
    expect(validarPerfil({ nomeExibido: "   ", bio: "", avatar: "" }).nomeExibido).toBe("Informe o nome exibido.");
  });

  test("respeita limite de 50 caracteres no nome apos trim", () => {
    expect(validarPerfil({ nomeExibido: `  ${"a".repeat(50)}  `, bio: "", avatar: "" })).toEqual({});
    expect(validarPerfil({ nomeExibido: "a".repeat(51), bio: "", avatar: "" }).nomeExibido).toBe(
      "Use um nome de até 50 caracteres.",
    );
  });

  test("respeita limite de 280 caracteres na bio", () => {
    expect(validarPerfil({ nomeExibido: "Ana", bio: "b".repeat(280), avatar: "" })).toEqual({});
    expect(validarPerfil({ nomeExibido: "Ana", bio: "b".repeat(281), avatar: "" }).bio).toBe(
      "Use uma bio de até 280 caracteres.",
    );
  });

  test("rejeita avatar fora da lista de presets", () => {
    expect(validarPerfil({ nomeExibido: "Ana", bio: "", avatar: "https://exemplo.test/a.png" }).avatar).toBe(
      "Escolha um avatar da lista.",
    );
    expect(validarPerfil({ nomeExibido: "Ana", bio: "", avatar: AVATARES_PRESET[2].valor })).toEqual({});
  });
});

describe("montarPatchPerfil", () => {
  test("retorna objeto vazio quando nada mudou", () => {
    const original = criarPerfil();
    expect(
      montarPatchPerfil(original, {
        nomeExibido: "Ana Silva",
        bio: "Foco diário",
        avatar: AVATARES_PRESET[0].valor,
      }),
    ).toEqual({});
  });

  test("envia nome trimado apenas quando difere do original", () => {
    const original = criarPerfil({ nomeExibido: "Ana" });
    expect(
      montarPatchPerfil(original, {
        nomeExibido: "  Ana  ",
        bio: "Foco diário",
        avatar: AVATARES_PRESET[0].valor,
      }),
    ).toEqual({});
    expect(
      montarPatchPerfil(original, {
        nomeExibido: "  Ana Clara  ",
        bio: "Foco diário",
        avatar: AVATARES_PRESET[0].valor,
      }),
    ).toEqual({ nomeExibido: "Ana Clara" });
  });

  test("envia string vazia ao limpar bio ou voltar avatar para iniciais", () => {
    const original = criarPerfil({ bio: "Estudando", avatar: AVATARES_PRESET[1].valor });
    expect(
      montarPatchPerfil(original, {
        nomeExibido: original.nomeExibido,
        bio: "   ",
        avatar: "",
      }),
    ).toEqual({ bio: "", avatar: "" });
  });

  test("normaliza bio e avatar nulos do original como string vazia", () => {
    const original = criarPerfil({ bio: null, avatar: null });
    expect(
      montarPatchPerfil(original, {
        nomeExibido: original.nomeExibido,
        bio: "",
        avatar: "",
      }),
    ).toEqual({});
  });

  test("nao envia avatar quando original tem valor legado e rascunho permanece em iniciais", () => {
    const original = criarPerfil({ avatar: "https://legado.exemplo.test/foto.png" });
    expect(
      montarPatchPerfil(original, {
        nomeExibido: original.nomeExibido,
        bio: original.bio ?? "",
        avatar: "",
      }),
    ).toEqual({});
  });
});

describe("formatarDataDesbloqueio", () => {
  test("respeita o fuso horario ao formatar data", () => {
    expect(formatarDataDesbloqueio("2026-12-03T02:30:00Z", "America/Sao_Paulo")).toBe("02/12/2026");
    expect(formatarDataDesbloqueio("2026-12-03T02:30:00Z", "UTC")).toBe("03/12/2026");
  });

  test("nao lanca erro quando fuso horario e invalido", () => {
    const resultado = formatarDataDesbloqueio("2026-12-03T12:00:00Z", "Fuso/Invalido");
    expect(resultado).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
  });

  test("retorna travessao para ISO invalido ou vazio", () => {
    expect(formatarDataDesbloqueio("data-invalida", "UTC")).toBe("—");
    expect(formatarDataDesbloqueio("", "UTC")).toBe("—");
  });
});

describe("formatarTempoOrbit e formatarOrbit", () => {
  test.each([
    [-10, "0h 00min"],
    [NaN, "0h 00min"],
    [Infinity, "0h 00min"],
    [0, "0h 00min"],
    [59, "0h 00min"],
    [60, "0h 01min"],
    [1500, "0h 25min"],
    [3600, "1h 00min"],
    [5460, "1h 31min"],
  ])("formata %p segundos como %s", (segundos, esperado) => {
    expect(formatarTempoOrbit(segundos)).toBe(esperado);
  });

  test("formata contagem de dias em orbit", () => {
    expect(formatarOrbit(0)).toBe("Sem orbit ativa");
    expect(formatarOrbit(-2)).toBe("Sem orbit ativa");
    expect(formatarOrbit(1)).toBe("1 dia");
    expect(formatarOrbit(7)).toBe("7 dias");
  });
});

describe("isProgressao e isPerfil", () => {
  test("aceita payload completo e ignora horasEmOrbit e campos extras de constelacoes", () => {
    const payload = {
      ...criarProgressao(),
      horasEmOrbit: 5.0,
      constelacoes: [
        {
          codigo: "THE_FIRST_FIRMAMENT",
          nome: "The First Firmament",
          descricao: "Desc",
          assetSvg: "/progression/constelacoes/the-first-firmament.svg",
          estrelas: 12,
          estrelasAlvo: 10,
          insignias: 2,
          insigniasAlvo: 2,
          desbloqueada: true,
          desbloqueadoEm: "2026-12-03T02:30:00Z",
        },
      ],
    };
    expect(isProgressao(payload)).toBe(true);
  });

  test("aceita teto de nivel com campos de proximo nivel nulos", () => {
    expect(
      isProgressao(
        criarProgressao({
          nivel: 60,
          xpDoProximoNivel: null,
          xpParaProximoNivel: null,
        }),
      ),
    ).toBe(true);
  });

  test("rejeita campo obrigatorio faltando ou insignia malformada", () => {
    const semNivel: Record<string, unknown> = { ...criarProgressao() };
    delete semNivel.nivel;
    expect(isProgressao(semNivel)).toBe(false);

    const insigniaInvalida = criarProgressao({
      insignias: [
        {
          codigo: "X",
          nome: "Teste",
          descricao: null,
          icone: null,
          progresso: Number.NaN,
          alvo: 1,
          desbloqueada: false,
          desbloqueadoEm: null,
        },
      ],
    });
    expect(isProgressao(insigniaInvalida)).toBe(false);
    expect(isProgressao({ ...criarProgressao(), constelacoes: [{ codigo: "CONST_1" }] })).toBe(false);
    expect(isProgressao(null)).toBe(false);
  });

  test("valida payload de perfil", () => {
    expect(isPerfil(criarPerfil())).toBe(true);
    expect(isPerfil(criarPerfil({ avatar: null, bio: null }))).toBe(true);
    expect(isPerfil({ usuarioId: "1" })).toBe(false);
  });
});

describe("perfilStore", () => {
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  let storage: Map<string, string>;

  beforeEach(() => {
    setAccessToken(null);
    storage = new Map();
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: {
        getItem: (name: string) => storage.get(name) ?? null,
        setItem: (name: string, value: string) => storage.set(name, value),
        removeItem: (name: string) => storage.delete(name),
      },
    });
  });

  afterEach(() => {
    mock.restore();
    setAccessToken(null);
    if (originalStorage) Object.defineProperty(globalThis, "localStorage", originalStorage);
    else Reflect.deleteProperty(globalThis, "localStorage");
  });

  test("limpa perfil no logout e evita dados do usuario anterior no proximo login", async () => {
    const session = await import("../auth/session");
    const store = await import("./perfilStore");

    const perfilA = criarPerfil({ usuarioId: "user-a", nomeExibido: "Usuária A" });
    const perfilB = criarPerfil({ usuarioId: "user-b", nomeExibido: "Usuário B" });

    spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ accessToken: "a1", refreshToken: "r1" }))
      .mockResolvedValueOnce(Response.json(perfilA))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(Response.json({ accessToken: "a2", refreshToken: "r2" }))
      .mockResolvedValueOnce(Response.json(perfilB))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    await session.login("a@example.test", "senha123");
    await store.carregarPerfil();
    expect(store.getPerfilState()).toEqual({ status: "ready", perfil: perfilA, erro: null });

    await session.logout();
    expect(store.getPerfilState()).toEqual({ status: "idle", perfil: null, erro: null });

    store.definirPerfil(perfilA);
    expect(store.getPerfilState()).toEqual({ status: "idle", perfil: null, erro: null });

    await session.login("b@example.test", "senha123");
    await store.carregarPerfil();
    expect(store.getPerfilState()).toEqual({ status: "ready", perfil: perfilB, erro: null });

    await session.logout();
  });

  test("registra erro sem travar nova tentativa manual", async () => {
    const session = await import("../auth/session");
    const store = await import("./perfilStore");
    const perfil = criarPerfil({ nomeExibido: "Recuperado" });

    spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ accessToken: "a4", refreshToken: "r4" }))
      .mockResolvedValueOnce(Response.json({ detail: "Serviço indisponível." }, { status: 503 }))
      .mockResolvedValueOnce(Response.json(perfil))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    await session.login("d@example.test", "senha123");
    await store.carregarPerfil();
    expect(store.getPerfilState()).toEqual({
      status: "error",
      perfil: null,
      erro: "Serviço indisponível.",
    });

    await store.carregarPerfil();
    expect(store.getPerfilState()).toEqual({
      status: "ready",
      perfil,
      erro: null,
    });

    await session.logout();
  });

  test("definirPerfil invalida GET em voo para evitar sobrescrita atrasada", async () => {
    const session = await import("../auth/session");
    const store = await import("./perfilStore");

    const perfilAntigo = criarPerfil({ nomeExibido: "Antigo" });
    const perfilNovo = criarPerfil({ nomeExibido: "Atualizado" });
    const pendente = Promise.withResolvers<Response>();

    spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ accessToken: "a3", refreshToken: "r3" }))
      .mockImplementationOnce(() => pendente.promise)
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    await session.login("c@example.test", "senha123");
    const carga = store.carregarPerfil();
    store.definirPerfil(perfilNovo);
    pendente.resolve(Response.json(perfilAntigo));
    await carga;

    expect(store.getPerfilState()).toEqual({ status: "ready", perfil: perfilNovo, erro: null });
    await session.logout();
  });
});

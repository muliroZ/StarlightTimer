import { describe, expect, test } from "bun:test";
import { montarQueryHistorico, TAMANHO_PAGINA } from "./historyApi";
import type { SessaoHistorico } from "./historyApi";
import {
  acrescentarPagina,
  agruparPorDia,
  classificarSessao,
  filtroValido,
  formatarDiaLocal,
  formatarDuracao,
  resumoTempos,
} from "./starLog";

function criarSessao(parcial: Partial<SessaoHistorico> = {}): SessaoHistorico {
  return {
    id: "sessao-1",
    tipo: "FOCUS",
    status: "COMPLETED",
    duracaoPlanejada: 1500,
    tempoDeFoco: 1500,
    tempoDePausa: 0,
    diaLocal: "2026-12-03",
    iniciadoEm: "2026-12-03T12:00:00Z",
    terminadoEm: "2026-12-03T12:25:00Z",
    ...parcial,
  };
}

describe("classificarSessao", () => {
  test.each([
    ["FOCUS", "COMPLETED", "estrela"],
    ["SHORT_BREAK", "COMPLETED", "descanso"],
    ["LONG_BREAK", "COMPLETED", "descanso"],
    ["FOCUS", "ABANDONED", "abandonada"],
    ["SHORT_BREAK", "ABANDONED", "abandonada"],
    ["LONG_BREAK", "ABANDONED", "abandonada"],
    ["FOCUS", "RUNNING", "em-andamento"],
    ["FOCUS", "PAUSED", "em-andamento"],
    ["SHORT_BREAK", "RUNNING", "em-andamento"],
  ] as const)("classifica %s com status %s como %s", (tipo, status, esperado) => {
    expect(classificarSessao(criarSessao({ tipo, status }))).toBe(esperado);
  });
});

describe("agruparPorDia", () => {
  test("retorna lista vazia quando nao ha sessoes", () => {
    expect(agruparPorDia([])).toEqual([]);
  });

  test("preserva ordem de chegada, separa dias distintos e nunca gera grupo vazio", () => {
    const s1 = criarSessao({ id: "1", diaLocal: "2026-12-03" });
    const s2 = criarSessao({ id: "2", diaLocal: "2026-12-03" });
    const s3 = criarSessao({ id: "3", diaLocal: "2026-12-01" });

    const grupos = agruparPorDia([s1, s2, s3]);

    expect(grupos).toEqual([
      { diaLocal: "2026-12-03", sessoes: [s1, s2] },
      { diaLocal: "2026-12-01", sessoes: [s3] },
    ]);
    expect(grupos.every((grupo) => grupo.sessoes.length > 0)).toBe(true);
  });

  test("consolida mesmo diaLocal intercalado em um unico grupo", () => {
    const s1 = criarSessao({ id: "1", diaLocal: "2026-12-03" });
    const s2 = criarSessao({ id: "2", diaLocal: "2026-12-04" });
    const s3 = criarSessao({ id: "3", diaLocal: "2026-12-03" });

    expect(agruparPorDia([s1, s2, s3])).toEqual([
      { diaLocal: "2026-12-03", sessoes: [s1, s3] },
      { diaLocal: "2026-12-04", sessoes: [s2] },
    ]);
  });
});

describe("acrescentarPagina", () => {
  test("deduplica por id e une mesmo dia atravessando paginas em um unico grupo", () => {
    const pagina0 = [
      criarSessao({ id: "a", diaLocal: "2026-12-03" }),
      criarSessao({ id: "b", diaLocal: "2026-12-02" }),
    ];
    const pagina1 = [
      criarSessao({ id: "b", diaLocal: "2026-12-02" }),
      criarSessao({ id: "c", diaLocal: "2026-12-02" }),
      criarSessao({ id: "d", diaLocal: "2026-12-01" }),
      criarSessao({ id: "d", diaLocal: "2026-12-01" }),
    ];

    const combinadas = acrescentarPagina(pagina0, pagina1);
    expect(combinadas.map((item) => item.id)).toEqual(["a", "b", "c", "d"]);

    const grupos = agruparPorDia(combinadas);
    expect(grupos.map((grupo) => ({ dia: grupo.diaLocal, ids: grupo.sessoes.map((s) => s.id) }))).toEqual([
      { dia: "2026-12-03", ids: ["a"] },
      { dia: "2026-12-02", ids: ["b", "c"] },
      { dia: "2026-12-01", ids: ["d"] },
    ]);
  });
});

describe("formatarDuracao", () => {
  test.each([
    [-5, "0 s"],
    [NaN, "0 s"],
    [Infinity, "0 s"],
    [0, "0 s"],
    [59, "59 s"],
    [60, "1 min"],
    [1500, "25 min"],
    [1112, "18 min 32 s"],
    [3600, "1 h"],
    [3665, "1 h 1 min"],
    [5400, "1 h 30 min"],
  ])("formata %p segundos como %s", (segundos, esperado) => {
    expect(formatarDuracao(segundos)).toBe(esperado);
  });
});

describe("formatarDiaLocal", () => {
  test("formata 2026-12-03 sem voltar para dia 2 independente do fuso", () => {
    const formatado = formatarDiaLocal("2026-12-03");
    expect(formatado).toMatch(/\b3\b/);
    expect(formatado).not.toMatch(/\b2\b/);
    expect(formatado.toLowerCase()).toContain("dez");
    expect(formatado).toContain("2026");
  });

  test("formata virada de ano 2026-01-01 sem deslocar para 2025", () => {
    const formatado = formatarDiaLocal("2026-01-01");
    expect(formatado).toMatch(/\b1\b/);
    expect(formatado).toContain("2026");
    expect(formatado).not.toContain("2025");
  });

  test("retorna string original quando data e invalida", () => {
    expect(formatarDiaLocal("2026-02-30")).toBe("2026-02-30");
    expect(formatarDiaLocal("invalida")).toBe("invalida");
  });
});

describe("montarQueryHistorico", () => {
  test("omite datas vazias e fixa tamanho 20 sem interrogacao inicial", () => {
    expect(TAMANHO_PAGINA).toBe(20);
    expect(montarQueryHistorico(0, {})).toBe("pagina=0&tamanho=20");
    expect(montarQueryHistorico(2, { dataInicio: "", dataFim: "   " })).toBe("pagina=2&tamanho=20");
  });

  test("inclui datas preenchidas na ordem contratada", () => {
    expect(
      montarQueryHistorico(1, { dataInicio: "2026-12-01", dataFim: "2026-12-03" }),
    ).toBe("pagina=1&tamanho=20&dataInicio=2026-12-01&dataFim=2026-12-03");

    expect(
      montarQueryHistorico(0, { dataInicio: "2026-12-01" }),
    ).toBe("pagina=0&tamanho=20&dataInicio=2026-12-01");

    expect(
      montarQueryHistorico(3, { dataFim: "2026-12-03" }),
    ).toBe("pagina=3&tamanho=20&dataFim=2026-12-03");
  });
});

describe("filtroValido", () => {
  test("valida intervalos de data", () => {
    expect(filtroValido({ dataInicio: "2026-12-05", dataFim: "2026-12-03" })).toBe(false);
    expect(filtroValido({ dataInicio: "2026-12-03" })).toBe(true);
    expect(filtroValido({ dataFim: "2026-12-03" })).toBe(true);
    expect(filtroValido({})).toBe(true);
    expect(filtroValido({ dataInicio: "2026-12-03", dataFim: "2026-12-03" })).toBe(true);
    expect(filtroValido({ dataInicio: "2026-12-01", dataFim: "2026-12-03" })).toBe(true);
  });
});

describe("resumoTempos", () => {
  test("formata estrela com planejado, foco e pausa", () => {
    const sessao = criarSessao({
      tipo: "FOCUS",
      status: "COMPLETED",
      duracaoPlanejada: 1500,
      tempoDeFoco: 1500,
      tempoDePausa: 90,
    });
    expect(resumoTempos(sessao)).toBe("planejado 25 min · foco 25 min · pausa 1 min 30 s");
  });

  test("formata abandonada com planejado, foco e pausa", () => {
    const sessao = criarSessao({
      tipo: "FOCUS",
      status: "ABANDONED",
      duracaoPlanejada: 1500,
      tempoDeFoco: 1112,
      tempoDePausa: 0,
    });
    expect(resumoTempos(sessao)).toBe("planejado 25 min · foco 18 min 32 s · pausa 0 s");
  });

  test("formata descanso com duracao sem rotular como foco", () => {
    const sessao = criarSessao({
      tipo: "SHORT_BREAK",
      status: "COMPLETED",
      duracaoPlanejada: 300,
      tempoDeFoco: 300,
      tempoDePausa: 0,
    });
    expect(resumoTempos(sessao)).toBe("planejado 5 min · duração 5 min");
  });

  test("formata em-andamento apenas com planejado", () => {
    expect(
      resumoTempos(criarSessao({ status: "RUNNING", duracaoPlanejada: 1500, tempoDeFoco: 0, tempoDePausa: 0 })),
    ).toBe("planejado 25 min");
    expect(
      resumoTempos(criarSessao({ status: "PAUSED", duracaoPlanejada: 3600, tempoDeFoco: 600, tempoDePausa: 0 })),
    ).toBe("planejado 1 h");
  });
});

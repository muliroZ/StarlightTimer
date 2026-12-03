import { describe, expect, test } from "bun:test";
import { ApiError } from "../../app/shared/api/client";
import type { Anotacao } from "./annotationsApi";
import {
  diaValido,
  lerModo,
  mensagensDeErro,
  notasDoDia,
  ordenarAnotacoes,
  validarConteudo,
} from "./anotacoes";

const SESSAO_UUID = "550e8400-e29b-41d4-a716-446655440000";

function criarAnotacaoFixture(parcial: Partial<Anotacao> = {}): Anotacao {
  return {
    id: "nota-1",
    sessaoId: null,
    conteudo: "Revisar arquitetura",
    dataAnotacao: "2026-12-03",
    criadoEm: "2026-12-03T12:00:00Z",
    atualizadoEm: "2026-12-03T12:00:00Z",
    ...parcial,
  };
}

describe("diaValido", () => {
  test.each([
    "2026-12-03",
    "2026-01-01",
    "2024-02-29",
    "2000-02-29",
    "2026-04-30",
  ])("aceita data válida %s", (valor) => {
    expect(diaValido(valor)).toBe(true);
  });

  test.each([
    "",
    "invalida",
    "2026-2-03",
    "2026-12-3",
    "03-12-2026",
    "2026/12/03",
    "2026-00-10",
    "2026-13-01",
    "2026-04-31",
    "2026-06-31",
    "2026-02-29",
    "1900-02-29",
    "2026-02-30",
  ])("rejeita data inválida %j", (valor) => {
    expect(diaValido(valor)).toBe(false);
  });
});

describe("lerModo", () => {
  test("interpreta modo sessão válido e ignora parâmetros desconhecidos", () => {
    const params = new URLSearchParams(`sessaoId=${SESSAO_UUID}&dia=2026-12-03&extra=1`);
    expect(lerModo(params)).toEqual({
      modo: "sessao",
      sessaoId: SESSAO_UUID,
      dia: "2026-12-03",
    });
  });

  test("interpreta modo dia válido", () => {
    expect(lerModo(new URLSearchParams("data=2026-12-03"))).toEqual({
      modo: "dia",
      data: "2026-12-03",
    });
  });

  test("retorna dia-atual quando não há parâmetros conhecidos", () => {
    expect(lerModo(new URLSearchParams())).toEqual({ modo: "dia-atual" });
    expect(lerModo(new URLSearchParams("origem=topbar"))).toEqual({ modo: "dia-atual" });
  });

  test.each([
    `sessaoId=${SESSAO_UUID}`,
    "sessaoId=nao-e-uuid&dia=2026-12-03",
    `sessaoId=${SESSAO_UUID}&dia=2026-02-30`,
    `sessaoId=${SESSAO_UUID}&dia=2026-12-03&data=2026-12-03`,
    `sessaoId=${SESSAO_UUID}&data=2026-12-03`,
    "data=2026-02-30",
    "data=invalida",
    "sessaoId=",
    "data=",
    "dia=",
    `sessaoId=${SESSAO_UUID}&dia=`,
    "dia=2026-12-03",
    "data=2026-12-03&dia=2026-12-03",
  ])("retorna invalido para query %j", (query) => {
    expect(lerModo(new URLSearchParams(query))).toEqual({ modo: "invalido" });
  });
});

describe("ordenarAnotacoes", () => {
  test("ordena por criadoEm crescente com desempate por id sem mutar entrada", () => {
    const a = criarAnotacaoFixture({ id: "b", criadoEm: "2026-12-03T12:05:00Z" });
    const b = criarAnotacaoFixture({ id: "a", criadoEm: "2026-12-03T12:05:00Z" });
    const c = criarAnotacaoFixture({ id: "c", criadoEm: "2026-12-03T11:59:00Z" });
    const original = [a, b, c];

    const ordenada = ordenarAnotacoes(original);

    expect(ordenada.map((item) => item.id)).toEqual(["c", "a", "b"]);
    expect(original.map((item) => item.id)).toEqual(["b", "a", "c"]);
    expect(ordenada).not.toBe(original);
  });

  test("ordena instante sem fração antes de instante com fração no mesmo segundo", () => {
    const comFracao = criarAnotacaoFixture({ id: "1", criadoEm: "2026-12-03T12:00:00.5Z" });
    const semFracao = criarAnotacaoFixture({ id: "2", criadoEm: "2026-12-03T12:00:00Z" });

    expect(ordenarAnotacoes([comFracao, semFracao]).map((item) => item.id)).toEqual(["2", "1"]);
  });

  test("ordena corretamente dois instantes no mesmo milissegundo com nanossegundos diferentes", () => {
    const maior = criarAnotacaoFixture({ id: "1", criadoEm: "2026-12-03T12:00:00.123456789Z" });
    const menor = criarAnotacaoFixture({ id: "2", criadoEm: "2026-12-03T12:00:00.123000100Z" });

    expect(ordenarAnotacoes([maior, menor]).map((item) => item.id)).toEqual(["2", "1"]);
  });
});

describe("notasDoDia", () => {
  test("mantém apenas notas sem sessaoId", () => {
    const doDia1 = criarAnotacaoFixture({ id: "1", sessaoId: null });
    const deSessao = criarAnotacaoFixture({ id: "2", sessaoId: SESSAO_UUID });
    const doDia2 = criarAnotacaoFixture({ id: "3", sessaoId: null });

    expect(notasDoDia([doDia1, deSessao, doDia2]).map((item) => item.id)).toEqual(["1", "3"]);
  });
});

describe("validarConteudo", () => {
  test("barra vazio ou apenas espaços e quebras de linha", () => {
    expect(validarConteudo("")).toBe("Escreva algo antes de salvar.");
    expect(validarConteudo("   ")).toBe("Escreva algo antes de salvar.");
    expect(validarConteudo("\n\t  \r\n")).toBe("Escreva algo antes de salvar.");
  });

  test("aceita conteúdo com texto", () => {
    expect(validarConteudo("Estudei Spring Security")).toBeNull();
    expect(validarConteudo("  texto com margem  ")).toBeNull();
  });
});

describe("mensagensDeErro", () => {
  test("retorna detail e erros de campo de ApiError 400", () => {
    const erro = new ApiError(400, {
      title: "Erro de validação",
      detail: "Revise os campos informados.",
      erros: [{ campo: "conteudo", mensagem: "O conteúdo da anotação é obrigatório." }],
    });

    expect(mensagensDeErro(erro)).toEqual({
      geral: "Revise os campos informados.",
      campos: [{ campo: "conteudo", mensagem: "O conteúdo da anotação é obrigatório." }],
    });
  });

  test("retorna fallback Dados inválidos para 400 sem ProblemDetail (JSON padrão do Spring)", () => {
    const erroSemCorpo = new ApiError(400, null);
    const erroSpring = new ApiError(400, {
      timestamp: "2026-12-03T12:00:00Z",
      status: 400,
      error: "Bad Request",
      path: "/api/v1/anotacoes",
    });

    expect(mensagensDeErro(erroSemCorpo)).toEqual({
      geral: "Dados inválidos.",
      campos: [],
    });
    expect(mensagensDeErro(erroSpring)).toEqual({
      geral: "Dados inválidos.",
      campos: [],
    });
  });

  test("retorna detail de ApiError 404", () => {
    const erro = new ApiError(404, {
      title: "Recurso não encontrado",
      detail: "Sessao nao encontrada",
    });

    expect(mensagensDeErro(erro)).toEqual({
      geral: "Sessao nao encontrada",
      campos: [],
    });
  });

  test("retorna mensagem genérica para erros não-ApiError", () => {
    expect(mensagensDeErro(new Error("falha interna"))).toEqual({
      geral: "Erro inesperado. Tente novamente.",
      campos: [],
    });
    expect(mensagensDeErro("erro desconhecido")).toEqual({
      geral: "Erro inesperado. Tente novamente.",
      campos: [],
    });
  });
});

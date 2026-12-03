import { describe, expect, test } from "bun:test";
import { problemFieldErrors, problemMessage, readProblem } from "./problem";

describe("readProblem", () => {
  test("reads ProblemDetail and prefers its detail", async () => {
    const body = { title: "Validação", detail: "Fuso horário inválido.", status: 400 };
    const response = Response.json(body, { status: 400, headers: { "Content-Type": "application/problem+json" } });
    const problem = await readProblem(response);
    expect(problem).toEqual(body);
    expect(problemMessage(problem, 400)).toBe(body.detail);
  });

  test("handles the Boot validation response by its fields", async () => {
    const body = { timestamp: "2026-11-28T22:32:31.005Z", status: 400, error: "Bad Request", path: "/api/v1/auth/cadastro" };
    const problem = await readProblem(Response.json(body, { headers: { "Content-Type": "application/problem+json" } }));
    expect(problem).toEqual(body);
    expect(problemMessage(problem, 400)).toBe("Dados inválidos.");
  });

  test.each(["", "not JSON", "null", "[]", '"text"'])("returns null for %j", async (body) => {
    expect(await readProblem(new Response(body))).toBeNull();
  });
});

describe("problemMessage", () => {
  test("uses the title when detail is empty or invalid", async () => {
    const problem = await readProblem(Response.json({ detail: 37, title: "Falha" }));
    expect(problemMessage(problem, 400)).toBe("Falha");
    expect(problemMessage({ detail: "  ", title: "Falha" }, 400)).toBe("Falha");
    expect(problemMessage({ detail: "", title: " " }, 400)).toBe("Dados inválidos.");
  });

  test.each([
    [0, "Sem conexão com o servidor. Verifique sua internet e tente de novo."],
    [400, "Dados inválidos."],
    [401, "Não autenticado."],
    [409, "Conflito."],
    [500, "Erro no servidor. Tente novamente."],
    [502, "Servidor indisponível no momento. Tente de novo em instantes."],
    [503, "Servidor indisponível no momento. Tente de novo em instantes."],
    [504, "Servidor indisponível no momento. Tente de novo em instantes."],
    [599, "Erro no servidor. Tente novamente."],
    [404, "Falha na requisição (HTTP 404)."],
  ])("uses the fallback for HTTP %i", (status, message) => {
    expect(problemMessage(null, status)).toBe(message);
  });

  test("prefers detail and title over 502/503/504 fallbacks", () => {
    expect(problemMessage({ detail: "Em manutenção." }, 503)).toBe("Em manutenção.");
    expect(problemMessage({ title: "Gateway indisponível" }, 502)).toBe("Gateway indisponível");
  });
});

describe("problemFieldErrors", () => {
  test("reads valid erros array and trims field values", () => {
    const problem = {
      title: "Erro de validação",
      erros: [
        { campo: "conteudo", mensagem: "O conteúdo é obrigatório." },
        { campo: " dataAnotacao ", mensagem: " Data inválida. " },
      ],
    };

    expect(problemFieldErrors(problem)).toEqual([
      { campo: "conteudo", mensagem: "O conteúdo é obrigatório." },
      { campo: "dataAnotacao", mensagem: "Data inválida." },
    ]);
  });

  test("returns empty array when problem is null or erros is absent", () => {
    expect(problemFieldErrors(null)).toEqual([]);
    expect(problemFieldErrors({ title: "Falha", status: 400 })).toEqual([]);
  });

  test.each(["texto", 123, {}, null, true])("returns empty array when erros is not an array: %j", (erros) => {
    expect(problemFieldErrors({ erros })).toEqual([]);
  });

  test("ignores malformed or blank items while keeping valid entries", () => {
    const problem = {
      erros: [
        null,
        "invalido",
        42,
        ["campo", "mensagem"],
        { campo: "conteudo" },
        { mensagem: "sem campo" },
        { campo: 123, mensagem: "campo numerico" },
        { campo: "conteudo", mensagem: 456 },
        { campo: "   ", mensagem: "campo em branco" },
        { campo: "conteudo", mensagem: "  " },
        { campo: "conteudo", mensagem: "Válido" },
      ],
    };

    expect(problemFieldErrors(problem)).toEqual([
      { campo: "conteudo", mensagem: "Válido" },
    ]);
  });
});

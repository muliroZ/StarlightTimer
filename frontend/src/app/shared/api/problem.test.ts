import { describe, expect, test } from "bun:test";
import { problemMessage, readProblem } from "./problem";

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
    [0, "Não foi possível conectar ao servidor."],
    [400, "Dados inválidos."],
    [401, "Não autenticado."],
    [409, "Conflito."],
    [500, "Erro no servidor. Tente novamente."],
    [599, "Erro no servidor. Tente novamente."],
    [404, "Falha na requisição (HTTP 404)."],
  ])("uses the fallback for HTTP %i", (status, message) => {
    expect(problemMessage(null, status)).toBe(message);
  });
});

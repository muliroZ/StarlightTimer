import { afterEach, expect, mock, spyOn, test } from "bun:test";
import { defaultTimeZone, validateCadastro, validateLogin } from "./validation";

const valid = { email: "teste@example.test", senha: "senha123", nomeExibido: "Teste", fusoHorario: "America/Recife" };

afterEach(() => mock.restore());

test("validates e-mail format and the 255 character limit at registration", () => {
  expect(validateCadastro({ ...valid, email: "" }).email).toBeDefined();
  expect(validateCadastro({ ...valid, email: "teste@invalido" }).email).toBeDefined();
  expect(validateCadastro({ ...valid, email: "a".repeat(253) + "@b.c" }).email).toBeDefined();
  expect(validateCadastro({ ...valid, email: "a".repeat(251) + "@b.c" }).email).toBeUndefined();
});

test("requires password text and at least eight UTF-16 code units", () => {
  expect(validateCadastro({ ...valid, senha: "        " }).senha).toBe("Informe a senha.");
  expect(validateCadastro({ ...valid, senha: "1234567" }).senha).toBeDefined();
  expect(validateCadastro({ ...valid, senha: "12345678" }).senha).toBeUndefined();
  expect(validateCadastro({ ...valid, senha: "🪐".repeat(4) }).senha).toBeUndefined();
});

test("enforces the 72-byte password limit in UTF-8", () => {
  expect(validateCadastro({ ...valid, senha: "é".repeat(36) }).senha).toBeUndefined();
  expect(validateCadastro({ ...valid, senha: "é".repeat(36) + "a" }).senha).toBeDefined();
});

test("requires a display name of up to 50 characters", () => {
  expect(validateCadastro({ ...valid, nomeExibido: " " }).nomeExibido).toBeDefined();
  expect(validateCadastro({ ...valid, nomeExibido: "a".repeat(51) }).nomeExibido).toBeDefined();
  expect(validateCadastro({ ...valid, nomeExibido: "a".repeat(50) }).nomeExibido).toBeUndefined();
});

test("requires a time zone of up to 40 characters", () => {
  expect(validateCadastro({ ...valid, fusoHorario: " " }).fusoHorario).toBeDefined();
  expect(validateCadastro({ ...valid, fusoHorario: "a".repeat(41) }).fusoHorario).toBeDefined();
  expect(validateCadastro({ ...valid, fusoHorario: "a".repeat(40) }).fusoHorario).toBeUndefined();
});

test("requires both login fields without applying registration limits", () => {
  expect(validateLogin({ email: "", senha: " " })).toEqual({ email: "Informe o e-mail.", senha: "Informe a senha." });
  expect(validateLogin({ email: "teste@local", senha: "123" })).toEqual({});
});

test("uses the browser time zone with a UTC fallback", () => {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  expect(defaultTimeZone()).toBe(zone || "UTC");
  spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({ timeZone: "" });
  expect(defaultTimeZone()).toBe("UTC");
});

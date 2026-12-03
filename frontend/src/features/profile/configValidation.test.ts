import { describe, expect, test } from "bun:test";
import { clampBreakMinutes, clampFocusMinutes, validateConfigForm } from "./configValidation";

describe("configValidation", () => {
  test("bloqueia valores fora da faixa e ajusta passo do foco", () => {
    expect(clampFocusMinutes(10)).toBe(15);
    expect(clampFocusMinutes(120)).toBe(90);
    expect(clampFocusMinutes(27)).toBe(25);
    expect(clampFocusMinutes(28)).toBe(30);

    expect(clampBreakMinutes(1)).toBe(3);
    expect(clampBreakMinutes(20)).toBe(15);
  });

  test("rejeita foco fora do passo de 5 ou pausa fora de 3..15", () => {
    const errors = validateConfigForm({
      focoMinutos: 22,
      pausaMinutos: 2,
      iniciarPausaAuto: true,
      somHabilitado: false,
      fusoHorario: "America/Sao_Paulo",
    });

    expect(errors.focoMinutos).toBeDefined();
    expect(errors.pausaMinutos).toBeDefined();
    expect(errors.fusoHorario).toBeUndefined();
  });

  test("rejeita fuso horário inválido ou acima de 40 caracteres", () => {
    const invalidZone = validateConfigForm({
      focoMinutos: 25,
      pausaMinutos: 5,
      iniciarPausaAuto: true,
      somHabilitado: true,
      fusoHorario: "Mars/Olympus_Mons",
    });
    expect(invalidZone.fusoHorario).toBeDefined();

    const longZone = validateConfigForm({
      focoMinutos: 25,
      pausaMinutos: 5,
      iniciarPausaAuto: true,
      somHabilitado: true,
      fusoHorario: "A".repeat(41),
    });
    expect(longZone.fusoHorario).toBeDefined();
  });
});

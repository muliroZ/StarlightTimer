import { describe, expect, test } from "bun:test";
import { DEMO_CICLO_MS, DEMO_FOCO_SEGUNDOS, DEMO_PAUSA_FINAL_MS, segundosDaDemonstracao } from "./previa";

describe("segundosDaDemonstracao", () => {
  test("começa do zero e ignora valores inválidos", () => {
    expect(segundosDaDemonstracao(0)).toBe(0);
    expect(segundosDaDemonstracao(-500)).toBe(0);
    expect(segundosDaDemonstracao(Number.NaN)).toBe(0);
  });

  test("percorre o ciclo de foco inteiro de forma acelerada", () => {
    expect(segundosDaDemonstracao(DEMO_CICLO_MS / 2)).toBe(DEMO_FOCO_SEGUNDOS / 2);
  });

  test("segura a supernova antes de recomeçar", () => {
    expect(segundosDaDemonstracao(DEMO_CICLO_MS + 1)).toBe(DEMO_FOCO_SEGUNDOS);
    expect(segundosDaDemonstracao(DEMO_CICLO_MS + DEMO_PAUSA_FINAL_MS)).toBe(0);
  });
});

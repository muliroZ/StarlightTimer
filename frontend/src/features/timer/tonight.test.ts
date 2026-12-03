import { describe, expect, test } from "bun:test";
import type { ResumoDia } from "./sessionApi";
import { textoDiaVazio, varianteHoje } from "./tonight";

function criarResumo(parcial: Partial<ResumoDia> = {}): ResumoDia {
  return {
    diaLocal: "2026-12-03",
    estrelasHoje: 0,
    tempoFocoHojeEmSegundos: 0,
    orbitAtual: 0,
    ...parcial,
  };
}

describe("varianteHoje", () => {
  test("retorna com-dados quando ha estrelas forjadas hoje", () => {
    expect(varianteHoje(criarResumo({ estrelasHoje: 2, tempoFocoHojeEmSegundos: 3000 }), 2)).toBe("com-dados");
    expect(varianteHoje(criarResumo({ estrelasHoje: 1, tempoFocoHojeEmSegundos: 0 }), 0)).toBe("com-dados");
  });

  test("retorna com-dados quando ha tempo de foco hoje mesmo com zero estrelas", () => {
    expect(varianteHoje(criarResumo({ estrelasHoje: 0, tempoFocoHojeEmSegundos: 600 }), 0)).toBe("com-dados");
    expect(varianteHoje(criarResumo({ estrelasHoje: 0, tempoFocoHojeEmSegundos: 120 }), null)).toBe("com-dados");
  });

  test("retorna conta-nova quando dia esta zerado e estrelasForjadas e zero", () => {
    expect(varianteHoje(criarResumo(), 0)).toBe("conta-nova");
  });

  test("retorna dia-vazio quando dia esta zerado mas usuario ja forjou estrelas antes", () => {
    expect(varianteHoje(criarResumo({ orbitAtual: 3 }), 5)).toBe("dia-vazio");
  });

  test("retorna dia-vazio quando progressao nao esta disponivel", () => {
    expect(varianteHoje(criarResumo(), null)).toBe("dia-vazio");
  });
});

describe("textoDiaVazio", () => {
  test("usa texto de nova orbit quando orbit atual e zero ou invalida", () => {
    expect(textoDiaVazio(0)).toBe("Acenda um ciclo para começar uma nova orbit.");
    expect(textoDiaVazio(-3)).toBe("Acenda um ciclo para começar uma nova orbit.");
    expect(textoDiaVazio(Number.NaN)).toBe("Acenda um ciclo para começar uma nova orbit.");
  });

  test("usa singular para orbit de 1 dia e plural para varios dias", () => {
    expect(textoDiaVazio(1)).toBe("Forje uma estrela hoje para manter sua orbit de 1 dia.");
    expect(textoDiaVazio(7)).toBe("Forje uma estrela hoje para manter sua orbit de 7 dias.");
  });
});

import { describe, expect, test } from "bun:test";
import { agruparFusos, deslocamentoUtc, rotuloFuso } from "./fusos";

const JANEIRO = new Date("2026-01-15T12:00:00Z");
const JULHO = new Date("2026-07-15T12:00:00Z");

describe("deslocamentoUtc", () => {
  test("formata o deslocamento com sinal de menos tipográfico", () => {
    expect(deslocamentoUtc("America/Sao_Paulo", JANEIRO)).toBe("UTC−03:00");
    expect(deslocamentoUtc("Asia/Tokyo", JANEIRO)).toBe("UTC+09:00");
  });

  test("UTC fica sem deslocamento", () => {
    expect(deslocamentoUtc("UTC", JANEIRO)).toBe("UTC");
  });

  test("acompanha o horário de verão na data informada", () => {
    expect(deslocamentoUtc("Europe/Lisbon", JANEIRO)).toBe("UTC");
    expect(deslocamentoUtc("Europe/Lisbon", JULHO)).toBe("UTC+01:00");
  });

  test("fuso inexistente não quebra", () => {
    expect(deslocamentoUtc("Marte/Olympus", JANEIRO)).toBeNull();
  });
});

describe("rotuloFuso", () => {
  test("mostra a cidade legível e o deslocamento", () => {
    expect(rotuloFuso("America/Sao_Paulo", JANEIRO)).toBe("Sao Paulo (UTC−03:00)");
    expect(rotuloFuso("America/Argentina/Buenos_Aires", JANEIRO)).toBe("Argentina / Buenos Aires (UTC−03:00)");
  });
});

describe("agruparFusos", () => {
  test("agrupa por região em português e manda o resto para Outros", () => {
    const grupos = agruparFusos(["Europe/Lisbon", "UTC", "America/Sao_Paulo", "America/Manaus"], "", JANEIRO);
    expect(grupos.map((grupo) => grupo.regiao)).toEqual(["América", "Europa", "Outros"]);
    expect(grupos[0].opcoes.map((opcao) => opcao.valor)).toEqual(["America/Manaus", "America/Sao_Paulo"]);
  });

  test("inclui o valor atual quando ele não está na lista do navegador", () => {
    const grupos = agruparFusos(["America/Sao_Paulo"], "Etc/GMT+3", JANEIRO);
    const valores = grupos.flatMap((grupo) => grupo.opcoes.map((opcao) => opcao.valor));
    expect(valores).toContain("Etc/GMT+3");
  });

  test("não duplica o valor atual", () => {
    const grupos = agruparFusos(["America/Sao_Paulo"], "America/Sao_Paulo", JANEIRO);
    expect(grupos.flatMap((grupo) => grupo.opcoes)).toHaveLength(1);
  });
});

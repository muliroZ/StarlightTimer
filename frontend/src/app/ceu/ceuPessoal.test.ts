import { describe, expect, test } from "bun:test";
import type { ConstelacaoProgresso } from "../../features/profile/profileApi";
import {
  MAX_ESTRELAS_VISIVEIS,
  TOTAL_SLOTS_CONSTELACAO,
  constelacoesDoCeu,
  estrelaNaPosicao,
  estrelasDoCeu,
} from "./ceuPessoal";

function constelacao(parcial: Partial<ConstelacaoProgresso> & { codigo: string }): ConstelacaoProgresso {
  return {
    nome: parcial.codigo,
    assetSvg: `/progression/constelacoes/${parcial.codigo.toLowerCase().replaceAll("_", "-")}.svg`,
    desbloqueada: true,
    ...parcial,
  };
}

describe("estrelasDoCeu", () => {
  test("céu vazio sem estrelas forjadas", () => {
    expect(estrelasDoCeu(0)).toEqual([]);
    expect(estrelasDoCeu(-3)).toEqual([]);
    expect(estrelasDoCeu(Number.NaN)).toEqual([]);
  });

  test("uma estrela por ciclo de foco concluído", () => {
    expect(estrelasDoCeu(7)).toHaveLength(7);
    expect(estrelasDoCeu(2.9)).toHaveLength(2);
  });

  test("limita a quantidade desenhada", () => {
    expect(estrelasDoCeu(MAX_ESTRELAS_VISIVEIS + 250)).toHaveLength(MAX_ESTRELAS_VISIVEIS);
  });

  test("estrelas antigas não mudam de lugar quando uma nova é forjada", () => {
    const antes = estrelasDoCeu(12);
    const depois = estrelasDoCeu(13);
    expect(depois.slice(0, 12)).toEqual(antes);
  });

  test("posições e atributos ficam dentro dos limites", () => {
    for (let indice = 0; indice < 300; indice += 1) {
      const estrela = estrelaNaPosicao(indice);
      expect(estrela.x).toBeGreaterThanOrEqual(2);
      expect(estrela.x).toBeLessThanOrEqual(98);
      expect(estrela.y).toBeGreaterThanOrEqual(2);
      expect(estrela.y).toBeLessThanOrEqual(98);
      expect(estrela.raio).toBeGreaterThan(0);
      expect(estrela.brilho).toBeGreaterThan(0);
      expect(estrela.brilho).toBeLessThanOrEqual(1);
    }
  });

  test("estrelas vizinhas não se empilham no mesmo ponto", () => {
    const posicoes = new Set(estrelasDoCeu(50).map((estrela) => `${estrela.x}:${estrela.y}`));
    expect(posicoes.size).toBe(50);
  });
});

describe("constelacoesDoCeu", () => {
  test("mostra só as constelações desbloqueadas", () => {
    const resultado = constelacoesDoCeu([
      constelacao({ codigo: "THE_FIRST_FIRMAMENT" }),
      constelacao({ codigo: "THE_STARFORGE", desbloqueada: false }),
      constelacao({ codigo: "THE_EMBERWING" }),
    ]);
    expect(resultado.map((item) => item.codigo)).toEqual(["THE_FIRST_FIRMAMENT", "THE_EMBERWING"]);
  });

  test("slot segue a posição no catálogo para não mudar quando outra desbloqueia", () => {
    const resultado = constelacoesDoCeu([
      constelacao({ codigo: "A", desbloqueada: false }),
      constelacao({ codigo: "B" }),
      constelacao({ codigo: "C", desbloqueada: false }),
      constelacao({ codigo: "D" }),
    ]);
    expect(resultado.map((item) => item.slot)).toEqual([1, 3]);
  });

  test("slots se repetem além do total disponível", () => {
    const catalogo = Array.from({ length: TOTAL_SLOTS_CONSTELACAO + 1 }, (_, indice) =>
      constelacao({ codigo: `C${indice}` }),
    );
    expect(constelacoesDoCeu(catalogo).at(-1)?.slot).toBe(0);
  });

  test("ignora asset ausente ou fora do caminho de constelações", () => {
    const resultado = constelacoesDoCeu([
      constelacao({ codigo: "SEM_ASSET", assetSvg: null }),
      constelacao({ codigo: "FORA", assetSvg: "/progression/insignias/x.svg" }),
      constelacao({ codigo: "TRAVESSIA", assetSvg: "/progression/constelacoes/../x.svg" }),
    ]);
    expect(resultado).toEqual([]);
  });
});

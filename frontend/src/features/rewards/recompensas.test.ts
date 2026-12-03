import { describe, expect, test } from "bun:test";
import type { Progressao } from "../profile/profileApi";
import {
  formatarCodigo,
  montarRecompensa,
  recompensaPorDiferenca,
  snapshotDe,
} from "./recompensas";

function criarProgressao(parcial: Partial<Progressao> = {}): Progressao {
  return {
    nivel: 1,
    patente: {
      codigo: "STARGAZER",
      nome: "Stargazer",
      imagemTitulo: "/progression/patentes/stargazer.svg",
    },
    xpTotal: 0,
    xpAtual: 0,
    xpDoProximoNivel: 50,
    xpParaProximoNivel: 50,
    estrelasForjadas: 0,
    segundosEmOrbit: 0,
    orbitAtual: 0,
    insignias: [
      {
        codigo: "BADGE_FIRST_LIGHT",
        nome: "First Light",
        descricao: "Forje sua primeira estrela.",
        icone: "/progression/insignias/first-light.svg",
        progresso: 0,
        alvo: 1,
        desbloqueada: false,
        desbloqueadoEm: null,
      },
      {
        codigo: "BADGE_DAWN_WATCHER",
        nome: "Dawn Watcher",
        descricao: "Conclua um foco ao amanhecer.",
        icone: "/progression/insignias/dawn-watcher.svg",
        progresso: 0,
        alvo: 1,
        desbloqueada: false,
        desbloqueadoEm: null,
      },
    ],
    constelacoes: [
      {
        codigo: "THE_FIRST_FIRMAMENT",
        nome: "The First Firmament",
        assetSvg: "/progression/constelacoes/the-first-firmament.svg",
        desbloqueada: false,
      },
    ],
    ...parcial,
  };
}

describe("formatarCodigo", () => {
  test("remove prefixo BADGE_ e formata palavras", () => {
    expect(formatarCodigo("BADGE_FIRST_LIGHT")).toBe("First Light");
    expect(formatarCodigo("THE_FIRST_FIRMAMENT")).toBe("The First Firmament");
  });
});

describe("snapshotDe", () => {
  test("inclui apenas codigos de insignias e constelacoes desbloqueadas", () => {
    const progressao = criarProgressao({
      nivel: 3,
      xpTotal: 250,
      insignias: [
        {
          codigo: "BADGE_FIRST_LIGHT",
          nome: "First Light",
          descricao: null,
          icone: "/progression/insignias/first-light.svg",
          progresso: 1,
          alvo: 1,
          desbloqueada: true,
          desbloqueadoEm: "2026-12-03T10:00:00Z",
        },
        {
          codigo: "BADGE_DAWN_WATCHER",
          nome: "Dawn Watcher",
          descricao: null,
          icone: null,
          progresso: 0,
          alvo: 1,
          desbloqueada: false,
          desbloqueadoEm: null,
        },
      ],
      constelacoes: [
        {
          codigo: "THE_FIRST_FIRMAMENT",
          nome: "The First Firmament",
          assetSvg: "/progression/constelacoes/the-first-firmament.svg",
          desbloqueada: true,
        },
        {
          codigo: "THE_STARFORGE",
          nome: "The Starforge",
          assetSvg: "/progression/constelacoes/the-starforge.svg",
          desbloqueada: false,
        },
      ],
    });

    expect(snapshotDe(progressao)).toEqual({
      xpTotal: 250,
      nivel: 3,
      patente: { codigo: "STARGAZER", nome: "Stargazer" },
      insignias: ["BADGE_FIRST_LIGHT"],
      constelacoes: ["THE_FIRST_FIRMAMENT"],
    });
  });
});

describe("montarRecompensa", () => {
  test("mostra a patente concedida pela sessão sem snapshot de progressão", () => {
    const resumo = montarRecompensa({
      xpGanho: 25,
      novasInsignias: [],
      novasConstelacoes: [],
      subiuDeNivel: true,
      novoNivel: 6,
      novaPatente: { codigo: "STAR_SEEKER", nome: "Star Seeker" },
    }, null, null);

    expect(resumo.conquistas).toEqual([
      { tipo: "nivel", nivel: 6 },
      { tipo: "patente", codigo: "STAR_SEEKER", nome: "Star Seeker" },
    ]);
  });

  test("CA-1 (D-9): monta XP, subida de nivel e insignia enriquecida", () => {
    const antesNivel1 = snapshotDe(criarProgressao({ nivel: 1, xpTotal: 0 }));
    const depoisNivel2 = criarProgressao({
      nivel: 2,
      xpTotal: 75,
      insignias: [
        {
          codigo: "BADGE_FIRST_LIGHT",
          nome: "First Light",
          descricao: "Forje sua primeira estrela.",
          icone: "/progression/insignias/first-light.svg",
          progresso: 1,
          alvo: 1,
          desbloqueada: true,
          desbloqueadoEm: "2026-12-03T10:00:00Z",
        },
      ],
    });

    const resumo = montarRecompensa(
      {
        xpGanho: 75,
        novasInsignias: ["BADGE_FIRST_LIGHT"],
        novasConstelacoes: [],
        subiuDeNivel: true,
        novoNivel: 2,
      },
      antesNivel1,
      depoisNivel2,
    );

    expect(resumo).toEqual({
      xpGanho: 75,
      conquistas: [
        { tipo: "nivel", nivel: 2 },
        {
          tipo: "insignia",
          codigo: "BADGE_FIRST_LIGHT",
          nome: "First Light",
          icone: "/progression/insignias/first-light.svg",
        },
      ],
    });
  });

  test("CA-2: mantem ordem fixa nivel -> patente -> insignias -> constelacoes", () => {
    const antes = snapshotDe(criarProgressao({
      nivel: 4,
      patente: { codigo: "STARGAZER", nome: "Stargazer", imagemTitulo: null },
    }));
    const depois = criarProgressao({
      nivel: 5,
      patente: { codigo: "NAVIGATOR", nome: "Navigator", imagemTitulo: null },
      insignias: [
        {
          codigo: "BADGE_FIRST_LIGHT",
          nome: "First Light",
          descricao: null,
          icone: "/progression/insignias/first-light.svg",
          progresso: 1,
          alvo: 1,
          desbloqueada: true,
          desbloqueadoEm: "2026-12-03T10:00:00Z",
        },
        {
          codigo: "BADGE_DAWN_WATCHER",
          nome: "Dawn Watcher",
          descricao: null,
          icone: "https://externo.exemplo.test/invalido.svg",
          progresso: 1,
          alvo: 1,
          desbloqueada: true,
          desbloqueadoEm: "2026-12-03T10:00:00Z",
        },
      ],
      constelacoes: [
        {
          codigo: "THE_FIRST_FIRMAMENT",
          nome: "The First Firmament",
          assetSvg: "/progression/constelacoes/the-first-firmament.svg",
          desbloqueada: true,
        },
      ],
    });

    const resumo = montarRecompensa(
      {
        xpGanho: 150,
        novasInsignias: ["BADGE_DAWN_WATCHER", "BADGE_FIRST_LIGHT"],
        novasConstelacoes: ["THE_FIRST_FIRMAMENT"],
        subiuDeNivel: true,
        novoNivel: 5,
      },
      antes,
      depois,
    );

    expect(resumo).toEqual({
      xpGanho: 150,
      conquistas: [
        { tipo: "nivel", nivel: 5 },
        { tipo: "patente", codigo: "NAVIGATOR", nome: "Navigator" },
        { tipo: "insignia", codigo: "BADGE_DAWN_WATCHER", nome: "Dawn Watcher", icone: null },
        {
          tipo: "insignia",
          codigo: "BADGE_FIRST_LIGHT",
          nome: "First Light",
          icone: "/progression/insignias/first-light.svg",
        },
        {
          tipo: "constelacao",
          codigo: "THE_FIRST_FIRMAMENT",
          nome: "The First Firmament",
          imagem: "/progression/constelacoes/the-first-firmament.svg",
        },
      ],
    });
  });

  test("CA-2: patente so entra quando codigo muda e ambos snapshots existem", () => {
    const antes = snapshotDe(criarProgressao({
      patente: { codigo: "STARGAZER", nome: "Stargazer", imagemTitulo: null },
    }));
    const depoisMesma = criarProgressao({
      patente: { codigo: "STARGAZER", nome: "Stargazer", imagemTitulo: null },
    });
    const depoisNova = criarProgressao({
      patente: { codigo: "NAVIGATOR", nome: "Navigator", imagemTitulo: null },
    });

    const r = {
      xpGanho: 25,
      novasInsignias: [],
      novasConstelacoes: [],
      subiuDeNivel: false,
      novoNivel: 1,
    };

    expect(montarRecompensa(r, antes, depoisMesma).conquistas).toEqual([]);
    expect(montarRecompensa(r, null, depoisNova).conquistas).toEqual([]);
    expect(montarRecompensa(r, antes, null).conquistas).toEqual([]);
    expect(montarRecompensa(r, antes, depoisNova).conquistas).toEqual([
      { tipo: "patente", codigo: "NAVIGATOR", nome: "Navigator" },
    ]);
  });

  test("CA-2: faz fallback de nomes e icones nulos quando depois e nulo ou codigo ausente", () => {
    const resumo = montarRecompensa(
      {
        xpGanho: 50,
        novasInsignias: ["BADGE_FIRST_LIGHT"],
        novasConstelacoes: ["THE_STARFORGE"],
        subiuDeNivel: false,
        novoNivel: 1,
      },
      null,
      null,
    );

    expect(resumo).toEqual({
      xpGanho: 50,
      conquistas: [
        { tipo: "insignia", codigo: "BADGE_FIRST_LIGHT", nome: "First Light", icone: null },
        { tipo: "constelacao", codigo: "THE_STARFORGE", nome: "The Starforge", imagem: null },
      ],
    });
  });
});

describe("recompensaPorDiferenca", () => {
  test("CA-4: detecta XP, nivel, patente, insignias e constelacoes novas", () => {
    const antes = snapshotDe(criarProgressao({
      nivel: 4,
      xpTotal: 300,
      patente: { codigo: "STARGAZER", nome: "Stargazer", imagemTitulo: null },
      insignias: [
        {
          codigo: "BADGE_FIRST_LIGHT",
          nome: "First Light",
          descricao: null,
          icone: "/progression/insignias/first-light.svg",
          progresso: 1,
          alvo: 1,
          desbloqueada: true,
          desbloqueadoEm: "2026-12-01T10:00:00Z",
        },
        {
          codigo: "BADGE_DAWN_WATCHER",
          nome: "Dawn Watcher",
          descricao: null,
          icone: "/progression/insignias/dawn-watcher.svg",
          progresso: 0,
          alvo: 1,
          desbloqueada: false,
          desbloqueadoEm: null,
        },
      ],
      constelacoes: [
        {
          codigo: "THE_FIRST_FIRMAMENT",
          nome: "The First Firmament",
          assetSvg: "/progression/constelacoes/the-first-firmament.svg",
          desbloqueada: false,
        },
      ],
    }));

    const depois = criarProgressao({
      nivel: 5,
      xpTotal: 425,
      patente: { codigo: "NAVIGATOR", nome: "Navigator", imagemTitulo: null },
      insignias: [
        {
          codigo: "BADGE_FIRST_LIGHT",
          nome: "First Light",
          descricao: null,
          icone: "/progression/insignias/first-light.svg",
          progresso: 1,
          alvo: 1,
          desbloqueada: true,
          desbloqueadoEm: "2026-12-01T10:00:00Z",
        },
        {
          codigo: "BADGE_DAWN_WATCHER",
          nome: "Dawn Watcher",
          descricao: null,
          icone: "/progression/insignias/dawn-watcher.svg",
          progresso: 1,
          alvo: 1,
          desbloqueada: true,
          desbloqueadoEm: "2026-12-03T10:00:00Z",
        },
      ],
      constelacoes: [
        {
          codigo: "THE_FIRST_FIRMAMENT",
          nome: "The First Firmament",
          assetSvg: "/progression/constelacoes/the-first-firmament.svg",
          desbloqueada: true,
        },
      ],
    });

    expect(recompensaPorDiferenca(antes, depois)).toEqual({
      xpGanho: 125,
      conquistas: [
        { tipo: "nivel", nivel: 5 },
        { tipo: "patente", codigo: "NAVIGATOR", nome: "Navigator" },
        {
          tipo: "insignia",
          codigo: "BADGE_DAWN_WATCHER",
          nome: "Dawn Watcher",
          icone: "/progression/insignias/dawn-watcher.svg",
        },
        {
          tipo: "constelacao",
          codigo: "THE_FIRST_FIRMAMENT",
          nome: "The First Firmament",
          imagem: "/progression/constelacoes/the-first-firmament.svg",
        },
      ],
    });
  });

  test("CA-4: devolve XP zero e sequencia vazia quando nada mudou", () => {
    const progressao = criarProgressao({ nivel: 2, xpTotal: 100 });
    const antes = snapshotDe(progressao);

    expect(recompensaPorDiferenca(antes, progressao)).toEqual({
      xpGanho: 0,
      conquistas: [],
    });
  });
});

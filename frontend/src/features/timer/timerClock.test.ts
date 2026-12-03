import { describe, expect, test } from "bun:test";
import type { SessaoDto } from "./sessionApi";
import {
  agoraServidorMs,
  criarAncora,
  esperaReconexaoSegundos,
  LIMITE_PAUSA_SEGUNDOS,
  modoDoTimer,
  segundosDecorridos,
  segundosDePausaAcumulados,
} from "./timerClock";

const BASE_ISO = "2026-12-03T12:00:00.000Z";
const BASE_MS = Date.parse(BASE_ISO);

function criarSessao(parcial: Partial<SessaoDto> = {}): SessaoDto {
  return {
    id: "sessao-1",
    tipo: "FOCUS",
    status: "RUNNING",
    duracaoPlanejada: 1500,
    tempoDeFoco: 0,
    tempoDePausa: 0,
    diaLocal: "2026-12-03",
    iniciadoEm: BASE_ISO,
    terminadoEm: null,
    pausaIniciadaEm: null,
    horarioServidor: BASE_ISO,
    recompensa: null,
    ...parcial,
  };
}

describe("criarAncora e agoraServidorMs", () => {
  test("compensa cliente atrasado com offset positivo", () => {
    const sessao = criarSessao({ horarioServidor: "2026-12-03T12:01:00.000Z" });
    const clienteAgora = BASE_MS + 40_000;
    const ancora = criarAncora(sessao, clienteAgora);

    expect(ancora.offsetMs).toBe(20_000);
    expect(agoraServidorMs(ancora, clienteAgora)).toBe(BASE_MS + 60_000);
    expect(segundosDecorridos(ancora, clienteAgora + 10_000)).toBe(70);
  });

  test("compensa cliente adiantado com offset negativo", () => {
    const sessao = criarSessao({ horarioServidor: "2026-12-03T12:01:00.000Z" });
    const clienteAgora = BASE_MS + 90_000;
    const ancora = criarAncora(sessao, clienteAgora);

    expect(ancora.offsetMs).toBe(-30_000);
    expect(agoraServidorMs(ancora, clienteAgora)).toBe(BASE_MS + 60_000);
    expect(segundosDecorridos(ancora, clienteAgora + 15_000)).toBe(75);
  });
});

describe("segundosDecorridos", () => {
  test("calcula tempo em RUNNING sem tempoDePausa", () => {
    const sessao = criarSessao({ horarioServidor: "2026-12-03T12:02:00.000Z" });
    const ancora = criarAncora(sessao, BASE_MS + 120_000);

    expect(segundosDecorridos(ancora, BASE_MS + 120_000)).toBe(120);
    expect(segundosDecorridos(ancora, BASE_MS + 185_000)).toBe(185);
  });

  test("desconta tempoDePausa em RUNNING", () => {
    const sessao = criarSessao({
      horarioServidor: "2026-12-03T12:05:00.000Z",
      tempoDePausa: 120,
    });
    const ancora = criarAncora(sessao, BASE_MS + 300_000);

    expect(segundosDecorridos(ancora, BASE_MS + 300_000)).toBe(180);
    expect(segundosDecorridos(ancora, BASE_MS + 360_000)).toBe(240);
  });

  test("mantem PAUSED congelado independente do relogio", () => {
    const sessao = criarSessao({
      status: "PAUSED",
      tempoDeFoco: 420,
      tempoDePausa: 30,
      pausaIniciadaEm: "2026-12-03T12:07:30.000Z",
      horarioServidor: "2026-12-03T12:07:30.000Z",
    });
    const ancora = criarAncora(sessao, BASE_MS + 450_000);

    expect(segundosDecorridos(ancora, BASE_MS + 450_000)).toBe(420);
    expect(segundosDecorridos(ancora, BASE_MS + 900_000)).toBe(420);
    expect(segundosDecorridos(ancora, BASE_MS - 100_000)).toBe(420);
  });

  test("aplica clamp em 0 e em duracaoPlanejada", () => {
    const sessao = criarSessao({
      duracaoPlanejada: 1500,
      horarioServidor: BASE_ISO,
    });
    const ancora = criarAncora(sessao, BASE_MS);

    expect(segundosDecorridos(ancora, BASE_MS - 50_000)).toBe(0);
    expect(segundosDecorridos(ancora, BASE_MS + 2_000_000)).toBe(1500);
  });

  test("simula 10 minutos em background com a mesma ancora", () => {
    const clienteInicial = BASE_MS + 60_000;
    const sessao = criarSessao({
      horarioServidor: "2026-12-03T12:01:00.000Z",
    });
    const ancora = criarAncora(sessao, clienteInicial);

    const antes = segundosDecorridos(ancora, clienteInicial);
    const depois = segundosDecorridos(ancora, clienteInicial + 600_000);

    expect(antes).toBe(60);
    expect(depois - antes).toBe(600);
    expect(depois).toBe(660);
  });

  test("retorna 0 para datas invalidas e entradas NaN", () => {
    const ancoraInicioInvalido = criarAncora(criarSessao({ iniciadoEm: "invalido" }), BASE_MS);
    const ancoraServidorInvalido = criarAncora(criarSessao({ horarioServidor: "invalido" }), BASE_MS);
    const ancoraValida = criarAncora(criarSessao(), BASE_MS);
    const ancoraDuracaoInvalida = criarAncora(criarSessao({ duracaoPlanejada: 0 }), BASE_MS);

    expect(segundosDecorridos(ancoraInicioInvalido, BASE_MS)).toBe(0);
    expect(segundosDecorridos(ancoraServidorInvalido, BASE_MS)).toBe(0);
    expect(segundosDecorridos(ancoraValida, Number.NaN)).toBe(0);
    expect(segundosDecorridos(ancoraDuracaoInvalida, BASE_MS + 10_000)).toBe(0);
  });
});

describe("segundosDePausaAcumulados", () => {
  test("soma tempoDePausa com intervalo desde pausaIniciadaEm sem teto", () => {
    const sessao = criarSessao({
      status: "PAUSED",
      duracaoPlanejada: 300,
      tempoDeFoco: 100,
      tempoDePausa: 180,
      pausaIniciadaEm: "2026-12-03T12:05:00.000Z",
      horarioServidor: "2026-12-03T12:06:00.000Z",
    });
    const ancora = criarAncora(sessao, BASE_MS + 360_000);

    expect(segundosDePausaAcumulados(ancora, BASE_MS + 360_000)).toBe(240);
    expect(segundosDePausaAcumulados(ancora, BASE_MS + 960_000)).toBe(840);
    expect(LIMITE_PAUSA_SEGUNDOS).toBe(600);
  });

  test("retorna tempoDePausa fora de PAUSED, preserva pausa acumulada sem pausaIniciadaEm valida e retorna 0 em relogio invalido", () => {
    const ancoraRodando = criarAncora(criarSessao({ tempoDePausa: 45 }), BASE_MS);
    const ancoraSemPausa = criarAncora(
      criarSessao({ status: "PAUSED", pausaIniciadaEm: null, tempoDePausa: 45 }),
      BASE_MS,
    );
    const ancoraPausaNegativa = criarAncora(
      criarSessao({ status: "PAUSED", pausaIniciadaEm: null, tempoDePausa: -10 }),
      BASE_MS,
    );
    const ancoraDataInvalida = criarAncora(
      criarSessao({ status: "PAUSED", pausaIniciadaEm: "data-invalida", tempoDePausa: 45 }),
      BASE_MS,
    );
    const ancoraServidorInvalido = criarAncora(
      criarSessao({
        status: "PAUSED",
        pausaIniciadaEm: BASE_ISO,
        horarioServidor: "invalido",
      }),
      BASE_MS,
    );

    expect(segundosDePausaAcumulados(ancoraRodando, BASE_MS + 50_000)).toBe(45);
    expect(segundosDePausaAcumulados(ancoraSemPausa, BASE_MS + 50_000)).toBe(45);
    expect(segundosDePausaAcumulados(ancoraPausaNegativa, BASE_MS + 50_000)).toBe(0);
    expect(segundosDePausaAcumulados(ancoraDataInvalida, BASE_MS + 50_000)).toBe(45);
    expect(segundosDePausaAcumulados(ancoraServidorInvalido, BASE_MS + 50_000)).toBe(0);
  });
});

describe("modoDoTimer", () => {
  test("mapeia os tres tipos de sessao para TimerMode", () => {
    expect(modoDoTimer("FOCUS")).toBe("focus");
    expect(modoDoTimer("SHORT_BREAK")).toBe("break");
    expect(modoDoTimer("LONG_BREAK")).toBe("break");
  });
});

describe("esperaReconexaoSegundos", () => {
  test.each([
    [1, 2],
    [2, 4],
    [3, 8],
    [4, 15],
    [5, 30],
    [6, 30],
    [10, 30],
    [0, 2],
    [-2, 2],
    [Number.NaN, 2],
    [Number.POSITIVE_INFINITY, 2],
    [Number.NEGATIVE_INFINITY, 2],
  ])("calcula backoff para tentativa %p como %is", (tentativa, esperado) => {
    expect(esperaReconexaoSegundos(tentativa)).toBe(esperado);
  });
});

import { describe, expect, test } from "bun:test";
import { deveTocarAlerta, prepararAudio, tocarAlertaSupernova } from "./alertaSupernova";

type FakeParam = {
  setValueAtTime: (value: number, time: number) => void;
  exponentialRampToValueAtTime: (value: number, time: number) => void;
};

type FakeOscillator = {
  type: OscillatorType;
  frequency: FakeParam;
  onended: (() => void) | null;
  connect: (dest: unknown) => void;
  start: (when?: number) => void;
  stop: (when?: number) => void;
};

function criarParam(): FakeParam {
  return {
    setValueAtTime: () => undefined,
    exponentialRampToValueAtTime: () => undefined,
  };
}

function criarContextoFalso(opcoes: {
  resumeModo?: "ok" | "throw" | "reject";
  startLanca?: boolean;
  closeLanca?: boolean;
} = {}) {
  const osciladores: FakeOscillator[] = [];
  let resumeChamado = 0;
  let closeChamado = 0;
  let startsChamados = 0;
  let stopsChamados = 0;

  const ctx = {
    currentTime: 0,
    destination: {},
    resume() {
      resumeChamado += 1;
      if (opcoes.resumeModo === "throw") {
        throw new Error("resume falhou");
      }
      if (opcoes.resumeModo === "reject") {
        return Promise.reject(new Error("resume rejeitou"));
      }
      return Promise.resolve();
    },
    close() {
      closeChamado += 1;
      if (opcoes.closeLanca) {
        throw new Error("close falhou");
      }
      return Promise.resolve();
    },
    createGain() {
      return {
        gain: criarParam(),
        connect: () => undefined,
      };
    },
    createOscillator() {
      const osc: FakeOscillator = {
        type: "sine",
        frequency: criarParam(),
        onended: null,
        connect: () => undefined,
        start() {
          startsChamados += 1;
          if (opcoes.startLanca) {
            throw new Error("start falhou");
          }
        },
        stop() {
          stopsChamados += 1;
        },
      };
      osciladores.push(osc);
      return osc;
    },
  };

  return {
    ctx: ctx as unknown as AudioContext,
    osciladores,
    stats: () => ({ resumeChamado, closeChamado, startsChamados, stopsChamados }),
  };
}

describe("deveTocarAlerta", () => {
  test("CA-3: retorna true somente quando somHabilitado e true", () => {
    expect(deveTocarAlerta(null)).toBe(false);
    expect(deveTocarAlerta({ somHabilitado: false })).toBe(false);
    expect(deveTocarAlerta({ somHabilitado: true })).toBe(true);
  });
});

describe("tocarAlertaSupernova", () => {
  test("CA-3: agenda dois osciladores, chama resume e fecha o contexto ao terminar", () => {
    const fake = criarContextoFalso();

    expect(() => tocarAlertaSupernova(() => fake.ctx)).not.toThrow();

    expect(fake.osciladores).toHaveLength(2);
    expect(fake.stats().resumeChamado).toBe(1);
    expect(fake.stats().startsChamados).toBe(2);
    expect(fake.stats().stopsChamados).toBe(2);
    expect(fake.stats().closeChamado).toBe(0);

    fake.osciladores[1]?.onended?.();
    expect(fake.stats().closeChamado).toBe(1);
  });

  test("CA-3: nao lanca excecao quando resume lanca ou rejeita", async () => {
    const syncThrow = criarContextoFalso({ resumeModo: "throw" });
    expect(() => tocarAlertaSupernova(() => syncThrow.ctx, 10)).not.toThrow();

    const asyncReject = criarContextoFalso({ resumeModo: "reject" });
    expect(() => tocarAlertaSupernova(() => asyncReject.ctx, 10)).not.toThrow();
    await Promise.resolve();
    expect(asyncReject.stats().startsChamados).toBe(2);
    syncThrow.osciladores[1]?.onended?.();
    asyncReject.osciladores[1]?.onended?.();
  });

  test("CA-3: fecha o contexto pelo temporizador de reserva quando onended nunca dispara", async () => {
    const fake = criarContextoFalso();

    expect(() => tocarAlertaSupernova(() => fake.ctx, 10)).not.toThrow();
    expect(fake.stats().closeChamado).toBe(0);

    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(fake.stats().closeChamado).toBe(1);

    fake.osciladores[1]?.onended?.();
    expect(fake.stats().closeChamado).toBe(1);
  });

  test("CA-3: nao lanca excecao quando start lanca e fecha contexto no cleanup", () => {
    const fake = criarContextoFalso({ startLanca: true });
    expect(() => tocarAlertaSupernova(() => fake.ctx)).not.toThrow();
    expect(fake.stats().closeChamado).toBe(1);
  });

  test("CA-3: nao lanca excecao quando construtor lanca", () => {
    expect(() =>
      tocarAlertaSupernova(() => {
        throw new Error("AudioContext bloqueado");
      }),
    ).not.toThrow();
  });
});

describe("prepararAudio", () => {
  test("reaproveita o contexto liberado no clique e não o fecha ao fim do alerta", () => {
    const fake = criarContextoFalso();
    prepararAudio(() => fake.ctx);
    expect(fake.stats().resumeChamado).toBe(1);

    let criadosDepois = 0;
    prepararAudio(() => {
      criadosDepois += 1;
      return criarContextoFalso().ctx;
    });
    expect(criadosDepois).toBe(0);
    expect(fake.stats().resumeChamado).toBe(2);

    tocarAlertaSupernova();
    expect(fake.osciladores).toHaveLength(2);
    expect(fake.stats().startsChamados).toBe(2);

    fake.osciladores[1]?.onended?.();
    expect(fake.stats().closeChamado).toBe(0);
  });

  test("não lança exceção quando o construtor lança", () => {
    expect(() =>
      prepararAudio(() => {
        throw new Error("AudioContext bloqueado");
      }),
    ).not.toThrow();
  });
});


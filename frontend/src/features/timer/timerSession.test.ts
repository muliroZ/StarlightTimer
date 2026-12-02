import { beforeEach, describe, expect, test } from "bun:test";
import {
  applyTimerSettings,
  getTimerSessionSnapshot,
  igniteFocus,
  pauseTimer,
  resetTimer,
  tickTimer,
} from "./timerSession";

describe("timerSession", () => {
  beforeEach(() => {
    applyTimerSettings({
      focoEmSegundos: 1500,
      pausaEmSegundos: 300,
      iniciarPausaAuto: true,
      somHabilitado: true,
    });
    resetTimer("focus");
  });

  test("nova duração só entra em vigor a partir do próximo ignite", () => {
    igniteFocus();
    tickTimer(120);
    expect(getTimerSessionSnapshot().activeTotalSeconds).toBe(1500);

    // Salva nova duração de 45 min enquanto o ciclo de 25 min está rodando
    applyTimerSettings({
      focoEmSegundos: 2700,
      pausaEmSegundos: 600,
      iniciarPausaAuto: false,
      somHabilitado: false,
    });

    // Ciclo atual mantém os 25 min originais (mesmo se pausado)
    pauseTimer();
    expect(getTimerSessionSnapshot().activeTotalSeconds).toBe(1500);

    // Próximo ignite passa a usar os 45 min (2700s)
    igniteFocus();
    expect(getTimerSessionSnapshot().activeTotalSeconds).toBe(2700);
    expect(getTimerSessionSnapshot().elapsedSeconds).toBe(0);
  });
});
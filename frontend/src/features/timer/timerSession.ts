import { useSyncExternalStore } from "react";
import type { TimerMode } from "./deriveStage";

export type TimerSettings = {
  focoEmSegundos: number;
  pausaEmSegundos: number;
  iniciarPausaAuto: boolean;
  somHabilitado: boolean;
};

export type TimerCycleStatus = "idle" | "running" | "paused";

export type TimerSessionSnapshot = {
  settings: TimerSettings;
  status: TimerCycleStatus;
  mode: TimerMode;
  activeTotalSeconds: number;
  elapsedSeconds: number;
};

const DEFAULT_SETTINGS: TimerSettings = {
  focoEmSegundos: 1500,
  pausaEmSegundos: 300,
  iniciarPausaAuto: true,
  somHabilitado: true,
};

let snapshot: TimerSessionSnapshot = {
  settings: DEFAULT_SETTINGS,
  status: "idle",
  mode: "focus",
  activeTotalSeconds: DEFAULT_SETTINGS.focoEmSegundos,
  elapsedSeconds: 0,
};

const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

export function subscribeTimerSession(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getTimerSessionSnapshot(): TimerSessionSnapshot {
  return snapshot;
}

export function useTimerSession(): TimerSessionSnapshot {
  return useSyncExternalStore(subscribeTimerSession, getTimerSessionSnapshot, getTimerSessionSnapshot);
}

export function applyTimerSettings(nextSettings: TimerSettings): void {
  const nextActiveTotal =
    snapshot.status === "idle"
      ? snapshot.mode === "focus"
        ? nextSettings.focoEmSegundos
        : nextSettings.pausaEmSegundos
      : snapshot.activeTotalSeconds;

  snapshot = {
    ...snapshot,
    settings: { ...nextSettings },
    activeTotalSeconds: nextActiveTotal,
  };
  emit();
}

export function igniteFocus(): void {
  snapshot = {
    ...snapshot,
    status: "running",
    mode: "focus",
    activeTotalSeconds: snapshot.settings.focoEmSegundos,
    elapsedSeconds: 0,
  };
  emit();
}

export function igniteBreak(): void {
  snapshot = {
    ...snapshot,
    status: "running",
    mode: "break",
    activeTotalSeconds: snapshot.settings.pausaEmSegundos,
    elapsedSeconds: 0,
  };
  emit();
}

export function pauseTimer(): void {
  if (snapshot.status !== "running") return;
  snapshot = { ...snapshot, status: "paused" };
  emit();
}

export function resumeTimer(): void {
  if (snapshot.status !== "paused") return;
  snapshot = { ...snapshot, status: "running" };
  emit();
}

export function resetTimer(nextMode: TimerMode = snapshot.mode): void {
  snapshot = {
    ...snapshot,
    status: "idle",
    mode: nextMode,
    activeTotalSeconds:
      nextMode === "focus" ? snapshot.settings.focoEmSegundos : snapshot.settings.pausaEmSegundos,
    elapsedSeconds: 0,
  };
  emit();
}

export function tickTimer(deltaSeconds = 1): void {
  if (snapshot.status !== "running" || deltaSeconds <= 0) return;

  const nextElapsed = Math.min(snapshot.activeTotalSeconds, snapshot.elapsedSeconds + deltaSeconds);
  if (nextElapsed < snapshot.activeTotalSeconds) {
    snapshot = { ...snapshot, elapsedSeconds: nextElapsed };
    emit();
    return;
  }

  if (snapshot.mode === "focus" && snapshot.settings.iniciarPausaAuto) {
    igniteBreak();
    return;
  }

  const nextMode: TimerMode = snapshot.mode === "focus" ? "break" : "focus";
  resetTimer(nextMode);
}
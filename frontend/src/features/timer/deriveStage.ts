export type TimerMode = "focus" | "break";

export type StageId =
  | "nebula"
  | "protostar"
  | "main-sequence"
  | "red-giant"
  | "supernova"
  | "cooling-nebula";

export type StageVisual = {
  label: string;
  ringColor: string;
  haloColor: string;
  coreDiameter: number;
  glowRadius: number;
};

export const STAGES: Readonly<Record<StageId, StageVisual>> = {
  nebula: {
    label: "Nebula",
    ringColor: "var(--slt-stage-nebula)",
    haloColor: "var(--slt-stage-nebula-halo)",
    coreDiameter: 44,
    glowRadius: 34,
  },
  protostar: {
    label: "Protostar",
    ringColor: "var(--slt-stage-protostar)",
    haloColor: "var(--slt-stage-protostar-halo)",
    coreDiameter: 58,
    glowRadius: 48,
  },
  "main-sequence": {
    label: "Main Sequence",
    ringColor: "var(--slt-stage-main-sequence)",
    haloColor: "var(--slt-stage-main-sequence-halo)",
    coreDiameter: 74,
    glowRadius: 62,
  },
  "red-giant": {
    label: "Red Giant",
    ringColor: "var(--slt-stage-red-giant)",
    haloColor: "var(--slt-stage-red-giant-halo)",
    coreDiameter: 92,
    glowRadius: 70,
  },
  supernova: {
    label: "Supernova",
    ringColor: "var(--slt-stage-supernova)",
    haloColor: "var(--slt-stage-supernova-halo)",
    coreDiameter: 104,
    glowRadius: 96,
  },
  "cooling-nebula": {
    label: "Cooling Nebula",
    ringColor: "var(--slt-stage-cooling-nebula)",
    haloColor: "var(--slt-stage-cooling-nebula-halo)",
    coreDiameter: 56,
    glowRadius: 44,
  },
};

export function deriveStage(progress: number, mode: TimerMode): StageId {
  if (mode === "break") return "cooling-nebula";

  const clampedProgress = Math.min(1, Math.max(0, progress));
  if (clampedProgress >= 0.88) return "supernova";
  if (clampedProgress >= 0.68) return "red-giant";
  if (clampedProgress >= 0.40) return "main-sequence";
  if (clampedProgress >= 0.20) return "protostar";
  return "nebula";
}

function hasValidTiming(elapsedSeconds: number, totalSeconds: number): boolean {
  return Number.isFinite(elapsedSeconds) && Number.isFinite(totalSeconds) && totalSeconds > 0;
}

export function progressOf(elapsedSeconds: number, totalSeconds: number): number {
  if (!hasValidTiming(elapsedSeconds, totalSeconds)) return 0;

  return Math.min(1, Math.max(0, elapsedSeconds / totalSeconds));
}

export function formatRemaining(elapsedSeconds: number, totalSeconds: number): string {
  if (!hasValidTiming(elapsedSeconds, totalSeconds)) return "00:00";

  const remaining = Math.ceil(Math.max(0, totalSeconds - Math.max(0, elapsedSeconds)));
  const wholeSeconds = BigInt(remaining);
  const minutes = String(wholeSeconds / 60n).padStart(2, "0");
  const seconds = String(wholeSeconds % 60n).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

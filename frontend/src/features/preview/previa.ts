export const DEMO_FOCO_SEGUNDOS = 25 * 60;
export const DEMO_CICLO_MS = 30_000;
export const DEMO_PAUSA_FINAL_MS = 3_000;

export function segundosDaDemonstracao(decorridoMs: number): number {
  if (!Number.isFinite(decorridoMs) || decorridoMs <= 0) return 0;
  const posicao = decorridoMs % (DEMO_CICLO_MS + DEMO_PAUSA_FINAL_MS);
  if (posicao >= DEMO_CICLO_MS) return DEMO_FOCO_SEGUNDOS;
  return Math.floor((posicao / DEMO_CICLO_MS) * DEMO_FOCO_SEGUNDOS);
}

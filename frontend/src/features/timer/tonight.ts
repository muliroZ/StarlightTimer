import type { ResumoDia } from "./sessionApi";

export type VarianteHoje = "conta-nova" | "dia-vazio" | "com-dados";

export function varianteHoje(resumo: ResumoDia, estrelasForjadas: number | null): VarianteHoje {
  if (resumo.estrelasHoje > 0 || resumo.tempoFocoHojeEmSegundos > 0) {
    return "com-dados";
  }
  if (estrelasForjadas === 0) {
    return "conta-nova";
  }
  return "dia-vazio";
}

export function textoDiaVazio(orbitAtual: number): string {
  if (Number.isFinite(orbitAtual) && orbitAtual > 0) {
    const dias = Math.floor(orbitAtual);
    if (dias > 0) {
      return dias === 1
        ? "Forje uma estrela hoje para manter sua orbit de 1 dia."
        : `Forje uma estrela hoje para manter sua orbit de ${dias} dias.`;
    }
  }
  return "Acenda um ciclo para começar uma nova orbit.";
}

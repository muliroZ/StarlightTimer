import { caminhoConstelacaoSeguro } from "../../features/constellations/constelacoes";
import type { ConstelacaoProgresso } from "../../features/profile/profileApi";

export const MAX_ESTRELAS_VISIVEIS = 600;
export const TOTAL_SLOTS_CONSTELACAO = 6;

export type TomEstrela = "fria" | "neutra" | "quente";

export type EstrelaCeu = {
  x: number;
  y: number;
  raio: number;
  brilho: number;
  tom: TomEstrela;
  cintila: boolean;
};

export type ConstelacaoCeu = {
  codigo: string;
  caminho: string;
  slot: number;
};

function geradorDeterministico(semente: number): () => number {
  let estado = Math.imul(semente, 0x9e3779b1) >>> 0;
  return () => {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function arredondar(valor: number, casas: number): number {
  const fator = 10 ** casas;
  return Math.round(valor * fator) / fator;
}

export function estrelaNaPosicao(indice: number): EstrelaCeu {
  const sortear = geradorDeterministico(indice + 1);
  const x = 2 + sortear() * 96;
  const y = 2 + sortear() * 96;
  const raio = 0.6 + sortear() * 1.1;
  const brilho = 0.35 + sortear() * 0.55;
  const sorteioTom = sortear();
  const tom: TomEstrela = sorteioTom < 0.6 ? "neutra" : sorteioTom < 0.85 ? "fria" : "quente";
  const cintila = sortear() < 0.2;
  return {
    x: arredondar(x, 3),
    y: arredondar(y, 3),
    raio: arredondar(raio, 2),
    brilho: arredondar(brilho, 2),
    tom,
    cintila,
  };
}

export function estrelasDoCeu(estrelasForjadas: number): EstrelaCeu[] {
  const quantidade = Number.isFinite(estrelasForjadas)
    ? Math.min(MAX_ESTRELAS_VISIVEIS, Math.max(0, Math.floor(estrelasForjadas)))
    : 0;
  return Array.from({ length: quantidade }, (_, indice) => estrelaNaPosicao(indice));
}

export function constelacoesDoCeu(constelacoes: readonly ConstelacaoProgresso[]): ConstelacaoCeu[] {
  return constelacoes.flatMap((constelacao, indice) => {
    if (!constelacao.desbloqueada) return [];
    const caminho = caminhoConstelacaoSeguro(constelacao.assetSvg);
    if (caminho === null) return [];
    return [{ codigo: constelacao.codigo, caminho, slot: indice % TOTAL_SLOTS_CONSTELACAO }];
  });
}

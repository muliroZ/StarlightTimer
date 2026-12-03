import { ApiError } from "../../app/shared/api/client";
import { authorizedRequest } from "../auth/session";
import { isProgressao } from "../profile/profileApi";
import type { InsigniaProgresso } from "../profile/profileApi";

export type ConstelacaoProgresso = {
  codigo: string;
  nome: string;
  descricao: string | null;
  assetSvg: string | null;
  estrelas: number;
  estrelasAlvo: number;
  insignias: number;
  insigniasAlvo: number;
  insigniasDoConjunto: string[];
  desbloqueada: boolean;
  desbloqueadoEm: string | null;
};

export type ProgressaoConstelacoes = {
  estrelasForjadas: number;
  insignias: InsigniaProgresso[];
  constelacoes: ConstelacaoProgresso[];
};

function isRegistro(valor: unknown): valor is Record<string, unknown> {
  return valor !== null && typeof valor === "object" && !Array.isArray(valor);
}

function isNumeroFinito(valor: unknown): valor is number {
  return typeof valor === "number" && Number.isFinite(valor);
}

function isStringOuNulo(valor: unknown): valor is string | null {
  return valor === null || typeof valor === "string";
}

export function isConstelacaoProgresso(valor: unknown): valor is ConstelacaoProgresso {
  if (!isRegistro(valor)) return false;
  return (
    typeof valor.codigo === "string"
    && typeof valor.nome === "string"
    && isStringOuNulo(valor.descricao)
    && isStringOuNulo(valor.assetSvg)
    && isNumeroFinito(valor.estrelas)
    && isNumeroFinito(valor.estrelasAlvo)
    && isNumeroFinito(valor.insignias)
    && isNumeroFinito(valor.insigniasAlvo)
    && Array.isArray(valor.insigniasDoConjunto)
    && valor.insigniasDoConjunto.every((item) => typeof item === "string")
    && typeof valor.desbloqueada === "boolean"
    && isStringOuNulo(valor.desbloqueadoEm)
  );
}

export async function buscarConstelacoes(signal?: AbortSignal): Promise<ProgressaoConstelacoes> {
  const resposta = await authorizedRequest<unknown>("/v1/me/progressao", { signal });
  const constelacoes = isRegistro(resposta) ? resposta.constelacoes : undefined;
  if (!isProgressao(resposta) || !Array.isArray(constelacoes) || !constelacoes.every(isConstelacaoProgresso)) {
    throw new ApiError(0, null, "Resposta inválida do servidor.");
  }

  return {
    estrelasForjadas: resposta.estrelasForjadas,
    insignias: resposta.insignias,
    constelacoes,
  };
}

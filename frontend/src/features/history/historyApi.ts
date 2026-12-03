import { ApiError } from "../../app/shared/api/client";
import { authorizedRequest } from "../auth/session";
import type { Recompensa } from "../timer/sessionApi";

export type TipoSessao = "FOCUS" | "SHORT_BREAK" | "LONG_BREAK";
export type StatusSessao = "RUNNING" | "PAUSED" | "COMPLETED" | "ABANDONED";

export type SessaoHistorico = {
  id: string;
  tipo: TipoSessao;
  status: StatusSessao;
  duracaoPlanejada: number;
  tempoDeFoco: number;
  tempoDePausa: number;
  diaLocal: string;
  iniciadoEm: string;
  terminadoEm: string | null;
  recompensa?: Recompensa | null;
};

export type PaginaSessoes = {
  itens: SessaoHistorico[];
  pagina: number;
  tamanho: number;
  proximaPagina: boolean;
};

export type FiltroDatas = {
  dataInicio?: string;
  dataFim?: string;
};

export const TAMANHO_PAGINA = 20;

const TIPOS_VALIDOS = new Set<string>(["FOCUS", "SHORT_BREAK", "LONG_BREAK"]);
const STATUS_VALIDOS = new Set<string>(["RUNNING", "PAUSED", "COMPLETED", "ABANDONED"]);

function isSessaoHistorico(valor: unknown): valor is SessaoHistorico {
  if (valor === null || typeof valor !== "object" || Array.isArray(valor)) return false;
  const item = valor as Record<string, unknown>;
  return (
    typeof item.id === "string"
    && typeof item.tipo === "string" && TIPOS_VALIDOS.has(item.tipo)
    && typeof item.status === "string" && STATUS_VALIDOS.has(item.status)
    && typeof item.duracaoPlanejada === "number" && Number.isFinite(item.duracaoPlanejada)
    && typeof item.tempoDeFoco === "number" && Number.isFinite(item.tempoDeFoco)
    && typeof item.tempoDePausa === "number" && Number.isFinite(item.tempoDePausa)
    && typeof item.diaLocal === "string"
    && typeof item.iniciadoEm === "string"
    && (typeof item.terminadoEm === "string" || item.terminadoEm === null)
  );
}

function isPaginaSessoes(valor: unknown): valor is PaginaSessoes {
  if (valor === null || typeof valor !== "object" || Array.isArray(valor)) return false;
  const pagina = valor as Record<string, unknown>;
  return (
    Array.isArray(pagina.itens)
    && pagina.itens.every(isSessaoHistorico)
    && typeof pagina.pagina === "number" && Number.isFinite(pagina.pagina)
    && typeof pagina.tamanho === "number" && Number.isFinite(pagina.tamanho)
    && typeof pagina.proximaPagina === "boolean"
  );
}

export function montarQueryHistorico(pagina: number, filtro: FiltroDatas): string {
  const params = new URLSearchParams();
  params.set("pagina", String(pagina));
  params.set("tamanho", String(TAMANHO_PAGINA));

  const dataInicio = filtro.dataInicio?.trim();
  if (dataInicio) params.set("dataInicio", dataInicio);

  const dataFim = filtro.dataFim?.trim();
  if (dataFim) params.set("dataFim", dataFim);

  return params.toString();
}

export async function listarHistorico(
  pagina: number,
  filtro: FiltroDatas,
  signal?: AbortSignal,
): Promise<PaginaSessoes> {
  const query = montarQueryHistorico(pagina, filtro);
  const resposta = await authorizedRequest<unknown>(`/v1/sessoes?${query}`, { signal });
  if (!isPaginaSessoes(resposta)) {
    throw new ApiError(0, null, "Resposta inválida do servidor.");
  }
  return resposta;
}

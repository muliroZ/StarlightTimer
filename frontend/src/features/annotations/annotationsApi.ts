import { ApiError } from "../../app/shared/api/client";
import { authorizedRequest } from "../auth/session";

export type Anotacao = {
  id: string;
  sessaoId: string | null;
  conteudo: string;
  dataAnotacao: string;
  criadoEm: string;
  atualizadoEm: string;
};

export type CriarAnotacaoEntrada = {
  sessaoId: string | null;
  conteudo: string;
  dataAnotacao: string;
};

function isAnotacao(valor: unknown): valor is Anotacao {
  if (valor === null || typeof valor !== "object" || Array.isArray(valor)) return false;
  const item = valor as Record<string, unknown>;
  return (
    typeof item.id === "string"
    && (typeof item.sessaoId === "string" || item.sessaoId === null)
    && typeof item.conteudo === "string"
    && typeof item.dataAnotacao === "string"
    && typeof item.criadoEm === "string"
    && typeof item.atualizadoEm === "string"
  );
}

function validarAnotacao(valor: unknown): Anotacao {
  if (!isAnotacao(valor)) {
    throw new ApiError(0, null, "Resposta inválida do servidor.");
  }
  return valor;
}

function validarListaAnotacoes(valor: unknown): Anotacao[] {
  if (!Array.isArray(valor) || !valor.every(isAnotacao)) {
    throw new ApiError(0, null, "Resposta inválida do servidor.");
  }
  return valor;
}

export async function listarAnotacoesDaSessao(
  sessaoId: string,
  signal?: AbortSignal,
): Promise<Anotacao[]> {
  const params = new URLSearchParams({ sessaoId });
  const resposta = await authorizedRequest<unknown>(`/v1/anotacoes?${params.toString()}`, { signal });
  return validarListaAnotacoes(resposta);
}

export async function listarAnotacoesDoDia(
  data: string,
  signal?: AbortSignal,
): Promise<Anotacao[]> {
  const params = new URLSearchParams({ data });
  const resposta = await authorizedRequest<unknown>(`/v1/anotacoes?${params.toString()}`, { signal });
  return validarListaAnotacoes(resposta);
}

export async function criarAnotacao(
  entrada: CriarAnotacaoEntrada,
  signal?: AbortSignal,
): Promise<Anotacao> {
  const resposta = await authorizedRequest<unknown>("/v1/anotacoes", {
    method: "POST",
    body: entrada,
    signal,
  });
  return validarAnotacao(resposta);
}

export async function editarAnotacao(
  id: string,
  conteudo: string,
  signal?: AbortSignal,
): Promise<Anotacao> {
  const resposta = await authorizedRequest<unknown>(`/v1/anotacoes/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: { conteudo },
    signal,
  });
  return validarAnotacao(resposta);
}

export async function apagarAnotacao(id: string, signal?: AbortSignal): Promise<void> {
  await authorizedRequest<void>(`/v1/anotacoes/${encodeURIComponent(id)}`, {
    method: "DELETE",
    signal,
  });
}

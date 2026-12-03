import { ApiError } from "../../app/shared/api/client";
import { authorizedRequest } from "../auth/session";

export type ConfiguracoesUsuario = {
  focoEmSegundos: number;
  pausaEmSegundos: number;
  iniciarPausaAuto: boolean;
  somHabilitado: boolean;
};

export type ConfiguracoesResponse = ConfiguracoesUsuario & {
  usuarioId: string;
};

export type PatenteProgressao = {
  codigo: string;
  nome: string;
  imagemTitulo: string | null;
};

export type InsigniaProgresso = {
  codigo: string;
  nome: string;
  descricao: string | null;
  icone: string | null;
  progresso: number;
  alvo: number;
  desbloqueada: boolean;
  desbloqueadoEm: string | null;
};

export type ConstelacaoProgresso = {
  codigo: string;
  nome: string;
  assetSvg: string | null;
  desbloqueada: boolean;
};

export type Progressao = {
  nivel: number;
  patente: PatenteProgressao;
  xpTotal: number;
  xpAtual: number;
  xpDoProximoNivel: number | null;
  xpParaProximoNivel: number | null;
  estrelasForjadas: number;
  segundosEmOrbit: number;
  orbitAtual: number;
  insignias: InsigniaProgresso[];
  constelacoes: ConstelacaoProgresso[];
};

export type Perfil = {
  usuarioId: string;
  nomeExibido: string;
  avatar: string | null;
  bio: string | null;
  fusoHorario: string;
  xpTotal: number;
};

export type PerfilResponse = Perfil;

export type PatchPerfil = Partial<Record<"nomeExibido" | "bio" | "avatar", string>>;

function isRegistro(valor: unknown): valor is Record<string, unknown> {
  return valor !== null && typeof valor === "object" && !Array.isArray(valor);
}

function isNumeroFinito(valor: unknown): valor is number {
  return typeof valor === "number" && Number.isFinite(valor);
}

function isNumeroOuNulo(valor: unknown): valor is number | null {
  return valor === null || isNumeroFinito(valor);
}

function isStringOuNulo(valor: unknown): valor is string | null {
  return valor === null || typeof valor === "string";
}

function isPatente(valor: unknown): valor is PatenteProgressao {
  if (!isRegistro(valor)) return false;
  return (
    typeof valor.codigo === "string"
    && typeof valor.nome === "string"
    && isStringOuNulo(valor.imagemTitulo)
  );
}

function isInsigniaProgresso(valor: unknown): valor is InsigniaProgresso {
  if (!isRegistro(valor)) return false;
  return (
    typeof valor.codigo === "string"
    && typeof valor.nome === "string"
    && isStringOuNulo(valor.descricao)
    && isStringOuNulo(valor.icone)
    && isNumeroFinito(valor.progresso)
    && isNumeroFinito(valor.alvo)
    && typeof valor.desbloqueada === "boolean"
    && isStringOuNulo(valor.desbloqueadoEm)
  );
}

function isConstelacaoProgresso(valor: unknown): valor is ConstelacaoProgresso {
  if (!isRegistro(valor)) return false;
  return (
    typeof valor.codigo === "string"
    && typeof valor.nome === "string"
    && isStringOuNulo(valor.assetSvg)
    && typeof valor.desbloqueada === "boolean"
  );
}

export function isProgressao(valor: unknown): valor is Progressao {
  if (!isRegistro(valor)) return false;
  return (
    isNumeroFinito(valor.nivel)
    && isPatente(valor.patente)
    && isNumeroFinito(valor.xpTotal)
    && isNumeroFinito(valor.xpAtual)
    && isNumeroOuNulo(valor.xpDoProximoNivel)
    && isNumeroOuNulo(valor.xpParaProximoNivel)
    && isNumeroFinito(valor.estrelasForjadas)
    && isNumeroFinito(valor.segundosEmOrbit)
    && isNumeroFinito(valor.orbitAtual)
    && Array.isArray(valor.insignias)
    && valor.insignias.every(isInsigniaProgresso)
    && Array.isArray(valor.constelacoes)
    && valor.constelacoes.every(isConstelacaoProgresso)
  );
}

export function isPerfil(valor: unknown): valor is Perfil {
  if (!isRegistro(valor)) return false;
  return (
    typeof valor.usuarioId === "string"
    && typeof valor.nomeExibido === "string"
    && isStringOuNulo(valor.avatar)
    && isStringOuNulo(valor.bio)
    && typeof valor.fusoHorario === "string"
    && isNumeroFinito(valor.xpTotal)
  );
}

export async function buscarProgressao(signal?: AbortSignal): Promise<Progressao> {
  const resposta = await authorizedRequest<unknown>("/v1/me/progressao", { signal });
  if (!isProgressao(resposta)) {
    throw new ApiError(0, null, "Resposta inválida do servidor.");
  }
  return resposta;
}

export async function buscarPerfil(signal?: AbortSignal): Promise<Perfil> {
  const resposta = await authorizedRequest<unknown>("/v1/me/perfil", { signal });
  if (!isPerfil(resposta)) {
    throw new ApiError(0, null, "Resposta inválida do servidor.");
  }
  return resposta;
}

export async function atualizarPerfil(patch: PatchPerfil, signal?: AbortSignal): Promise<Perfil> {
  const resposta = await authorizedRequest<unknown>("/v1/me/perfil", {
    method: "PATCH",
    body: patch,
    signal,
  });
  if (!isPerfil(resposta)) {
    throw new ApiError(0, null, "Resposta inválida do servidor.");
  }
  return resposta;
}

export function fetchConfiguracoes(signal?: AbortSignal): Promise<ConfiguracoesResponse> {
  return authorizedRequest<ConfiguracoesResponse>("/v1/me/configuracoes", { signal });
}

export function updateConfiguracoes(
  payload: ConfiguracoesUsuario,
  signal?: AbortSignal,
): Promise<ConfiguracoesResponse> {
  return authorizedRequest<ConfiguracoesResponse>("/v1/me/configuracoes", {
    method: "PATCH",
    body: payload,
    signal,
  });
}

export function fetchPerfil(signal?: AbortSignal): Promise<PerfilResponse> {
  return authorizedRequest<PerfilResponse>("/v1/me/perfil", { signal });
}

export function updateFusoHorario(
  perfilAtual: PerfilResponse,
  fusoHorario: string,
  signal?: AbortSignal,
): Promise<PerfilResponse> {
  return authorizedRequest<PerfilResponse>("/v1/me/perfil", {
    method: "PATCH",
    body: {
      nomeExibido: perfilAtual.nomeExibido,
      avatar: perfilAtual.avatar,
      bio: perfilAtual.bio,
      fusoHorario,
    },
    signal,
  });
}

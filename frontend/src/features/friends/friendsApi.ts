import { ApiError } from "../../app/shared/api/client";
import { authorizedRequest } from "../auth/session";

export type StatusPedidoAmizade = "PENDENTE" | "ACEITO" | "RECUSADO" | "CANCELADO";

export type AcaoPedidoAmizade = "ACEITAR" | "RECUSAR" | "CANCELAR";

export type UsuarioResumo = {
  id: string;
  nomeExibido: string;
  avatar: string | null;
};

export type Amigo = {
  id: string;
  amizadeId: string;
  nomeExibido: string;
  avatar: string | null;
};

export type PedidoAmizade = {
  id: string;
  remetenteId: string;
  destinatarioId: string;
  status: StatusPedidoAmizade;
  enviadoEm: string;
  respondidoEm: string | null;
};

export type PedidoPendente = PedidoAmizade & {
  outroUsuario: UsuarioResumo;
};

export type PedidosPendentes = {
  recebidos: PedidoPendente[];
  enviados: PedidoPendente[];
};

export type AmizadeCriada = {
  id: string;
  usuario1Id: string;
  usuario2Id: string;
  estabelecidaEm: string;
};

export type PatenteAmigo = {
  codigo: string;
  nome: string;
  imagemTitulo: string | null;
};

export type InsigniaAmigo = {
  codigo: string;
  nome: string;
  descricao: string | null;
  icone: string | null;
  desbloqueadoEm: string | null;
};

export type ConstelacaoAmigo = {
  codigo: string;
  nome: string;
  descricao: string | null;
  assetSvg: string | null;
  insignias: number;
  insigniasAlvo: number;
  perfeita: boolean;
  desbloqueadoEm: string | null;
};

export type PerfilAmigo = {
  id: string;
  nomeExibido: string;
  avatar: string | null;
  bio: string | null;
  nivel: number;
  patente: PatenteAmigo;
  xpTotal: number;
  estrelasForjadas: number;
  segundosEmOrbit: number;
  horasEmOrbit: number;
  orbitAtual: number;
  insignias: InsigniaAmigo[];
  constelacoes: ConstelacaoAmigo[];
};

const STATUS_VALIDOS = new Set<StatusPedidoAmizade>(["PENDENTE", "ACEITO", "RECUSADO", "CANCELADO"]);

function isRegistro(valor: unknown): valor is Record<string, unknown> {
  return valor !== null && typeof valor === "object" && !Array.isArray(valor);
}

function isNumeroFinito(valor: unknown): valor is number {
  return typeof valor === "number" && Number.isFinite(valor);
}

function isStringOuNulo(valor: unknown): valor is string | null {
  return valor === null || typeof valor === "string";
}

function isStatusPedido(valor: unknown): valor is StatusPedidoAmizade {
  return typeof valor === "string" && STATUS_VALIDOS.has(valor as StatusPedidoAmizade);
}

export function isUsuarioResumo(valor: unknown): valor is UsuarioResumo {
  if (!isRegistro(valor)) return false;
  return (
    typeof valor.id === "string"
    && typeof valor.nomeExibido === "string"
    && isStringOuNulo(valor.avatar)
  );
}

export function isAmigo(valor: unknown): valor is Amigo {
  if (!isRegistro(valor)) return false;
  return (
    typeof valor.id === "string"
    && typeof valor.amizadeId === "string"
    && typeof valor.nomeExibido === "string"
    && isStringOuNulo(valor.avatar)
  );
}

export function isPedidoAmizade(valor: unknown): valor is PedidoAmizade {
  if (!isRegistro(valor)) return false;
  return (
    typeof valor.id === "string"
    && typeof valor.remetenteId === "string"
    && typeof valor.destinatarioId === "string"
    && isStatusPedido(valor.status)
    && typeof valor.enviadoEm === "string"
    && isStringOuNulo(valor.respondidoEm)
  );
}

export function isPedidoPendente(valor: unknown): valor is PedidoPendente {
  if (!isPedidoAmizade(valor)) return false;
  const registro = valor as Record<string, unknown>;
  return isUsuarioResumo(registro.outroUsuario);
}

export function isPedidosPendentes(valor: unknown): valor is PedidosPendentes {
  if (!isRegistro(valor)) return false;
  return (
    Array.isArray(valor.recebidos)
    && valor.recebidos.every(isPedidoPendente)
    && Array.isArray(valor.enviados)
    && valor.enviados.every(isPedidoPendente)
  );
}

export function isAmizadeCriada(valor: unknown): valor is AmizadeCriada {
  if (!isRegistro(valor)) return false;
  return (
    typeof valor.id === "string"
    && typeof valor.usuario1Id === "string"
    && typeof valor.usuario2Id === "string"
    && typeof valor.estabelecidaEm === "string"
  );
}

function isPatenteAmigo(valor: unknown): valor is PatenteAmigo {
  if (!isRegistro(valor)) return false;
  return (
    typeof valor.codigo === "string"
    && typeof valor.nome === "string"
    && isStringOuNulo(valor.imagemTitulo)
  );
}

function isInsigniaAmigo(valor: unknown): valor is InsigniaAmigo {
  if (!isRegistro(valor)) return false;
  return (
    typeof valor.codigo === "string"
    && typeof valor.nome === "string"
    && isStringOuNulo(valor.descricao)
    && isStringOuNulo(valor.icone)
    && isStringOuNulo(valor.desbloqueadoEm)
  );
}

function isConstelacaoAmigo(valor: unknown): valor is ConstelacaoAmigo {
  if (!isRegistro(valor)) return false;
  return (
    typeof valor.codigo === "string"
    && typeof valor.nome === "string"
    && isStringOuNulo(valor.descricao)
    && isStringOuNulo(valor.assetSvg)
    && isNumeroFinito(valor.insignias)
    && isNumeroFinito(valor.insigniasAlvo)
    && typeof valor.perfeita === "boolean"
    && isStringOuNulo(valor.desbloqueadoEm)
  );
}

export function isPerfilAmigo(valor: unknown): valor is PerfilAmigo {
  if (!isRegistro(valor)) return false;
  return (
    typeof valor.id === "string"
    && typeof valor.nomeExibido === "string"
    && isStringOuNulo(valor.avatar)
    && isStringOuNulo(valor.bio)
    && isNumeroFinito(valor.nivel)
    && isPatenteAmigo(valor.patente)
    && isNumeroFinito(valor.xpTotal)
    && isNumeroFinito(valor.estrelasForjadas)
    && isNumeroFinito(valor.segundosEmOrbit)
    && isNumeroFinito(valor.horasEmOrbit)
    && isNumeroFinito(valor.orbitAtual)
    && Array.isArray(valor.insignias)
    && valor.insignias.every(isInsigniaAmigo)
    && Array.isArray(valor.constelacoes)
    && valor.constelacoes.every(isConstelacaoAmigo)
  );
}

function erroRespostaInvalida(): ApiError {
  return new ApiError(0, null, "Resposta inválida do servidor.");
}

export async function listarAmigos(signal?: AbortSignal): Promise<Amigo[]> {
  const resposta = await authorizedRequest<unknown>("/v1/me/amigos", { signal });
  if (!Array.isArray(resposta) || !resposta.every(isAmigo)) {
    throw erroRespostaInvalida();
  }
  return resposta;
}

export async function listarPedidos(signal?: AbortSignal): Promise<PedidosPendentes> {
  const resposta = await authorizedRequest<unknown>("/v1/me/pedidos", { signal });
  if (!isPedidosPendentes(resposta)) {
    throw erroRespostaInvalida();
  }
  return resposta;
}

export async function listarBloqueados(signal?: AbortSignal): Promise<UsuarioResumo[]> {
  const resposta = await authorizedRequest<unknown>("/v1/me/bloqueios", { signal });
  if (!Array.isArray(resposta) || !resposta.every(isUsuarioResumo)) {
    throw erroRespostaInvalida();
  }
  return resposta;
}

export async function enviarPedido(destinatarioId: string): Promise<PedidoAmizade> {
  const resposta = await authorizedRequest<unknown>("/v1/amizades/pedidos", {
    method: "POST",
    body: { destinatarioId },
  });
  if (!isPedidoAmizade(resposta)) {
    throw erroRespostaInvalida();
  }
  return resposta;
}

export function responderPedido(id: string, acao: "ACEITAR"): Promise<AmizadeCriada>;
export function responderPedido(id: string, acao: "RECUSAR" | "CANCELAR"): Promise<PedidoAmizade>;
export async function responderPedido(
  id: string,
  acao: AcaoPedidoAmizade,
): Promise<AmizadeCriada | PedidoAmizade> {
  const resposta = await authorizedRequest<unknown>(`/v1/amizades/pedidos/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: { acao },
  });
  if (acao === "ACEITAR") {
    if (!isAmizadeCriada(resposta)) {
      throw erroRespostaInvalida();
    }
    return resposta;
  }
  if (!isPedidoAmizade(resposta)) {
    throw erroRespostaInvalida();
  }
  return resposta;
}

export async function desfazerAmizade(amizadeId: string): Promise<void> {
  await authorizedRequest<void>(`/v1/amizades/${encodeURIComponent(amizadeId)}`, {
    method: "DELETE",
  });
}

export async function bloquear(usuarioId: string): Promise<void> {
  await authorizedRequest<void>(`/v1/me/bloqueios/${encodeURIComponent(usuarioId)}`, {
    method: "POST",
  });
}

export async function desbloquear(usuarioId: string): Promise<void> {
  await authorizedRequest<void>(`/v1/me/bloqueios/${encodeURIComponent(usuarioId)}`, {
    method: "DELETE",
  });
}

export async function buscarPerfilAmigo(id: string, signal?: AbortSignal): Promise<PerfilAmigo> {
  const resposta = await authorizedRequest<unknown>(`/v1/amigos/${encodeURIComponent(id)}/perfil`, { signal });
  if (!isPerfilAmigo(resposta)) {
    throw erroRespostaInvalida();
  }
  return resposta;
}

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

export type PerfilResponse = {
  usuarioId: string;
  nomeExibido: string;
  avatar: string | null;
  bio: string | null;
  fusoHorario: string;
  xpTotal: number;
};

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

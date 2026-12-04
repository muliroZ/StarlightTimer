import { authorizedRequest } from "../auth/session";

export type TipoSessao = "FOCUS" | "SHORT_BREAK" | "LONG_BREAK";
export type StatusSessao = "RUNNING" | "PAUSED" | "COMPLETED" | "ABANDONED";

export type Recompensa = {
  xpGanho: number;
  novasInsignias: string[];
  novasConstelacoes: string[];
  subiuDeNivel: boolean;
  novoNivel: number;
  novaPatente?: { codigo: string; nome: string } | null;
};

export type SessaoDto = {
  id: string;
  tipo: TipoSessao;
  status: StatusSessao;
  duracaoPlanejada: number;
  tempoDeFoco: number;
  tempoDePausa: number;
  diaLocal: string;
  iniciadoEm: string;
  terminadoEm: string | null;
  pausaIniciadaEm: string | null;
  horarioServidor: string;
  recompensa: Recompensa | null;
};

export type ResumoDia = {
  diaLocal: string;
  estrelasHoje: number;
  tempoFocoHojeEmSegundos: number;
  orbitAtual: number;
};

export type ConfiguracoesTimer = {
  usuarioId: string | null;
  focoEmSegundos: number;
  pausaEmSegundos: number;
  somHabilitado: boolean;
  iniciarPausaAuto: boolean;
};

export async function buscarSessaoAtiva(signal?: AbortSignal): Promise<SessaoDto | null> {
  const sessao = await authorizedRequest<SessaoDto | undefined>("/v1/me/sessao-ativa", { signal });
  return sessao ?? null;
}

export function iniciarSessao(tipo: "FOCUS" | "SHORT_BREAK", signal?: AbortSignal): Promise<SessaoDto> {
  return authorizedRequest<SessaoDto>("/v1/sessoes", {
    method: "POST",
    body: { tipo, reportadoEm: new Date().toISOString() },
    signal,
  });
}

export function transicionarSessao(id: string, status: StatusSessao, signal?: AbortSignal): Promise<SessaoDto> {
  return authorizedRequest<SessaoDto>(`/v1/sessoes/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: { status, reportadoEm: new Date().toISOString() },
    signal,
  });
}

export function buscarResumoDia(signal?: AbortSignal): Promise<ResumoDia> {
  return authorizedRequest<ResumoDia>("/v1/me/resumo-dia", { signal });
}

export async function buscarConfiguracoes(signal?: AbortSignal): Promise<ConfiguracoesTimer> {
  const dados = await authorizedRequest<{
    usuarioId?: unknown;
    focoEmSegundos: number;
    pausaEmSegundos: number;
    somHabilitado?: unknown;
    iniciarPausaAuto?: unknown;
  }>("/v1/me/configuracoes", { signal });
  return {
    usuarioId: typeof dados.usuarioId === "string" && dados.usuarioId.trim().length > 0 ? dados.usuarioId : null,
    focoEmSegundos: dados.focoEmSegundos,
    pausaEmSegundos: dados.pausaEmSegundos,
    somHabilitado: dados.somHabilitado === true,
    iniciarPausaAuto: dados.iniciarPausaAuto === true,
  };
}

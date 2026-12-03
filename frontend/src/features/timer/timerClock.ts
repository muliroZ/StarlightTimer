import type { TimerMode } from "./deriveStage";
import type { SessaoDto, TipoSessao } from "./sessionApi";

export type Ancora = {
  sessao: SessaoDto;
  offsetMs: number;
};

export const LIMITE_PAUSA_SEGUNDOS = 600;
export const FOCO_PADRAO_SEGUNDOS = 1500;
export const DESCANSO_PADRAO_SEGUNDOS = 300;

export function criarAncora(sessao: SessaoDto, clienteAgoraMs: number): Ancora {
  const servidorMs = Date.parse(sessao.horarioServidor);
  const offsetMs = Number.isFinite(servidorMs) && Number.isFinite(clienteAgoraMs)
    ? servidorMs - clienteAgoraMs
    : Number.NaN;
  return { sessao, offsetMs };
}

export function agoraServidorMs(ancora: Ancora, clienteAgoraMs: number): number {
  if (!Number.isFinite(ancora.offsetMs) || !Number.isFinite(clienteAgoraMs)) return Number.NaN;
  return clienteAgoraMs + ancora.offsetMs;
}

export function segundosDecorridos(ancora: Ancora, clienteAgoraMs: number): number {
  const { sessao } = ancora;
  if (!Number.isFinite(sessao.duracaoPlanejada) || sessao.duracaoPlanejada <= 0) return 0;

  if (sessao.status === "PAUSED") {
    if (!Number.isFinite(sessao.tempoDeFoco)) return 0;
    return Math.min(sessao.duracaoPlanejada, Math.max(0, sessao.tempoDeFoco));
  }

  const agora = agoraServidorMs(ancora, clienteAgoraMs);
  const inicioMs = Date.parse(sessao.iniciadoEm);
  if (!Number.isFinite(agora) || !Number.isFinite(inicioMs) || !Number.isFinite(sessao.tempoDePausa)) {
    return 0;
  }

  const decorridos = (agora - inicioMs) / 1000 - sessao.tempoDePausa;
  if (!Number.isFinite(decorridos)) return 0;
  return Math.min(sessao.duracaoPlanejada, Math.max(0, decorridos));
}

export function segundosDePausaAcumulados(ancora: Ancora, clienteAgoraMs: number): number {
  const { sessao } = ancora;
  if (!Number.isFinite(sessao.tempoDePausa)) return 0;

  const pausaBase = Math.max(0, sessao.tempoDePausa);
  if (sessao.status !== "PAUSED") {
    return pausaBase;
  }

  if (sessao.pausaIniciadaEm === null) return pausaBase;

  const pausaInicioMs = Date.parse(sessao.pausaIniciadaEm);
  if (!Number.isFinite(pausaInicioMs)) {
    return pausaBase;
  }

  const agora = agoraServidorMs(ancora, clienteAgoraMs);
  if (!Number.isFinite(agora)) {
    return 0;
  }

  const pausaAtual = Math.max(0, (agora - pausaInicioMs) / 1000);
  return Math.max(0, pausaBase + pausaAtual);
}

export function modoDoTimer(tipo: TipoSessao): TimerMode {
  return tipo === "FOCUS" ? "focus" : "break";
}

const ESPERAS_RECONEXAO_SEGUNDOS = [2, 4, 8, 15, 30] as const;

export function esperaReconexaoSegundos(tentativa: number): number {
  if (!Number.isFinite(tentativa) || tentativa <= 1) {
    return ESPERAS_RECONEXAO_SEGUNDOS[0];
  }
  const indice = Math.min(Math.floor(tentativa) - 1, ESPERAS_RECONEXAO_SEGUNDOS.length - 1);
  return ESPERAS_RECONEXAO_SEGUNDOS[indice];
}

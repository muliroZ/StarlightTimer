import { useSyncExternalStore } from "react";
import { ApiError } from "../../app/shared/api/client";
import { getStatus, subscribe as subscribeSession } from "../auth/session";
import { buscarPerfil } from "./profileApi";
import type { Perfil } from "./profileApi";

export type PerfilStatus = "idle" | "loading" | "ready" | "error";

export type PerfilState = {
  status: PerfilStatus;
  perfil: Perfil | null;
  erro: string | null;
};

const ESTADO_INICIAL: PerfilState = {
  status: "idle",
  perfil: null,
  erro: null,
};

let estado: PerfilState = ESTADO_INICIAL;
let geracao = 0;
let controllerEmVoo: AbortController | null = null;
let promessaEmVoo: Promise<Perfil | null> | null = null;
const listeners = new Set<() => void>();

function emitir(proximo: PerfilState): void {
  estado = proximo;
  for (const listener of listeners) listener();
}

function resetar(): void {
  geracao += 1;
  controllerEmVoo?.abort();
  controllerEmVoo = null;
  promessaEmVoo = null;
  if (estado !== ESTADO_INICIAL) {
    emitir(ESTADO_INICIAL);
  }
}

subscribeSession(() => {
  if (getStatus() !== "authenticated") {
    resetar();
  }
});

export function getPerfilState(): PerfilState {
  return estado;
}

export function subscribePerfil(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function carregarPerfil(): Promise<Perfil | null> {
  if (getStatus() !== "authenticated") {
    return Promise.resolve(null);
  }
  if (promessaEmVoo !== null) {
    return promessaEmVoo;
  }

  const minhaGeracao = geracao;
  const controller = new AbortController();
  controllerEmVoo = controller;
  emitir({ status: "loading", perfil: estado.perfil, erro: null });

  const requisicao = buscarPerfil(controller.signal)
    .then((perfil) => {
      if (minhaGeracao !== geracao || controller.signal.aborted || getStatus() !== "authenticated") {
        return null;
      }
      emitir({ status: "ready", perfil, erro: null });
      return perfil;
    })
    .catch((falha: unknown) => {
      if (minhaGeracao !== geracao || controller.signal.aborted || getStatus() !== "authenticated") {
        return null;
      }
      const erro = falha instanceof ApiError ? falha.message : "Não foi possível carregar o perfil.";
      emitir({ status: "error", perfil: estado.perfil, erro });
      return null;
    })
    .finally(() => {
      if (controllerEmVoo === controller) {
        controllerEmVoo = null;
        promessaEmVoo = null;
      }
    });

  promessaEmVoo = requisicao;
  return requisicao;
}

export function definirPerfil(perfil: Perfil): void {
  if (getStatus() !== "authenticated") return;
  geracao += 1;
  controllerEmVoo?.abort();
  controllerEmVoo = null;
  promessaEmVoo = null;
  emitir({ status: "ready", perfil, erro: null });
}

export function usePerfil(): PerfilState {
  return useSyncExternalStore(subscribePerfil, getPerfilState);
}

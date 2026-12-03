import { useSyncExternalStore } from "react";
import { getStatus, subscribe as subscribeSession } from "../../features/auth/session";
import { buscarProgressao } from "../../features/profile/profileApi";
import type { ConstelacaoProgresso } from "../../features/profile/profileApi";

export type CeuPessoal = {
  estrelasForjadas: number;
  constelacoes: ConstelacaoProgresso[];
};

let estado: CeuPessoal | null = null;
let geracao = 0;
let controllerEmVoo: AbortController | null = null;
const listeners = new Set<() => void>();

function emitir(proximo: CeuPessoal | null): void {
  estado = proximo;
  for (const listener of listeners) listener();
}

function limpar(): void {
  geracao += 1;
  controllerEmVoo?.abort();
  controllerEmVoo = null;
  if (estado !== null) emitir(null);
}

export function recarregarCeu(): void {
  if (getStatus() !== "authenticated") return;

  geracao += 1;
  const minhaGeracao = geracao;
  controllerEmVoo?.abort();
  const controller = new AbortController();
  controllerEmVoo = controller;

  buscarProgressao(controller.signal)
    .then((progressao) => {
      if (minhaGeracao !== geracao || getStatus() !== "authenticated") return;
      emitir({
        estrelasForjadas: progressao.estrelasForjadas,
        constelacoes: progressao.constelacoes,
      });
    })
    .catch(() => undefined)
    .finally(() => {
      if (controllerEmVoo === controller) controllerEmVoo = null;
    });
}

subscribeSession(() => {
  if (getStatus() !== "authenticated") {
    limpar();
    return;
  }
  if (estado === null && controllerEmVoo === null) {
    recarregarCeu();
  }
});

function getCeu(): CeuPessoal | null {
  return estado;
}

function subscribeCeu(listener: () => void): () => void {
  listeners.add(listener);
  if (estado === null && controllerEmVoo === null) {
    recarregarCeu();
  }
  return () => {
    listeners.delete(listener);
  };
}

export function useCeuPessoal(): CeuPessoal | null {
  return useSyncExternalStore(subscribeCeu, getCeu);
}

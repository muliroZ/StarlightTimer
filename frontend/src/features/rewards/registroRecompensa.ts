import type { SnapshotProgressao } from "./recompensas";

export type RegistroPendente = {
  sessaoId: string;
  antes: SnapshotProgressao | null;
};

export type CandidatoAusente = {
  sessaoId: string;
  antes: SnapshotProgressao | null;
};

export function resolverCandidatoAusente(
  pendenteStorage: RegistroPendente | null,
  sessaoAnteriorId: string | null,
): CandidatoAusente | null {
  const sessaoId = pendenteStorage?.sessaoId ?? sessaoAnteriorId;
  if (sessaoId === null) return null;
  const antes = pendenteStorage !== null && pendenteStorage.sessaoId === sessaoId
    ? pendenteStorage.antes
    : null;
  return { sessaoId, antes };
}

const PREFIXO_CHAVE = "slt:recompensa-pendente:";

function chavePara(usuarioId: string): string {
  return `${PREFIXO_CHAVE}${usuarioId}`;
}

function obterStorage(storage?: Storage): Storage | null {
  if (storage !== undefined) return storage;
  try {
    return typeof globalThis.localStorage === "undefined" ? null : globalThis.localStorage;
  } catch {
    return null;
  }
}

function isRegistro(valor: unknown): valor is Record<string, unknown> {
  return valor !== null && typeof valor === "object" && !Array.isArray(valor);
}

function isListaStrings(valor: unknown): valor is string[] {
  return Array.isArray(valor) && valor.every((item) => typeof item === "string");
}

function isSnapshotProgressao(valor: unknown): valor is SnapshotProgressao {
  if (!isRegistro(valor)) return false;
  if (typeof valor.xpTotal !== "number" || !Number.isFinite(valor.xpTotal)) return false;
  if (typeof valor.nivel !== "number" || !Number.isFinite(valor.nivel)) return false;
  if (!isRegistro(valor.patente)) return false;
  if (typeof valor.patente.codigo !== "string" || typeof valor.patente.nome !== "string") return false;
  return isListaStrings(valor.insignias) && isListaStrings(valor.constelacoes);
}

function isRegistroPendente(valor: unknown): valor is RegistroPendente {
  if (!isRegistro(valor)) return false;
  if (typeof valor.sessaoId !== "string" || valor.sessaoId.trim().length === 0) return false;
  return valor.antes === null || isSnapshotProgressao(valor.antes);
}

function removerSeguro(storage: Storage, chave: string): void {
  try {
    storage.removeItem(chave);
  } catch {
    return;
  }
}

export function lerPendente(usuarioId: string, storage?: Storage): RegistroPendente | null {
  if (!usuarioId.trim()) return null;
  const alvo = obterStorage(storage);
  if (!alvo) return null;

  const chave = chavePara(usuarioId);
  let bruto: string | null;
  try {
    bruto = alvo.getItem(chave);
  } catch {
    return null;
  }

  if (bruto === null) return null;

  try {
    const analisado: unknown = JSON.parse(bruto);
    if (isRegistroPendente(analisado)) {
      return analisado;
    }
  } catch {
    removerSeguro(alvo, chave);
    return null;
  }

  removerSeguro(alvo, chave);
  return null;
}

export function gravarPendente(
  usuarioId: string,
  registro: RegistroPendente,
  storage?: Storage,
): void {
  if (!usuarioId.trim()) return;
  const alvo = obterStorage(storage);
  if (!alvo) return;

  try {
    alvo.setItem(chavePara(usuarioId), JSON.stringify(registro));
  } catch {
    return;
  }
}

export function limparPendente(usuarioId: string, storage?: Storage): void {
  if (!usuarioId.trim()) return;
  const alvo = obterStorage(storage);
  if (!alvo) return;

  removerSeguro(alvo, chavePara(usuarioId));
}
